// 【红灯换乘】lamp_red_gate（ch3_mechanics §7）。纯逻辑：灯的次数、分段、谁能进暗面、分队勾选。
// 状态：off →（雷恩干扰）on →（每过一趟 charges −1，用完 3 s 后）spent。两层同一个物件。
export const isRedLamp = (o: { type: string; props: Record<string, unknown> }): boolean => o.type === 'gate' && o.props.variant === 'red_lamp';

export const LAMP_SPENT_DELAY_S = 3;
export const TUNNEL_MAP = 'map_station_tunnel';
export const POOL_MAP = 'map_tower_pool';
export const THEO_DARK_VAR = 'var_ch3_theo_dark_entries';
export const KEEPER = 'char_felix';
const THEO = 'char_theo';

export const chargesOf = (s: Record<string, unknown>, props: Record<string, unknown>): number => Number(s.charges ?? props.charges ?? 1);
/** 能不能穿：亮着、而且还有趟数。用完到熄灭之间的 3 s 里灯还亮着，但不能再穿——不然会退回没有出路的那一段 */
export const lampUsable = (s: Record<string, unknown>, props: Record<string, unknown>): boolean => s.state === 'on' && chargesOf(s, props) > 0;

/** 隧道被两道铁闸（x33、x19）分成三段；只对现实层有意义 */
export type Section = 'A' | 'B' | 'C';
export const sectionAt = (tx: number): Section => (tx >= 33 ? 'A' : tx >= 19 ? 'B' : 'C');
/** 现实层里走在最前面的人在哪一段；没人在现实层返回 null */
export function frontSection(txs: number[]): Section | null { return txs.length ? sectionAt(Math.min(...txs)) : null; }
export const SUPPORT_SPAWN: Partial<Record<Section, string>> = { B: 'spawn_tunnel_b_support', C: 'spawn_tunnel_c_support' };

export interface DarkRule { forbid: string[]; limit: Record<string, number> }
/** 地图属性 dark_forbid（逗号分隔）/ dark_entry_limit（{角色: 次数}） */
export function darkRule(mapProps: Record<string, unknown>): DarkRule {
  let lim = mapProps.dark_entry_limit; // 地图里存成 JSON 字符串
  if (typeof lim === 'string') { try { lim = JSON.parse(lim); } catch { lim = null; } }
  return {
    forbid: String(mapProps.dark_forbid ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    limit: lim && typeof lim === 'object' ? (lim as Record<string, number>) : {},
  };
}
export function darkBlocked(id: string, r: DarkRule, entries: number): boolean {
  return r.forbid.includes(id) || (r.limit[id] !== undefined && entries >= r.limit[id]);
}

export interface PickEnv { ids: string[]; active: string; room: number; must: string[]; blocked: (id: string) => boolean }
/** 这个人的勾选能不能动；不能动时返回原因 */
export function pickLock(id: string, picks: string[], e: PickEnv): 'active' | 'must' | 'blocked' | 'theo_active' | null {
  if (e.blocked(id)) return 'blocked';
  if (id === e.active) return 'active';
  if (e.must.includes(id)) return 'must';
  if (id === THEO && e.active === KEEPER) return 'theo_active';
  void picks;
  return null;
}
/**
 * 规整勾选：当前角色和必须去的人固定；进不去的人剔掉；西奥去的时候固定由菲利克斯守灯（§7.3）；不超过空位。
 * last：刚勾上的人——西奥和菲利克斯只能去一个，谁后勾谁去。
 */
export function lampPicks(want: string[], e: PickEnv, last?: string): string[] {
  const fixed = [e.active, ...e.must].filter((id, i, a) => e.ids.includes(id) && a.indexOf(id) === i);
  let rest = e.ids.filter((id) => want.includes(id) && !fixed.includes(id) && !pickLock(id, want, e));
  const has = (id: string) => rest.includes(id) || fixed.includes(id);
  if (has(THEO) && rest.includes(KEEPER)) rest = rest.filter((id) => id !== (last === KEEPER && !fixed.includes(THEO) ? THEO : KEEPER));
  if (last && rest.includes(last)) rest = [last, ...rest.filter((id) => id !== last)];
  const picked = [...fixed, ...rest].slice(0, e.room);
  return e.ids.filter((id) => picked.includes(id));
}
/** 面板打开时的默认勾选：菲利克斯留守，其他人去 */
export const defaultLampPicks = (e: PickEnv): string[] => lampPicks(e.ids.filter((id) => id !== KEEPER || e.active === KEEPER), e);
export function toggleLampPick(picks: string[], id: string, e: PickEnv): string[] {
  if (pickLock(id, picks, e)) return picks;
  return picks.includes(id) ? lampPicks(picks.filter((p) => p !== id), e) : lampPicks([...picks, id], e, id);
}

export type LampState = { state: string; charges: number };
/**
 * 兜底：现在这个位置已经没有任何一盏灯能用、也没有能点的，就把该走的那盏恢复成"没点亮、还能过一趟"。
 * 正常走法碰不到（单测把所有走法枚举过），只防脏存档。返回要恢复的灯；不需要返回 null。
 */
export function rescueLamp(where: 'dark' | Section, lamps: Record<1 | 2 | 3, LampState>): 1 | 2 | 3 | null {
  const ok = (n: 1 | 2 | 3) => lamps[n].state === 'off' || (lamps[n].state === 'on' && lamps[n].charges > 0);
  if (where === 'C') return null;
  if (where === 'A') return ok(1) ? null : 1;
  if (where === 'B') return ok(2) ? null : 2;
  return ok(2) || ok(3) ? null : 3;
}
