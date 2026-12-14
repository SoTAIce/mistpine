// R-4（2026-12-14）：被抓回 / 读检查点后，同层跟随者收拢到队长身边、队长避开巡逻线。
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { GATHER_OFFSETS, RESPAWN_CLEAR_PX, gatherSpots, patrolClearance, safeRespawnPoint } from '../game/respawn';

const T = 16, c = (tx: number, ty: number) => ({ x: tx * T + 8, y: ty * T + 8 });
const open = () => true;
// 河湾桥 2 号叠影：x9 南北巡逻 (9,4) ↔ (9,18)
const BANK = [[c(9, 4), c(9, 18)]];

describe('patrolClearance', () => {
  it('到线段的距离；单点、叠影当前位置也算', () => {
    expect(patrolClearance(c(12, 10), BANK)).toBe(3 * T);
    expect(patrolClearance(c(9, 2), BANK)).toBe(2 * T); // 线段端点外
    expect(patrolClearance(c(12, 10), [], [c(12, 12)])).toBe(2 * T);
    expect(patrolClearance(c(0, 0), [])).toBe(Infinity);
  });
});

describe('gatherSpots：跟随者收拢到队长身边', () => {
  it('队长在桥头广场 (12,5)：三个跟随者都在 2 格内、彼此不重叠、离 x9 巡逻线 ≥ 2 格', () => {
    const spots = gatherSpots(c(12, 5), 3, open, BANK);
    expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size).toBe(3);
    for (const p of spots) {
      expect(Math.hypot(p.x - c(12, 5).x, p.y - c(12, 5).y)).toBeLessThanOrEqual(2 * T);
      expect(patrolClearance(p, BANK)).toBeGreaterThanOrEqual(RESPAWN_CLEAR_PX);
    }
  });
  it('没有巡逻线：按偏移顺序（左、右、下……），跳过墙', () => {
    expect(gatherSpots(c(5, 5), 2, open, [])).toEqual([c(5 + GATHER_OFFSETS[0][0], 5), c(5 + GATHER_OFFSETS[1][0], 5)]);
    const noLeft = (tx: number) => tx !== 4;
    expect(gatherSpots(c(5, 5), 1, noLeft, [])).toEqual([c(6, 5)]);
  });
  it('四周全是墙：站队长脚下', () => {
    expect(gatherSpots(c(5, 5), 1, () => false, [])).toEqual([c(5, 5)]);
  });
});

describe('safeRespawnPoint：队长离巡逻线太近时挪到检查点区域里最远的格', () => {
  it('河湾桥进图检查点 cp_river_bridge（x2–8,y2–6），出生点 (8,6) 离 x9 只 1 格 → 挪到区域里离线 ≥ 2 格的格', () => {
    const rect = { left: 2 * T, top: 2 * T, w: 7 * T, h: 5 * T };
    const q = safeRespawnPoint(c(8, 6), rect, open, BANK)!;
    expect(q).not.toBeNull();
    expect(patrolClearance(q, BANK)).toBeGreaterThanOrEqual(RESPAWN_CLEAR_PX);
    expect(q.x).toBeGreaterThanOrEqual(2 * T);
    expect(q.y).toBeLessThan(7 * T);
  });
  it('本来就够远 / 没有检查点区域（cp_bridge_chase 这类事件检查点）：不挪', () => {
    expect(safeRespawnPoint(c(12, 5), { left: 12 * T, top: 2 * T, w: 2 * T, h: 8 * T }, open, BANK)).toBeNull();
    expect(safeRespawnPoint(c(8, 6), null, open, BANK)).toBeNull();
  });
});

describe('真地图：河湾桥两个检查点', () => {
  const w = parseTiledMap(DATA.maps.map_river_bridge as never, 'map_river_bridge');
  const bank = w.paths.path_bridge_bank?.pts ?? [];
  const deck = w.paths.path_bridge_deck?.pts ?? [];
  const patrols = [bank, deck].filter((p) => p.length);
  const solid = (tx: number, ty: number) => {
    const l = w.tiles.dark_collision;
    return !!l && l[ty * w.width + tx] >= 0;
  };
  const free = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < w.width && ty < w.height && !solid(tx, ty);

  it('cp_river_bridge：从出生点 (8,6) 读回时会被挪开，且挪到的格和收拢的跟随者都离巡逻线 ≥ 2 格', () => {
    expect(bank.length).toBeGreaterThan(0);
    const t = w.triggers.find((x) => x.id === 'cp_river_bridge')!;
    const q = safeRespawnPoint(c(8, 6), t, free, patrols)!;
    expect(q).not.toBeNull();
    expect(patrolClearance(q, patrols)).toBeGreaterThanOrEqual(RESPAWN_CLEAR_PX);
    for (const p of gatherSpots(q, 3, free, patrols)) expect(patrolClearance(p, patrols)).toBeGreaterThanOrEqual(RESPAWN_CLEAR_PX);
  });
});

describe('GameScene 接线', () => {
  it('applySave（被抓回检查点、读档都走它）最后调用 regroupAtCheckpoint，只管暗面、只收跟随者', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const apply = src.slice(src.indexOf('  applySave(s: SaveData)'), src.indexOf('  canManualSave()'));
    expect(apply).toContain('this.regroupAtCheckpoint(this.checkpoint.id)');
    expect(apply).toContain("a.layer !== 'layer_dark'");
    expect(apply).toContain("m.mode === 'follow'");
    expect(src.slice(src.indexOf('  restoreCheckpoint('), src.indexOf('  buildSave('))).toContain('this.applySave(');
  });

  it('进图（有进图检查点）时也先收拢再存检查点', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const load = src.slice(src.indexOf('  loadMap(mapId: string'), src.indexOf('  spawnMapMonster('));
    const i = load.indexOf('if (cp) this.regroupAtCheckpoint(cp);'), j = load.indexOf('if (cp) this.setCheckpoint(cp);');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(j);
  });
});
