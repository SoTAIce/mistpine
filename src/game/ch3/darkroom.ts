// 小冲洗（ch3_mechanics §11.1）和工具箱密码锁（§11.3）的纯逻辑。
import type { DarkroomT, Lock4T } from './tuning';

export type DarkroomPhase = 'want_develop' | 'developing' | 'want_stop' | 'stopping' | 'stop_demo' | 'want_fix' | 'fixing' | 'fix_demo' | 'done';
export type DarkroomResult = 'ok' | 'wrong' | 'wait';

export class DarkroomRun {
  phase: DarkroomPhase = 'want_develop';
  wrong = 0;
  private t = 0;
  constructor(private T: DarkroomT) {}

  /** 图像显出来多少（0..1）：到 100% 就停住，不会过曝 */
  get image(): number { return this.phase === 'want_develop' ? 0 : this.phase === 'developing' ? Math.min(1, this.t / this.T.develop_s) : this.developed; }
  private developed = 0;
  /** 停显之后没定影：边缘慢慢泛黄（0..1） */
  get yellow(): number { return this.phase === 'stop_demo' ? Math.min(1, this.t / this.T.demo_s) : this.phase === 'want_fix' ? 1 : 0; }
  get canTake(): boolean { return this.phase === 'developing' && this.image >= this.T.develop_min; }
  /** 当前该点哪个盘子（0..2）；null = 正在走进度或做完了 */
  get want(): number | null { return this.phase === 'want_develop' ? 0 : this.phase === 'want_stop' || this.canTake ? 1 : this.phase === 'want_fix' ? 2 : null; }
  get assist(): boolean { return this.wrong >= this.T.assist_after && this.phase !== 'done'; }
  get progress(): number {
    const T = this.T;
    return this.phase === 'developing' ? this.image : this.phase === 'stopping' ? Math.min(1, this.t / T.stop_s) : this.phase === 'fixing' ? Math.min(1, this.t / T.fix_s) : 0;
  }

  tray(i: number): DarkroomResult {
    if (this.phase === 'developing' && !this.canTake) { if (i === 0) return 'wait'; this.wrong++; return 'wrong'; }
    const want = this.want;
    if (want === null) return 'wait';
    if (i !== want) { if (this.phase === 'developing' && i === 0) { this.take(); return 'ok'; } this.wrong++; return 'wrong'; }
    if (this.phase === 'want_develop') this.to('developing');
    else if (this.phase === 'developing') { this.take(); this.to('stopping'); }
    else if (this.phase === 'want_stop') this.to('stopping');
    else this.to('fixing');
    return 'ok';
  }
  /** "取出"按钮 */
  take(): boolean {
    if (!this.canTake) return false;
    this.developed = this.image;
    this.to('want_stop');
    return true;
  }
  /** 交给哈维：一键完成 */
  giveUp(): void { this.developed = 1; this.to('done'); }

  /** 返回刚进入的阶段（没变就 null） */
  step(dt: number): DarkroomPhase | null {
    const T = this.T;
    this.t += dt;
    const next: Partial<Record<DarkroomPhase, [number, DarkroomPhase]>> = { stopping: [T.stop_s, 'stop_demo'], stop_demo: [T.demo_s, 'want_fix'], fixing: [T.fix_s, 'fix_demo'], fix_demo: [T.demo_s, 'done'] };
    const n = next[this.phase];
    if (!n || this.t < n[0]) return null;
    this.to(n[1]);
    return n[1];
  }
  private to(p: DarkroomPhase): void { this.phase = p; this.t = 0; }
}

export class Lock4 {
  digits = '';
  misses = 0;
  open = false;
  constructor(readonly code: string, private T: Lock4T) {}
  get hint(): boolean { return this.misses >= this.T.hint_after; }
  press(d: string): 'open' | 'wrong' | 'auto_open' | null {
    if (this.open || !/^\d$/.test(d)) return null;
    this.digits += d;
    if (this.digits.length < this.code.length) return null;
    if (this.digits === this.code) { this.open = true; return 'open'; }
    this.digits = '';
    this.misses++;
    if (this.misses >= this.T.auto_open_after) { this.open = true; return 'auto_open'; }
    return 'wrong';
  }
  back(): void { this.digits = this.digits.slice(0, -1); }
}
