// 预告片时间轴解释器（docs/marketing/trailer_design.md §11.4）。
// 按帧推进：每帧 GameScene.update 调 tick() → 本帧要发生的事件 → 演员 / 镜头 / 特效 / 界面更新 → GameScene.render 画出来。
// 不读实时时钟，不用 Phaser tween：所有补间都按帧号算，同一时间轴每次输出一致。
import Phaser from 'phaser';
import { DATA } from '../../data';
import type { GameScene } from '../../scenes/GameScene';
import type { Member } from '../../game/member';
import { Monster } from '../../game/monster';
import { LayerTransition } from '../../game/layer_fx';
import type { LightShape } from '../../game/lighting';
import { HALF_TILE, TILE, ZOOM, texScale } from '../../core/units';
import type { LayerId } from '../../types/data';
import { Overlay, TrailerFX, parseColor } from './fx';
import { TrailerUi } from './ui';
import { GameUi, SymbolMarks, TitleScene, WorldFx, tileWorld } from './extras';
import type { CueSheet, Ease, Ev, Facing, Layer, Shot, Timeline, TilePt } from './types';

const LAYER: Record<Layer, LayerId> = { real: 'layer_real', dark: 'layer_dark' };
const DIR_ANGLE: Record<Facing, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
/** 没有队员出场的镜头，用这个角色当"看不见的摄影师"（决定视图层），不显示 */
const VIEW_HOLDER = 'char_ezra';

export const tileToWorld = (p: TilePt): { x: number; y: number } => ({ x: p[0] * TILE + HALF_TILE, y: p[1] * TILE + HALF_TILE });

export function ease(e: Ease | undefined, p: number): number {
  const t = Math.max(0, Math.min(1, p));
  switch (e ?? 'inOut') {
    case 'linear': return t;
    case 'in': return t * t * t;
    case 'out': return 1 - (1 - t) ** 3;
    default: return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  }
}

/** 确定性的伪随机（按整数取值），抖动用 */
function hash1(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }

type ActorRec =
  | { kind: 'member'; id: string; m: Member }
  | { kind: 'monster'; id: string; mo: Monster; facing: Facing; anim: string | null; hold: boolean }
  | { kind: 'sprite'; id: string; sp: Phaser.GameObjects.Sprite; hold: boolean };

type Move = { id: string; pts: { x: number; y: number }[]; len: number; f0: number; n: number; anim?: string; ease?: Ease; face?: Facing };
type Tween = { f0: number; n: number; from: number; to: number; ease?: Ease };
type Flat = { frame: number; shot: number; ev: Ev };

function polyAt(pts: { x: number; y: number }[], len: number, d: number): { x: number; y: number; dx: number; dy: number } {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const sl = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + sl >= d || i === pts.length - 1) {
      const t = sl > 0 ? Math.min(1, (d - acc) / sl) : 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y };
    }
    acc += sl;
  }
  const p = pts[pts.length - 1];
  return { x: p.x, y: p.y, dx: 0, dy: 0 };
}
const polyLen = (pts: { x: number; y: number }[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);

export class TrailerDirector {
  readonly fps: number;
  readonly frames: number;
  readonly vertical: boolean;
  frame = 0;
  private flat: Flat[] = [];
  private cursor = 0;
  private shotFrames: number[];
  private shotIdx = -1;
  private actors = new Map<string, ActorRec>();
  private moves: Move[] = [];
  private fades = new Map<string, Tween>();
  private cam = { cx: 0, cy: 0, zoom: 1, zt: null as null | Tween, pan: null as null | { f0: number; n: number; from: { x: number; y: number }; to: { x: number; y: number }; ease?: Ease },
    follow: null as null | { target: string; lead: { x: number; y: number }; lerp: number }, shake: null as null | { f0: number; n: number; amp: number; freq: number } };
  private fx: TrailerFX | null = null;
  private neg: Tween | null = null;
  private fade = { level: 0, color: [0, 0, 0] as [number, number, number], tw: null as null | Tween };
  private flash: { f0: number; n: number; hold: number; color: [number, number, number] } | null = null;
  private cross: LayerTransition | null = null;
  private light = { blackout: false, darkness: null as number | null, ambient: true, tint: null as number | null };
  private lamps = new Map<string, { x: number; y: number; r: number; red?: boolean }>();
  private wfx: WorldFx;
  private syms: SymbolMarks;
  private glows = new Map<string, { im: Phaser.GameObjects.Image; tw: Tween | null; kill: boolean }>();
  private gameUi: GameUi;
  private title: TitleScene;
  private view: Layer = 'real';
  private overlay: Overlay;
  readonly ui: TrailerUi;
  /** 本帧要等的异步事（截图贴图、特写图加载），逐帧导出时等它们完成再截屏 */
  pending: Promise<unknown>[] = [];
  private grain0: number;
  private vig0: number;
  done = false;

  constructor(private s: GameScene, readonly tl: Timeline, seed: number) {
    this.fps = tl.fps ?? 30;
    this.frames = Math.round(tl.duration * this.fps);
    this.vertical = tl.canvas === 'vertical';
    const shots = [...tl.shots].sort((a, b) => a.at - b.at);
    this.tl = { ...tl, shots };
    this.shotFrames = shots.map((sh) => Math.round(sh.at * this.fps));
    shots.forEach((sh, i) => sh.events.forEach((ev) => this.flat.push({ frame: Math.round((sh.at + ev.t) * this.fps), shot: i, ev })));
    this.flat.sort((a, b) => a.frame - b.frame); // 稳定排序：同一帧按书写顺序
    this.overlay = new Overlay(s, seed);
    this.wfx = new WorldFx(s);
    this.syms = new SymbolMarks(s);
    this.gameUi = new GameUi(s, this.fps);
    this.title = new TitleScene(s, this.overlay.root);
    this.ui = new TrailerUi(this.vertical);
    this.grain0 = tl.grain ?? 0.07;
    this.vig0 = tl.vignette ?? 0.4;
    this.fx = TrailerFX.attach(s);
    if (!this.fx) console.warn('[trailer] 不是 WebGL 渲染：颗粒、负片、闪白不可用');
    this.resetFx();
  }

  /** trailer_cues.json：每个 cue 的帧号（不用渲染就能算出来） */
  cueSheet(): CueSheet {
    return {
      timeline: this.tl.id, fps: this.fps, frames: this.frames,
      cues: this.flat.filter((f) => f.ev.track === 'cue').map((f) => ({ name: (f.ev as { name: string }).name, shot: this.tl.shots[f.shot].id, frame: f.frame, sec: Math.round((f.frame / this.fps) * 1000) / 1000 })),
    };
  }

  get now(): number { return this.frame / this.fps; }

  // ═════════════════════════ 每帧 ═════════════════════════
  tick(deltaMs: number): void {
    if (this.done) return;
    const f = this.frame, dt = 1 / this.fps;
    let si = -1;
    for (let i = 0; i < this.shotFrames.length; i++) if (this.shotFrames[i] <= f) si = i;
    const fireUntil = (stop: (shot: number) => boolean) => {
      while (this.cursor < this.flat.length && this.flat[this.cursor].frame <= f && !stop(this.flat[this.cursor].shot)) {
        const it = this.flat[this.cursor++];
        try { this.fire(it.ev, it.frame); } catch (e) { console.error('[trailer] 事件出错', this.tl.shots[it.shot].id, it.ev, e); }
      }
    };
    if (si !== this.shotIdx && si >= 0) {
      // 上一镜头末尾的事件（如切黑）和新镜头开头取整到同一帧时，先执行它们再切镜头，免得漏进新镜头
      fireUntil((shot) => shot >= si);
      this.shotIdx = si;
      this.cutTo(this.tl.shots[si]);
    }
    fireUntil(() => false);
    this.updateActors(f);
    this.wfx.draw(f, (id) => this.headOf(id));
    this.syms.update(f, this.fps);
    for (const [id, g] of this.glows) {
      if (!g.tw) continue;
      const p = Math.min(1, (f - g.tw.f0 + 1) / g.tw.n);
      g.im.setAlpha(g.tw.from + (g.tw.to - g.tw.from) * p);
      if (p >= 1) { g.tw = null; if (g.kill) { g.im.destroy(); this.glows.delete(id); } }
    }
    this.gameUi.tick(f);
    this.updateCamera(f);
    this.updateFx(f, deltaMs);
    this.overlay.update(dt, this.s.cameras.main);
    this.ui.update(this.now);
    this.title.update(f, this.s.cameras.main.width, this.s.cameras.main.height);
    this.s.now += dt;
    this.frame++;
    if (this.frame >= this.frames) this.done = true;
  }

  /** 黑暗遮罩颜色（fx light tint） */
  tintHook = (): number | null => this.light.tint;

  /** 演员头顶和脚下（标记框用） */
  private headOf(id: string): { top: { x: number; y: number }; foot: { x: number; y: number } } | null {
    const a = this.actors.get(id);
    if (!a) return null;
    if (a.kind === 'monster') return { top: { x: a.mo.x, y: a.mo.topY }, foot: { x: a.mo.x, y: a.mo.y } };
    if (a.kind === 'member') return { top: { x: a.m.x, y: a.m.y - a.m.height }, foot: { x: a.m.x, y: a.m.y } };
    return { top: { x: a.sp.x, y: a.sp.y - a.sp.displayHeight }, foot: { x: a.sp.x, y: a.sp.y } };
  }

  /** GameScene.render 的光照钩子 */
  lightHook = (alpha: number, shapes: LightShape[], red: { x: number; y: number; r: number }[]): number => {
    if (this.light.blackout) { shapes.length = 0; red.length = 0; return 1; }
    if (!this.light.ambient) for (let i = shapes.length - 1; i >= 0; i--) if (shapes[i].kind === 'circle' && shapes[i].strength === 0.8) shapes.splice(i, 1);
    return this.light.darkness ?? alpha;
  };

  // ═════════════════════════ 切镜头 ═════════════════════════
  private cutTo(sh: Shot): void {
    const s = this.s;
    if (!sh.keep) {
      this.clearActors();
      this.ui.clear();
      this.wfx.reset();
      this.syms.reset();
      this.gameUi.stop();
      this.title.clear();
      this.s.modals.closeAll();
      this.lamps.clear();
      this.glows.forEach((g) => g.im.destroy()); this.glows.clear();
      this.overlay.reset();
      this.cam.zt = null; this.cam.pan = null; this.cam.follow = null; this.cam.shake = null;
      this.neg = null; this.flash = null; this.fade = { level: 0, color: [0, 0, 0], tw: null };
      this.cross?.cancel(); this.cross = null;
      this.light = { blackout: false, darkness: null, ambient: true, tint: null };
      this.resetFx();
      s.extraLights = [];
    }
    if (sh.layer) this.view = sh.layer;
    if (sh.map && (sh.map !== s.world?.id || !sh.keep)) this.loadMap(sh.map);
    s.todOverride = sh.tod ?? (sh.keep ? s.todOverride : null);
    this.syncRoster();
  }

  private loadMap(id: string): void {
    const s = this.s;
    if (!DATA.maps[id]) { console.error('[trailer] 没有地图', id); return; }
    s.loadMap(id, null, LAYER[this.view]);
    // 地图自带的叠影、看守不要（演员都由时间轴生成）
    s.monsters.forEach((m) => m.destroy());
    s.monsters = [];
    s.watchers = [];
    s.cameras.main.stopFollow();
  }

  private clearActors(): void {
    for (const a of this.actors.values()) {
      if (a.kind === 'monster') { a.mo.destroy(); this.s.monsters = this.s.monsters.filter((m) => m !== a.mo); }
      else if (a.kind === 'sprite') a.sp.destroy();
      else { a.m.animOverride = null; a.m.animHold = false; a.m.moving = false; a.m.running = false; a.m.onBike = false; a.m.flashlightOn = false; a.m.focus = false; a.m.hidden = false; }
    }
    this.actors.clear();
    this.moves = [];
    this.fades.clear();
  }

  /** 队伍 = 出场的队员；没有队员时放一个看不见的"摄影师"占着视图层 */
  private syncRoster(activeId?: string): void {
    const s = this.s;
    const ids = [...this.actors.values()].filter((a) => a.kind === 'member').map((a) => a.id);
    const roster = ids.length ? ids : [VIEW_HOLDER];
    const cur = s.members.map((m) => m.id).join(',');
    if (cur !== roster.join(',')) s.setRoster(roster, activeId ?? roster[0]);
    else if (activeId) s.activeIdx = Math.max(0, roster.indexOf(activeId));
    s.cameras.main.stopFollow();
    if (!ids.length) { const m = s.memberById(VIEW_HOLDER)!; m.hidden = true; m.flashlightOn = false; }
    // 视图层跟着当前角色：当前角色必须在视图层上
    const act = s.active;
    if (act.layer !== LAYER[this.view]) {
      const on = s.members.findIndex((m) => m.layer === LAYER[this.view]);
      if (on >= 0) s.activeIdx = on; else act.layer = LAYER[this.view];
    }
    s.members.forEach((m, i) => { m.mode = i === s.activeIdx ? 'active' : 'follow'; });
  }

  private setView(l: Layer): void {
    this.view = l;
    for (const a of this.actors.values()) if (a.kind === 'member') a.m.layer = LAYER[l];
    if (!this.actors.size || ![...this.actors.values()].some((a) => a.kind === 'member')) this.s.memberById(VIEW_HOLDER)!.layer = LAYER[l];
    this.syncRoster();
  }

  // ═════════════════════════ 事件 ═════════════════════════
  private fire(ev: Ev, f: number): void {
    const s = this.s, n = (sec: number) => Math.max(1, Math.round(sec * this.fps));
    switch (ev.track) {
      case 'cue': return;
      case 'actor': {
        if (ev.op === 'spawn') return this.spawn(ev);
        const a = this.actors.get(ev.id);
        if (!a) { console.warn('[trailer] 没有演员', ev.id); return; }
        if (ev.op === 'moveTo') {
          const from = this.actorPos(a);
          const pts = [from, ...ev.path.map(tileToWorld)];
          const len = polyLen(pts);
          const frames = ev.dur ? n(ev.dur) : Math.max(1, Math.round((len / ((ev.speed ?? 3) * TILE)) * this.fps));
          this.moves = this.moves.filter((m) => m.id !== ev.id);
          this.moves.push({ id: ev.id, pts, len, f0: f, n: frames, anim: ev.anim, ease: ev.ease ?? 'linear', face: ev.face });
        } else if (ev.op === 'face') this.face(a, ev.dir);
        else if (ev.op === 'play') {
          if (a.kind === 'member') { a.m.animOverride = ev.anim; a.m.animHold = !!ev.hold; a.m.sprite.anims.stop(); }
          else if (a.kind === 'monster') { a.anim = ev.anim; a.hold = !!ev.hold; a.mo.animOverride = this.monsterAnim(a, ev.anim); a.mo.body.anims.stop(); }
          else { a.hold = !!ev.hold; if (ev.anim && s.anims.exists(ev.anim)) a.sp.play(ev.anim); else a.sp.anims.stop(); }
        } else if (ev.op === 'hide') this.removeActor(a);
        else if (ev.op === 'fade') this.fades.set(ev.id, { f0: f, n: n(ev.dur), from: this.alphaOf(a), to: ev.to });
        return;
      }
      case 'camera': {
        const c = this.cam;
        if (ev.op === 'cut') { const p = tileToWorld(ev.at); c.cx = p.x; c.cy = p.y; c.zoom = ev.zoom; c.zt = null; c.pan = null; c.follow = null; }
        else if (ev.op === 'push' || ev.op === 'pull') {
          c.zt = { f0: f, n: n(ev.dur), from: c.zoom, to: ev.zoom, ease: ev.ease };
          if (ev.to) { c.pan = { f0: f, n: n(ev.dur), from: { x: c.cx, y: c.cy }, to: tileToWorld(ev.to), ease: ev.ease }; c.follow = null; }
        } else if (ev.op === 'pan') { c.pan = { f0: f, n: n(ev.dur), from: { x: c.cx, y: c.cy }, to: tileToWorld(ev.to), ease: ev.ease }; c.follow = null; }
        else if (ev.op === 'follow') {
          c.follow = { target: ev.target, lead: { x: (ev.lead?.[0] ?? 0) * TILE, y: (ev.lead?.[1] ?? 0) * TILE }, lerp: ev.lerp ?? 0.15 }; c.pan = null;
          const a = this.actors.get(ev.target);
          if (a && (ev.lerp ?? 0.15) >= 1) { const p = this.camTarget(a); c.cx = p.x + c.follow.lead.x; c.cy = p.y + c.follow.lead.y; }
        } else if (ev.op === 'shake') c.shake = { f0: f, n: n(ev.dur), amp: ev.amp ?? 1.5, freq: ev.freq ?? 18 };
        return;
      }
      case 'fx': {
        switch (ev.op) {
          case 'flash': this.flash = { f0: f, n: n(ev.dur), hold: Math.round((ev.hold ?? 0) * this.fps), color: parseColor(ev.color, [1, 1, 1]) }; return;
          case 'fade': this.fade.color = parseColor(ev.color, [0, 0, 0]); if (!ev.dur) { this.fade.level = ev.to; this.fade.tw = null; } else this.fade.tw = { f0: f, n: n(ev.dur), from: this.fade.level, to: ev.to, ease: 'linear' }; return;
          case 'negative': this.neg = { f0: f, n: n(ev.dur), from: ev.from, to: ev.to, ease: ev.ease ?? 'out' }; if (this.fx) this.fx.invert = ev.from; return;
          case 'cross': {
            if (!LayerTransition.supported(s)) { this.setView(ev.to); return; }
            this.cross?.cancel();
            this.cross = new LayerTransition(s, ev.to === 'dark', (ev.dur ?? 1.2) * 1000, () => this.setView(ev.to), () => { this.cross = null; });
            return;
          }
          case 'light': {
            if (ev.blackout !== undefined) this.light.blackout = ev.blackout;
            if (ev.darkness !== undefined) this.light.darkness = ev.darkness;
            if (ev.ambient !== undefined) this.light.ambient = ev.ambient;
            if (ev.tint !== undefined) this.light.tint = ev.tint ? parseInt(ev.tint.replace('#', ''), 16) : null;
            if (ev.id) {
              const a = this.actors.get(ev.id);
              if (a?.kind === 'member') {
                if (ev.on !== undefined) a.m.flashlightOn = ev.on;
                if (ev.focus !== undefined) a.m.focus = ev.focus;
                if (ev.dir !== undefined) a.m.dir = (ev.dir * Math.PI) / 180;
                a.m.battery = 100;
                if (ev.on) this.syncRoster(ev.id); // 手电只画当前角色的：打开谁的手电，谁就是当前角色
              }
            }
            return;
          }
          case 'fog': this.overlay.setFog(ev.density, ev.dur ?? 0, ev.speed, ev.color ? parseInt(ev.color.replace('#', ''), 16) : undefined, ev.depth); return;
          case 'rain': this.overlay.rates.rain = Math.round(ev.intensity * 240); this.overlay.prewarm('rain', s.cameras.main); return;
          case 'particles': { const was = this.overlay.rates[ev.kind]; this.overlay.rates[ev.kind] = ev.rate; if (!was && ev.rate) this.overlay.prewarm(ev.kind, s.cameras.main); return; }
          case 'snapshot': this.snapshot(ev.key); return;
          case 'object': {
            const o = s.world?.obj(ev.id);
            if (!o) { console.warn('[trailer] 地图里没有物件', ev.id); return; }
            o.s.state = ev.state;
            s.world!.refreshSprite(o, LAYER[this.view]); // 预告片模式不跑地图物件的每帧更新，状态变了要手动换图
            return;
          }
          case 'lamp': {
            if (ev.on === false) this.lamps.delete(ev.id);
            else if (ev.at) { const p = tileToWorld(ev.at); this.lamps.set(ev.id, { x: p.x, y: p.y, r: (ev.r ?? 3) * TILE, red: ev.red }); }
            s.extraLights = [...this.lamps.values()];
            return;
          }
          case 'glow': {
            const old = this.glows.get(ev.id);
            if (ev.on === false) { if (old) { old.tw = { f0: f, n: n(ev.dur ?? 0.3), from: old.im.alpha, to: 0 }; old.kill = true; } return; }
            old?.im.destroy();
            makeGlowTexture(s);
            const p = ev.at ? tileToWorld(ev.at) : { x: 0, y: 0 };
            const r = (ev.r ?? 6) * TILE;
            const im = s.add.image(p.x, p.y, 'trailer_glow').setDisplaySize(r * 2, r * 2).setBlendMode(Phaser.BlendModes.ADD)
              .setTint(ev.color ? parseInt(ev.color.replace('#', ''), 16) : 0xc8d4e0).setDepth(ev.depth ?? 10600);
            const a = ev.alpha ?? 0.8;
            im.setAlpha(ev.dur ? 0 : a);
            this.glows.set(ev.id, { im, tw: ev.dur ? { f0: f, n: n(ev.dur), from: 0, to: a } : null, kill: false });
            return;
          }
          case 'burn': this.syms.add(f, n(ev.dur), tileWorld(ev.at), ev.symbol, ev.style ?? 'burn', ev.hold !== false, ev.size ?? 1.2, ev.depth); return;
          case 'projectile': this.wfx.projectile(f, n(ev.dur), tileWorld(ev.from), tileWorld(ev.to), (ev.arc ?? 0.6) * TILE); return;
          case 'ring': this.wfx.ring(f, n(ev.dur), tileWorld(ev.at), ev.radius * TILE, !!ev.lure); return;
          case 'mark': this.wfx.mark(f, n(ev.dur), ev.target, (ev.path ?? []).map(tileWorld)); return;
          case 'grain': if (this.fx) this.fx.grain = ev.amount; return;
          case 'vignette': if (this.fx) this.fx.vignette = ev.amount; return;
        }
        return;
      }
      case 'ui': {
        const px = this.pxFn();
        switch (ev.op) {
          case 'card': this.ui.card(ev.text, this.now, ev.dur, px, { pos: ev.pos, size: ev.size, sub: ev.sub }); return;
          case 'dialogue': {
            // speaker 可以是角色 ID 或显示名
            const id = DATA.characters[ev.speaker] ? ev.speaker : Object.keys(DATA.characters).find((k) => DATA.characters[k].name === ev.speaker) ?? ev.speaker;
            const name = DATA.characters[id]?.name ?? DATA.speakers?.[id]?.name ?? ev.speaker;
            const key = ev.portrait === null ? null : ev.portrait ?? DATA.characters[id]?.portrait ?? DATA.speakers?.[id]?.portrait ?? null;
            const url = key ? texFrameUrl(s, key) : null;
            const cps = ev.cps ?? Math.max(4, ev.text.length / Math.max(0.3, ev.dur * 0.6));
            this.ui.dialogue(name, ev.text, url ? { url, color: '#333' } : null, this.now, ev.dur, cps, px);
            return;
          }
          case 'closeup': {
            const def = DATA.closeups[ev.id];
            if (!def) { console.warn('[trailer] 没有特写', ev.id); return; }
            this.pending.push(this.ui.closeup(def.image ?? null, def.title, this.now, ev.dur, px));
            return;
          }
          case 'viewfinder': this.overlay.viewfinder = { on: ev.on, t: 0 }; return;
          case 'title': {
            const cam = s.cameras.main;
            this.title.show(ev, f, n(ev.dur), cam.width, cam.height);
            const dev = ev.develop ?? 1.2;
            if (dev > 0 && this.fx) { this.neg = { f0: f, n: n(dev), from: 1, to: 0, ease: 'out' }; this.fx.invert = 1; }
            return;
          }
          default: this.gameUi.open(ev, f); return;
        }
      }
    }
  }

  // ═════════════════════════ 演员 ═════════════════════════
  private spawn(ev: Extract<Ev, { op: 'spawn' }>): void {
    const s = this.s;
    const old = this.actors.get(ev.id);
    if (old) this.removeActor(old);
    const p = tileToWorld(ev.at);
    const layer = LAYER[ev.layer ?? this.view];
    if (ev.char) {
      let m = s.memberById(ev.char);
      this.actors.set(ev.id, { kind: 'member', id: ev.char, m: m! });
      this.syncRoster();
      m = s.memberById(ev.char);
      if (!m) { this.actors.delete(ev.id); console.warn('[trailer] 没有角色', ev.char); return; }
      this.actors.set(ev.id, { kind: 'member', id: ev.char, m });
      m.layer = layer; m.x = p.x; m.y = p.y; m.hidden = false; m.onBike = false; m.moving = false; m.running = false;
      m.animOverride = ev.anim ?? null; m.animHold = false;
      m.sprite.setAlpha(ev.alpha ?? 1);
      this.face({ kind: 'member', id: ev.char, m }, ev.face ?? 'down');
      this.syncRoster();
    } else if (ev.monster) {
      const def = DATA.monsters[ev.monster];
      if (!def) { console.warn('[trailer] 没有怪物定义', ev.monster); return; }
      const mo = new Monster(s, `trailer_${ev.id}`, def, p, [], 'PATROL');
      mo.harmless = true;
      s.monsters.push(mo);
      const rec: ActorRec = { kind: 'monster', id: ev.id, mo, facing: ev.face ?? 'down', anim: ev.anim ?? null, hold: false };
      this.actors.set(ev.id, rec);
      this.face(rec, rec.facing);
      mo.animOverride = this.monsterAnim(rec, rec.anim);
      if (ev.alpha !== undefined) mo.alphaOverride = ev.alpha;
    } else if (ev.tex) {
      const org = ev.origin ?? (s.registry.get('manifest') as { byKey: Map<string, { origin?: [number, number] }> } | null)?.byKey.get(ev.tex)?.origin ?? [0.5, 1];
      const sp = s.add.sprite(p.x, p.y, s.textures.exists(ev.tex) ? ev.tex : '__MISSING', ev.frame).setOrigin(org[0], org[1]);
      sp.setScale((ev.scale ?? 1) * texScale(ev.tex)).setAlpha(ev.alpha ?? 1).setDepth(ev.depth ?? p.y);
      if (ev.anim && s.anims.exists(ev.anim)) sp.play(ev.anim);
      if (ev.tint) sp.setTintFill(parseInt(ev.tint.replace('#', ''), 16));
      if (ev.blur && sp.preFX) { sp.preFX.setPadding(Math.ceil(ev.blur * 8)); sp.preFX.addBlur(2, ev.blur, ev.blur, 1, 0xffffff, 8); }
      this.actors.set(ev.id, { kind: 'sprite', id: ev.id, sp, hold: false });
    }
  }

  private removeActor(a: ActorRec): void {
    for (const [k, v] of this.actors) if (v === a) this.actors.delete(k);
    this.moves = this.moves.filter((m) => this.actors.has(m.id));
    if (a.kind === 'monster') { a.mo.destroy(); this.s.monsters = this.s.monsters.filter((m) => m !== a.mo); }
    else if (a.kind === 'sprite') a.sp.destroy();
    else { a.m.hidden = true; a.m.flashlightOn = false; this.syncRoster(); }
  }

  private actorPos(a: ActorRec): { x: number; y: number } {
    if (a.kind === 'member') return { x: a.m.x, y: a.m.y };
    if (a.kind === 'monster') return { x: a.mo.brain.x, y: a.mo.brain.y };
    return { x: a.sp.x, y: a.sp.y };
  }

  /** 镜头对准演员身体中部 */
  private camTarget(a: ActorRec): { x: number; y: number } {
    if (a.kind === 'member') return { x: a.m.x, y: a.m.y - a.m.height / 2 };
    if (a.kind === 'monster') return { x: a.mo.x, y: a.mo.midY };
    return { x: a.sp.x, y: a.sp.y - a.sp.displayHeight / 2 };
  }

  private alphaOf(a: ActorRec): number {
    if (a.kind === 'member') return a.m.sprite.alpha;
    if (a.kind === 'monster') return a.mo.alphaOverride ?? 0.85;
    return a.sp.alpha;
  }

  private face(a: ActorRec, dir: Facing): void {
    if (a.kind === 'member') { a.m.facing = dir; a.m.dir = DIR_ANGLE[dir]; }
    else if (a.kind === 'monster') { a.facing = dir; a.mo.brain.facing = dir === 'left' ? -1 : 1; a.mo.animOverride = this.monsterAnim(a, a.anim); }
    else a.sp.setFlipX(dir === 'left');
  }

  /** 叠影动画名：写全名（focus_down）就用全名；只写动作（chase）就接当前朝向 */
  private monsterAnim(a: Extract<ActorRec, { kind: 'monster' }>, anim: string | null): string {
    const name = anim ?? 'wander';
    return /_(down|up|left|right)$/.test(name) ? name : `${name}_${a.facing}`;
  }

  private updateActors(f: number): void {
    // 移动
    const left: Move[] = [];
    for (const mv of this.moves) {
      const a = this.actors.get(mv.id);
      if (!a) continue;
      const p = (f - mv.f0 + 1) / mv.n;
      const q = polyAt(mv.pts, mv.len, mv.len * ease(mv.ease, p));
      const fin = p >= 1;
      const dir: Facing | null = q.dx || q.dy ? (Math.abs(q.dx) > Math.abs(q.dy) ? (q.dx > 0 ? 'right' : 'left') : q.dy > 0 ? 'down' : 'up') : null;
      if (a.kind === 'member') {
        const m = a.m;
        m.x = q.x; m.y = q.y;
        if (dir) { m.facing = dir; m.dir = Math.atan2(q.dy, q.dx); }
        const anim = mv.anim ?? 'walk';
        m.moving = !fin; m.running = anim === 'run'; m.onBike = anim === 'ride';
        m.animOverride = anim === 'walk' || anim === 'run' || anim === 'ride' ? null : fin && anim === 'sneak' ? null : anim;
        if (fin && mv.face) this.face(a, mv.face);
      } else if (a.kind === 'monster') {
        a.mo.brain.x = q.x; a.mo.brain.y = q.y;
        if (dir && dir !== a.facing) this.face(a, dir);
        if (mv.anim) a.anim = mv.anim;
        a.mo.animOverride = this.monsterAnim(a, fin && !mv.anim ? a.anim : (mv.anim ?? 'wander'));
        if (fin && mv.face) this.face(a, mv.face);
      } else {
        a.sp.setPosition(q.x, q.y).setDepth(q.y);
      }
      if (!fin) left.push(mv);
    }
    this.moves = left;
    // 淡入淡出
    for (const [id, tw] of this.fades) {
      const a = this.actors.get(id);
      if (!a) { this.fades.delete(id); continue; }
      const p = Math.min(1, (f - tw.f0 + 1) / tw.n);
      const v = tw.from + (tw.to - tw.from) * p;
      if (a.kind === 'member') a.m.sprite.setAlpha(v);
      else if (a.kind === 'monster') a.mo.alphaOverride = v;
      else a.sp.setAlpha(v);
      if (p >= 1) this.fades.delete(id);
    }
    // 停在最后一帧
    for (const a of this.actors.values()) {
      const sp = a.kind === 'monster' ? (a.hold ? a.mo.body : null) : a.kind === 'sprite' ? (a.hold ? a.sp : null) : null;
      if (sp && sp.anims.isPlaying && sp.anims.currentFrame?.isLast) sp.anims.pause();
    }
  }

  // ═════════════════════════ 镜头 ═════════════════════════
  private updateCamera(f: number): void {
    const c = this.cam, cam = this.s.cameras.main;
    if (c.zt) { const p = (f - c.zt.f0 + 1) / c.zt.n; c.zoom = c.zt.from + (c.zt.to - c.zt.from) * ease(c.zt.ease, p); if (p >= 1) c.zt = null; }
    if (c.pan) { const p = (f - c.pan.f0 + 1) / c.pan.n; const e = ease(c.pan.ease, p); c.cx = c.pan.from.x + (c.pan.to.x - c.pan.from.x) * e; c.cy = c.pan.from.y + (c.pan.to.y - c.pan.from.y) * e; if (p >= 1) c.pan = null; }
    if (c.follow) {
      const a = this.actors.get(c.follow.target);
      if (a) { const p = this.camTarget(a); c.cx += (p.x + c.follow.lead.x - c.cx) * c.follow.lerp; c.cy += (p.y + c.follow.lead.y - c.cy) * c.follow.lerp; }
    }
    let ox = 0, oy = 0;
    if (c.shake) {
      const k = f - c.shake.f0;
      if (k >= c.shake.n) c.shake = null;
      else {
        const env = 1 - k / c.shake.n * 0.3;
        const ph = (k / this.fps) * c.shake.freq;
        ox = (Math.sin(ph * 6.283) * 0.6 + hash1(k) * 0.4) * c.shake.amp * env;
        oy = (Math.cos(ph * 5.1) * 0.6 + hash1(k + 999) * 0.4) * c.shake.amp * env;
      }
    }
    cam.stopFollow();
    cam.setZoom(ZOOM * c.zoom);
    cam.centerOn(c.cx + ox, c.cy + oy);
  }

  // ═════════════════════════ 特效 ═════════════════════════
  private resetFx(): void {
    if (!this.fx) return;
    Object.assign(this.fx, { invert: 0, burn: 0, slip: 0, grain: this.grain0, vignette: this.vig0 });
  }

  private updateFx(f: number, deltaMs: number): void {
    this.cross?.update(1000 / this.fps || deltaMs);
    const fx = this.fx;
    if (!fx) return;
    fx.frame = f;
    if (this.neg) { const p = (f - this.neg.f0 + 1) / this.neg.n; fx.invert = this.neg.from + (this.neg.to - this.neg.from) * ease(this.neg.ease, p); if (p >= 1) this.neg = null; }
    if (this.fade.tw) { const t = this.fade.tw, p = (f - t.f0 + 1) / t.n; this.fade.level = t.from + (t.to - t.from) * Math.min(1, p); if (p >= 1) this.fade.tw = null; }
    let burn = this.fade.level, col = this.fade.color;
    if (this.flash) {
      const k = f - this.flash.f0;
      const v = k < this.flash.hold ? 1 : 1 - (k - this.flash.hold) / this.flash.n;
      if (v <= 0) this.flash = null;
      else if (v >= burn) { burn = v; col = this.flash.color; }
    }
    fx.burn = burn; fx.burnColor = col;
  }

  private snapshot(key: string): void {
    const s = this.s;
    this.pending.push(new Promise<void>((resolve) => {
      s.game.renderer.snapshot((img) => {
        if (s.textures.exists(key)) s.textures.remove(key);
        if (img instanceof HTMLImageElement) s.textures.addImage(key, img);
        resolve();
      });
    }));
  }

  /** 画布像素 → 页面 CSS 像素 */
  private pxFn(): (n: number) => string {
    const stage = document.getElementById('stage')!;
    const k = stage.clientWidth / this.s.scale.width || 1;
    return (n: number) => `${(n * k).toFixed(2)}px`;
  }
}

/** 贴图第 0 帧 → data URL（DOM 对白框的头像用）；没有这张图返回 null */
const frameUrls = new Map<string, string | null>();
function texFrameUrl(s: Phaser.Scene, key: string): string | null {
  if (frameUrls.has(key)) return frameUrls.get(key)!;
  let url: string | null = null;
  if (s.textures.exists(key)) {
    try {
      const fr = s.textures.getFrame(key, 0) ?? s.textures.getFrame(key);
      const cv = document.createElement('canvas');
      cv.width = fr.cutWidth; cv.height = fr.cutHeight;
      cv.getContext('2d')!.drawImage(fr.source.image as CanvasImageSource, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
      url = cv.toDataURL();
    } catch (e) { console.warn('[trailer] 头像转换失败', key, e); }
  }
  frameUrls.set(key, url);
  return url;
}

/** 背光贴图：白色径向渐变（中心不透明，边缘透明） */
function makeGlowTexture(s: Phaser.Scene): void {
  if (s.textures.exists('trailer_glow')) return;
  const N = 256, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(0.7, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  s.textures.addCanvas('trailer_glow', cv);
}
