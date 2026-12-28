// 第二章一次性场景机关的运行时（ch2_mechanics §4.1–§4.5）：
// 【不要应答】call_zone 合唱、暗面电话亭来电、费恩搜查与握手 QTE、缩微胶片阅读器、追踪叠影 sprite、头痛画面表现。
// 状态机本身是 game/ch2/*.ts 的纯逻辑；这里只把它们接到场景（GameScene 通过 Ch2Host 把需要的东西给进来）。
import Phaser from 'phaser';
import { DATA } from '../data';
import type { GameState } from '../core/state';
import type { Effect, LayerId } from '../types/data';
import type { WorldMap, WObj } from '../game/world';
import type { MapObject } from '../world/tiled';
import type { Member } from '../game/member';
import type { ModalStack } from '../ui/modals';
import { TILE, px, texScale } from '../core/units';
import { CallZoneRun, callZoneAllowed, parseCallZone } from '../game/ch2/call_zone';
import { DarkBoothCall, FennSearch, type IncomingDef, type ScanPoint } from '../game/ch2/scenes';
import { strainLevel, type StrainTuning } from '../game/ch2/strain';
import { MicrofilmModal } from '../ui/microfilm';
import { ringBell, tone } from '../ui/dial';
import { effectsProp, type Ch2Tuning } from '../game/ch2/tuning';

export interface Ch2Host {
  readonly state: GameState;
  readonly world: WorldMap | null;
  readonly active: Member;
  readonly members: Member[];
  readonly viewLayer: LayerId;
  readonly cutscene: number;
  readonly modals: ModalStack;
  readonly peeking: boolean;
  memberById(id: string): Member | undefined;
  inRect(m: Member, t: { left: number; top: number; w: number; h: number }): boolean;
  radio(id: string): void;
  startDialogue(id: string, onEnd?: () => void): boolean;
  playDialogue(id: string): Promise<boolean>;
  say(text: string, speaker?: string): void;
  toast(text: string): void;
  emitNoise(x: number, y: number, layer: LayerId, r: number, src: string): void;
  leaveHide(m: Member): void;
  /** 剧本透支（合唱唱完：头痛设 100 后显式蹲下） */
  collapse(m: Member): void;
  interactPressed(): boolean;
  /** 现实层看守（费恩随行）：搜查期间关掉视野、直接摆到扫视位 */
  watcher(id: string): { enabled: boolean; pos: { x: number; y: number }; dir: number } | undefined;
  scene: Phaser.Scene;
}

/** 暗面电话亭来电（ch2_mechanics §9.3 phone_incoming.incoming_dark_booth；对象 ID 用关卡地图里的暗面电话亭） */
export const DARK_BOOTH: IncomingDef = {
  object: 'inspect_main_street_dark_booth', layer: 'dark', when_flag: 'flag_ch2_dark_shove_done', trigger_radius_tiles: 8,
  dialogue: 'dlg_ch2_booth_call', once: true, set_flags: ['flag_ch2_booth_call'], give: ['clue_dark_booth_call'],
};
/** 费恩搜查的 4 个扫视位 → 各自检查的躲藏点（关卡 map_backroom：search_node_1..4，aide_a 查 1、3，aide_b 查 2、4） */
export const FENN_POINTS: (ScanPoint & { aide: string })[] = [
  { id: 'search_node_1', spots: ['hide_spot_fenn_cabinet'], aide: 'npc_fenn_aide_a' },
  { id: 'search_node_2', spots: ['hide_spot_fenn_pool'], aide: 'npc_fenn_aide_b' },
  { id: 'search_node_3', spots: ['hide_spot_fenn_vent'], aide: 'npc_fenn_aide_a' },
  { id: 'search_node_4', spots: ['hide_spot_fenn_bar'], aide: 'npc_fenn_aide_b' },
];

/** check_fenn 选中出面的人（存档变量，剧情对白可按它分支） */
export const FENN_FACE_VAR = 'ch2_fenn_face';
/** Q-8：躲藏窗口结束时两个以上没躲（剧情定稿 ch2_q_rulings_text.md B.1） */
export const fennStandingToast = (names: string[]) => `${names.join('、')}还站在外面呢。只能留一个应付他，多出来的会被看见。`;
/** Q-8：选中的人走出来（剧情定稿 B.1；掷骰时弹，之后接该角色的应付台词） */
export const fennFaceToast = (name: string) => `${name}朝费恩走了过去。`;
/** Q-8：检定面板选人那一行的说明 */
/** 选人菜单底部小字：雷恩头痛 ≥ 80 才有（docs/story/ch2_q_rulings_text.md §3.1） */
export const FENN_STRAIN_NOTE = '雷恩的耳鸣还没停。不管谁去，都会难一点。';
export const FENN_FACE_PROMPT = '谁出去应付他？其他没躲的会被看见。';

/** 费恩搜查一开始的握手预告（L4）；暗语时那句"握住她的手！"照旧 */
export const FENN_HOLD_HINT = '提示：让菲利克斯待在雷恩附近——费恩一说暗语，就要握住她的手。';

const short = (c: string) => c.replace(/^char_/, '');

/**
 * 合唱唱完：雷恩一定透支倒地（用户裁决 2026-12-17 Q-3）。以前只有头痛刚好涨满 100 才倒——
 * 进桥时头痛低（比如刚喝过汽水），唱完还不到 100，就不蹲下、不播 dlg_ch2_bridge_collapse，追逐开场对不上。
 * 现在不管进桥时多少，唱完直接拉到上限再剧本透支。雷恩不在场返回 false；已经蹲着的不再蹲一次，但倒地对白照播。
 */
export function chorusFinishCollapse(wr: Member | undefined, max: number, collapse: (m: Member) => void): boolean {
  if (!wr || wr.layer !== 'layer_dark') return false;
  wr.strain = max;
  if (wr.collapse <= 0) collapse(wr);
  return true;
}

export class Ch2Live {
  // ── 合唱 ──
  zone: { run: CallZoneRun; t: MapObject } | null = null;
  // ── 暗面电话亭 ──
  booth: DarkBoothCall | null = null;
  private boothFrame = 0;
  // ── 费恩搜查 ──
  fenn: FennSearch | null = null;
  private wrenWalk: { from: { x: number; y: number }; to: { x: number; y: number }; t: number } | null = null;
  // ── 追踪叠影 / 头痛表现 ──
  private follower: Phaser.GameObjects.Sprite | null = null;
  private fx: Phaser.GameObjects.Graphics | null = null;
  private snowFlash = 0;
  private lastRank = 0;

  constructor(private h: Ch2Host, private T: Ch2Tuning, private ST: StrainTuning) {}

  /** 换图：一次性机关的运行状态清掉（合唱没唱完下次进区重新开始） */
  onMapLoad(): void {
    this.zone = null;
    this.fenn = null; this.wrenWalk = null; this.fennPick = null;
    this.booth = this.h.world?.obj(DARK_BOOTH.object) && !this.h.state.hasFlag('flag_ch2_booth_call') ? new DarkBoothCall(DARK_BOOTH, this.T.booth_dark) : null;
    this.follower?.destroy(); this.follower = null;
  }

  update(dt: number): void {
    this.updateZone(dt);
    this.updateBooth(dt);
    this.updateFenn(dt);
  }

  // ═══════════ 【不要应答】call_zone（§4.1） ═══════════
  private zoneTrigger(): MapObject | undefined {
    const w = this.h.world;
    return w && callZoneAllowed(w.id) ? w.parsed.triggers.find((t) => t.type === 'call_zone') : undefined;
  }
  private updateZone(dt: number): void {
    const st = this.h.state, a = this.h.active;
    if (!this.zone) {
      const t = this.zoneTrigger();
      if (!t || this.h.cutscene > 0 || st.hasFlag('flag_river_chorus_done') || st.hasFlag('flag_ch2_bridge_responded')) return;
      if (t.props.enabled_flag && !st.hasFlag(String(t.props.enabled_flag))) return;
      if (a.layer !== 'layer_dark' || !this.h.inRect(a, t)) return;
      this.zone = { run: new CallZoneRun(parseCallZone(t.id, t.props, this.T.call)), t };
      st.setFlag('flag_river_chorus_started');
      this.h.toast('📻 对讲机里……有人在叫名字。');
    }
    if (this.h.cutscene > 0) return;
    const { run, t } = this.zone;
    if (!run.active) return;
    // 合唱期间雷恩头痛持续上涨（strain.chorus_per_sec）
    const w = this.h.memberById('char_wren');
    if (w && w.layer === 'layer_dark') w.strain = Math.min(this.ST.max, w.strain + (this.ST.chorus_per_sec ?? 2.5) * dt);
    for (const ev of run.step(dt)) {
      if (ev.kind === 'call') {
        const rid = `radio_ch2_chorus_${short(ev.name)}`;
        if (DATA.radio[rid]) this.h.radio(rid); else this.h.toast(`📻 ……${DATA.characters[ev.name]?.name ?? ev.name}……`);
        if (ev.scripted === 'evt_wren_near_answer') this.h.startDialogue('dlg_ch2_bridge_wren_near_answer');
      } else if (ev.kind === 'finish') {
        st.setFlag('flag_river_chorus_done');
        st.applyEffects(effectsProp(t.props.on_finish) as Effect[]);
        const collapsed = chorusFinishCollapse(this.h.memberById('char_wren'), this.ST.max, (m) => this.h.collapse(m));
        void (async () => { if (collapsed) await this.h.playDialogue('dlg_ch2_bridge_collapse'); await this.h.playDialogue('dlg_ch2_bridge_chase_start'); })();
      }
    }
  }
  /** 合唱期间对讲机锁定（radio_lock） */
  get radioLocked(): boolean { return !!this.zone?.run.radioLocked; }
  /**
   * 一个动作是不是"应答"（counts_as_response：对话 / 互动 / 对讲机回复 / 对讲机指令）。是 → 触发应答后果，返回 true。
   * 动作照常执行（应答本身就是那个动作）。
   */
  respond(action: 'dialogue' | 'interact' | 'radio_reply' | 'radio_command', actor: Member = this.h.active): boolean {
    const z = this.zone;
    if (!z || !z.run.isResponse(action, actor.layer === 'layer_dark' && this.h.inRect(actor, z.t))) return false;
    z.run.respond();
    const st = this.h.state;
    st.setFlag('flag_river_chorus_done');
    st.incVar('var_bridge_responses');
    this.h.emitNoise(actor.x, actor.y, 'layer_dark', Number(z.t.props.response_noise ?? 96), 'chorus_response');
    st.applyEffects(effectsProp(z.t.props.on_response) as Effect[]);
    this.h.startDialogue('dlg_ch2_bridge_responded');
    return true;
  }

  // ═══════════ 暗面电话亭来电（§4.2） ═══════════
  private updateBooth(dt: number): void {
    const b = this.booth, w = this.h.world;
    if (!b || !w || b.done) return;
    const o = w.obj(DARK_BOOTH.object);
    if (!o) return;
    const a = this.h.active;
    const r = b.step(this.h.cutscene > 0 ? 0 : dt, {
      flagOk: this.h.state.hasFlag(DARK_BOOTH.when_flag!), inDark: a.layer === 'layer_dark',
      distTiles: Math.hypot(o.def.x - a.x, o.def.y - a.y) / TILE,
    });
    if (r.pulse) { this.h.emitNoise(o.def.x, o.def.y, 'layer_dark', b.noise, 'dark_booth'); if (this.h.viewLayer === 'layer_dark') ringBell(); }
    if (r.event === 'start') this.h.toast('☎ 暗面里，有一部电话在响。');
    if (b.ringing) {
      this.boothFrame += dt;
      const frame = Math.floor(this.boothFrame * 6) % 2 ? 'ring_a' : 'ring_b';
      if (o.s.state !== frame) w.setObj(o.def.id, { state: frame }, this.h.viewLayer);
    } else if (String(o.s.state ?? '').startsWith('ring')) w.setObj(o.def.id, { state: 'idle' }, this.h.viewLayer);
    if (r.event === 'missed') {
      // 三次没接：剧情补一条对讲机，主线信息（别回答）不丢
      this.finishBooth(o, false);
      this.h.toast('☎ 铃声停了。');
    }
  }
  /** 互动到暗面电话亭：在响就接；返回 true = 已处理 */
  tryAnswerBooth(o: WObj): boolean {
    const b = this.booth;
    if (!b || o.def.id !== DARK_BOOTH.object || !b.ringing) return false;
    if (!b.answer()) return false;
    this.finishBooth(o, true);
    return true;
  }
  private finishBooth(o: WObj, answered: boolean): void {
    const st = this.h.state;
    this.h.world?.setObj(o.def.id, { state: 'idle', done: true }, this.h.viewLayer);
    DARK_BOOTH.set_flags?.forEach((f) => st.setFlag(f));
    DARK_BOOTH.give?.forEach((g) => st.give(g));
    if (answered) this.h.startDialogue(DARK_BOOTH.dialogue!);
    else st.setVar('ch2_booth_missed', 1);
    this.booth = null;
  }

  // ═══════════ 费恩搜查 + 握手 QTE（§4.3，B 线） ═══════════
  /** 导演在第 7 段 B 线调用；调试：window.__game.ch2live.startFenn() */
  startFenn(): boolean {
    const w = this.h.world;
    if (!w || w.id !== 'map_backroom' || this.fenn) return false;
    this.fenn = new FennSearch(this.T.fenn_search, FENN_POINTS);
    // 随行不用视野判定，只做扫视（机制 §4.3.1）
    for (const p of FENN_POINTS) { const wt = this.h.watcher(p.aide); if (wt) wt.enabled = false; }
    this.h.state.setVar('var_ch2_fenn_exposed', 0);
    this.h.toast(`费恩在门口和古斯说话。${this.T.fenn_search.hide_window_s} 秒内躲好——至少留一个人出面。`);
    // L4（用户裁决 2026-12-12）：握手 QTE 只有 3 s，暗语时才提示来不及走过去——躲藏一开始就先提示
    this.h.toast(FENN_HOLD_HINT);
    return true;
  }
  private updateFenn(dt: number): void {
    const f = this.fenn, w = this.h.world;
    if (!f || !w || this.h.cutscene > 0) return;
    const occ: Record<string, string | null> = {};
    for (const p of FENN_POINTS) for (const sp of p.spots) occ[sp] = w.obj(sp)?.occupants[0] ?? null;
    const felix = this.h.memberById('char_felix'), wren = this.h.memberById('char_wren');
    const held = !!felix && !!wren && this.h.active === felix && this.h.interactPressed() && Math.hypot(felix.x - wren.x, felix.y - wren.y) <= px(24);
    const evs = f.step(dt, occ, held);
    if (!f.standingChecked) {
      const standing = this.h.members.filter((m) => !m.map && m.layer === 'layer_real' && !m.hidden).map((m) => m.id);
      // Q-8：只记名单，等搜查结束玩家选了出面的人再算暴露；两个以上没躲时提醒一句
      if (f.noteStanding(standing) && standing.length >= 2) this.h.toast(fennStandingToast(standing.map((id) => this.h.memberById(id)?.name ?? id)));
    }
    for (const ev of evs) {
      if (ev.kind === 'scan_start') {
        const p = FENN_POINTS.find((q) => q.id === ev.point)!;
        const aide = w.obj(p.aide), pt = w.parsed.paths[p.id]?.pts[0];
        const wt = this.h.watcher(p.aide), spot = w.obj(p.spots[0]);
        if (pt && wt) { wt.pos = { x: pt.x, y: pt.y }; if (spot) wt.dir = Math.atan2(spot.def.y - pt.y, spot.def.x - pt.x); }
        else if (aide && pt) { aide.pos = { x: pt.x, y: pt.y }; aide.sprite?.setPosition(pt.x, pt.y + px(8)); }
        const label = String(w.obj(p.spots[0])?.def.props.label ?? '');
        this.h.toast(`随行在查看${label}……`);
      } else if (ev.kind === 'exposed') {
        this.h.state.incVar('var_ch2_fenn_exposed');
        this.h.toast(`！${this.h.memberById(ev.who)?.name ?? ev.who}被看见了`);
      } else if (ev.kind === 'codeword') {
        // 用字幕不用对白框：对白框会暂停，握手 QTE 的 3 s 要实时走
        this.h.toast('费恩：“雷恩，请回到座位。”');
        if (wren) {
          if (wren.hidden) this.h.leaveHide(wren);
          const seat = w.obj('chair_backroom_seat');
          if (seat) { w.setObj(seat.def.id, { state: 'empty' }, this.h.viewLayer); this.wrenWalk = { from: { x: wren.x, y: wren.y }, to: { x: seat.def.x, y: seat.def.y }, t: 0 }; }
        }
        this.h.toast('菲利克斯：握住她的手！（走到雷恩身边按 E）');
      } else if (ev.kind === 'qte_result') {
        this.wrenWalk = null;
        if (ev.held) { this.h.state.setFlag('flag_ch2_wren_held_by_char_felix'); this.h.toast('菲利克斯握住了她的手。'); }
        else {
          this.h.state.setFlag('flag_wren_pulled_to_seat');
          const seat = w.obj('chair_backroom_seat');
          if (seat && wren) { wren.x = seat.def.x; wren.y = seat.def.y; w.setObj(seat.def.id, { state: 'occupied' }, this.h.viewLayer); }
        }
      } else if (ev.kind === 'end') {
        this.fenn = null;
        this.fennPick = f;
        const st = this.h.state;
        void (async () => {
          await this.h.playDialogue(st.hasFlag('flag_wren_pulled_to_seat') ? 'dlg_ch2_fenn_b_unheld' : 'dlg_ch2_fenn_b_held');
          await this.h.playDialogue('dlg_ch2_fenn_b_check');
        })();
      }
    }
    // 雷恩条件反射走向椅子（3 s）
    if (this.wrenWalk && wren) {
      const ww = this.wrenWalk;
      ww.t = Math.min(1, ww.t + dt / this.T.fenn_search.wren_walk_s);
      wren.x = ww.from.x + (ww.to.x - ww.from.x) * ww.t; wren.y = ww.from.y + (ww.to.y - ww.from.y) * ww.t;
      wren.setFacingFromVec(ww.to.x - ww.from.x, ww.to.y - ww.from.y); wren.moving = ww.t < 1;
    }
  }
  // ── check_fenn 选谁出面（用户裁决 2026-12-17 Q-8，机制 §5.2） ──
  /** 搜查结束、还没选出面的人：GameScene.openCheck 看到 check_fenn 时用它给每个候选算暴露 / 成功率 */
  fennPick: FennSearch | null = null;
  /** 如果 id 出面，暴露一共几个；不在选人阶段返回 null */
  fennExposedIf(id: string): number | null { return this.fennPick ? this.fennPick.exposedIf(id) : null; }
  /**
   * 玩家选定出面的人：他从躲藏点走出来（§4.3.2"选中谁谁就走出躲藏点，其余保持原状"），
   * 躲藏窗口结束时站着的其他人算暴露（var_ch2_fenn_exposed），记下 ch2_fenn_face。
   */
  fennFace(id: string): void {
    const f = this.fennPick;
    if (!f) return;
    this.fennPick = null;
    const st = this.h.state, m = this.h.memberById(id);
    if (m?.hidden) this.h.leaveHide(m);
    st.setVar(FENN_FACE_VAR, id);
    for (const ev of f.exposeStanding(id)) {
      if (ev.kind !== 'exposed') continue;
      st.incVar('var_ch2_fenn_exposed');
      this.h.toast(`！${this.h.memberById(ev.who)?.name ?? ev.who}被看见了`);
    }
    this.h.toast(fennFaceToast(m?.name ?? id));
  }

  /** Q-12（用户裁决 2026-12-19）：从搜查开始到 check_fenn 掷骰结算，雷恩头痛不自然回落（"耳鸣一直没停"） */
  get strainHold(): boolean { return !!(this.fenn || this.fennPick); }

  /** 搜查中：已暴露的人数（HUD 用） */
  get fennExposed(): number { return this.fenn?.exposedCount ?? 0; }

  // ═══════════ 缩微胶片（§4.5） ═══════════
  openMicrofilm(): void {
    const st = this.h.state;
    const reel = DATA.microfilm.reel_1982;
    if (!reel) { this.h.toast('（胶片卷不见了）'); return; }
    const pendingReact: string[] = [];
    const m = new MicrofilmModal(this.h.modals, reel, {
      hasClue: (c) => st.hasClue(c),
      onRead: (clue, frameId) => {
        st.giveClue(clue);
        this.h.toast('线索板上多了一张卡');
        const d = `dlg_ch2_microfilm_${frameId}`;
        if (DATA.dialogues[d]) pendingReact.push(d);
        if (reel.frames.every((f) => !f.clue || st.hasClue(f.clue))) st.setFlag('flag_library_microfilm_read');
      },
      onIdle: () => this.h.toast('琼（小声）：十月，1982。'),
      onClosed: () => { void (async () => { for (const d of pendingReact) await this.h.playDialogue(d); })(); },
    }, this.T.microfilm);
    this.h.modals.push(m);
  }

  // ═══════════ 追踪叠影 sprite（雷恩窥视时，§1.3） ═══════════
  renderFollower(): void {
    const h = this.h, w = h.world;
    const want = w && h.peeking && h.active.id === 'char_wren' && !h.state.hasFlag('flag_afterimage_follower_gone')
      ? [...w.objects.values()].find((o) => o.def.type === 'peek_ghost' && !(o.def.props.gone_flag && h.state.hasFlag(String(o.def.props.gone_flag))))
      : undefined;
    if (!want) { this.follower?.setVisible(false); return; }
    const key = 'spr_afterimage_follower';
    if (!this.follower) {
      if (!h.scene.textures.exists(key)) return;
      this.follower = h.scene.add.sprite(0, 0, key).setOrigin(0.5, 1).setScale(texScale(key)).setAlpha(0.75);
    }
    const f = h.memberById(String(want.def.props.follow ?? 'char_theo'));
    const x = f ? f.x - Math.cos(f.dir) * px(14) : want.def.x, y = f ? f.y - Math.sin(f.dir) * px(6) : want.def.y;
    const dir = f?.facing ?? 'down';
    const anim = `${key}_${f?.moving ? 'walk' : 'idle'}_${dir}`;
    this.follower.setVisible(true).setPosition(x, y + px(8)).setDepth(y + px(8) - 0.5);
    if (h.scene.anims.exists(anim) && this.follower.anims.currentAnim?.key !== anim) this.follower.play(anim, true);
  }

  // ═══════════ 头痛画面表现（§1.2：雪花 10% / 25%、重度抖动 1 px 8 Hz、透支闪满） ═══════════
  renderStrainFx(dt: number): void {
    const h = this.h, w = h.memberById('char_wren');
    const cam = h.scene.cameras.main;
    if (!this.fx) this.fx = h.scene.add.graphics().setScrollFactor(0).setDepth(29000); // 在暗面遮罩（10000）之上、屏幕 HUD（30000）之下
    const g = this.fx;
    g.clear();
    if (!w || !h.world || (h.active !== w && !h.peeking)) { cam.setFollowOffset(0, 0); return; }
    const lvl = strainLevel(w.strain, this.ST);
    // 耳鸣：头痛升一级时响一声（轻度低频、重度高频），只在操作雷恩时
    const rank = lvl === 'severe' ? 2 : lvl === 'mild' ? 1 : 0;
    if (rank > this.lastRank && h.active === w) tone(rank === 2 ? [3800] : [520], rank === 2 ? 1.6 : 1.2, 0.012);
    this.lastRank = rank;
    if (w.collapse > 0 && this.snowFlash <= 0) this.snowFlash = 0.35;
    this.snowFlash = Math.max(0, this.snowFlash - dt);
    const density = this.snowFlash > 0 ? 0.6 : lvl === 'severe' ? 0.25 : lvl === 'mild' ? 0.1 : 0;
    // 重度抖动：1 px / 8 Hz
    const t = h.scene.time.now / 1000;
    cam.setFollowOffset(lvl === 'severe' && h.active === w ? (Math.floor(t * 8) % 2 ? 1 : -1) : 0, 0);
    if (density <= 0) return;
    // 边缘雪花：屏幕四周一圈白点（中间留空，不挡视线）
    // scrollFactor 0 的图形仍按镜头中心缩放：屏幕左上角 = 画布中心 × (1 − 1/zoom)（同 units.canvasSpec 的 screenOx/Oy）
    const W = cam.width / cam.zoom, H = cam.height / cam.zoom, edge = Math.min(W, H) * 0.22;
    const ox = (cam.width / 2) * (1 - 1 / cam.zoom), oy = (cam.height / 2) * (1 - 1 / cam.zoom);
    const n = Math.floor(260 * density);
    for (let i = 0; i < n; i++) {
      let x = Math.random() * W, y = Math.random() * H;
      if (this.snowFlash <= 0 && x > edge && x < W - edge && y > edge && y < H - edge) { if (Math.random() < 0.5) x = Math.random() < 0.5 ? Math.random() * edge : W - Math.random() * edge; else y = Math.random() < 0.5 ? Math.random() * edge : H - Math.random() * edge; }
      g.fillStyle(0xffffff, 0.25 + Math.random() * 0.45).fillRect(ox + x, oy + y, 1, 1);
    }
  }

  destroy(): void { this.follower?.destroy(); this.fx?.destroy(); this.follower = null; this.fx = null; }
}
