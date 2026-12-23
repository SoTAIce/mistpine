// 【拖延对质】规则（ch3_mechanics §4）。纯逻辑；数据在 src/data/confrontations.json。
// 第二批只用示范（mode: demo）；第三批两轮正式对质（mode: round）直接加数据，用同一个 ConfrontRun 和面板。
export interface ConfrontDef {
  mode: 'demo' | 'round';
  /** 开面板前的讲解（可省） */
  intro?: string;
  fenn_line: string;
  accept: string[];
  wrong_generic: string;
  wrong_by_card?: Record<string, string>;
  ok: string;
  hint_after_wrong: number;
  hint_by?: string;
  /** 错够次数后那句提示 */
  hint?: string;
  counts_misses: boolean;
  /** 失误数写到哪个变量（只有 counts_misses 时） */
  miss_var?: string;
  on_ok?: { type: string; [k: string]: unknown }[];
}
/** 失误数封顶：提示给出之后再选错不加重 */
export const MISS_CAP = 2;

export interface ShowResult { ok: boolean; /** 接着播的对白 */ dialogue: string; /** 这一次刚好触发提示 */ hint: string | null }
export class ConfrontRun {
  /** 选错几次（不封顶，只用来判断提示） */
  wrong = 0;
  done = false;
  constructor(readonly def: ConfrontDef) {}
  /** 要记进存档的失误数 */
  get misses(): number { return this.def.counts_misses ? Math.min(MISS_CAP, this.wrong) : 0; }
  get hinted(): boolean { return this.wrong >= this.def.hint_after_wrong; }
  glow(card: string): boolean { return this.hinted && this.def.accept.includes(card); }
  show(card: string): ShowResult {
    if (this.def.accept.includes(card)) { this.done = true; return { ok: true, dialogue: this.def.ok, hint: null }; }
    const was = this.hinted;
    this.wrong++;
    return { ok: false, dialogue: this.def.wrong_by_card?.[card] ?? this.def.wrong_generic, hint: !was && this.hinted ? this.def.hint ?? null : null };
  }
}
/** 手上一张能用的卡都没有（脏存档）：该补哪张线索；不缺返回 null */
export function missingAccept(def: ConfrontDef, have: string[]): string | null {
  return def.accept.some((c) => have.includes(c)) ? null : def.accept.find((c) => c.startsWith('clue_')) ?? null;
}
