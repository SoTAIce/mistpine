// 网格 A*（8 方向，不切墙角）。纯逻辑。

export interface Pt { x: number; y: number }

export function findPath(
  w: number, h: number,
  passable: (tx: number, ty: number) => boolean,
  start: Pt, goal: Pt, maxNodes = 4000,
): Pt[] | null {
  const idx = (x: number, y: number) => y * w + x;
  if (start.x === goal.x && start.y === goal.y) return [goal];
  if (!inBounds(goal) || !passable(goal.x, goal.y)) return null;
  function inBounds(p: Pt) { return p.x >= 0 && p.y >= 0 && p.x < w && p.y < h; }

  const g = new Map<number, number>();
  const came = new Map<number, number>();
  const open: { i: number; f: number }[] = [];
  const closed = new Set<number>();
  const s = idx(start.x, start.y);
  const gi = idx(goal.x, goal.y);
  g.set(s, 0);
  open.push({ i: s, f: heur(start) });
  function heur(p: Pt) { const dx = Math.abs(p.x - goal.x), dy = Math.abs(p.y - goal.y); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); }

  let expanded = 0;
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[bi].f) bi = k;
    const cur = open.splice(bi, 1)[0].i;
    if (cur === gi) break;
    if (closed.has(cur)) continue;
    closed.add(cur);
    if (++expanded > maxNodes) return null;
    const cx = cur % w, cy = (cur - cx) / w;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || !passable(nx, ny)) continue;
      if (dx && dy && (!passable(cx + dx, cy) || !passable(cx, cy + dy))) continue;
      const ni = idx(nx, ny);
      const ng = g.get(cur)! + (dx && dy ? 1.414 : 1);
      if (ng < (g.get(ni) ?? Infinity)) {
        g.set(ni, ng); came.set(ni, cur);
        open.push({ i: ni, f: ng + heur({ x: nx, y: ny }) });
      }
    }
  }
  if (!came.has(gi)) return null;
  const out: Pt[] = [];
  for (let c = gi; c !== s; c = came.get(c)!) out.push({ x: c % w, y: Math.floor(c / w) });
  return out.reverse();
}

/** 从 (tx,ty) 向外找最近的可通行格（BFS，最多 radius 格）。 */
export function nearestPassable(w: number, h: number, passable: (x: number, y: number) => boolean, from: Pt, radius = 3): Pt | null {
  if (passable(from.x, from.y)) return from;
  for (let r = 1; r <= radius; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = from.x + dx, y = from.y + dy;
      if (x >= 0 && y >= 0 && x < w && y < h && passable(x, y)) return { x, y };
    }
  }
  return null;
}
