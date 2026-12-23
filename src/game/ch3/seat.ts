// 【座位反射】seat_pull（ch3_mechanics §8.1～§8.2）。纯状态机：前奏 → 被拉 →（按住 hold_s）牵住 ｜ 走到。
// 第一批只用练习模式；罗盘模式的"最多走 max_pull_tiles 格"已经在这里，第 5 段直接用。
import type { SeatT } from './tuning';

export type SeatPhase = 'idle' | 'pre_cue' | 'pulled' | 'held' | 'arrived';
export type SeatEvent = 'pull_start' | 'held' | 'arrived';
export interface Vec { x: number; y: number }

export class SeatPull {
  phase: SeatPhase = 'idle';
  private t = 0;
  private walked = 0;
  hold = 0;
  constructor(private o: { preCue: number; speed: number; holdS: number; maxPx: number; goal: Vec; assist?: boolean }) {}

  start(): void { this.phase = 'pre_cue'; this.t = 0; this.walked = 0; this.hold = 0; }
  get busy(): boolean { return this.phase === 'pre_cue' || this.phase === 'pulled'; }
  get progress(): number { return Math.min(1, this.hold / this.o.holdS); }

  /** pos 会被就地推进。holding：有队友在范围内并且按住互动键 */
  step(dt: number, pos: Vec, holding: boolean): SeatEvent | null {
    if (this.phase === 'pre_cue') {
      this.t += dt;
      if (this.t < this.o.preCue) return null;
      this.phase = 'pulled';
      return 'pull_start';
    }
    if (this.phase !== 'pulled') return null;
    this.hold = holding ? this.hold + dt : 0; // 松手归零
    if (this.hold >= this.o.holdS) { this.phase = 'held'; return 'held'; }
    const dx = this.o.goal.x - pos.x, dy = this.o.goal.y - pos.y, d = Math.hypot(dx, dy);
    const step = Math.min(this.o.speed * dt, d, this.o.maxPx - this.walked);
    if (d > 0) { pos.x += (dx / d) * step; pos.y += (dy / d) * step; }
    this.walked += step;
    if (d - step > 0.5 && this.walked < this.o.maxPx - 0.01) return null;
    // 走到了：练习第 3 次有辅助，算牵住
    this.phase = this.o.assist ? 'held' : 'arrived';
    return this.o.assist ? 'held' : 'arrived';
  }
}

/** 练习第 n 次（从 1 起）：第一次要按 1.2 s；最后一次自动成功；走完全程正好 practice_walk_s（椅子只有 4 格远，按 40 px/s 会太快） */
export function practiceSeat(T: SeatT, tryNo: number, from: Vec, goal: Vec): SeatPull {
  const d = Math.hypot(goal.x - from.x, goal.y - from.y);
  return new SeatPull({
    preCue: T.pre_cue_s, speed: Math.min(T.pull_speed, d / T.practice_walk_s), holdS: tryNo <= 1 ? T.hold_s_first : T.hold_s,
    maxPx: Infinity, goal, assist: tryNo >= T.practice_max_tries,
  });
}
/** 罗盘模式（第 5 段用） */
export function compassSeat(T: SeatT, goal: Vec, tile: number): SeatPull {
  return new SeatPull({ preCue: T.pre_cue_s, speed: T.pull_speed, holdS: T.hold_s, maxPx: T.max_pull_tiles * tile, goal });
}
