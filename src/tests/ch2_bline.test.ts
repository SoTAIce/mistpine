// 第二章第 2 段 B 线（flag_ch1_keep_secret）补挂接（2026-12-12 PST，分支 claude/ch2-bline）
// 真 GameState + 真剧情对白数据（DialogueRunner 跑到底、选第一个选项）+ 真 Ch2Director，只有场景是假的
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { saveToState, stateToSave, type SaveData } from '../core/save';
import { activeObjective } from '../game/guide_runtime';
import { Ch2Director, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';
import { CH2_PRESETS } from '../story/ch2_segments';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

/** 对白跑到底：普通台词推进，选项选第 choice 个（默认第一个），检定按 pass */
function runDialogue(st: GameState, id: string, choice = 0): boolean {
  const def = DATA.dialogues[id];
  if (!def || !DialogueRunner.canStart(def, st)) return false;
  const r = new DialogueRunner(id, def, st);
  for (let i = 0; i < 200; i++) {
    const v = r.view();
    if (v.kind === 'end') break;
    if (v.kind === 'line') r.advance();
    else if (v.kind === 'choices') r.choose(Math.min(choice, v.choices.length - 1));
    else r.resolveCheck('success');
  }
  st.setVar(`seen_${id}`, 1);
  return true;
}

interface FakeMember { id: string; map: string | null; layer: string; x: number; y: number; hidden: boolean }

function harness(flags: string[], st0?: GameState) {
  const st = st0 ?? newState();
  for (const f of flags) st.setFlag(f);
  const played: string[] = [];
  const setObj: [string, Record<string, unknown>][] = [];
  const removed: string[] = [];
  const placed: [string, string][] = [];
  const actors = new Map<string, { stop(): unknown; setFrame(): unknown; play(): unknown }>();
  const laters: (() => Promise<void>)[] = [];
  const members: FakeMember[] = ['char_theo', 'char_june', 'char_felix'].map((id) => ({ id, map: null, layer: 'layer_real', x: 0, y: 0, hidden: false }));
  members.push({ id: 'char_wren', map: 'map_photo_darkroom', layer: 'layer_real', x: 0, y: 0, hidden: false });
  const objs: Record<string, { def: { id: string }; s: Record<string, unknown> }> = {
    pickup_daniel_badge_garage: { def: { id: 'pickup_daniel_badge_garage' }, s: { taken: false } },
    inspect_main_street_phone_booth: { def: { id: 'inspect_main_street_phone_booth' }, s: {} },
  };
  const s = {
    state: st,
    active: { id: 'char_theo', layer: 'layer_real' },
    members,
    todOverride: null,
    watchers: [],
    hud: { toast: () => {} },
    world: {
      setObj: (id: string, p: Record<string, unknown>) => { setObj.push([id, p]); if (objs[id]) Object.assign(objs[id].s, p); },
      removeObject: (id: string) => removed.push(id),
      spawn: (id: string) => (id === 'spawn_main_street_sheriff_b' ? { x: 19 * 16 + 8, y: 7 * 16 + 8 } : null),
      parsed: { triggers: [] },
      obj: (id: string) => objs[id],
    },
    addActor: (k: string) => { const a = { stop: () => a, setFrame: () => a, play: () => a }; actors.set(k, a); return a; },
    moveActor: async () => {},
    removeActor: (k: string) => actors.delete(k),
    actors,
    placeMember: (id: string, at: string) => placed.push([id, at]),
    canStartDialogue: (id: string) => !!DATA.dialogues[id] && DialogueRunner.canStart(DATA.dialogues[id], st),
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive: () => {},
    relocateMember: () => {},
    setMember: () => {},
    ch2live: { startFenn: () => {} },
  };
  const ctx: Ch2DirectorCtx = {
    s: s as unknown as GameScene,
    once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)),
    cut: (fn) => { laters.push(fn); },
    dlg: async (...ids) => { for (const id of ids) if (runDialogue(st, id)) { played.push(id); return true; } return false; },
    later: (fn) => { laters.push(fn); },
  };
  const d = new Ch2Director(ctx);
  st.events.on('flag', (e) => { if (e.value) d.onFlag(e.id); });
  /** 跑完排队的过场 / 对白（过场里设的 flag 又会排新的） */
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  const cur = () => activeObjective(st.d.objectives.active, (k) => st.hasFlag(k) || !!st.getVar(k));
  return { st, d, s, played, setObj, removed, placed, flush, cur, objs };
}

/** 存档往返（stateToSave / saveToState，和游戏读档同一路径） */
function roundTrip(st: GameState): GameState {
  const save = { ...stateToSave(st.d), party: st.d.roster.map((id) => ({ id })) } as unknown as SaveData;
  const back = newState();
  back.load(saveToState(JSON.parse(JSON.stringify(save))));
  return back;
}

const SEG1_DONE = ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined'];

describe('B 线第 2 段：开场与街口拦截', () => {
  it('第 1 段走完给 obj_ch2_bridge_lead，进主街播周日计划 B，第一步指向街口拦截触发区', async () => {
    const t = harness(['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', 'flag_ch2_darkroom_rest_taught']);
    t.st.setFlag('flag_wren_joined');
    expect(t.st.d.objectives.active).toContain('obj_ch2_bridge_lead');
    t.d.onMapLoaded('map_main_street');
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_sunday_plan_b']);
    expect(t.cur()).toMatchObject({ obj: 'obj_ch2_bridge_lead', target: { map: 'map_main_street', object: 'trg_street_sheriff_stop' } });
  });

  it('周日计划之前（第 1 段从后屋出来路过街口）不拦；A 线不拦', async () => {
    const b = harness(SEG1_DONE);
    b.d.onTrigger('trg_street_sheriff_stop');
    await b.flush();
    expect(b.played).toEqual([]);
    const a = harness(['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_wren_joined', 'flag_ch2_sunday_b']);
    a.d.onTrigger('trg_street_sheriff_stop');
    await a.flush();
    expect(a.played).toEqual([]);
  });

  it('没有第一章存档：拦截按"通过"（失望版）播（用户裁决 2026-12-12），之后接琼和西奥；只拦一次', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b']);
    t.st.addObjective('obj_ch2_bridge_lead');
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_street_sheriff_pass', 'dlg_ch2_june_theo_b']);
    expect(t.st.hasFlag('flag_sheriff_check_pass')).toBe(true);
    expect(t.st.hasFlag('flag_sheriff_check_fail')).toBe(false);
    expect(t.st.hasFlag('flag_ch2_sheriff_cold')).toBe(true);
    expect(t.st.hasFlag('flag_ch2_june_theo_talked')).toBe(true);
    expect(t.cur()?.target?.object).toBe('inspect_main_street_phone_booth');
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    expect(t.played.length).toBe(2);
  });

  it('第一章警长检定没过：仍播冷淡版（fail）', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_sheriff_check_fail']);
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    expect(t.played[0]).toBe('dlg_ch2_street_sheriff_fail');
    expect(t.st.hasFlag('flag_sheriff_check_pass')).toBe(false);
  });

  it('第一章警长检定通过：播失望版（pass）', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_sheriff_check_pass']);
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    expect(t.played[0]).toBe('dlg_ch2_street_sheriff_pass');
    expect(t.st.hasFlag('flag_sheriff_check_fail')).toBe(false);
  });
});

describe('B 线第 2 段：电话亭两通电话', () => {
  it('拦截之前电话亭照常是拨号盘（导演不接管）', () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b']);
    expect(t.d.onInteract(t.objs.inspect_main_street_phone_booth as never)).toBe(false);
  });

  it('B 线：拦截检定 → 电话 → 拿到变压器 → 去格雷家车库 → 拿到工作证 → 修招牌目标出现', async () => {
    const t = harness(SEG1_DONE);
    t.d.onMapLoaded('map_main_street');
    await t.flush();
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    expect(t.d.onInteract(t.objs.inspect_main_street_phone_booth as never)).toBe(true);
    await t.flush();
    expect(t.played).toContain('dlg_ch2_booth_call_dads');
    expect(t.st.hasFlag('flag_ch2_bridge_lead')).toBe(true);
    expect(t.st.itemCount('item_transformer')).toBe(1);
    expect(t.st.hasClue('clue_1982_accident')).toBe(true);
    expect(t.st.d.objectives.done).toContain('obj_ch2_bridge_lead');
    // 电话之后：先去格雷家车库
    expect(t.cur()).toMatchObject({ obj: 'obj_ch2_badge', target: { map: 'map_gray_house', object: 'pickup_daniel_badge_garage' } });
    expect(t.st.d.objectives.active).not.toContain('obj_ch2_fix_sign');
    // 电话打过之后再碰电话亭：拨号盘
    expect(t.d.onInteract(t.objs.inspect_main_street_phone_booth as never)).toBe(false);
    // 格雷家：露丝夜班不在；工具箱 → 对白给工作证
    t.d.onMapLoaded('map_gray_house');
    expect(t.removed).toContain('npc_ruth_gray');
    expect(t.d.onInteract(t.objs.pickup_daniel_badge_garage as never)).toBe(true);
    await t.flush();
    expect(t.played).toContain('dlg_ch2_gray_garage_badge');
    expect(t.st.itemCount('item_daniel_badge')).toBe(1);
    expect(t.setObj).toContainEqual(['pickup_daniel_badge_garage', { taken: true }]);
    expect(t.st.d.objectives.done).toContain('obj_ch2_badge');
    // 第 3 段汇合：修招牌，第一步五金店玛琳
    expect(t.cur()).toMatchObject({ obj: 'obj_ch2_fix_sign', target: { map: 'map_hardware_store', object: 'npc_marlene' } });
  });

  it('打电话（天黑以后）之前车库工具箱拿不到工作证，打完电话才能拿', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked']);
    expect(t.d.onInteract(t.objs.pickup_daniel_badge_garage as never)).toBe(true);
    await t.flush();
    expect(t.objs.pickup_daniel_badge_garage.s.taken).toBe(false);
    expect(t.setObj).not.toContainEqual(['pickup_daniel_badge_garage', { taken: true }]);
    expect(t.st.hasFlag('flag_ch2_has_badge')).toBe(false);
    t.d.onInteract(t.objs.inspect_main_street_phone_booth as never);
    await t.flush();
    expect(t.st.hasFlag('flag_ch2_dads_called')).toBe(true);
    expect(t.d.onInteract(t.objs.pickup_daniel_badge_garage as never)).toBe(true);
    await t.flush();
    expect(t.setObj).toContainEqual(['pickup_daniel_badge_garage', { taken: true }]);
  });

  it('A 线拿到"桥"的线索仍然直接修招牌', () => {
    const t = harness(['flag_ch2_start', 'flag_ch1_trust_adults']);
    t.st.setFlag('flag_ch2_bridge_lead');
    expect(t.st.d.objectives.active).toEqual(['obj_ch2_fix_sign']);
  });

  it('B 线第 3 段：玛琳又给一个变压器时背包里只留一个（导演保底，A 版误播时）', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked']);
    t.d.onInteract(t.objs.inspect_main_street_phone_booth as never);
    await t.flush();
    runDialogue(t.st, 'dlg_ch2_hardware_marlene'); // 检定按 pass：再给一个变压器
    await t.flush();
    expect(t.st.itemCount('item_transformer')).toBe(1);
  });

  it('B 线第 3 段：玛琳的 _b 版不给变压器，背包里只有琼父亲给的那一个', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked']);
    t.d.onInteract(t.objs.inspect_main_street_phone_booth as never);
    await t.flush();
    expect(t.st.itemCount('item_transformer')).toBe(1);
    runDialogue(t.st, 'dlg_ch2_hardware_marlene_b');
    await t.flush();
    expect(t.st.itemCount('item_transformer')).toBe(1);
  });
});

describe('B 线第 2 段：格雷家巡夜邻居', () => {
  it('被发现：播第二章看守对白（不是奥蒂斯），全队送回街口，看守复位；暗房里的雷恩不动', async () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_bridge_lead']);
    let reset = 0;
    t.d.onSpotted({ reset: () => { reset++; } } as never);
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_gray_watcher_caught']);
    expect(t.placed.map((p) => p[0])).toEqual(['char_theo', 'char_june', 'char_felix']);
    expect(t.placed.every((p) => p[1] === 'spawn_from_main_street')).toBe(true);
    expect(reset).toBe(1);
    expect(t.st.hasFlag('flag_ch2_has_badge')).toBe(false); // 不失败、不扣东西，可以再来
  });

  it('进格雷家时补目标（读档 / 旧存档）', () => {
    const t = harness([...SEG1_DONE, 'flag_ch2_bridge_lead']);
    t.d.onMapLoaded('map_gray_house');
    expect(t.st.d.objectives.active).toContain('obj_ch2_badge');
  });
});

describe('B 线：存档 → 读档不回退', () => {
  it('拦截之后存档：读档后目标仍指电话亭，拦截不重播；电话之后存档：读档后指格雷家车库', async () => {
    const t = harness(SEG1_DONE);
    t.d.onMapLoaded('map_main_street');
    await t.flush();
    t.d.onTrigger('trg_street_sheriff_stop');
    await t.flush();
    const back = roundTrip(t.st);
    const t2 = harness([], back);
    expect(t2.cur()?.target?.object).toBe('inspect_main_street_phone_booth');
    t2.d.onMapLoaded('map_main_street');
    t2.d.onTrigger('trg_street_sheriff_stop');
    await t2.flush();
    expect(t2.played).toEqual([]);
    t2.d.onInteract(t2.objs.inspect_main_street_phone_booth as never);
    await t2.flush();
    const back2 = roundTrip(t2.st);
    expect(back2.itemCount('item_transformer')).toBe(1);
    expect(back2.hasFlag('flag_ch2_bridge_lead')).toBe(true);
    const t3 = harness([], back2);
    expect(t3.cur()).toMatchObject({ obj: 'obj_ch2_badge', target: { object: 'pickup_daniel_badge_garage' } });
    // 读档后再碰电话亭不会再给一次变压器
    expect(t3.d.onInteract(t3.objs.inspect_main_street_phone_booth as never)).toBe(false);
  });
});

describe('B 线入口', () => {
  it('有 B 线第 2 段跳段预设', () => {
    expect(CH2_PRESETS.ch2_seg2b).toMatchObject({ route: 'B', map: 'map_main_street' });
  });
});
