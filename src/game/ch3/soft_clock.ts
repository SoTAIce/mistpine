// 【软时钟】东门 10 分钟（ch3_mechanics §6）。纯逻辑：只存"已用秒数"，剩余 = 窗口 + 辅助 − 已用。
// 已用秒数随检查点回滚；被抓次数不回滚，满 assist_after 次后窗口 +assist_bonus_s。超时没有失败，只报一次 late。
import type { SoftClockT } from './tuning';

export type ClockStatus = 'idle' | 'running' | 'late_running' | 'stopped_on_time' | 'stopped_late';
export type ClockEvent = { kind: 'warn'; at: number } | { kind: 'late' };

export class SoftClock {
  used = 0;
  caught = 0;
  status: ClockStatus = 'idle';
  constructor(readonly T: SoftClockT, readonly baseWindow = T.gate_window_s) {}

  get window(): number { return this.baseWindow + (this.caught >= this.T.assist_after ? this.T.assist_bonus_s : 0); }
  get left(): number { return this.window - this.used; }
  get secondsLeft(): number { return Math.max(0, Math.ceil(this.left)); }
  get active(): boolean { return this.status === 'running' || this.status === 'late_running'; }

  /** alreadyLate：B 线路障没过，到东门时已经迟到（从超时状态开始走） */
  start(alreadyLate = false): void {
    if (this.status !== 'idle') return;
    this.status = alreadyLate ? 'late_running' : 'running';
    if (alreadyLate) this.used = this.window;
  }

  /** 只在游戏运行时调（对话 / 菜单 / 过场不调就是暂停） */
  step(dt: number): ClockEvent[] {
    if (!this.active) return [];
    const before = this.left;
    this.used += dt;
    if (this.status === 'late_running') return [];
    const after = this.left, out: ClockEvent[] = [];
    for (const at of this.T.warn_at_s) if (before > at && after <= at) out.push({ kind: 'warn', at });
    if (after <= 0) { this.status = 'late_running'; out.push({ kind: 'late' }); }
    return out;
  }

  /** 进了水泵房的门：结算。返回是否按时 */
  stop(): boolean {
    if (this.active) this.status = this.status === 'running' ? 'stopped_on_time' : 'stopped_late';
    return this.status === 'stopped_on_time';
  }

  /** 被发现回检查点：已用秒数回到快照值；次数 +1 记在外面传进来 */
  rollback(used: number, caught: number, presetLate = false): void {
    this.used = used;
    this.caught = caught;
    if (this.status === 'idle') return;
    this.status = presetLate || this.left <= 0 ? 'late_running' : 'running';
  }

  /** HUD 文字和颜色：21:03 / 21:10；最后 30 s 琥珀色；超时显示迟了多少（红） */
  hud(): { text: string; cls: '' | 'amber' | 'late' } | null {
    if (!this.active) return null;
    if (this.status === 'late_running') {
      const over = Math.max(0, Math.floor(-this.left));
      return { text: `🕘 21:10 已超时 +${Math.floor(over / 60)}:${String(over % 60).padStart(2, '0')}`, cls: 'late' };
    }
    // 辅助加时后窗口变长，游戏内时间按比例走，到 0 时正好 21:10
    const min = Math.min(9, Math.floor((this.used / this.window) * (this.baseWindow / this.T.seconds_per_game_minute)));
    return { text: `🕘 21:${String(min).padStart(2, '0')} / 21:10`, cls: this.left <= this.T.amber_at_s ? 'amber' : '' };
  }
}
