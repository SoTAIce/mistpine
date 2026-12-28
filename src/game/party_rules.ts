// 跨层队伍规则（systems §1.1 / §1.3，2026-12-03 修"队员被留在暗面回不来"）。纯函数，方便单测。
import type { LayerId, PartyMode } from '../types/data';
import { TILE } from '../core/units';

export interface PartyRuleMember { id: string; layer: LayerId; mode: PartyMode | 'active'; hidden: boolean; autoHidden: boolean }

/**
 * 穿红光点时谁一起过：当前角色 + 同一层所有"跟随"状态的队员（不再限 6 格；跟随者自动躲着的也一起出来过）。
 * "待命""守门"、自己主动躲着的人留在原层。
 */
export function crossGoers<T extends PartyRuleMember>(members: T[], active: T): T[] {
  return members.filter((m) => m === active || (m.layer === active.layer && m.mode === 'follow' && (!m.hidden || m.autoHidden)));
}

/**
 * 跨层切换（对讲机隔着红光说话）：当前角色或目标任一方在某个可用红光点附近即可。
 * 原规则要求两人都在同一个红光点附近，被留在远处的人就永远切不过去。
 */
export function canSwitchAcross(activeNearOpenGate: boolean, targetNearOpenGate: boolean): boolean {
  return activeNearOpenGate || targetNearOpenGate;
}

/** 地图上已经没有可用的红光点时，留在另一层的队员要收回当前角色这一层（否则永远回不来） */
export function strandedMembers<T extends PartyRuleMember>(members: T[], active: T, anyGateOpen: boolean): T[] {
  if (anyGateOpen) return [];
  return members.filter((m) => m !== active && m.layer !== active.layer);
}

export interface TrailPt { x: number; y: number }
/**
 * 跟随者的目标点：沿当前角色走过的轨迹往回量 dist。轨迹不够长（刚进图、刚换人、领队还没走远）时返回 null，
 * 跟随者原地站着——以前返回轨迹起点（= 领队脚下），进图散开的队友会立刻全挤到领队那一格，看起来只剩一个人。
 */
export function followTarget(trail: TrailPt[], active: TrailPt, dist: number): TrailPt | null {
  let acc = 0;
  let prev = { x: active.x, y: active.y };
  for (let i = trail.length - 1; i >= 0; i--) {
    const p = trail[i];
    const d = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (d > 0 && acc + d >= dist) { const t = (dist - acc) / d; return { x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t }; }
    acc += d; prev = p;
  }
  return null;
}

/** 进图散开站位的序号：当前角色 0，其余按队伍顺序 1、2、3…（当前角色不是 1 号时也不重号） */
export function spreadRank<T>(members: T[], active: T, m: T): number {
  if (m === active) return 0;
  return members.filter((x) => x !== active).indexOf(m) + 1;
}

/** 跟随者只跟同一层的当前角色；另一层的人原地等，当前角色回到那一层后接着跟（不会被瞬移穿层） */
export function followsAcrossLayer(followerLayer: LayerId, activeLayer: LayerId): boolean {
  return followerLayer === activeLayer;
}

/** 换位时依次试的格子（相对出生点） */
const SPREAD_TRY: [number, number][] = [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, -2]];
/**
 * 进图时跟随者站哪：原定位置 want 没问题就站那；是出口格、或已经有人站了，就在出生点周围换一格。
 * near = 离那点最近的空格，sees = 从出生点走直线到得了（不会隔着墙）。都不行就还站原定位置附近不是出口的地方。
 */
export function spreadSpot(want: TrailPt, home: TrailPt, near: (p: TrailPt) => TrailPt, isExit: (p: TrailPt) => boolean, taken: TrailPt[], sees: (p: TrailPt) => boolean): TrailPt {
  const busy = (p: TrailPt) => taken.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < TILE / 2);
  if (!isExit(want) && !busy(want)) return want;
  let spare: TrailPt | null = null;
  for (const [dx, dy] of SPREAD_TRY) {
    const p = near({ x: home.x + dx * TILE, y: home.y + dy * TILE });
    if (isExit(p) || !sees(p)) continue;
    if (!busy(p)) return p;
    spare ??= p;
  }
  return isExit(want) ? spare ?? want : want;
}

/** 点是否落在某个出口触发区里 */
export function onExitTile(triggers: { type: string; left: number; top: number; w: number; h: number }[], p: { x: number; y: number }): boolean {
  return triggers.some((t) => t.type === 'exit' && p.x >= t.left && p.x < t.left + t.w && p.y >= t.top && p.y < t.top + t.h);
}

/**
 * 叠影追谁（ch3_mechanics §15.2 #14）：当前角色在暗面就追当前角色（第一、二章的行为不变）；
 * 当前角色在现实层时追暗面里离它最近的、没躲起来的队员，不再追现实层的坐标。暗面没人时仍返回当前角色。
 */
export function monsterTarget<T extends { x: number; y: number; layer: string; hidden: boolean; map?: string | null }>(active: T, members: T[], from: { x: number; y: number }): T {
  if (active.layer === 'layer_dark') return active;
  const d = (m: T) => Math.hypot(m.x - from.x, m.y - from.y);
  return members.filter((m) => m.layer === 'layer_dark' && !m.hidden && !m.map).sort((a, b) => d(a) - d(b))[0] ?? active;
}
