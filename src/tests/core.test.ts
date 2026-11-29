import { describe, expect, it } from 'vitest';
import { DATA, collectMaps, validateData } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { previewCheck, rollCheck, type CheckContext } from '../core/d20';
import { seededRng } from '../core/rng';
import { NoiseField } from '../systems/noise';
import { AfterimageBrain, type BrainEnv } from '../systems/afterimage';
import { findPath } from '../world/pathfinding';
import { parseTiledMap } from '../world/tiled';
import { migrate, readSave, writeSave, type SaveData } from '../core/save';
import type { DialogueCheck, StatId } from '../types/data';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

describe('data', () => {
  it('所有数据通过引用校验', () => {
    expect(validateData()).toEqual([]);
  });
  it('测试地图能解析出两层图层和对象', () => {
    const m = parseTiledMap(DATA.maps.map_test_town, 'map_test_town');
    expect(m.id).toBe('map_test_town');
    for (const l of ['real_ground', 'real_collision', 'dark_ground', 'dark_collision', 'dark_moss', 'noisy']) expect(m.tiles[l]).toHaveLength(m.width * m.height);
    expect(m.objects.find((o) => o.id === 'gate_test_hall')?.props.state).toBe('broken');
    expect(m.paths.path_hall.pts.length).toBeGreaterThan(2);
    expect(m.objects.find((o) => o.id === 'inspect_blackboard')?.props.on_interact).toEqual([{ type: 'give_clue', clue: 'clue_symbol_tower' }]);
  });
});

describe('maps', () => {
  it('子目录里的关卡地图按地图属性 id 收录，非地图 JSON 跳过，外部 tileset 给警告', () => {
    const fake = { layers: [], tilesets: [{ firstgid: 1, source: 'x.tsx' }], properties: [{ name: 'id', type: 'string', value: 'map_school' }] };
    const r = collectMaps({ './maps/map_test_town.json': DATA.maps.map_test_town, './maps/ch1/school.json': fake, './maps/ch1/notes.json': { foo: 1 } });
    expect(Object.keys(r.maps).sort()).toEqual(['map_school', 'map_test_town']);
    expect(r.entries.find((e) => e.id === 'map_school')?.folder).toBe('ch1');
    expect(r.warnings.some((w) => w.includes('外部 tileset'))).toBe(true);
  });
});

describe('state', () => {
  it('消耗品有上限，关键道具设 flag', () => {
    const s = newState();
    expect(s.giveItem('item_battery', 10)).toBe(4);
    expect(s.giveItem('item_battery')).toBe(0);
    s.giveItem('item_dad_camera');
    expect(s.hasFlag('flag_has_camera')).toBe(true);
  });
  it('线索 variants 按 flag 取详情', () => {
    const s = newState();
    s.giveClue('clue_darkroom_locked');
    s.setFlag('flag_sheriff_check_fail');
    expect(s.clueDetail('clue_darkroom_locked').detail).toContain('现场照片');
  });
  it('目标按 flag 自动完成', () => {
    const s = newState();
    s.addObjective('obj_find_out');
    s.setFlag('flag_sheriff_check_pass');
    expect(s.d.objectives.done).toContain('obj_find_out');
  });
});

describe('dialogue', () => {
  it('开场对白：分支、set_flags、give', () => {
    const s = newState();
    const d = DATA.dialogues.dlg_ch1_backroom_open;
    expect(DialogueRunner.canStart(d, s)).toBe(false);
    s.setFlag('flag_prologue_done');
    const r = new DialogueRunner('dlg_ch1_backroom_open', d, s);
    let v = r.view();
    while (v.kind === 'line') v = r.advance();
    expect(v.kind).toBe('choices');
    expect(s.hasClue('clue_ezra_missing')).toBe(true);
    v = r.choose(2);
    expect(s.hasFlag('flag_theo_mentions_school')).toBe(true);
    while (v.kind === 'line') v = r.advance();
    expect(v.kind).toBe('choices');
    v = r.choose(0);
    while (v.kind === 'line') v = r.advance();
    expect(v.kind).toBe('end');
    expect(s.hasFlag('flag_clueboard_unlocked')).toBe(true);
  });
  it('require_flags 过滤选项', () => {
    const s = newState();
    const r = new DialogueRunner('dlg_test_guide', DATA.dialogues.dlg_test_guide, s);
    let v = r.advance();
    expect(v.kind === 'choices' && v.choices.length).toBe(4);
    s.setFlag('flag_test_secret');
    v = r.view();
    expect(v.kind === 'choices' && v.choices.length).toBe(5);
  });
  it('检定节点跳到成功/失败节点', () => {
    const s = newState();
    s.setFlag('flag_ezra_missing_known');
    const r = new DialogueRunner('dlg_ch1_sheriff_check', DATA.dialogues.dlg_ch1_sheriff_check, s);
    let v = r.advance();
    expect(v.kind).toBe('check');
    v = r.resolveCheck('fail');
    expect(s.hasFlag('flag_sheriff_check_fail')).toBe(true);
    expect(s.hasClue('clue_darkroom_locked')).toBe(true);
  });
});

describe('d20', () => {
  const check = DATA.dialogues.dlg_ch1_sheriff_check.nodes.sheriff_002.check as DialogueCheck;
  const mk = (flags: string[], marked: string[]): CheckContext => ({
    stats: Object.fromEntries(Object.entries(DATA.characters).map(([k, c]) => [k, c.stats])) as Record<string, Record<StatId, number>>,
    names: {}, hasFlag: (f) => flags.includes(f), itemCount: () => 0, marked: new Set(marked), marker: 'char_theo',
    bonus_cap: 5, stat_offset: 2, mark_bonus: 2,
  });
  it('西奥出面、出示照片 → +3，需 9 以上，60%', () => {
    const p = previewCheck(check, 'char_theo', mk(['flag_showed_gray_spot_photos'], ['obj_sheriff_folder']));
    expect(p.mod + p.bonus_total).toBe(3);
    expect(p.chance).toBeCloseTo(0.6);
  });
  // 注意：systems §5.6 的示例把属性修正也算进 +5 上限（得 70%），
  // 但 §5.2 公式和 data_schema §7 伪代码只给情境加值封顶。这里按伪代码：修正 +2，加值 +4，共 +6 → 75%。
  it('菲利克斯 + 照片 + 标记 → 修正 +2、加值 +4，75%', () => {
    const p = previewCheck(check, 'char_felix', mk(['flag_showed_gray_spot_photos'], ['obj_sheriff_folder']));
    expect(p.mod).toBe(2);
    expect(p.bonus_total).toBe(4);
    expect(p.chance).toBeCloseTo(0.75);
  });
  it('西奥本人出面时标记不加值', () => {
    const p = previewCheck(check, 'char_theo', mk([], ['obj_sheriff_folder']));
    expect(p.bonus_total).toBe(0);
  });
  it('什么都不准备、西奥出面 → 50%', () => {
    expect(previewCheck(check, 'char_theo', mk([], [])).chance).toBeCloseTo(0.5);
  });
  it('固定种子可复现', () => {
    const a = rollCheck(check, 'char_june', mk([], []), seededRng(42));
    const b = rollCheck(check, 'char_june', mk([], []), seededRng(42));
    expect(a.roll).toBe(b.roll);
  });
});

describe('noise', () => {
  it('圆环扩张到听者时才被听到', () => {
    const n = new NoiseField(64);
    n.emit(0, 0, 'layer_dark', 80);
    const L = [{ id: 'm', x: 64, y: 0, layer: 'layer_dark' as const }];
    expect(n.update(0.5, L)).toHaveLength(0);
    expect(n.update(0.51, L)).toHaveLength(1);
    expect(n.update(0.2, L)).toHaveLength(0);
  });
  it('跨层不传', () => {
    const n = new NoiseField(64);
    n.emit(0, 0, 'layer_real', 80);
    expect(n.update(1, [{ id: 'm', x: 10, y: 0, layer: 'layer_dark' }])).toHaveLength(0);
  });
});

describe('afterimage', () => {
  const env: BrainEnv = {
    findPath: (_f, t) => [t],
    isSafe: (x) => x > 500,
    nearestOutsideSafe: (p) => ({ x: 490, y: p.y }),
    randomNear: (p) => ({ x: p.x + 5, y: p.y }),
    rng: () => 0.5,
  };
  const inp = { beam: 'none' as const, lamp_on_feet: false, player: { x: 0, y: 0 }, speed_mul: 1 };
  const mk = () => new AfterimageBrain('a', DATA.monsters.monster_afterimage, { x: 100, y: 100 }, [{ x: 100, y: 100 }, { x: 200, y: 100 }]);
  it('PATROL → ALERT → CHASE → SEARCH → PATROL', () => {
    const b = mk();
    b.hear({ x: 150, y: 100 }, false, env);
    expect(b.state).toBe('ALERT');
    b.update(0.5, inp, env);
    expect(b.x).toBe(100); // 对焦中不动
    b.hear({ x: 160, y: 100 }, false, env);
    expect(b.state).toBe('CHASE');
    for (let i = 0; i < 120; i++) b.update(1 / 60, inp, env);
    expect(b.state).toBe('SEARCH');
    for (let i = 0; i < 6 * 60; i++) b.update(1 / 60, inp, env);
    expect(b.state).toBe('PATROL');
  });
  it('聚光连续 1 s → STUNNED 3 s → RETREAT（不响应声音）→ PATROL', () => {
    const b = mk();
    for (let i = 0; i < 61; i++) b.update(1 / 60, { ...inp, beam: 'focus' }, env);
    expect(b.state).toBe('STUNNED');
    for (let i = 0; i < 3 * 60 + 1; i++) b.update(1 / 60, inp, env);
    expect(b.state).toBe('RETREAT');
    b.hear({ x: 0, y: 0 }, false, env);
    expect(b.state).toBe('RETREAT');
    for (let i = 0; i < 6 * 60 + 1; i++) b.update(1 / 60, inp, env);
    expect(b.state).toBe('PATROL');
    b.hear({ x: 120, y: 100 }, false, env);
    expect(b.focus).toBe(2); // 退避后 5 s 内对焦加倍
  });
  it('追进安全区 → EDGE_WAIT', () => {
    const b = mk();
    b.hear({ x: 150, y: 100 }, false, env);
    b.hear({ x: 600, y: 100 }, false, env);
    for (let i = 0; i < 8 * 60; i++) { b.update(1 / 60, inp, env); if (b.state === 'EDGE_WAIT') break; }
    expect(b.state).toBe('EDGE_WAIT');
    expect(b.x).toBeLessThanOrEqual(500);
  });
  it('脚下亮灯 → 直接 RETREAT', () => {
    const b = mk();
    b.update(1 / 60, { ...inp, lamp_on_feet: true }, env);
    expect(b.state).toBe('RETREAT');
  });
});

describe('pathfinding', () => {
  it('绕墙', () => {
    const wall = (x: number, y: number) => !(x === 2 && y < 4);
    const p = findPath(5, 5, wall, { x: 0, y: 0 }, { x: 4, y: 0 });
    expect(p).not.toBeNull();
    expect(p!.some((q) => q.y >= 4)).toBe(true);
  });
});

describe('save', () => {
  it('写入/读取/版本检查', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } as unknown as Storage;
    const data = { save_version: 1, map: 'map_test_town', flags: { flag_a: true } } as unknown as SaveData;
    writeSave('1', data, storage);
    expect(mem.has('mistpine_save_1')).toBe(true);
    expect(readSave('1', storage)?.flags.flag_a).toBe(true);
    expect(() => migrate({ save_version: 0 })).toThrow();
  });
});

import { CH1_CHECKPOINT_IDS, checkpointWarning, isCh1Map, mapCheckpointId } from '../core/checkpoints';
import directorSrc from '../story/director.ts?raw';
describe('进图检查点（slice_flow §4）', () => {
  it('按表取 ID，照相馆/五金店/暗面松林不设', () => {
    expect(mapCheckpointId('map_backroom')).toBe('cp_backroom');
    expect(mapCheckpointId('map_school')).toBe('cp_school_yard');
    expect(mapCheckpointId('map_forest_edge', 'layer_real')).toBe('cp_forest_road');
    expect(mapCheckpointId('map_forest_edge', 'layer_dark')).toBeNull();
    expect(mapCheckpointId('map_photo_shop')).toBeNull();
    expect(mapCheckpointId('map_hardware_store')).toBeNull();
    expect(mapCheckpointId('map_test_real')).toBe('cp_test_real');
  });
});

describe('第一章检查点 ID 只用 slice_flow §4 的表（GDD §11 #35、#43）', () => {
  it('进图检查点、地图里的检查点触发区、导演里写死的 ID 都在表里', () => {
    const used = new Set<string>();
    for (const [id, raw] of Object.entries(DATA.maps)) {
      if (!isCh1Map(id)) continue;
      for (const l of ['layer_real', 'layer_dark'] as const) { const c = mapCheckpointId(id, l); if (c) used.add(c); }
      for (const t of parseTiledMap(raw, id).triggers) if (t.type === 'checkpoint') used.add(t.id);
    }
    for (const m of directorSrc.matchAll(/setCheckpoint\('([a-z0-9_]+)'\)/g)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(10);
    for (const id of used) expect(CH1_CHECKPOINT_IDS).toContain(id);
    expect(used).toContain('cp_school_darkroom_back');
  });
  it('表外 ID 在第一章地图里给警告，测试地图不管', () => {
    expect(checkpointWarning('map_school', 'cp_gate_school_darkroom_real')).toMatch(/表外/);
    expect(checkpointWarning('map_school', 'cp_school_darkroom_back')).toBeNull();
    expect(checkpointWarning('map_test_real', 'cp_whatever')).toBeNull();
  });
});
