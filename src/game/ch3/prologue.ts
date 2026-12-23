// 第三章序章两个小互动的纯逻辑（ch3_mechanics §11.4）：【屏息】和符号牌。
import type { BreathT } from './tuning';

export type BreathPhase = 'pre' | 'hush' | 'call' | 'answered' | 'done';
export type BreathEvent = 'pre' | 'call' | 'answered' | 'round_ok' | 'auto_pass' | 'done';

export class BreathRun {
  phase: BreathPhase = 'pre';
  round = 1;
  answers = 0;
  private t = 0;
  private loose = 0;
  gauge = 1;
  constructor(private T: BreathT) {}

  step(dt: number, held: boolean): BreathEvent[] {
    if (this.phase === 'done') return [];
    this.t += dt;
    // 肺活量条只是装饰：按住慢慢降到 gauge_floor，松开回满；空了也不失败
    const T = this.T, span = T.pre_cue_s + T.hush_s + T.call_s;
    this.gauge = held ? Math.max(T.gauge_floor, this.gauge - ((1 - T.gauge_floor) / span) * dt) : Math.min(1, this.gauge + dt);
    switch (this.phase) {
      case 'pre': if (this.t >= T.pre_cue_s) this.to('hush'); return [];
      case 'hush': if (this.t >= T.hush_s) { this.to('call'); return ['call']; } return [];
      case 'call': {
        // 点名声开始的一瞬间留一点余地；之后松开就算答了
        this.loose = held ? 0 : this.loose + dt;
        if (this.loose > T.grace_s) {
          this.answers++;
          if (this.answers >= T.auto_pass_after) { this.to('done'); return ['answered', 'auto_pass', 'done']; }
          this.to('answered');
          return ['answered'];
        }
        if (this.t < T.call_s) return [];
        if (this.round >= T.rounds) { this.to('done'); return ['round_ok', 'done']; }
        this.round++;
        this.to('pre');
        return ['round_ok', 'pre'];
      }
      default: if (this.t >= T.retry_s) { this.to('pre'); return ['pre']; } return [];
    }
  }
  private to(p: BreathPhase): void { this.phase = p; this.t = 0; this.loose = 0; }
}

export const SYMBOL_CARDS = ['key', 'lamp', 'hand', 'tower', 'eye', 'bear'] as const;
export type SymbolCard = (typeof SYMBOL_CARDS)[number];
export const SYMBOL_ANSWER: readonly SymbolCard[] = ['key', 'hand', 'lamp'];

export class SymbolPick {
  picked: SymbolCard[] = [];
  tries = 0;
  /** 第一次画的（存进 var_ch3_symbols，只影响对白） */
  first: SymbolCard[] | null = null;
  toggle(c: SymbolCard): void {
    const i = this.picked.indexOf(c);
    if (i >= 0) this.picked.splice(i, 1);
    else if (this.picked.length < 3) this.picked.push(c);
  }
  /** 画下去：选满三张才算；错了最多重来 2 次，第 3 次一定画对 */
  confirm(): 'need_more' | 'right' | 'redo' | 'assisted' {
    if (this.picked.length < 3) return 'need_more';
    this.tries++;
    this.first ??= [...this.picked];
    if (SYMBOL_ANSWER.every((c) => this.picked.includes(c))) return 'right';
    if (this.tries >= 3) { this.picked = [...SYMBOL_ANSWER]; return 'assisted'; }
    this.picked = [];
    return 'redo';
  }
}
