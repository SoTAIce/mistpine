// 小修（2026-12-27）：换图时队友不再叠在同一个像素上（图书馆门口琼和雷恩）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { onExitTile, spreadSpot } from '../game/party_rules';
import { SPAWN_SPREAD } from '../game/ch2/objects';
import { nearestPassable } from '../world/pathfinding';
import { TILE } from '../core/units';

type P = { x: number; y: number };
/** 五个人从 spawn 进图，按 GameScene.loadMap 的顺序排位置 */
function enter(id: string, spawnId: string, n = 5) {
  const m = parseTiledMap(DATA.maps[id], id), sp = m.objects.find((o) => o.type === 'spawn' && o.props.spawn_id === spawnId)!;
  const solid = (x: number, y: number) => x < 0 || y < 0 || x >= m.width || y >= m.height || m.tiles.real_collision[y * m.width + x] >= 0;
  const near = (p: P): P => { const t = nearestPassable(m.width, m.height, (x, y) => !solid(x, y), { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) }, 2); return t ? { x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE } : p; };
  const at: P[] = [];
  for (let i = 0; i < n; i++) {
    const [dx, dy] = SPAWN_SPREAD[Math.min(i, SPAWN_SPREAD.length - 1)], want = near({ x: sp.x + dx * TILE, y: sp.y + dy * TILE });
    at.push(i ? spreadSpot(want, sp, near, (p) => onExitTile(m.triggers, p), at, () => true) : near(sp));
  }
  return { at, solid, exit: (p: P) => onExitTile(m.triggers, p) };
}
const apart = (at: P[]) => Math.min(...at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));

describe('进图散开站位', () => {
  it('图书馆、暗房：五个人各站一格，不在墙里，不在出口上', () => {
    for (const [map, sp] of [['map_library', 'spawn_from_main_street'], ['map_photo_darkroom', 'spawn_from_photo_shop']]) {
      const r = enter(map, sp);
      expect(apart(r.at), map).toBeGreaterThanOrEqual(TILE);
      for (const p of r.at.slice(1)) { expect(r.exit(p), map).toBe(false); expect(r.solid(Math.floor(p.x / TILE), Math.floor(p.y / TILE)), map).toBeFalsy(); }
    }
  });
  it('原来的位置没问题就不动；四面都堵住时退回能站的地方', () => {
    const want = { x: 40, y: 40 }, home = { x: 56, y: 40 };
    expect(spreadSpot(want, home, (p) => p, () => false, [home], () => true)).toBe(want);
    expect(spreadSpot(want, home, (p) => p, () => false, [want], () => false)).toBe(want);
  });
});
