// 云端全面测试 2026-12-11（会话 A）：第一章走查发现的问题的回归测试
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { Director } from '../story/director';
import type { GameScene } from '../scenes/GameScene';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

/** 只够 Director.onMapLoaded 用的假场景 */
function fakeScene(st: GameState, mapId: string) {
  const s = {
    state: st, world: { id: mapId, setObj() {}, obj() { return undefined; }, spawn() { return null; } },
    extraLights: [] as unknown[], todOverride: null as string | null, cutscene: 0, monsters: [], members: [],
    hud: { toast() {} }, clearTransient() {}, radio() {},
  };
  return s;
}

describe('A-2 序章：存档 → 刷新 → 读档，暗房仍然只有红灯', () => {
  it('读档（不是换图）进序章暗房：时段 prologue、一盏红色额外光；读的是后面段落时清掉额外光', () => {
    const st = newState();
    st.d.roster = ['char_ezra'];
    const s = fakeScene(st, 'map_school');
    const d = new Director(s as unknown as GameScene);
    d.onMapLoaded('map_school', false);
    expect(s.todOverride).toBe('prologue');
    expect(s.extraLights).toHaveLength(1);
    expect((s.extraLights[0] as { red?: boolean }).red).toBe(true);

    // 同一个会话里接着读第 2 段的档：序章的红灯不能带到主街
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    st.setFlag('flag_prologue_done'); st.setFlag('flag_backroom_open_done');
    st.setVar('ev_main_street_arrive', 1);
    const s2 = Object.assign(s, { world: { ...s.world, id: 'map_main_street' } });
    d.onMapLoaded('map_main_street', false);
    expect(s2.extraLights).toHaveLength(0);
    expect(s2.todOverride).toBe(null);
  });
});

describe('A-3 格雷家：卧室三样都看过，箭头改指露丝（不再指已经看过的书桌）', () => {
  const doneOf = (st: GameState) => (k: string) => st.hasFlag(k) || !!st.getVar(k);
  it('拿齐笔记、法术卡、父亲徽章 → ev_gray_bedroom_done → 目标指露丝；存档往返后不回退', async () => {
    const { activeObjective } = await import('../game/guide_runtime');
    const { saveToState, stateToSave } = await import('../core/save');
    const st = newState();
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    const s = fakeScene(st, 'map_gray_house');
    const d = new Director(s as unknown as GameScene);
    st.addObjective('obj_visit_gray_house');
    st.setFlag('flag_met_ruth');
    expect(activeObjective(st.d.objectives.active, doneOf(st))!.target?.object).toBe('inspect_ezra_desk');
    st.giveItem('item_gm_notebook'); d.onItem('item_gm_notebook');
    st.giveItem('item_spell_cards'); d.onItem('item_spell_cards');
    expect(activeObjective(st.d.objectives.active, doneOf(st))!.target?.object).toBe('inspect_ezra_desk');
    st.giveClue('clue_father_badge'); d.onClue('clue_father_badge');
    const a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.target?.object).toBe('npc_ruth_gray');
    expect(a.text).toContain('露丝');
    // 存档 → 读档
    const save = JSON.parse(JSON.stringify({ ...stateToSave(st.d), party: st.d.roster.map((id) => ({ id })) }));
    const back = newState(); back.load(saveToState(save));
    expect(activeObjective(back.d.objectives.active, doneOf(back))!.target?.object).toBe('npc_ruth_gray');
    // 露丝拿出相机后进入后面的步，车库没冲时指放大机
    back.setFlag('flag_ruth_camera_offered');
    expect(activeObjective(back.d.objectives.active, doneOf(back))!.target?.object).toBe('inspect_gray_garage_enlarger');
  });

  it('旧存档：三样早就拿齐、没有 ev_gray_bedroom_done → 进格雷家时补上', () => {
    const st = newState();
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    st.giveItem('item_gm_notebook'); st.giveItem('item_spell_cards'); st.giveClue('clue_father_badge');
    delete st.d.vars.ev_gray_bedroom_done;
    const s = fakeScene(st, 'map_gray_house');
    new Director(s as unknown as GameScene).onMapLoaded('map_gray_house', false);
    expect(st.getVar('ev_gray_bedroom_done')).toBe(1);
  });
});

describe('A-4 修好相机后，主目标是"在卧室拍照"，"第四个在哪"是附属目标', () => {
  const doneOf = (st: GameState) => (k: string) => st.hasFlag(k) || !!st.getVar(k);
  it('先冲相纸（加了 obj_find_fourth_spot）再修相机：指路指卧室拍照点，"第四个"排在灰色附属目标里', async () => {
    const { activeObjective, sideObjectives } = await import('../game/guide_runtime');
    expect(DATA.objectives.obj_find_fourth_spot.optional).toBe(true); // slice_flow 3.2：附属目标
    const st = newState();
    st.addObjective('obj_find_fourth_spot'); // 车库显影时加
    st.addObjective('obj_photo_ezra_room'); st.addObjective('obj_enter_school'); // 相机修好时加
    const a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.obj).toBe('obj_photo_ezra_room');
    expect(a.target?.object).toBe('photo_spot_ezra_room');
    expect(sideObjectives(st.d.objectives.active, doneOf(st)).join()).toContain('第四个');
  });
});

describe('A-5 学校：进了门厅到推开暗房门之间也有目标', () => {
  const doneOf = (st: GameState) => (k: string) => st.hasFlag(k) || !!st.getVar(k);
  it('经过 cp_school_hall → "查看暗房"指向暗房门；进暗房后指红色安全灯；存档往返 / 旧存档进图都补上', async () => {
    const { activeObjective } = await import('../game/guide_runtime');
    const { saveToState, stateToSave } = await import('../core/save');
    const st = newState();
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    st.addObjective('obj_enter_school');
    st.setFlag('flag_otis_let_in');
    const s = fakeScene(st, 'map_school');
    const d = new Director(s as unknown as GameScene);
    d.onTrigger('cp_school_hall', 'checkpoint');
    let a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.obj).toBe('obj_school_darkroom');
    expect(a.target?.object).toBe('door_school_darkroom');
    st.setVar('ev_darkroom_enter', 1);
    a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.target?.object).toBe('gate_school_darkroom');
    const save = JSON.parse(JSON.stringify({ ...stateToSave(st.d), party: st.d.roster.map((id) => ({ id })) }));
    const back = newState(); back.load(saveToState(save));
    expect(activeObjective(back.d.objectives.active, doneOf(back))!.target?.object).toBe('gate_school_darkroom');
    // 旧存档：进了门厅但没有这个目标
    const old = newState(); old.d.roster = ['char_theo', 'char_june', 'char_felix'];
    old.setFlag('flag_entered_school');
    new Director(fakeScene(old, 'map_school') as unknown as GameScene).onMapLoaded('map_school', false);
    expect(old.d.objectives.active).toContain('obj_school_darkroom');
    // 已经穿越过的不补
    const late = newState(); late.d.roster = ['char_theo', 'char_june', 'char_felix'];
    late.setFlag('flag_entered_school'); late.setFlag('flag_first_cross');
    new Director(fakeScene(late, 'map_school') as unknown as GameScene).onMapLoaded('map_school', false);
    expect(late.d.objectives.active).not.toContain('obj_school_darkroom');
  });
});

describe('A-6 暗面学校入口的检查点：目标不能丢', () => {
  it('穿到暗面那一刻目标就加上（对白还没播完时存的检查点也有）；读档落在暗面不套序章时段；旧存档进图补目标', () => {
    const st = newState();
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    ['flag_entered_school', 'flag_school_blackout', 'flag_school_gate_repaired', 'flag_first_cross'].forEach((f) => st.setFlag(f));
    const s = Object.assign(fakeScene(st, 'map_school'), { playDialogue: () => new Promise<boolean>(() => {}), active: { layer: 'layer_dark' } });
    const d = new Director(s as unknown as GameScene);
    d.onGateCrossed({ def: { id: 'gate_school_darkroom' } } as never, 'layer_dark');
    expect(st.d.objectives.active).toContain('obj_school_dark'); // 对白（永远不结束）还在播
    expect(st.getVar('ev_school_dark_arrival')).toBe(1);

    // 旧存档：有 ev_school_dark_arrival、没有目标，读档落在暗面
    const old = newState(); old.d.roster = ['char_theo', 'char_june', 'char_felix'];
    ['flag_entered_school', 'flag_school_blackout', 'flag_first_cross'].forEach((f) => old.setFlag(f));
    old.setVar('ev_school_dark_arrival', 1);
    const s2 = Object.assign(fakeScene(old, 'map_school'), { active: { layer: 'layer_dark' }, todOverride: 'prologue' as string | null });
    new Director(s2 as unknown as GameScene).onMapLoaded('map_school', false);
    expect(old.d.objectives.active).toContain('obj_school_dark');
    expect(s2.todOverride).toBe(null);
    // 同样的进度但人在现实层（停电的暗房）：仍是序章时段
    const s3 = Object.assign(fakeScene(old, 'map_school'), { active: { layer: 'layer_real' } });
    new Director(s3 as unknown as GameScene).onMapLoaded('map_school', false);
    expect(s3.todOverride).toBe('prologue');
  });

  it('导演有排队的过场时 hasPending 为真（GameScene 这时不处理触发区、不存检查点）', () => {
    const st = newState();
    st.d.roster = ['char_theo', 'char_june', 'char_felix'];
    const s = Object.assign(fakeScene(st, 'map_gray_house'), { playDialogue: () => new Promise<boolean>(() => {}), sayAsync: () => new Promise<void>(() => {}), active: { layer: 'layer_real' } });
    const d = new Director(s as unknown as GameScene);
    st.setFlag('flag_met_ruth');
    d.onTrigger('trg_gray_garage', 'trigger'); // 第一个过场开始跑（永远不结束）
    expect(d.hasPending).toBe(false);
    d.onTrigger('trg_gray_bedroom', 'trigger'); // 第二个排队
    expect(d.hasPending).toBe(true);
  });
});

describe('A-7 没有 AudioContext 时，暗面有叠影的地图不能让游戏循环抛异常', () => {
  it('makeHum：引擎没有 ctx → null（不 new HumLoop）', async () => {
    const { makeHum } = await import('../audio/loops');
    expect(makeHum({ ctx: null } as never)).toBeNull();
  });
});

describe('A-9 警长检定结束后文件夹不再亮"!"（没标记就直接说服的玩家）', () => {
  it('obj_sheriff_folder 带 bang_until: flag_gray_house_unlocked（检定成功、失败都会设）', async () => {
    const { parseTiledMap } = await import('../world/tiled');
    const { showBang } = await import('../game/inspect_hint');
    const e = DATA.map_entries.find((m) => m.id === 'map_main_street')!;
    const o = parseTiledMap(e.raw, e.id).objects.find((x) => x.id === 'obj_sheriff_folder')!;
    expect(o.props.bang_until).toBe('flag_gray_house_unlocked');
    const ctx = { done: false, isTarget: false, whenActive: true };
    expect(showBang('guide', 'key', { ...ctx, untilMet: false })).toBe(true);
    expect(showBang('guide', 'key', { ...ctx, untilMet: true })).toBe(false);
    // "全部"档按设计是"没调查过就亮"（不看 bang_until），调查一次就灭
    expect(showBang('all', 'key', { ...ctx, untilMet: true, done: true })).toBe(false);
  });
});

describe('A-8 西奥标记的检定加值读档后还在', () => {
  it('标记过、没用掉 → 读档后在 markedTargets 里；检定用掉后不再补回', async () => {
    const { markedFromVars } = await import('../game/inspect_hint');
    const { saveToState, stateToSave } = await import('../core/save');
    const st = newState();
    st.setVar('ev_marked_obj_sheriff_folder', 1);
    const save = JSON.parse(JSON.stringify({ ...stateToSave(st.d), party: [{ id: 'char_theo' }] }));
    const back = newState(); back.load(saveToState(save));
    expect([...markedFromVars(back.d.vars)]).toEqual(['obj_sheriff_folder']);
    back.setVar('ev_mark_used_obj_sheriff_folder', 1);
    expect(markedFromVars(back.d.vars).size).toBe(0);
  });
});

describe('A-10 后屋线索板：用 C 键开过板，"!"只在它是当前目标时亮', () => {
  it('seenOtherwise + showBang', async () => {
    const { seenOtherwise, showBang, CLUEBOARD_OPENED } = await import('../game/inspect_hint');
    const vars: Record<string, unknown> = {};
    const g = (k: string) => vars[k];
    expect(seenOtherwise('inspect_backroom_clue_board', g)).toBe(false);
    vars[CLUEBOARD_OPENED] = 1;
    const done = seenOtherwise('inspect_backroom_clue_board', g);
    expect(done).toBe(true);
    expect(seenOtherwise('inspect_backroom_boxes', g)).toBe(false);
    const ctx = { done, untilMet: false, whenActive: true };
    expect(showBang('guide', 'key', { ...ctx, isTarget: false })).toBe(false);
    expect(showBang('guide', 'key', { ...ctx, isTarget: true })).toBe(true); // 第 5 段"读懂符号"时仍指过去
  });
});

describe('A-11 小屋红光门做好后，吊钩不再亮"!"', () => {
  it('obj_cabin_hook 带 bang_until: flag_made_red_gate', async () => {
    const { parseTiledMap } = await import('../world/tiled');
    const e = DATA.map_entries.find((m) => m.id === 'map_forest_edge')!;
    const o = parseTiledMap(e.raw, e.id).objects.find((x) => x.id === 'obj_cabin_hook')!;
    expect(o.props.bang_until).toBe('flag_made_red_gate');
  });
});

describe('A-12 烧印成功的检查点里带着"回声已播"', () => {
  it('setCheckpoint 时 ev_echo_forest 已经是 1', async () => {
    const st = newState();
    st.d.roster = ['char_theo', 'char_felix'];
    let atCp: unknown = 'not called';
    const s = Object.assign(fakeScene(st, 'map_forest_edge'), {
      playDialogue: async () => true, active: { layer: 'layer_dark' },
      setCheckpoint: () => { atCp = st.getVar('ev_echo_forest'); },
    });
    const d = new Director(s as unknown as GameScene);
    d.onBurn({} as never, 'sym_key', true);
    await new Promise((r) => setTimeout(r, 0));
    expect(atCp).toBe(1);
  });
});

describe('A-13 跳段预设：红光门做好之后不再带红玻璃纸', () => {
  it('seg6 有，seg6d / seg6o / epilogue 没有', async () => {
    const { PRESETS } = await import('../story/segments');
    expect(PRESETS.seg6.items?.item_red_cellophane).toBe(1);
    for (const k of ['seg6d', 'seg6o', 'epilogue']) expect(PRESETS[k].items?.item_red_cellophane ?? 0).toBe(0);
  });
});

describe('A-15 触屏横屏：小地图排在目标框下面', () => {
  it('touchMinimapTop：目标框底边 + 4；太低时让出右下按钮区，但不高于 4', async () => {
    const { touchMinimapTop } = await import('../ui/minimap');
    expect(touchMinimapTop(92, 390, 120)).toBe(96);
    expect(touchMinimapTop(200, 390, 120)).toBe(Math.round(390 * 0.62 - 120));
    expect(touchMinimapTop(10, 200, 300)).toBe(4);
  });
});
