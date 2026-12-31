// d20 检定（systems §5，data_schema §7）。纯逻辑。
import type { DialogueCheck, StatId } from '../types/data';
import { rollD20, type Rng } from './rng';

export interface CheckContext {
  stats: Record<string, Record<StatId, number>>;
  names: Record<string, string>;
  hasFlag(id: string): boolean;
  itemCount(id: string): number;
  /** bonus_items 里 clue_ 开头的是线索，不在背包里 */
  hasClue(id: string): boolean;
  /** 被西奥标记的目标 ID 集合 */
  marked: Set<string>;
  /** 标记者（通常是 char_theo）。标记加值只给"队友"。 */
  marker: string;
  bonus_cap: number;
  stat_offset: number;
  mark_bonus: number;
  /** 其他情境加值（雷恩头痛等），由宿主提供 */
  situational?(speaker: string): { label: string; value: number }[];
  /** 变量读取（bonus_vars 用，ch2 §5） */
  getVar?(id: string): number | string | undefined;
  /** 固定减值条件判定（penalties 用，ch2 §5；不占加值上限） */
  penaltyActive?(p: CheckPenalty, speaker: string): boolean;
  /** 出面者自身的固定减值（雷恩头痛 ≥ 80 出面 −2，systems §2.4）；同 when 的场景惩罚已扣时不重复 */
  selfPenalty?(speaker: string): CheckPenalty | null;
}

export interface CheckPenalty { when: string; value?: number; delta: number; scope?: 'scene' | 'speaker' }

/** bonus_vars 的取值表：精确值优先，其次 "N+"（取满足的最大 N） */
export function varBonus(table: Record<string, number>, v: number): number | null {
  if (String(v) in table) return table[String(v)];
  let best: number | null = null, bn = -Infinity;
  for (const [k, val] of Object.entries(table)) {
    const m = /^(-?\d+)\+$/.exec(k);
    if (m && v >= Number(m[1]) && Number(m[1]) > bn) { bn = Number(m[1]); best = val; }
  }
  return best;
}

export interface CheckPreview {
  speaker: string;
  stat_value: number;
  mod: number;
  bonuses: { label: string; value: number }[];
  bonus_total: number; // 已封顶
  dc: number;
  /** 掷出几以上成功（考虑天然 1/20） */
  need: number;
  chance: number; // 0..1
}

export interface CheckResult extends CheckPreview {
  roll: number;
  total: number;
  result: 'success' | 'fail' | 'crit';
}

export function previewCheck(check: DialogueCheck, speaker: string, ctx: CheckContext): CheckPreview {
  const statValue = ctx.stats[speaker]?.[check.stat] ?? 2;
  const mod = statValue - ctx.stat_offset;
  const bonuses: { label: string; value: number }[] = [];
  for (const [flag, v] of Object.entries(check.bonus_flags ?? {})) {
    if (ctx.hasFlag(flag)) bonuses.push({ label: flag, value: v });
  }
  for (const [item, v] of Object.entries(check.bonus_items ?? {})) {
    if (item.startsWith('clue_') ? ctx.hasClue(item) : ctx.itemCount(item) > 0) bonuses.push({ label: item, value: v });
  }
  if (check.mark_target && ctx.marked.has(check.mark_target) && speaker !== ctx.marker) {
    bonuses.push({ label: `mark:${check.mark_target}`, value: ctx.mark_bonus });
  }
  for (const [vid, table] of Object.entries(check.bonus_vars ?? {})) {
    const b = varBonus(table, Number(ctx.getVar?.(vid) ?? 0) || 0);
    if (b) bonuses.push({ label: vid, value: b });
  }
  bonuses.push(...(ctx.situational?.(speaker) ?? []));
  const raw = bonuses.reduce((s, b) => s + b.value, 0);
  // penalties：固定减值，不占 +5 上限（ch2 §5）
  let pen = 0;
  for (const p of check.penalties ?? []) if (ctx.penaltyActive?.(p, speaker)) { pen += p.delta; bonuses.push({ label: `penalty:${p.when}`, value: p.delta }); }
  const self = ctx.selfPenalty?.(speaker);
  if (self && !bonuses.some((b) => b.label === `penalty:${self.when}`)) { pen += self.delta; bonuses.push({ label: `penalty:${self.when}`, value: self.delta }); }
  const bonusTotal = Math.min(raw, ctx.bonus_cap) + pen;
  let wins = 0;
  for (let r = 1; r <= 20; r++) if (outcome(r, r + mod + bonusTotal, check.dc) !== 'fail') wins++;
  const need = Math.min(20, Math.max(2, check.dc - mod - bonusTotal));
  return { speaker, stat_value: statValue, mod, bonuses, bonus_total: bonusTotal, dc: check.dc, need, chance: wins / 20 };
}

/** 固定减值（penalties）在检定面板上显示的说明（12-18 实机测试 P-25：以前直接显示 "penalty:strain_wren_ge"）。文字为剧情 12-19 定稿 */
export const PENALTY_LABELS: Record<string, string> = { strain_wren_ge: '耳鸣压着：雷恩头痛 ≥ 80' };

/** 检定面板上一条加减值的说明：西奥标记 / 固定减值 / flag 说明 / 物品名 / 线索名，都没有就原样 */
export function bonusLabel(label: string, desc: (id: string) => string | undefined): string {
  if (label.startsWith('mark:')) return '西奥标记过';
  if (label.startsWith('penalty:')) return PENALTY_LABELS[label.slice('penalty:'.length)] ?? '场景惩罚';
  const d = desc(label);
  // 12-19 实机测试 P-28：flags.json 的 desc 是给开发看的说明，末尾常带"（check_fenn +1）"这类英文括注，面板上不显示
  return d ? d.replace(/\s*[（(][^（）()]*[A-Za-z_][^（）()]*[）)]\s*$/, '') || d : label;
}

export function outcome(roll: number, total: number, dc: number): 'success' | 'fail' | 'crit' {
  if (roll === 20) return 'crit';
  if (roll === 1) return 'fail';
  return total >= dc ? 'success' : 'fail';
}

export function rollCheck(check: DialogueCheck, speaker: string, ctx: CheckContext, rng: Rng): CheckResult {
  const p = previewCheck(check, speaker, ctx);
  const roll = rollD20(rng);
  const total = roll + p.mod + p.bonus_total;
  return { ...p, roll, total, result: outcome(roll, total, check.dc) };
}

/** 能出面的人：speaker_lock 时只有锁定者。 */
export function eligibleSpeakers(check: DialogueCheck, party: string[]): string[] {
  return check.speaker_lock ? [check.speaker_lock] : party;
}
