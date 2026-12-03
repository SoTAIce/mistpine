// 第一章谜题 P2 / P3 / P5 的判定（GDD §11 #60，puzzles_ch1.md §7.2、systems §8.3）。纯函数，方便单测。

/** P2 车库：放大机 / 显影盘交互的结果 */
export type GarageResult =
  | 'take'        // 白灯关着：取出相纸
  | 'ruined'      // 白灯开着：相纸一下子全黑（可以无限再放一张）
  | 'have_paper'  // 手里已经有相纸了
  | 'no_paper'    // 显影盘：手里没相纸，只是普通调查
  | 'too_bright'  // 显影盘：白灯开着，相纸毁了
  | 'too_dark'    // 显影盘：红灯也没开，什么都看不见（相纸留着）
  | 'develop'     // 显影盘：只有红光 → 显影成功
  | 'done';       // 已经冲出来了

export interface GarageState { whiteOn: boolean; redOn: boolean; hasPaper: boolean; developed: boolean }

export function garageEnlarger(s: GarageState): GarageResult {
  if (s.developed) return 'done';
  if (s.hasPaper) return 'have_paper';
  return s.whiteOn ? 'ruined' : 'take';
}

export function garageTray(s: GarageState): GarageResult {
  if (s.developed) return 'done';
  if (!s.hasPaper) return 'no_paper';
  if (s.whiteOn) return 'too_bright';
  return s.redOn ? 'develop' : 'too_dark';
}

/** 带 requires_item 的灯：没装好时拉绳只回反馈；背包里有道具就自动装上（不消耗） */
export type LampPull = 'need_item' | 'fit' | 'toggle';
export function lampPull(requiresItem: string | undefined, fitted: boolean, hasItem: boolean): LampPull {
  if (!requiresItem || fitted) return 'toggle';
  return hasItem ? 'fit' : 'need_item';
}

/** 现实层局部暗房：当前角色在带 dark_room_circuit 的触发区里、且这条电路上没有一盏灯亮着 → 套 0.85 黑暗 */
export const ROOM_DARK_ALPHA = 0.85;
export function roomDarkAlpha(baseAlpha: number, inDarkRoom: boolean, circuitLit: boolean): number {
  return inDarkRoom && !circuitLit ? Math.max(baseAlpha, ROOM_DARK_ALPHA) : baseAlpha;
}

/** P3 回声点：requires_tune 的只在被调频标亮（markedUntil > now）时触发；其余照旧 */
export function echoArmed(requiresTune: boolean, markedUntil: number, now: number): boolean {
  return !requiresTune || markedUntil > now;
}

/** P3 拍照点高亮：有 highlight_flag 时看它；没有就沿用 requires_flag（是否有效仍只看 requires_flag） */
export function photoHighlighted(requiresOk: boolean, highlightFlag: string | undefined, has: (f: string) => boolean): boolean {
  return requiresOk && (!highlightFlag || has(highlightFlag));
}

/** P5 开关 auto_off_s：返回本帧是否该自动跳闸 */
export function autoOffDue(on: boolean, offAt: number | undefined, now: number): boolean {
  return on && offAt !== undefined && now >= offAt;
}

/** 求提示的目标（已按主目标在前排好）：第一个主目标没用完提示就是它；用完了轮到第一个附属目标；都没有就退回第一个 */
export function pickHintObjective(ids: string[], isOptional: (id: string) => boolean, exhausted: (id: string) => boolean): string | null {
  const main = ids.find((id) => !isOptional(id));
  if (main && !exhausted(main)) return main;
  return ids.find(isOptional) ?? main ?? null;
}
