// 第一批小互动的纯逻辑（GDD §11 #64，interactions_design D5、D6、D7、E12、E13）。不依赖 Phaser，可单测。

// ── D7 敲暗号 ──
/** 第一下之后等多久没有下一下，就算"单按"（照常开门 / 查看） */
export const KNOCK_DECIDE = 0.45;
/** 最后一下之后停多久算一串敲完 */
export const KNOCK_END = 0.8;
/** D7 敲门点：门关着、没骑车、在 22 px 内才算敲门；门开着时按互动就是普通的门 */
export function canKnock(doorOpen: boolean, onBike: boolean, dist: number, reach = 22): boolean {
  return !doorOpen && !onBike && dist <= reach;
}
export type KnockPattern = 'single' | 'three' | 'two_two' | 'none';

/**
 * 按键时刻（秒，升序）→ 节奏。
 * three：1.5 s 内连敲三下（D7）；two_two：两下、停一拍、再两下（E13，快 < 0.45 s，停 0.5–1.4 s）；
 * single：只按了一下；其他都是 none（不触发，也不开门）。
 */
export function classifyKnock(ts: number[]): KnockPattern {
  if (ts.length === 1) return 'single';
  const g = ts.slice(1).map((t, i) => t - ts[i]);
  if (ts.length === 4 && g[0] < 0.45 && g[1] >= 0.5 && g[1] <= 1.4 && g[2] < 0.45) return 'two_two';
  if (ts.length === 3 && ts[2] - ts[0] <= 1.5) return 'three';
  return 'none';
}

// ── D6 掷骰（E12） ──
export interface DiceStreak { n20: number; n1: number }
export type DiceEvent = 'triple20' | 'triple1' | 'nat20' | 'nat1' | null;
/** 掷出一个点数后更新连续计数，返回要播的彩蛋（连续三次 20 / 1 优先于单次） */
export function rollDice(st: DiceStreak, value: number): { st: DiceStreak; ev: DiceEvent } {
  const n20 = value === 20 ? st.n20 + 1 : 0;
  const n1 = value === 1 ? st.n1 + 1 : 0;
  const ev: DiceEvent = n20 >= 3 ? 'triple20' : n1 >= 3 ? 'triple1' : value === 20 ? 'nat20' : value === 1 ? 'nat1' : null;
  return { st: { n20: n20 >= 3 ? 0 : n20, n1: n1 >= 3 ? 0 : n1 }, ev };
}

// ── D5 长按 / 翻页 / 开合 ──
export type InspectAction = 'hold' | 'flip' | 'open';
export const HOLD_INSPECT_S = 1.0;
export function inspectAction(props: Record<string, unknown>): InspectAction | null {
  const a = props.action;
  return a === 'hold' || a === 'flip' || a === 'open' ? a : null;
}
