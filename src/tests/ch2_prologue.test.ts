// 第二章序章《红灯之外》：流程、状态交接、存读档、入口（2026-12-27）
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { saveToState, stateToSave, type SaveData } from '../core/save';
import { empConfigOf } from '../game/ch2/emp';
import { empCost } from '../game/ch2/strain';
import { isCh1FinishedSave } from '../game/ch2/init';
import { alarmLevel, ALARM_LAMPS, ALARM_STEP_S, doorReached, poolReached, PRO_DOOR, PRO_MAP, PRO_VARS, prologueOn, prologueState } from '../game/ch2/prologue';
import { ch2Active } from '../story/ch2_director';
import { doorGoal, doorPrompt, PRO_DLG } from '../story/ch2_prologue';
import { CH2_PRESETS, continueCh2FromSave, endCh2Prologue, jumpToCh2 } from '../story/ch2_segments';
import { CH2_START_SEGMENT } from '../story/chapter_select';
import { isCh2FinishedSave } from '../story/ch3_director';
import { parseTiledMap } from '../world/tiled';
import { TILE } from '../core/units';
import { setCurrentBinds } from '../core/keybinds';
import type { GameScene } from '../scenes/GameScene';

vi.mock('phaser', () => ({ default: {} }));

interface M { id: string; strain: number; battery: number; layer: string; mode: string; flashlightOn: boolean; focus: boolean }
const fresh = (id: string): M => ({ id, strain: 0, battery: 100, layer: 'layer_real', mode: 'follow', flashlightOn: false, focus: false });
/** 只有状态、队伍、换图记录的假场景：跳段 / 读档 / 序章收尾用的是真代码 */
function scene() {
  const state = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives, ensure: DATA.ch2_ensure as never });
  const all = new Map<string, M>();
  const s = {
    state, playTime: 0, visitedMaps: new Set<string>(), members: [] as M[], activeIdx: 0, checkpoint: null as unknown, world: null as null | { id: string }, spawn: '',
    log: [] as unknown[],
    get active(): M { return s.members[s.activeIdx]; },
    modals: { closeAll() {} }, hud: { setVisible() {}, clearTransient() {}, cardOnly() {} }, director: { reset() {} }, cameras: { main: { fadeIn() {} } }, updateHud() {},
    dlog: { load: (l: unknown[]) => { s.log = [...l]; }, toSave: () => [...s.log] },
    memberById: (id: string) => s.members.find((m) => m.id === id),
    resetState() {
      state.load({ ...state.serialize(), flags: {}, vars: {}, inventory: { items: {}, equipped_spell_card: null }, clues: [], deductions: [], objectives: { active: [], done: [] }, unlocked_maps: [], world: {}, assist: {}, film: { state: 'none', exposures: [], requested_at_transition: null, shots: 0 }, hints: {}, prologue_base: undefined });
      s.playTime = 0; s.checkpoint = null; s.log = []; s.visitedMaps.clear();
      for (const m of all.values()) Object.assign(m, { ...fresh(m.id), flashlightOn: m.flashlightOn, focus: m.focus });
    },
    setRoster(ids: string[], active?: string) {
      s.members = ids.map((id) => { if (!all.has(id)) all.set(id, fresh(id)); return all.get(id)!; });
      state.d.roster = [...ids]; s.activeIdx = Math.max(0, ids.indexOf(active ?? ''));
      s.members.forEach((m, i) => { m.mode = i === s.activeIdx ? 'active' : 'follow'; });
    },
    loadMap(map: string, spawn: string, layer: string) { s.world = { id: map }; s.spawn = spawn; s.visitedMaps.add(map); state.incVar('var_map_transitions'); s.members.forEach((m) => { m.layer = layer; }); s.checkpoint ??= { id: `cp_${map}` }; },
  };
  return s;
}
type S = ReturnType<typeof scene>;
const g = (s: S) => s as unknown as GameScene;
const snap = (s: S) => ({ state: s.state.serialize(), members: s.members.map((m) => ({ ...m })), active: s.active.id, map: s.world!.id, spawn: s.spawn, visited: [...s.visitedMaps].sort(), cp: s.checkpoint });
/** 序章里折腾一通：头痛、手电、捡东西、看东西、存过档 */
function mess(s: S) {
  const st = s.state, w = s.active;
  w.strain = 55; w.battery = 31; w.flashlightOn = true;
  st.giveItem('item_battery', 1); st.addObjective('obj_ch2_prologue'); st.setFlag('flag_ch2_prologue_emp_done');
  for (const v of Object.values(PRO_VARS)) st.setVar(v, 1);
  st.setVar('insp_inspect_outskirts_dark_pool', 2); st.setVar('seen_dlg_ch2_prologue_intro', 1);
  st.d.world[PRO_MAP] = { objects: { [PRO_DOOR]: { open: true } } };
  s.playTime += 90; s.log.push('序章对白');
}
/** 直接从第 1 段开始的状态 + 序章允许多出来的两个 flag */
const plus = (x: ReturnType<typeof snap>) => ({ ...x, state: { ...x.state, flags: { ...x.state.flags, flag_ch2_prologue_done: true, flag_ch2_prologue_emp_done: true } } });

/** 第一章通关存档 */
function ch1Save(route: 'A' | 'B'): SaveData {
  const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
  for (const f of ['flag_ch1_complete', 'flag_has_camera', 'flag_found_ezra', 'flag_met_wren', 'flag_showed_lydia_badge', route === 'A' ? 'flag_ch1_trust_adults' : 'flag_ch1_keep_secret']) st.d.flags[f] = true;
  st.giveItem('item_dad_camera'); st.giveItem('item_pebble', 4); st.giveItem('item_battery', 1); st.giveClue('clue_ezra_warning'); st.addObjective('obj_find_ezra');
  st.d.vars.var_catch_count = 3; st.d.vars.var_map_transitions = 17; st.d.vars.insp_inspect_outskirts_dark_pool = 1;
  st.d.world.map_backroom = { objects: { door_backroom_back: { open: true } } };
  return { save_version: 1, saved_at: '', play_time_sec: 1500, chapter: 1, checkpoint: 'cp_backroom', map: 'map_backroom', room: null, active_char: 'char_theo', party: [], ...stateToSave(st.d), settings: { auto_assist: true, easy_stealth: false, rumble: true }, dialogue_log: ['第一章'], visited_maps: ['map_backroom', PRO_MAP] } as unknown as SaveData;
}

describe('序章结束后的状态 = 直接从第 1 段开始', () => {
  for (const route of ['A', 'B'] as const) {
    it(`章节选择 ${route} 线`, () => {
      const direct = scene(); jumpToCh2(g(direct), 'ch2_seg1', route);
      const via = scene(); jumpToCh2(g(via), CH2_START_SEGMENT, route);
      expect(via.world!.id).toBe(PRO_MAP); expect(via.members.map((m) => m.id)).toEqual(['char_wren']);
      expect(via.state.d.inventory.items).toEqual({}); expect(via.state.d.clues).toEqual([]);
      mess(via); endCh2Prologue(g(via));
      expect(snap(via)).toEqual(plus(snap(direct)));
      expect(via.state.hasFlag('flag_ch2_prologue_active')).toBe(false);
      expect(via.state.hasFlag(route === 'A' ? 'flag_ch1_trust_adults' : 'flag_ch1_keep_secret')).toBe(true);
      expect(via.playTime).toBe(90); expect(via.log).toEqual(['序章对白']); // 游戏时间和对话记录接着算
    });
    it(`第一章通关存档点“继续” ${route} 线：道具、线索、变量、去过的地图都照存档`, () => {
      const save = ch1Save(route), s = scene();
      continueCh2FromSave(g(s), save);
      const base = s.state.d.prologue_base!;
      expect(s.state.d.vars.var_catch_count).toBeUndefined();
      mess(s); endCh2Prologue(g(s));
      expect(s.state.itemCount('item_pebble')).toBe(4); expect(s.state.itemCount('item_battery')).toBe(1); expect(s.state.itemCount('item_soda')).toBe(0);
      expect(s.state.d.vars).toEqual({ ...base.state.vars, var_map_transitions: 18 });
      expect(s.state.d.vars.var_catch_count).toBe(3); expect(s.state.d.vars.insp_inspect_outskirts_dark_pool).toBe(1);
      expect(s.state.d.world).toEqual({}); expect(s.state.d.objectives.active).toEqual([]);
      expect(s.visitedMaps).toEqual(new Set(['map_backroom', PRO_MAP]));
      expect(s.active).toMatchObject({ id: 'char_theo', battery: 100, strain: 0, layer: 'layer_real' });
      expect(s.members.every((m) => m.strain === 0 && m.battery === 100 && !m.flashlightOn)).toBe(true);
      expect(s.state.hasFlag('flag_ch2_start')).toBe(true); expect(s.playTime).toBe(1590);
    });
  }
  it('中途存一次、读回来再演完，结果一样', () => {
    const a = scene(); jumpToCh2(g(a), CH2_START_SEGMENT, 'B');
    mess(a);
    const file = JSON.parse(JSON.stringify({ ...stateToSave(a.state.d), party: [{ id: 'char_wren' }] })) as SaveData;
    const b = scene(); b.state.load(saveToState(file)); b.setRoster(['char_wren'], 'char_wren'); b.playTime = a.playTime; b.log = [...a.log];
    endCh2Prologue(g(a)); endCh2Prologue(g(b));
    expect(snap(b)).toEqual(snap(a));
  });
  it('序章的底子不会带进别的进度：换段落、换存档都清掉', () => {
    const s = scene(); jumpToCh2(g(s), CH2_START_SEGMENT, 'A');
    jumpToCh2(g(s), 'ch2_seg3');
    expect(s.state.d.prologue_base).toBeUndefined(); expect(stateToSave(s.state.d)).not.toHaveProperty('prologue_base');
  });
});

describe('入口和旧存档', () => {
  const has = (f: Record<string, boolean>) => (k: string) => !!f[k];
  it('第一章通关存档进序章；序章中途的存档不会再当成第一章通关', () => {
    const save = ch1Save('A');
    expect(isCh1FinishedSave(save.flags)).toBe(true);
    const st = prologueState(saveToState(save), []);
    expect(isCh1FinishedSave(st.flags)).toBe(false); expect(isCh2FinishedSave(st.flags, st.vars)).toBe(false);
    expect(prologueOn(has(st.flags))).toBe(true); expect(ch2Active(has(st.flags))).toBe(true);
  });
  it('已经开始第二章（或第三章）的旧存档不补播', () => {
    expect(isCh1FinishedSave({ flag_ch1_complete: true, flag_ch2_start: true })).toBe(false);
    expect(prologueOn(has({ flag_ch2_start: true }))).toBe(false);
    expect(prologueOn(has({ flag_ch2_start: true, flag_ch2_prologue_active: true }))).toBe(false);
  });
  it('跳段列表第一项是序章，第 1 段还能直接进', () => { expect(Object.keys(CH2_PRESETS).slice(0, 2)).toEqual(['ch2_prologue', 'ch2_seg1']); });
});

describe('地图、对白和提示', () => {
  const m = parseTiledMap(DATA.maps[PRO_MAP], PRO_MAP);
  it('电子门的干扰是 55：超过 50 的门槛，雪花和哨音看得见；标没标记都一样', () => {
    const o = m.objects.find((x) => x.id === PRO_DOOR)!, cfg = empConfigOf(o.type, o.props)!, A = DATA.abilities.ability_emp;
    for (const marked of [true, false]) expect(empCost(cfg.class, marked, A.strain_cost as never, A.marked_discount as never, cfg.strain_override)).toBe(55);
    expect(55).toBeGreaterThan((DATA.tuning as unknown as { strain: { mild: number } }).strain.mild);
  });
  it('对白都在：开门前两句、开门后三句，头痛那句不提指针', () => {
    for (const id of Object.values(PRO_DLG)) expect(DATA.dialogues[id], id).toBeTruthy();
    const nodes = (id: string) => Object.keys(DATA.dialogues[id].nodes);
    expect(nodes(PRO_DLG.door)).toEqual(['n1', 'n2']); expect(nodes(PRO_DLG.door_open)).toEqual(['n3', 'n4', 'n5']);
    expect(JSON.stringify(DATA.dialogues[PRO_DLG.headache])).not.toContain('指针');
  });
  it('应急灯的位置和地图一致；警报一盏接一盏', () => {
    const lamps = m.objects.filter((o) => o.id.startsWith('lamp_prologue_alarm_')).map((o) => `${o.x},${o.y}`).sort();
    expect(ALARM_LAMPS.map((p) => `${p.x},${p.y}`).sort()).toEqual(lamps);
    const lit = (since: number | null) => ALARM_LAMPS.filter((_, i) => alarmLevel(i, 0, since) > 0).length;
    expect(lit(null)).toBe(2); expect(lit(ALARM_STEP_S * 3 + 0.01)).toBe(4); expect(lit(ALARM_STEP_S * 5 + 0.01)).toBe(6); expect(lit(Infinity)).toBe(6);
  });
  it('池下那场绕不过去：从出生点到电子门 5 格以内，一定先走到停步的地方', () => {
    const at = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    expect(poolReached(at(32, 6))).toBe(false);
    for (let x = 1; x < 39; x++) for (let y = 1; y < 14; y++) if (doorReached(at(x, y)) || Math.hypot(x - 22, y - 14) <= 5) expect(poolReached(at(x, y)), `${x},${y}`).toBe(true);
  });
  describe('按键提示', () => {
    beforeEach(() => setCurrentBinds({ ability: ['G'] }));
    it('跟着玩家的键位走，触屏写按钮名', () => { expect(doorPrompt(false)).toContain('<b>G</b>'); expect(doorGoal(false)).toContain('按 G'); expect(doorPrompt(true)).toContain('干扰'); expect(doorGoal(true)).not.toMatch(/[A-Z]/); });
  });
  it('目标每一步都指着地图上有的东西', () => {
    const o = DATA.objectives.obj_ch2_prologue;
    for (const s of o.steps!) expect([...m.objects, ...m.triggers].some((x) => x.id === s.object), s.object).toBe(true);
  });
});
