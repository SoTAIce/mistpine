// 被抓回 / 读检查点后的站位（R-4，2026-12-14）：纯逻辑。
// 检查点快照是"队长走进检查点那一刻"存的，跟随者那时还拖在身后 3–4 格——第 5 段桥头正好落在 2 号叠影的 x9 巡逻线上，
// 读回来站着不动也被抓。这里把同层跟随者收拢到队长身边离巡逻线远的空格；队长本人离巡逻线太近时，挪到检查点区域里最远的格。
import { TILE, HALF_TILE } from '../core/units';

export interface Pt { x: number; y: number }
export interface Rect { left: number; top: number; w: number; h: number }

/** 离巡逻线至少这么远才算安全（呼吸 24 px、走路 16 px 都传不到） */
export const RESPAWN_CLEAR_PX = 2 * TILE;
/** 跟随者收拢时在队长周围找空格的偏移（格），按顺序优先 */
export const GATHER_OFFSETS: [number, number][] = [[-1, 0], [1, 0], [0, 1], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, 2], [0, -2]];

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** 离所有巡逻线 / 叠影当前位置的最近距离（px）。patrols 每条是一串节点（首尾相连往返） */
export function patrolClearance(p: Pt, patrols: Pt[][], points: Pt[] = []): number {
  let d = Infinity;
  for (const path of patrols) {
    if (path.length === 1) d = Math.min(d, Math.hypot(p.x - path[0].x, p.y - path[0].y));
    for (let i = 0; i + 1 < path.length; i++) d = Math.min(d, segDist(p, path[i], path[i + 1]));
    if (path.length > 2) d = Math.min(d, segDist(p, path[path.length - 1], path[0]));
  }
  for (const q of points) d = Math.min(d, Math.hypot(p.x - q.x, p.y - q.y));
  return d;
}

/**
 * 队长离巡逻线 < minClear：在检查点区域 rect 里挑一个可走、离巡逻线最远的格（同样远取离原位置近的）。
 * 本来就够远、没有区域、或区域里没有更好的格 → null（不挪）。
 */
export function safeRespawnPoint(cur: Pt, rect: Rect | null, free: (tx: number, ty: number) => boolean, patrols: Pt[][], points: Pt[] = [], minClear = RESPAWN_CLEAR_PX): Pt | null {
  const c0 = patrolClearance(cur, patrols, points);
  if (c0 >= minClear || !rect) return null;
  let best: { p: Pt; c: number; d: number } | null = null;
  const tx0 = Math.floor(rect.left / TILE), ty0 = Math.floor(rect.top / TILE);
  const tx1 = Math.ceil((rect.left + rect.w) / TILE), ty1 = Math.ceil((rect.top + rect.h) / TILE);
  for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
    if (!free(tx, ty)) continue;
    const p = { x: tx * TILE + HALF_TILE, y: ty * TILE + HALF_TILE };
    const c = Math.min(patrolClearance(p, patrols, points), 6 * TILE); // 够远之后不再追求更远，改比离原位置近
    const d = Math.hypot(p.x - cur.x, p.y - cur.y);
    if (!best || c > best.c || (c === best.c && d < best.d)) best = { p, c, d };
  }
  return best && best.c > c0 ? best.p : null;
}

/**
 * 跟随者收拢到队长身边：每人一个不重复的空格，先挑离巡逻线够远的（按 GATHER_OFFSETS 顺序），都不够远就按离巡逻线远近挑。
 * 返回和 n 一样长的位置表（找不到空格的人站队长脚下）。
 */
export function gatherSpots(leader: Pt, n: number, free: (tx: number, ty: number) => boolean, patrols: Pt[][], points: Pt[] = [], minClear = RESPAWN_CLEAR_PX): Pt[] {
  const lx = Math.floor(leader.x / TILE), ly = Math.floor(leader.y / TILE);
  const cands = GATHER_OFFSETS.map(([dx, dy], i) => ({ tx: lx + dx, ty: ly + dy, i }))
    .filter((c) => free(c.tx, c.ty))
    .map((c) => { const p = { x: c.tx * TILE + HALF_TILE, y: c.ty * TILE + HALF_TILE }; return { p, i: c.i, ok: patrolClearance(p, patrols, points) >= minClear, c: patrolClearance(p, patrols, points) }; });
  cands.sort((a, b) => (a.ok === b.ok ? (a.ok ? a.i - b.i : b.c - a.c) : a.ok ? -1 : 1));
  return Array.from({ length: n }, (_, k) => cands[k]?.p ?? { ...leader });
}
