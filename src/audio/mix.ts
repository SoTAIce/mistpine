// 响度分档、距离衰减、声像（audio.md §1、§2）。纯逻辑，不依赖 Web Audio，可单测。

export type Tier = 1 | 2 | 3 | 4;

export interface TierDef {
  tier: Tier;
  /** 本档声波半径范围（px），用来把 noise.emit 的半径归档 */
  minR: number;
  maxR: number;
  /** 本档上限半径的基准音量（dB，相对 sfx 总线） */
  baseDb: number;
  /** 可闻距离 R_a（px），超过直接不播 */
  audible: number;
}

/** audio.md §2。档与档之间的相对关系不能改。 */
export const TIERS: readonly TierDef[] = [
  { tier: 1, minR: 16, maxR: 16, baseDb: -18, audible: 96 },
  { tier: 2, minR: 32, maxR: 32, baseDb: -12, audible: 160 },
  { tier: 3, minR: 48, maxR: 64, baseDb: -7, audible: 240 },
  { tier: 4, minR: 80, maxR: 96, baseDb: -3, audible: 320 },
];

/** 半径 → 档。档之间的空隙按就近归档（≤24 → 1，≤40 → 2，≤72 → 3，其余 4）。 */
export function tierForRadius(r: number): TierDef {
  if (r <= 24) return TIERS[0];
  if (r <= 40) return TIERS[1];
  if (r <= 72) return TIERS[2];
  return TIERS[3];
}

/** 同一档里半径大的更响：本档下限半径比上限低 2 dB，中间线性插值。 */
export function baseDbForRadius(r: number): number {
  const t = tierForRadius(r);
  if (t.maxR === t.minR) return t.baseDb;
  const k = Math.min(1, Math.max(0, (r - t.minR) / (t.maxR - t.minR)));
  return t.baseDb - 2 * (1 - k);
}

export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => (g <= 0 ? -Infinity : 20 * Math.log10(g));

/**
 * 距离衰减系数（0..1）：d ≤ r 满音量；r < d ≤ R_a 平方曲线；d > R_a 为 0（剔除）。
 * audio.md §1 的表。
 */
export function attenuation(d: number, r: number, audible: number): number {
  if (d <= r) return 1;
  if (d > audible || audible <= r) return 0;
  const k = 1 - (d - r) / (audible - r);
  return k * k;
}

/** 立体声声像：clamp(dx / 160, −1, 1) × 0.7，只做左右。 */
export function panFor(dx: number): number {
  return Math.max(-1, Math.min(1, dx / 160)) * 0.7;
}

/** 一个"世界里的声音"的最终增益（线性）。返回 0 表示剔除。 */
export function worldGain(radius: number, d: number): number {
  const t = tierForRadius(radius);
  const a = attenuation(d, radius, t.audible);
  return a <= 0 ? 0 : dbToGain(baseDbForRadius(radius)) * a;
}

// ───────── 叠影 ─────────

/** 叠影各状态的可闻距离（audio.md §3.1） */
export const MONSTER_AUDIBLE: Record<string, number> = {
  PATROL: 160, ALERT: 240, CHASE: 240, EDGE_WAIT: 160, SEARCH: 160, STUNNED: 240, RETREAT: 240, SCRIPTED_CHASE: 320,
};
/** 低鸣在 32 px 内满音量 */
export const MONSTER_FULL_RADIUS = 32;
/** 同时最多 2 只发声（取最近的） */
export const MONSTER_MAX_VOICES = 2;

export function monsterGain(state: string, d: number): number {
  return attenuation(d, MONSTER_FULL_RADIUS, MONSTER_AUDIBLE[state] ?? 160);
}

/** 从一组叠影里挑出要发声的（最近、且在可闻距离内），最多 n 只。 */
export function pickVoicedMonsters<T extends { id: string; d: number; state: string }>(list: T[], n = MONSTER_MAX_VOICES): T[] {
  return list.filter((m) => m.d <= (MONSTER_AUDIBLE[m.state] ?? 160)).sort((a, b) => a.d - b.d).slice(0, n);
}

/** 贴近层（audio.md §3.1）：心跳 ≤ 64 px 渐入，越近越快越响。返回 null = 不播。 */
export function heartbeat(d: number): { interval: number; gain: number } | null {
  if (d > 64) return null;
  const k = 1 - Math.max(0, d) / 64; // 0（64 px）→ 1（贴脸）
  return { interval: 0.95 - 0.55 * k, gain: 0.15 + 0.85 * k };
}

/** 呼吸：≤ 24 px（呼吸感知距离）时明显；躲藏时压到几乎听不见。 */
export function breathGain(d: number, hidden: boolean): number {
  if (d > 24) return 0;
  return hidden ? 0.05 : 0.6 + 0.4 * (1 - d / 24);
}
