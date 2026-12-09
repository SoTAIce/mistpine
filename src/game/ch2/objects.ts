// 第二章对象规则：requires_flag / skip_if_flag 门控、gate_river_signal 三态、dark_unplayable、shared 噪声（ch2_mechanics §4.6、§9.3）。纯逻辑。

/**
 * 对象是否出现（采纳关卡 #11）：满足 skip_if_flag 就隐藏；requires_flag 不满足也隐藏。
 * 第一章里这几种类型的 requires_flag 有自己的语义（出口锁、拍照点有效性、叠影生成），这里不管它们的 requires_flag。
 */
export const REQUIRES_FLAG_OWN_SEMANTICS = new Set(['exit', 'photo_spot', 'photo_secret', 'monster', 'trigger', 'checkpoint']);

export function objectPresent(type: string, props: Record<string, unknown>, hasFlag: (f: string) => boolean): boolean {
  const skip = props.skip_if_flag;
  if (skip && hasFlag(String(skip))) return false;
  const req = props.requires_flag;
  if (req && !REQUIRES_FLAG_OWN_SEMANTICS.has(type) && !hasFlag(String(req))) return false;
  return true;
}

// ── 红光点 ──
/** 可用（能穿、算安全区）的红光点状态。spent 等同 closed（§4.6.2）。 */
export function gateUsable(state: unknown): boolean { return state === 'open'; }
/** 能当窥视起点的状态（第一章：只要不是 closed；第二章：spent 也不行） */
export function gatePeekable(state: unknown): boolean { return state !== 'closed' && state !== 'spent'; }

/**
 * gate_river_signal 显示图：state == open → lit；暗面且 transition == powering → flicker；
 * 现实在 powering 时显示 lit；其余（broken / spent）→ broken。
 */
export function signalArt(state: string, transition: string | null, dark: boolean): 'broken' | 'flicker' | 'lit' {
  if (state === 'open') return 'lit';
  if (transition === 'powering') return dark ? 'flicker' : 'lit';
  return 'broken';
}

/** 状态机：broken →(点亮) open →(全队过完 3 s) spent。返回新状态或 null（不合法） */
export function signalNext(state: string, ev: 'light' | 'crossed_done'): string | null {
  if (ev === 'light' && state === 'broken') return 'open';
  if (ev === 'crossed_done' && state === 'open') return 'spent';
  return null;
}

/** dark_unplayable 的图：没有红光点、没有叠影、不能进暗面 */
export function darkUnplayable(mapProps: Record<string, unknown>): boolean { return mapProps.dark_unplayable === true || mapProps.dark_unplayable === 'true'; }

/** 现实层命中 shared 噪声对象 → 暗面同位置的声波半径（非 shared 或暗面命中 → 0） */
export function sharedEcho(props: Record<string, unknown>, sync: string, hitLayer: 'layer_real' | 'layer_dark', echo = 80): number {
  if (hitLayer !== 'layer_real') return 0;
  return sync === 'shared' || props.sync === 'shared' ? Number(props.dark_radius ?? echo) : 0;
}
