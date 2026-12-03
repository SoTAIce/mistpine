import mainSrc from '../main.ts?raw';
// 试玩反馈第一轮（GDD §11 #46–49）：出口寻路、目标数据、对话记录、调试面板开关
import { describe, expect, it } from 'vitest';
import { AWAITING_LEVEL_OBJECTS, DATA } from '../data';
import { parseTiledMap, type ParsedMap } from '../world/tiled';
import { arrowPlacement, exitEdges, layoutOverview, nextExitToward, routeToMap, type ExitEdge } from '../world/guide';
import { DialogueLog, LOG_LIMIT } from '../core/dialogue_log';
import { readSave, writeSave, type SaveData } from '../core/save';
import { debugAllowed } from '../ui/debug';
import { wallSegments } from '../ui/sketch_map';

const ch1 = Object.keys(DATA.maps).filter((id) => !id.startsWith('map_test')).map((id) => parseTiledMap(DATA.maps[id], id));
const edges = exitEdges(ch1);

describe('出口寻路', () => {
  it('第一章地图出入口互通', () => {
    for (const a of ch1) for (const b of ch1) expect(routeToMap(edges, a.id, b.id), `${a.id} → ${b.id}`).not.toBeNull();
  });
  it('后屋 → 北岭外围：主街 → 松林 → 外围', () => {
    const r = routeToMap(edges, 'map_backroom', 'map_northridge_outskirts')!;
    expect(r.map((e) => e.to)).toEqual(['map_main_street', 'map_forest_edge', 'map_northridge_outskirts']);
    expect(nextExitToward(edges, 'map_backroom', 'map_northridge_outskirts')?.id).toBe('exit_backroom_to_main_street');
    expect(nextExitToward(edges, 'map_main_street', 'map_school')?.id).toBe('exit_main_street_to_school');
  });
  it('同一张图返回空路线；到不了返回 null', () => {
    expect(routeToMap(edges, 'map_school', 'map_school')).toEqual([]);
    expect(nextExitToward(edges, 'map_school', 'map_school')).toBeNull();
    expect(routeToMap(edges, 'map_school', 'map_nowhere')).toBeNull();
  });
  it('锁着的出口优先绕开，全锁时仍给出方向', () => {
    const g: ExitEdge[] = [
      { id: 'a_b', from: 'a', to: 'b', x: 0, y: 0, requires: 'flag_x' },
      { id: 'a_c', from: 'a', to: 'c', x: 0, y: 0 },
      { id: 'c_b', from: 'c', to: 'b', x: 0, y: 0 },
    ];
    expect(nextExitToward(g, 'a', 'b', () => false)?.id).toBe('a_c');
    expect(nextExitToward(g, 'a', 'b', () => true)?.id).toBe('a_b');
    expect(nextExitToward(g.slice(0, 1), 'a', 'b', () => false)?.id).toBe('a_b');
  });
});

describe('目标 target', () => {
  it('第一章每个目标都有 target，且地图和物件存在', () => {
    const byId = new Map<string, ParsedMap>(ch1.map((m) => [m.id, m]));
    for (const [id, o] of Object.entries(DATA.objectives)) {
      if (id === 'obj_test_explore') continue;
      expect(o.target, id).toBeTruthy();
      const m = byId.get(o.target!.map);
      expect(m, `${id} 地图`).toBeTruthy();
      if (AWAITING_LEVEL_OBJECTS.has(`${o.target!.map}:${o.target!.object}`)) continue;
      expect([...m!.objects, ...m!.triggers].some((x) => x.id === o.target!.object), `${id} → ${o.target!.object}`).toBe(true);
    }
  });
});

describe('小镇总览布局', () => {
  it('以主街为中心摆开全部第一章地图，互不重叠', () => {
    const lay = layoutOverview(ch1, edges, 'map_main_street');
    expect(lay.size).toBe(ch1.length);
    const rs = [...lay.values()];
    for (const a of rs) for (const b of rs) {
      if (a === b) continue;
      const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(hit, `${a.id} 与 ${b.id} 重叠`).toBe(false);
    }
    const ms = lay.get('map_main_street')!, gh = lay.get('map_gray_house')!, sc = lay.get('map_school')!, fo = lay.get('map_forest_edge')!;
    expect(gh.x + gh.w).toBeLessThanOrEqual(ms.x); // 格雷家在主街西
    expect(sc.x).toBeGreaterThanOrEqual(ms.x + ms.w); // 学校在主街东
    expect(fo.y + fo.h).toBeLessThanOrEqual(ms.y); // 松林在主街北
    expect(lay.get('map_backroom')!.scale).toBe(0.5); // 室内缩小
  });
});

describe('屏幕边缘箭头', () => {
  const view = { x: 0, y: 0, w: 320, h: 180 };
  it('目标在屏幕内 → 放在目标处', () => {
    const p = arrowPlacement(view, { x: 160, y: 90 }, { x: 200, y: 100 });
    expect(p.onScreen).toBe(true);
    expect([p.x, p.y]).toEqual([200, 100]);
  });
  it('目标在屏幕外 → 贴边，朝目标方向', () => {
    const p = arrowPlacement(view, { x: 160, y: 90 }, { x: 1000, y: 90 }, 10);
    expect(p.onScreen).toBe(false);
    expect(p.x).toBeCloseTo(310);
    expect(p.y).toBeCloseTo(90);
    const q = arrowPlacement(view, { x: 160, y: 90 }, { x: 160, y: -500 }, 10);
    expect(q.y).toBeCloseTo(10);
  });
});

describe('对话记录', () => {
  it('超过 300 条只留最新的', () => {
    const log = new DialogueLog();
    for (let i = 0; i < LOG_LIMIT + 25; i++) log.line('char_theo', '西奥', `第 ${i} 句`);
    expect(log.entries).toHaveLength(LOG_LIMIT);
    expect(log.entries[0]).toMatchObject({ text: '第 25 句' });
    expect(log.entries[LOG_LIMIT - 1]).toMatchObject({ text: `第 ${LOG_LIMIT + 24} 句` });
  });
  it('同一句连续记录只算一次；选项记下选了哪个；对讲机单独标出', () => {
    const log = new DialogueLog();
    log.line('char_june', '琼', '走吧。'); log.line('char_june', '琼', '走吧。');
    log.choice(['好', '不好'], 1); log.choice(['好', '不好'], 1);
    log.radio('char_june', '琼', '听到吗？');
    expect(log.entries.map((e) => e.kind)).toEqual(['line', 'choice', 'choice', 'radio']);
    expect(log.entries[1]).toEqual({ kind: 'choice', options: ['好', '不好'], picked: 1 });
  });
  it('随存档保存、读回；坏数据被忽略', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage;
    const log = new DialogueLog();
    log.line('narrator', '', '雨还在下。'); log.choice(['A', 'B'], 0); log.radio('char_felix', '菲利克斯', '收到。');
    writeSave('2', { save_version: 1, party: [], dialogue_log: log.toSave(), visited_maps: ['map_backroom'] } as unknown as SaveData, storage);
    const back = readSave('2', storage)!;
    const log2 = new DialogueLog();
    log2.load([...(back.dialogue_log ?? []), null, { kind: 'bogus' }, 42]);
    expect(log2.entries).toEqual(log.entries);
    expect(back.visited_maps).toEqual(['map_backroom']);
    const old = new DialogueLog(); old.load(undefined);
    expect(old.entries).toEqual([]);
    const big = new DialogueLog(); big.load(Array.from({ length: 400 }, (_, i) => ({ kind: 'line', speaker: 's', name: 'n', text: String(i) })));
    expect(big.entries).toHaveLength(LOG_LIMIT);
    expect(big.entries[0]).toMatchObject({ text: '100' });
  });
});

describe('调试面板开关（GDD §11 #49）', () => {
  it('只在开发模式或 ?debug 时可用', () => {
    expect(debugAllowed('', false)).toBe(false);
    expect(debugAllowed('?testkit', false)).toBe(false);
    expect(debugAllowed('?debug', false)).toBe(true);
    expect(debugAllowed('?noart&debug', false)).toBe(true);
    expect(debugAllowed('', true)).toBe(true);
  });
  it('正式构建里 ?testkit 和调试面板同一规则：main.ts 只在 debugAllowed() 时加载测试工具', () => {
    const src: string = mainSrc;
    const line = src.split('\n').find((l: string) => l.includes("import('./dev/testkit')"));
    expect(line).toBeDefined();
    expect(line).toMatch(/debugAllowed\(\)/);
    expect(src).not.toMatch(/has\('testkit'\)/);
  });
});

describe('手绘地图轮廓', () => {
  it('一块 2×1 的墙合并成 4 段线', () => {
    const solid = (x: number, y: number) => (x === 1 || x === 2) && y === 1;
    const segs = wallSegments(4, 3, solid);
    expect(segs).toHaveLength(4);
    expect(segs).toContainEqual([1, 1, 3, 1]);
    expect(segs).toContainEqual([1, 2, 3, 2]);
  });
});
