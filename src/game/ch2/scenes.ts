// 第二章一次性场景机关：暗面电话亭来电、现实潜行（费恩搜查）、底片曝光、缩微胶片（ch2_mechanics §4.2–§4.5）。纯逻辑。

// ═══ 暗面电话亭一次性来电（§4.2） ═══
export interface IncomingDef {
  object: string; layer?: 'real' | 'dark'; when_flag?: string; requires_flag?: string;
  trigger_radius_tiles?: number; dialogue?: string; radio?: string;
  max_rings?: number; ring_seconds?: number; ring_noise?: number; ring_interval?: number; once?: boolean;
  set_flags?: string[]; give?: string[];
}

export function incomingLayer(d: IncomingDef): 'real' | 'dark' { return d.layer === 'dark' ? 'dark' : 'real'; }

/** 这一层的电话亭该不该响：layer dark 只让暗面响，现实一侧保持不响；默认 real 只在现实层响 */
export function ringsOnLayer(d: IncomingDef, viewDark: boolean): boolean {
  return incomingLayer(d) === 'dark' ? viewDark : !viewDark;
}

export class DarkBoothCall {
  ringing = false;
  t = 0;
  pulse = 0;
  rings = 0;
  done = false;
  missed = false;
  constructor(readonly d: IncomingDef, readonly T: { ring_seconds: number; ring_noise: number; ring_interval: number; max_rings: number; trigger_radius_tiles: number }) {}
  get ringSeconds(): number { return this.d.ring_seconds ?? this.T.ring_seconds; }
  get maxRings(): number { return this.d.max_rings ?? this.T.max_rings; }
  get interval(): number { return this.d.ring_interval ?? this.T.ring_interval; }
  get noise(): number { return this.d.ring_noise ?? this.T.ring_noise; }

  /**
   * 每帧：条件满足且在 8 格内开始响；响铃中每 interval 发一圈声波；超时停铃（flag 保留，下次走近再响，最多 max_rings 次，之后算没接到）。
   * 返回本帧要发的声波数（0/1）和事件。
   */
  step(dt: number, env: { flagOk: boolean; inDark: boolean; distTiles: number }): { pulse: boolean; event: 'start' | 'timeout' | 'missed' | null } {
    if (this.done || this.missed) return { pulse: false, event: null };
    if (!this.ringing) {
      const radius = this.d.trigger_radius_tiles ?? this.T.trigger_radius_tiles;
      if (env.flagOk && env.inDark && env.distTiles <= radius) { this.ringing = true; this.t = 0; this.pulse = 0; this.rings++; return { pulse: true, event: 'start' }; }
      return { pulse: false, event: null };
    }
    this.t += dt; this.pulse += dt;
    let pulse = false;
    if (this.pulse >= this.interval) { this.pulse -= this.interval; pulse = true; }
    if (this.t >= this.ringSeconds) {
      this.ringing = false;
      if (this.rings >= this.maxRings) { this.missed = true; return { pulse, event: 'missed' }; }
      return { pulse, event: 'timeout' };
    }
    return { pulse, event: null };
  }

  /** 接听：只能在响铃中、1 格内。之后 once，恢复 idle */
  answer(): boolean {
    if (!this.ringing || this.done) return false;
    this.ringing = false; this.done = true;
    return true;
  }
}

// ═══ 现实潜行：费恩搜查（§4.3，关卡 §5.3 简化版） ═══
export interface FennTuning { hide_window_s: number; scan_dwell: number; scan_count: number; scan_transit_s: number; codeword_at_s: number; wren_walk_s: number; end_at_s: number; exposed_penalty_cap: number }
export interface ScanPoint { id: string; spots: string[] }

export type FennEvent =
  | { kind: 'scan_start'; point: string }
  | { kind: 'exposed'; spot: string; who: string }
  | { kind: 'codeword' }
  | { kind: 'qte_result'; held: boolean }
  | { kind: 'end' };

export class FennSearch {
  t = 0;
  exposed = new Set<string>();
  private scanned = new Set<number>();
  private exposedChecked = new Set<number>();
  codeword = false;
  qte: null | { t: number; resolved: boolean; held: boolean } = null;
  ended = false;
  constructor(readonly T: FennTuning, readonly points: ScanPoint[]) {}

  /** 第 i 个扫视位的 [开始, 结束) 时间 */
  window(i: number): [number, number] {
    const s = this.T.hide_window_s + i * (this.T.scan_dwell + this.T.scan_transit_s);
    return [s, s + this.T.scan_dwell];
  }
  scanning(): number | null {
    for (let i = 0; i < this.points.length; i++) { const [a, b] = this.window(i); if (this.t >= a && this.t < b) return i; }
    return null;
  }

  /**
   * occupants：躲藏点 → 里面的人。扫视停留期间（在停留结束那一刻判一次）占着被查躲藏点的人 = 暴露。
   * felixInteract：本帧菲利克斯在雷恩身边按了 interact（握手 QTE）。
   */
  step(dt: number, occupants: Record<string, string | null>, felixInteract: boolean): FennEvent[] {
    if (this.ended) return [];
    const out: FennEvent[] = [];
    const prev = this.t;
    this.t += dt;
    for (let i = 0; i < this.points.length; i++) {
      const [a, b] = this.window(i);
      if (!this.scanned.has(i) && this.t >= a) { this.scanned.add(i); out.push({ kind: 'scan_start', point: this.points[i].id }); }
      if (!this.exposedChecked.has(i) && this.t >= b) {
        this.exposedChecked.add(i);
        for (const sp of this.points[i].spots) {
          const who = occupants[sp];
          if (who && !this.exposed.has(who)) { this.exposed.add(who); out.push({ kind: 'exposed', spot: sp, who }); }
        }
      }
    }
    if (!this.codeword && this.t >= this.T.codeword_at_s) { this.codeword = true; this.qte = { t: 0, resolved: false, held: false }; out.push({ kind: 'codeword' }); }
    if (this.qte && !this.qte.resolved) {
      if (prev >= this.T.codeword_at_s) this.qte.t += dt;
      if (felixInteract) { this.qte.resolved = true; this.qte.held = true; out.push({ kind: 'qte_result', held: true }); }
      else if (this.qte.t >= this.T.wren_walk_s) { this.qte.resolved = true; out.push({ kind: 'qte_result', held: false }); }
    }
    if (this.t >= this.T.end_at_s) { this.ended = true; out.push({ kind: 'end' }); }
    return out;
  }
  get exposedCount(): number { return this.exposed.size; }
  /** 躲藏窗口（hide_window_s）过了没有：过了才记下"站着没躲的人" */
  standingChecked = false;
  /** 躲藏窗口结束时没躲的人（等搜查结束、玩家选了出面的人再结算暴露） */
  standing: string[] = [];
  /** 玩家选的出面的人（check_fenn 选人菜单）；选过就不再结算 */
  face: string | null = null;
  /**
   * 躲藏窗口结束：记下没躲的人（12-16 实机测试 P-19 / 机制 §4.3.2"全员站着不躲：暴露 = 花名册其他人数"）。
   * 用户裁决 2026-12-17 Q-8：出面的人由玩家在搜查结束时选（§5.2），不再由程序按当前角色定，所以这里只记名单，
   * 暴露等 exposeStanding(face) 时才算。返回 true = 这一次记下了。
   */
  noteStanding(standing: string[]): boolean {
    if (this.standingChecked || this.t < this.T.hide_window_s) return false;
    this.standingChecked = true;
    this.standing = [...standing];
    return true;
  }
  /** 如果 face 出面，暴露一共几个（选人菜单里给每个候选算成功率用） */
  exposedIf(face: string): number {
    return this.exposed.size + this.standing.filter((id) => id !== face && !this.exposed.has(id)).length;
  }
  /** 玩家选定出面的人：窗口结束时站着的其他人每人暴露一次（已经被扫到的不重复算）；只结算一次 */
  exposeStanding(face: string): FennEvent[] {
    if (this.face) return [];
    this.face = face;
    const out: FennEvent[] = [];
    for (const who of this.standing) if (who !== face && !this.exposed.has(who)) { this.exposed.add(who); out.push({ kind: 'exposed', spot: 'standing', who }); }
    return out;
  }
}

// ═══ 底片曝光（§4.4） ═══
export interface EnlargerState { state: 'lamp_dead' | 'lamp_weak' | 'lamp_burnt'; loaded: boolean; dose: number; overbright: number }
export const newEnlarger = (): EnlargerState => ({ state: 'lamp_dead', loaded: false, dose: 0, overbright: 0 });
export function enlargerEmpReady(e: EnlargerState): string | null {
  if (!e.loaded) return '（放大机里还没有底片）';
  if (e.state === 'lamp_dead') return '（灯座是坏的）';
  if (e.state === 'lamp_burnt') return '（灯已经烧掉了）';
  return null;
}
export function enlargerLoad(e: EnlargerState, hasNegative: boolean): boolean { if (!hasNegative || e.loaded) return false; e.loaded = true; return true; }
export function enlargerRepair(e: EnlargerState): boolean { if (e.state !== 'lamp_dead') return false; e.state = 'lamp_weak'; return true; }
export function enlargerOverbright(e: EnlargerState, seconds: number): boolean {
  if (enlargerEmpReady(e)) return false;
  e.overbright = seconds; e.dose = 0; return true;
}
/** 过曝计时：每秒 dose +1；dose ≥ need 视为完成，返回 'burned' */
export function enlargerStep(e: EnlargerState, dt: number, need: number): 'burning' | 'burned' | 'idle' {
  if (e.overbright <= 0) return 'idle';
  e.overbright = Math.max(0, e.overbright - dt);
  e.dose += dt;
  if (e.dose >= need) { e.overbright = 0; e.state = 'lamp_burnt'; return 'burned'; }
  return 'burning';
}
/** 过曝中走到暗房出口的提示（剧情定稿 docs/story/ch2_q_rulings_text.md §1） */
export const ENLARGER_WAIT_TOAST = '底片还没烧完呢。再等几秒。';
/** 有没有放大机正在过曝（出口拦一下） */
export function enlargerBurning(runs: Iterable<EnlargerState>): boolean {
  for (const e of runs) if (e.overbright > 0 && e.state !== 'lamp_burnt') return true;
  return false;
}
/**
 * 过曝还在烧的时候离开暗房（换图）：灯照样亮着，底片照样烧完（12-16 实机测试 R-10）。
 * 以前换图直接清掉过曝计时，底片没烧、头痛照扣、也没有提示，回来只能再放一次大型干扰（"要放两次"的来源）。
 * 返回 true = 这一次算烧掉。
 */
export function enlargerFinishOnLeave(e: EnlargerState): boolean {
  if (e.overbright <= 0 || e.state === 'lamp_burnt') return false;
  e.overbright = 0; e.state = 'lamp_burnt';
  return true;
}

// ═══ 缩微胶片（§4.5） ═══
export interface MicrofilmFrame { id: string; image?: string; text: string; clue: string | null }
export interface MicrofilmReel { frames: MicrofilmFrame[] }

export class MicrofilmReader {
  idx = 0;
  idle = 0;
  constructor(readonly reel: MicrofilmReel, private hasClue: (id: string) => boolean) {}
  get frame(): MicrofilmFrame { return this.reel.frames[this.idx]; }
  turn(dir: -1 | 1): MicrofilmFrame { this.idx = (this.idx + dir + this.reel.frames.length) % this.reel.frames.length; return this.frame; }
  /** 这一帧有内容（帧计数旁的小点） */
  get marked(): boolean { return !!this.frame.clue; }
  /** 阅读当前帧：返回新拿到的线索（读过的不重复给） */
  read(): string | null {
    const c = this.frame.clue;
    this.idle = 0;
    if (!c || this.hasClue(c)) return null;
    return c;
  }
  /** 全部目标线索都拿到了 */
  complete(): boolean { return this.reel.frames.every((f) => !f.clue || this.hasClue(f.clue)); }
  /** 空转计时，返回 true 时该给耳语提示 */
  tickIdle(dt: number, limit: number): boolean { this.idle += dt; if (this.idle >= limit) { this.idle = 0; return true; } return false; }
}

/** 修好灯座以后调查放大机的文字（地图 text 只写坏的时候） */
export function enlargerLookText(state: EnlargerState['state'], loaded: boolean): string {
  if (state === 'lamp_burnt') return '灯泡已经烧黑了。';
  return loaded ? '底片装好了，灯也能亮。剩下的，要雷恩来。' : '灯能亮了。放大机里还没有底片。';
}
