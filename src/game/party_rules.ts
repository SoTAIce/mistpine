// 跨层队伍规则（systems §1.1 / §1.3，2026-12-03 修"队员被留在暗面回不来"）。纯函数，方便单测。
import type { LayerId, PartyMode } from '../types/data';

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
