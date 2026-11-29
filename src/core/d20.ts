// d20 检定（systems §5，data_schema §7）。纯逻辑。
import type { DialogueCheck, StatId } from '../types/data';
import { rollD20, type Rng } from './rng';

export interface CheckContext {
  stats: Record<string, Record<StatId, number>>;
  names: Record<string, string>;
  hasFlag(id: string): boolean;
  itemCount(id: string): number;
  /** 被西奥标记的目标 ID 集合 */
  marked: Set<string>;
  /** 标记者（通常是 char_theo）。标记加值只给"队友"。 */
  marker: string;
  bonus_cap: number;
  stat_offset: number;
  mark_bonus: number;
  /** 其他情境加值（雷恩头痛等），由宿主提供 */
  situational?(speaker: string): { label: string; value: number }[];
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
    if (ctx.itemCount(item) > 0) bonuses.push({ label: item, value: v });
  }
  if (check.mark_target && ctx.marked.has(check.mark_target) && speaker !== ctx.marker) {
    bonuses.push({ label: `mark:${check.mark_target}`, value: ctx.mark_bonus });
  }
  bonuses.push(...(ctx.situational?.(speaker) ?? []));
  const raw = bonuses.reduce((s, b) => s + b.value, 0);
  const bonusTotal = Math.min(raw, ctx.bonus_cap);
  let wins = 0;
  for (let r = 1; r <= 20; r++) if (outcome(r, r + mod + bonusTotal, check.dc) !== 'fail') wins++;
  const need = Math.min(20, Math.max(2, check.dc - mod - bonusTotal));
  return { speaker, stat_value: statValue, mod, bonuses, bonus_total: bonusTotal, dc: check.dc, need, chance: wins / 20 };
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
