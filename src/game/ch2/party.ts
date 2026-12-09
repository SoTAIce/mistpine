// 第二章队伍规则：层上限、分队面板、force_roster、自动收回、support_spawn、跨图成员（ch2_mechanics §3）。纯逻辑。
import type { LayerId } from '../../types/data';

export const ROSTER_ORDER = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
export interface LayerCap { real: number; dark: number }

export interface PMember { id: string; layer: LayerId; mode: string; hidden: boolean; autoHidden: boolean; map?: string | null; switchable?: boolean }

/** 花名册按固定顺序排（切换键 1–5） */
export function sortRoster(ids: string[]): string[] {
  const rank = (id: string) => { const i = ROSTER_ORDER.indexOf(id); return i < 0 ? 50 + ids.indexOf(id) : i; };
  return [...ids].sort((a, b) => rank(a) - rank(b));
}

/** 在当前地图上的成员（member.map 为空 = 跟着当前图） */
export const onMap = (m: PMember, mapId: string): boolean => !m.map || m.map === mapId;

export function countIn<T extends PMember>(members: T[], layer: LayerId, mapId: string): number {
  return members.filter((m) => onMap(m, mapId) && m.layer === layer).length;
}

export const capOf = (cap: LayerCap, layer: LayerId): number => (layer === 'layer_dark' ? cap.dark : cap.real);

export interface CrossPlan<T> { goers: T[]; needPanel: boolean; blocked: string | null }

/**
 * 穿红光点的计划：goers = 当前角色 + 同层跟随者（沿用第一章）；
 * 去暗面时若 goers + 暗面已有 > 上限：需要分队面板；暗面已满：拒绝。暗面 → 现实不限。
 */
export function planCross<T extends PMember>(members: T[], active: T, to: LayerId, cap: LayerCap, mapId: string, goersBase: T[]): CrossPlan<T> {
  const there = countIn(members, to, mapId);
  const limit = capOf(cap, to);
  if (there >= limit) return { goers: [], needPanel: false, blocked: `暗面里已经有 ${there} 个人了` };
  if (there + goersBase.length > limit) return { goers: goersBase, needPanel: true, blocked: null };
  return { goers: goersBase, needPanel: false, blocked: null };
}

/** 分队面板默认勾选：当前角色 + 跟随队列前几位，最多到上限；force_roster 时按剧本 */
export function defaultPicks(goers: string[], activeId: string, room: number, force?: { dark?: string[]; stay?: string[] } | null): string[] {
  if (force?.dark) return [activeId, ...force.dark.filter((id) => id !== activeId && goers.includes(id))].slice(0, room);
  const rest = goers.filter((id) => id !== activeId && !(force?.stay ?? []).includes(id));
  return [activeId, ...rest].slice(0, room);
}

/** 面板里切换勾选：当前角色固定、锁定的不能改、不能超过 room */
export function togglePick(picks: string[], id: string, activeId: string, room: number, locked: string[] = []): string[] {
  if (id === activeId || locked.includes(id)) return picks;
  if (picks.includes(id)) return picks.filter((p) => p !== id);
  return picks.length >= room ? picks : [...picks, id];
}

/**
 * 自动收回（§3.3-1）：没有可用红光点时另一层的人回到当前角色身边；
 * 当前角色在暗面时只收到暗面满 4 人为止，其余留在现实层。
 */
export function recallList<T extends PMember>(members: T[], active: T, anyGateOpen: boolean, cap: LayerCap, mapId: string): T[] {
  if (anyGateOpen) return [];
  const strand = members.filter((m) => m !== active && onMap(m, mapId) && m.layer !== active.layer);
  if (active.layer !== 'layer_dark') return strand;
  const room = Math.max(0, cap.dark - countIn(members, 'layer_dark', mapId));
  return strand.slice(0, room);
}

/**
 * 换图（§3.3-2）：新图有 support_spawn 时，留在当前角色另一层的人不跟去新图的暗面，
 * 而是出现在新图现实层的 support_spawn，mode wait。返回每个人的落点决定。
 */
export function mapChangePlacement<T extends PMember>(members: T[], active: T, supportSpawn: string | null): { m: T; where: 'with_active' | 'support_spawn' }[] {
  return members.map((m) => {
    if (m === active || !supportSpawn) return { m, where: 'with_active' as const };
    return { m, where: m.layer !== active.layer ? 'support_spawn' as const : 'with_active' as const };
  });
}

/** 能不能切到这个人（跨图、不可切换） */
export function switchBlock(m: PMember & { name?: string }, mapId: string, greyText?: string | null): string | null {
  if (m.switchable === false) return greyText || `${m.name ?? '这个人'}现在不能换过去`;
  if (!onMap(m, mapId)) return '不在这里';
  return null;
}
