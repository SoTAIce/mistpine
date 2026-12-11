// 把声音接到 GameScene 上。为了少改 GameScene（程序会话也在改它），这里主要靠两种方式取事件：
//   1. 包一层 scene.noise.emit：每一次声波都按 source 标签查表播放（声波和声音同一帧，audio.md §0、§10 第 3 条）；
//   2. 每帧（Phaser 场景的 POST_UPDATE）轮询状态：脚步、手电、门、躲藏、叠影、穿越、被抓、菜单、对白打字……
// GameScene 里只需要一行创建（new GameAudio(this)）加对讲机的两行调用。
import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { LayerId } from '../types/data';
import { DATA } from '../data';
import { CheckModal, DialogueModal, ListMenu } from '../ui/modals';
import { getEngine, type AudioEngine, type PlayOpts } from './engine';
import { SOUND_BANK } from './synth';
import { AmbiencePlayer, HumLoop, ToneLoop, makeHum } from './loops';
import { MusicPlayer } from './music';
import { breathGain, dbToGain, heartbeat, monsterGain, panFor as mixPanFor, pickVoicedMonsters, worldGain as mixWorldGain } from './mix';
import { PX, px } from '../core/units';
import { buildSurfaceGrid, type SurfaceGrid } from './surfaces';
import { ambienceFor, cueForNoise, doorCue, hideKind, humParams, lowTailFor, monsterCue, musicFor, typeVoicePitch } from './events';

const TU = DATA.tuning;
// 混音表（mix.ts / events.ts，audio.md）按旧规格的像素写（16 像素格）。V3 的世界像素是旧的 1.5 倍：
// 进混音函数之前把半径和距离换回旧像素，听感不变。
const L = (v: number): number => v / PX;
const worldGain = (radius: number, d: number): number => mixWorldGain(L(radius), L(d));
const panFor = (dx: number): number => mixPanFor(L(dx));

/** GameScene 里没有公开、但只读就够用的字段 */
interface SceneInternals {
  catching: boolean;
  shutterFlash: number;
  channel: { t: number; total: number } | null;
  hold: { id: string; t: number; need: number } | null;
  projectiles: { x: number; y: number; vx: number; vy: number; layer: LayerId }[];
}

/** 只读窥探模态框的私有字段（ui/modals.ts 不归音效会话，不改它） */
interface ModalPeek {
  sel?: number; shown?: number; full?: string; phase?: string;
  view?: { node?: { speaker?: string } };
  result?: { result: string } | null;
  hk?: { animTime?: number };
  items?: { disabled?: boolean }[];
  shownChoices?: unknown[];
}

interface MonsterTrack { state: string; x: number; y: number; still: number }

export class GameAudio {
  readonly eng: AudioEngine = getEngine();
  readonly music: MusicPlayer;
  readonly amb: AmbiencePlayer;
  private grid: SurfaceGrid | null = null;
  private gridMap = '';
  private hums = new Map<string, HumLoop>();
  private focusLoop: ToneLoop | null = null;
  private litLoop: ToneLoop | null = null;
  private burnLoop: ToneLoop | null = null;
  private bikeLoop: ToneLoop | null = null;
  private mon = new Map<string, MonsterTrack>();
  private lastT = 0;
  private stepT = 0;
  private runT = 0;
  private breathRunT = 0;
  private hbT = 0;
  private brT = 0;
  private radioUntil = 0;
  private radioCrackles: number[] = [];
  private projSeen = new Map<object, { x: number; y: number; layer: LayerId }>();
  private doorState = new Map<string, unknown>();
  private burnState = new Map<string, unknown>();
  private prev = {
    activeId: '', flash: false, swapping: 0, hidden: false, hideSpot: null as string | null, crossing: false, catching: false,
    checkpoint: null as unknown, muted: false, cameraUp: false, shutter: 0, channel: false, holdT: 0, holdNeed: 0, holdId: '',
    modalTop: null as unknown, modalN: 0, sel: -1, shown: 0, phase: '', layer: '' as string, mapId: '',
  };
  private onKey = (e: KeyboardEvent) => this.key(e);

  constructor(private s: GameScene) {
    const eng = this.eng;
    if (!eng.has('ui_move')) { eng.register(SOUND_BANK); eng.installUnlock(); }
    this.music = new MusicPlayer(eng);
    this.amb = new AmbiencePlayer(eng);
    // 1) 声波 → 声音
    const field = s.noise;
    const orig = field.emit.bind(field);
    field.emit = (x, y, layer, max, source = '', lure = false) => {
      const r = orig(x, y, layer, max, source, lure);
      try { this.onNoise(x, y, layer, max, source, lure); } catch (e) { console.warn('[audio] onNoise', e); }
      return r;
    };
    // 2) 每帧轮询
    s.events.on(Phaser.Scenes.Events.POST_UPDATE, this.tick, this);
    s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    window.addEventListener('keydown', this.onKey, { capture: true });
    (window as unknown as { __audio: unknown }).__audio = { engine: eng, counters: eng.counters, log: eng.log, game: this };
  }

  private get si(): SceneInternals { return this.s as unknown as SceneInternals; }

  // ═════════════ 对外接口（GameScene 的单行调用） ═════════════

  /** 播一个音效（不带位置，例如 UI 或当前角色身上的声音） */
  play(id: string, o: PlayOpts = {}): void { this.eng.play(id, o); }

  /** 对讲机来电（audio.md §6）：静噪开启 → 底噪/乱码爆裂 → 静噪关闭。channel = normal / whisper / echo */
  radio(channel: string | undefined, sec: number, garbled = false): void {
    const g = dbToGain(-6);
    const now = performance.now() / 1000;
    this.radioUntil = now + sec;
    if (channel === 'echo') { this.eng.play('radio_echo', { bus: 'voice', gain: g, arg: Math.min(4, Math.max(2, sec)) }); return; }
    if (channel !== 'whisper') {
      this.eng.play('radio_open', { bus: 'voice', gain: g });
      this.radioCrackles = [];
      if (garbled) for (let t = 0.3; t < sec - 0.2; t += 0.25 + Math.random() * 0.5) this.radioCrackles.push(now + t);
      this.radioCrackles.push(-(now + sec)); // 负数 = 静噪关闭
    } else this.eng.play('radio_crackle', { bus: 'voice', gain: g * 0.4 });
  }

  // ═════════════ 声波 → 声音 ═════════════

  private onNoise(x: number, y: number, layer: LayerId, max: number, source: string, lure: boolean): void {
    const a = this.s.members.length ? this.s.active : null;
    if (!a || a.layer !== layer) return; // 只播听者所在层的
    if (source.startsWith('step_')) { if (source === `step_${a.id}`) this.playStep(true); return; } // 跟随者的脚步不播（audio.md §2）
    const w = this.s.world;
    const o = w?.obj(source);
    const hint: { objId?: string; objType?: string; monsterHit?: boolean } = { objId: o?.def.id, objType: o?.def.type };
    if (source === 'pebble') {
      hint.monsterHit = this.s.monsters.some((m) => Math.hypot(m.x - x, m.y - y) < px(2));
      const t = w && [...w.objects.values()].find((ob) => ob.def.type === 'noise_target' && Math.hypot(ob.def.x - x, ob.def.y - y) < px(4));
      if (t) { hint.objId = t.def.id; hint.objType = 'noise_target'; }
    }
    const cue = cueForNoise(source, L(max), lure, hint);
    if (!cue) return;
    this.at(cue, x, y, max);
    const tail = lowTailFor(L(max), L(TU.noise.ring_speed));
    if (tail) this.at('low_tail', x, y, max, { gainMul: dbToGain(-12), arg: tail });
  }

  /** 在世界坐标处播放（按声波半径算档、衰减、声像） */
  private at(id: string, x: number, y: number, radius: number, o: { gainMul?: number; arg?: number } = {}): void {
    const a = this.s.active;
    const g = worldGain(radius, Math.hypot(x - a.x, y - a.y)) * (o.gainMul ?? 1);
    if (g <= 0) return;
    this.eng.play(id, { gain: g, pan: panFor(x - a.x), arg: o.arg, low: L(radius) <= 16 });
  }

  // ═════════════ 每帧 ═════════════

  /** POST_UPDATE：delta 用游戏帧的（和 GameScene 一样封顶 50 ms），脚步节拍跟着游戏时间走 */
  private tick(_time?: number, delta?: number): void {
    const now = performance.now() / 1000;
    const dt = typeof delta === 'number' ? Math.min(delta, 50) / 1000 * (this.s.timeScale ?? 1) : Math.min(0.1, this.lastT ? now - this.lastT : 0);
    this.lastT = now;
    const s = this.s;
    this.eng.rate = this.eng.rate || 1;
    this.ui();
    this.radioTick(now);
    const a = s.members.length ? s.active : null;
    const w = s.world;
    if (!a || !w) { this.updateMusic(null); this.stopWorldLoops(); return; }
    if (w.id !== this.gridMap) { this.grid = buildSurfaceGrid(w.parsed.raw, w.id, !!w.parsed.props.outdoor); this.gridMap = w.id; this.doorState.clear(); this.burnState.clear(); this.projSeen.clear(); this.mon.clear(); }
    const dark = a.layer === 'layer_dark';
    this.eng.dark = dark;
    const paused = s.modals.open || s.transitioning;

    // ── 穿越、被抓、检查点 ──
    const crossing = s.crossingNow;
    if (crossing && !this.prev.crossing) {
      this.eng.play(dark ? 'gate_to_real' : 'gate_to_dark', { dark: false, gain: dbToGain(-6), arg: TU.gate.cross_time });
      this.updateMusic(dark ? 'layer_real' : 'layer_dark');
    }
    if (!crossing && this.prev.crossing && !dark) this.eng.play('gate_land', { gain: worldGain(TU.gate.noise, 0) }); // 落在现实层（暗面落点由声波触发）
    this.prev.crossing = crossing;
    if (this.si.catching && !this.prev.catching) { this.eng.caughtFx(TU.catch.whiteout_time); this.eng.mark('caught_event'); }
    this.prev.catching = this.si.catching;
    if (s.checkpoint !== this.prev.checkpoint) { if (this.prev.checkpoint && s.checkpoint) this.eng.play('checkpoint', { bus: 'ui', gain: 0.6 }); this.prev.checkpoint = s.checkpoint; }
    if (s.radioMuted !== this.prev.muted) { this.eng.play(s.radioMuted ? 'radio_mute' : 'radio_unmute', { bus: 'voice', gain: 0.6 }); this.prev.muted = s.radioMuted; }
    if (a.layer !== this.prev.layer || w.id !== this.prev.mapId) { this.prev.layer = a.layer; this.prev.mapId = w.id; }
    if (!crossing) this.updateMusic(a.layer);
    this.amb.tick(paused ? 0 : dt);

    // ── 当前角色 ──
    if (a.id !== this.prev.activeId) { this.prev.activeId = a.id; this.prev.flash = a.flashlightOn; this.prev.hidden = a.hidden; this.prev.hideSpot = a.hide_spot_id; this.prev.swapping = a.swapping; }
    if (a.flashlightOn !== this.prev.flash) { this.eng.play(a.flashlightOn ? 'flashlight_on' : 'flashlight_off', { gain: dbToGain(-8) }); this.prev.flash = a.flashlightOn; }
    if (a.swapping > 0 && this.prev.swapping <= 0) this.eng.play('battery_swap', { gain: worldGain(TU.noise.battery_swap, 0) });
    this.prev.swapping = a.swapping;
    if (a.hidden !== this.prev.hidden) {
      const spot = a.hidden ? a.hide_spot_id : this.prev.hideSpot;
      this.eng.play(`hide_${hideKind(spot ?? undefined)}`, { gain: worldGain(TU.noise.hide, 0) });
      this.prev.hidden = a.hidden; this.prev.hideSpot = a.hide_spot_id;
    }
    const focusing = !paused && a.flashlightOn && a.focus && a.battery > 0;
    this.focusLoop = this.loop(this.focusLoop, focusing, () => new ToneLoop(this.eng, { type: 'square', f: 120, noiseF: 6500, noiseGain: 0.6, trem: 27 }), 'focus_loop');
    this.focusLoop?.setGain(0.07);
    this.footsteps(dt, paused);
    this.bike(paused);

    // ── 世界里的物件（门、开关、烧印）、能力 ──
    this.objects();
    this.abilities(now);
    this.projectiles();

    // ── 叠影 ──
    this.monsters(dt, dark && !crossing && !paused);
  }

  private loop<T extends { stop: (f?: number) => void }>(cur: T | null, want: boolean, make: () => T, mark: string): T | null {
    if (want && !cur && this.eng.ctx) { this.eng.mark(mark); return make(); }
    if (!want && cur) { cur.stop(0.15); return null; }
    return cur;
  }

  private stopWorldLoops(): void {
    this.hums.forEach((h) => h.stop()); this.hums.clear();
    this.focusLoop = this.loop(this.focusLoop, false, () => null as never, '');
    this.litLoop = this.loop(this.litLoop, false, () => null as never, '');
    this.burnLoop = this.loop(this.burnLoop, false, () => null as never, '');
    this.bikeLoop = this.loop(this.bikeLoop, false, () => null as never, '');
  }

  // ── 音乐与环境声 ──
  private updateMusic(layer: LayerId | null): void {
    const s = this.s, w = s.world, a = s.members.length ? s.active : null;
    const top = s.modals.top;
    const title = !!top?.el.classList.contains('title');
    const night = (s.todOverride ?? String(w?.parsed.props.time_of_day ?? '')) === 'night';
    const L = layer ?? a?.layer ?? 'layer_real';
    const chase = L === 'layer_dark' && s.monsters.some((m) => m.state === 'SCRIPTED_CHASE');
    this.music.set(musicFor({ hasWorld: !!w && !!a, title, layer: L, night, chase }));
    this.amb.set(title || !w ? 'none' : ambienceFor(w.id, L, !!w.parsed.props.outdoor, night));
    this.music.duck(top instanceof DialogueModal || performance.now() / 1000 < this.radioUntil);
  }

  // ── 脚步（audio.md §3、§4） ──
  private footsteps(dt: number, paused: boolean): void {
    const a = this.s.active;
    const walking = !paused && a.moving && !a.hidden && !a.onBike && a.swapping <= 0 && !this.s.crossingNow;
    if (!walking) { this.stepT = 0.05; this.runT = 0; return; }
    this.runT = a.running ? this.runT + dt : 0;
    this.stepT -= dt;
    if (this.stepT <= 0) this.playStep(false);
    // 跑久了带喘气
    if (this.runT > 1.5) { this.breathRunT -= dt; if (this.breathRunT <= 0) { this.eng.play('breath_run', { gain: dbToGain(-16), dark: false }); this.breathRunT = 1.6; } }
  }

  /** 播一步。forced = 由声波触发（暗面里每圈声波对应两步，借此对齐节拍） */
  private playStep(forced: boolean): void {
    const a = this.s.active;
    if (!this.grid || a.hidden || a.onBike) return;
    void forced;
    const surf = this.grid.at(a.x, a.y, a.layer);
    // 音色看材质；响度和游戏规则一致（吵地面只在暗面、按 noisy 图层判定）
    const noisy = a.layer === 'layer_dark' && !!this.s.world?.noisyAt(a.x, a.y);
    const N = TU.noise;
    const radius = a.running ? (noisy ? N.run_noisy : N.run.radius) : (noisy ? N.walk_noisy : N.walk.radius);
    this.eng.play(`${a.running ? 'run' : 'step'}_${surf}`, { gain: worldGain(radius, 0), pan: 0, rate: 0.96 + Math.random() * 0.08, low: !noisy && !a.running });
    this.stepT = a.running ? N.run.interval / 2 : N.walk.interval / 2;
  }

  private bike(paused: boolean): void {
    const a = this.s.active;
    const on = !paused && a.onBike && a.bikeSpeed > 4;
    this.bikeLoop = this.loop(this.bikeLoop, on, () => new ToneLoop(this.eng, { type: 'triangle', f: 55, noiseF: 3500, noiseGain: 0.5, trem: 8 }), 'bike_loop');
    if (this.bikeLoop) { const k = a.bikeSpeed / TU.move.bike_max; this.bikeLoop.setGain(0.04 + 0.08 * k); this.bikeLoop.freq(40 + 40 * k); }
  }

  // ── 门、开关、烧印 ──
  private objects(): void {
    const s = this.s, w = s.world!, a = s.active;
    for (const o of w.objects.values()) {
      const t = o.def.type;
      if (t === 'door' || t === 'switch') {
        const v = t === 'door' ? o.s.open : o.s.on;
        const had = this.doorState.has(o.def.id);
        const pv = this.doorState.get(o.def.id);
        this.doorState.set(o.def.id, v);
        if (!had || pv === v) continue;
        // 现实层的门"自己开了"、暗面里推开门：两边都播（audio.md §3）
        if (!w.existsIn(o, a.layer) && !w.existsIn(o, 'layer_dark')) continue;
        const id = doorCue(t, o.def.id);
        this.at(id, o.def.x, o.def.y, TU.noise.door);
      } else if (t === 'burn_spot') {
        const had = this.burnState.has(o.def.id), pv = this.burnState.get(o.def.id);
        this.burnState.set(o.def.id, o.s.burned);
        if (had && pv !== o.s.burned && o.s.burned) this.eng.play(o.s.burned === o.def.props.correct_symbol ? 'burn_good' : 'burn_bad', { gain: 0.8, dark: false });
      }
    }
    let burn = 0;
    for (const v of s.burnProgress.values()) burn = Math.max(burn, v);
    const k = Math.min(1, burn / TU.burn.time);
    this.burnLoop = this.loop(this.burnLoop, burn > 0 && !s.modals.open, () => new ToneLoop(this.eng, { type: 'sawtooth', f: 80, noiseF: 4000, noiseGain: 0.2, trem: 6 }), 'burn_loop');
    if (this.burnLoop) { this.burnLoop.freq(70 + 150 * k); this.burnLoop.setGain(0.03 + 0.1 * k); }
  }

  // ── 琼：调频扫描、修理；拍照 ──
  private abilities(now: number): void {
    const si = this.si, s = this.s;
    const ch = !!si.channel;
    if (ch && !this.prev.channel) this.eng.play('tune_sweep', { gain: worldGain(TU.noise.tune_scan, 0) });
    this.prev.channel = ch;
    const h = si.hold;
    if (h) {
      if (h.id !== this.prev.holdId) { this.prev.holdId = h.id; this.prev.holdT = -1; }
      if (Math.floor(h.t) !== Math.floor(this.prev.holdT)) this.eng.play('repair_tick', { gain: worldGain(TU.noise.repair_per_sec, 0) });
      this.prev.holdT = h.t; this.prev.holdNeed = h.need;
    } else if (this.prev.holdId) {
      if (this.prev.holdT >= this.prev.holdNeed - 0.1) this.eng.play('repair_done', { gain: 0.5 });
      this.prev.holdId = ''; this.prev.holdT = 0;
    }
    if (s.cameraUp && !this.prev.cameraUp) this.eng.play('camera_raise', { bus: 'ui', gain: 0.7 });
    this.prev.cameraUp = s.cameraUp;
    if (si.shutterFlash > this.prev.shutter + 0.01) this.eng.play('shutter', { bus: 'ui', gain: 0.8 });
    this.prev.shutter = si.shutterFlash;
    void now;
  }

  // ── 现实层的弹弓（暗面的由声波 emit 触发） ──
  private projectiles(): void {
    const s = this.s, w = s.world!, a = s.active;
    const list = this.si.projectiles ?? [];
    const alive = new Set<object>(list);
    for (const p of list) {
      if (!this.projSeen.has(p) && p.layer === 'layer_real' && a.layer === 'layer_real') this.at('sling_fire', p.x, p.y, TU.noise.pebble_fire);
      this.projSeen.set(p, { x: p.x, y: p.y, layer: p.layer });
    }
    for (const [p, last] of this.projSeen) {
      if (alive.has(p)) continue;
      this.projSeen.delete(p);
      if (last.layer !== 'layer_real' || a.layer !== 'layer_real') continue;
      const hit = [...w.objects.values()].find((o) => ['lamp', 'lamp_faulty', 'switch', 'noise_target'].includes(o.def.type) && w.existsIn(o, 'layer_real') && Math.hypot(o.def.x - last.x, o.def.y - last.y) <= px(12));
      if (hit?.def.type === 'noise_target') this.at(cueForNoise('pebble', 80, false, { objId: hit.def.id, objType: 'noise_target' })!, hit.def.x, hit.def.y, Number(hit.def.props.radius ?? TU.noise.pebble_target));
      else this.at('pebble_ground', last.x, last.y, TU.noise.pebble_wall);
    }
  }

  // ── 叠影（audio.md §3.1） ──
  private monsters(dt: number, active: boolean): void {
    const s = this.s, a = s.active, w = s.world!;
    if (!active) { this.hums.forEach((h) => h.stop()); this.hums.clear(); this.litLoop = this.loop(this.litLoop, false, () => null as never, ''); return; }
    const list = s.monsters.map((m) => ({ id: m.id, m, d: L(Math.hypot(m.x - a.x, m.y - a.y)), state: m.state })); // d 是旧像素（混音表单位）
    // 状态切换的一次性音效
    for (const it of list) {
      const tr = this.mon.get(it.id);
      const moved = tr ? Math.hypot(it.m.x - tr.x, it.m.y - tr.y) : 1;
      if (tr) {
        const cue = monsterCue(tr.state, it.state);
        if (cue) {
          const arg = cue === 'af_alert' ? Math.max(0.5, it.m.brain.focus || 1) : cue === 'af_stun' ? Number(it.m.brain.def.timers.stun ?? 3) : 0;
          const g = monsterGain(it.state, it.d);
          if (g > 0) this.eng.play(cue, { gain: g * dbToGain(-3), pan: panFor(it.m.x - a.x), arg });
        }
      }
      this.mon.set(it.id, { state: it.state, x: it.m.x, y: it.m.y, still: moved < 0.05 ? (tr?.still ?? 0) + dt : 0 });
    }
    // 低鸣：最近的 2 只
    const voiced = pickVoicedMonsters(list);
    const keep = new Set(voiced.map((v) => v.id));
    for (const [id, h] of this.hums) if (!keep.has(id)) { h.stop(); this.hums.delete(id); }
    for (const v of voiced) {
      let h = this.hums.get(v.id);
      if (!h) { const nh = makeHum(this.eng); if (!nh) continue; h = nh; this.hums.set(v.id, h); this.eng.mark('af_hum'); }
      const p = humParams(v.state, (this.mon.get(v.id)?.still ?? 0) > 0.4);
      h.set(monsterGain(v.state, v.d), panFor(v.m.x - a.x), p.pitch, p.scrape, p.wobble, this.eng.rate);
    }
    // 被聚光照着（还没僵直）：高频"滋——"随照射进度升高
    const lit = list.filter((it) => it.m.brain.stunAccum > 0 && it.state !== 'STUNNED').sort((x, y) => x.d - y.d)[0];
    this.litLoop = this.loop(this.litLoop, !!lit, () => new ToneLoop(this.eng, { type: 'sine', f: 1500, noiseF: 7000, noiseGain: 0.15, dark: true }), 'af_lit');
    if (this.litLoop && lit) { const k = Math.min(1, lit.m.brain.stunAccum / (lit.m.brain.def.light.focus_stun_time || 1)); this.litLoop.freq(1500 + 3500 * k); this.litLoop.setGain(0.03 + 0.06 * k, panFor(lit.m.x - a.x)); }
    // 贴近层：心跳、呼吸（只看最近的那只，不在安全区）
    const near = list.filter((it) => !it.m.harmless).sort((x, y) => x.d - y.d)[0];
    const safe = w.isSafe('layer_dark', a.x, a.y);
    const hb = near && !safe ? heartbeat(near.d) : null;
    if (hb) { this.hbT -= dt; if (this.hbT <= 0) { this.eng.play('heartbeat', { gain: hb.gain * 0.5, dark: false }); this.hbT = hb.interval; } } else this.hbT = 0;
    const bg = near && !safe ? breathGain(near.d, a.hidden) : 0;
    if (bg > 0) { this.brT -= dt; if (this.brT <= 0) { this.eng.play('breath', { gain: bg * 0.35, dark: false }); this.brT = 2.4; } } else this.brT = 0;
  }

  // ── 对讲机底噪、乱码爆裂 ──
  private radioTick(now: number): void {
    if (!this.radioCrackles.length) return;
    const g = dbToGain(-6);
    while (this.radioCrackles.length && Math.abs(this.radioCrackles[0]) <= now) {
      const v = this.radioCrackles.shift()!;
      this.eng.play(v < 0 ? 'radio_close' : 'radio_crackle', { bus: 'voice', gain: v < 0 ? g : g * 0.7 });
    }
  }

  // ── UI：菜单移动、确认、取消、置灰；对白打字；d20 ──
  private ui(): void {
    const st = this.s.modals;
    const raw = st.top;
    const isDlg = raw instanceof DialogueModal, isChk = raw instanceof CheckModal;
    const top = raw as unknown as ModalPeek | undefined;
    const n = st.stack.length;
    if (raw !== this.prev.modalTop) {
      this.prev.modalTop = raw; this.prev.modalN = n;
      this.prev.sel = typeof top?.sel === 'number' ? top.sel : -1;
      this.prev.shown = 0; this.prev.phase = top?.phase ?? '';
      return;
    }
    if (!top) return;
    if (typeof top.sel === 'number' && top.sel !== this.prev.sel) { if (this.prev.sel >= 0) this.eng.play('ui_move', { bus: 'ui' }); this.prev.sel = top.sel; }
    if (isDlg) {
      const shown = top.shown ?? 0;
      if (shown >= this.prev.shown + 2 || (shown > this.prev.shown && shown >= (top.full?.length ?? 0))) {
        this.eng.play('ui_type', { bus: 'ui', gain: 0.7, arg: typeVoicePitch(top.view?.node?.speaker ?? 'narrator'), low: true });
        this.prev.shown = shown;
      } else if (shown < this.prev.shown) this.prev.shown = shown;
    }
    if (isChk && top.phase !== this.prev.phase) {
      if (top.phase === 'roll') this.eng.play('d20_roll', { bus: 'ui', arg: top.hk?.animTime ?? 1.2 });
      if (top.phase === 'result') this.eng.play(top.result && top.result.result !== 'fail' ? 'd20_success' : 'd20_fail', { bus: 'ui' });
      this.prev.phase = top.phase ?? '';
    }
  }

  /** 菜单按键音 + 声音设置的快捷键（Ctrl+M 静音，- / = 调总音量；M 是地图：GDD §11 #48） */
  private key(e: KeyboardEvent): void {
    if (e.repeat) return;
    const st = this.s.modals;
    const k = e.key;
    if (st.open) {
      const top = st.top as unknown as ModalPeek;
      if (k === 'e' || k === 'E' || k === ' ' || k === 'Enter') {
        if (st.top instanceof ListMenu) this.eng.play(top.items?.[top.sel ?? 0]?.disabled ? 'ui_disabled' : 'ui_confirm', { bus: 'ui' });
        else if (st.top instanceof DialogueModal && (top.shownChoices?.length ?? 0) > 0) this.eng.play('ui_confirm', { bus: 'ui' });
      } else if (k === 'Escape' || k === 'Backspace') this.eng.play('ui_cancel', { bus: 'ui' });
    }
    if ((k === 'm' || k === 'M') && e.ctrlKey) { e.preventDefault(); this.eng.set({ muted: !this.eng.settings.muted }); this.s.hud?.toast(this.eng.settings.muted ? '🔇 声音关闭（Ctrl+M）' : '🔊 声音打开（Ctrl+M）'); }
    if (k === '-' || k === '=' || k === '+') {
      this.eng.set({ master: Math.round((this.eng.settings.master + (k === '-' ? -0.1 : 0.1)) * 10) / 10, muted: false });
      this.s.hud?.toast(`🔊 总音量 ${Math.round(this.eng.settings.master * 100)}%`);
      this.eng.play('ui_move', { bus: 'ui' });
    }
  }

  destroy(): void {
    this.s.events.off(Phaser.Scenes.Events.POST_UPDATE, this.tick, this);
    window.removeEventListener('keydown', this.onKey, { capture: true });
    this.stopWorldLoops();
    this.music.set('none');
    this.amb.set('none');
  }
}
