// 云端全面测试 B（2026-12-11 PST）：第二章走查发现的问题的回归测试
import { describe, expect, it } from 'vitest';
import { Ch2Director, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';

/** 只够 Ch2Director 用的假场景：记录 setObj / 播放的对白 / 目标 */
export function fakeCh2(flags: string[], opts: { layer?: string; mapObjs?: string[] } = {}) {
  const f = new Set(flags);
  const setObj: [string, Record<string, unknown>][] = [];
  const played: string[] = [];
  const objectives: string[] = [];
  const onceKeys = new Set<string>();
  const laters: (() => Promise<void>)[] = [];
  const s = {
    active: { layer: opts.layer ?? 'layer_real' },
    todOverride: null,
    watchers: [],
    world: { setObj: (id: string, p: Record<string, unknown>) => setObj.push([id, p]), removeObject: () => {}, obj: (id: string) => (opts.mapObjs ?? []).includes(id) ? { def: { id } } : undefined, parsed: { triggers: [] } },
    state: { hasFlag: (x: string) => f.has(x), setFlag: (x: string) => f.add(x), addObjective: (o: string) => objectives.push(o), getVar: () => 0, setVar: () => {}, itemCount: (i: string) => (f.has(`item:${i}`) ? 1 : 0) },
    hud: { toast: () => {} },
    canStartDialogue: () => true,
    ch2live: { startFenn: () => {} },
    wren: { id: 'char_wren', map: null as string | null, layer: 'layer_real', x: 0, y: 0, mode: 'follow' },
    relocated: [] as string[],
    forced: null as null | { stay?: string[] },
    forceRoster(dark?: string[], stay?: string[]) { this.forced = dark || stay ? { stay } : null; },
    memberById(id: string) { return id === 'char_wren' ? this.wren : undefined; },
    forceActive(id: string) { this.active = { layer: 'layer_real', id } as never; },
    relocateMember(c: string, m: string) { this.relocated.push(`${c}@${m}`); this.wren.map = m; this.wren.mode = 'wait'; },
    setMember(_c: string, p: { map?: string | null }) { if (p.map !== undefined) this.wren.map = p.map; },
  };
  (s.world as Record<string, unknown>).nearestFree = (_l: string, p: { x: number; y: number }) => p;
  const ctx: Ch2DirectorCtx = {
    s: s as unknown as GameScene,
    once: (k) => (onceKeys.has(k) ? false : (onceKeys.add(k), true)),
    cut: (fn) => { void fn(); },
    dlg: async (...ids) => { played.push(...ids); return true; },
    later: (fn) => { laters.push(fn); },
  };
  const d = new Ch2Director(ctx);
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  return { d, s, f, setObj, played, objectives, flush };
}

describe('第 1 段：后屋后门', () => {
  it('第二章进后屋时后门是开的（以前插销卡住，出不了后屋）', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onMapLoaded('map_backroom');
    expect(t.setObj).toContainEqual(['door_backroom_back', { open: true }]);
  });
});

describe('第 1 段剧情串联', () => {
  it('开场四连之后播窗外白车 dlg_ch2_fenn_car', async () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onMapLoaded('map_backroom');
    await new Promise((r) => setTimeout(r, 0));
    expect(t.played.slice(-2)).toEqual(['dlg_ch2_backroom_terms', 'dlg_ch2_fenn_car']);
  });
  it('到暗房：哈维的对白之后接雷恩说汽水招牌（设 flag_wren_joined 的那段）', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms']);
    t.d.onMapLoaded('map_photo_darkroom');
    await new Promise((r) => setTimeout(r, 0));
    expect(t.played).toEqual(['dlg_ch2_darkroom_arrive', 'dlg_ch2_wren_soda_sign']);
  });
  it('周日计划要等第 1 段走完（flag_wren_joined）', () => {
    const a = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_ch1_trust_adults']);
    a.d.onMapLoaded('map_main_street');
    expect(a.played).toEqual([]);
    const b = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_wren_joined', 'flag_ch1_trust_adults']);
    b.d.onMapLoaded('map_main_street');
    expect(b.played).toEqual(['dlg_ch2_sunday_plan_a']);
  });
  it('第 1 段走完给第 2 段目标', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_wren_joined');
    expect(t.objectives).toEqual(['obj_ch2_sheriff']);
  });
  it('第一次切到雷恩：落地灯教学', () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms']);
    (t.s.active as unknown as { id: string }).id = 'char_wren';
    t.d.update('map_backroom');
    expect(t.played).toEqual(['dlg_ch2_wren_lamp_teach']);
  });
});

describe('第 2 段雷恩留在暗房，第 3 段拿到照片后入队', () => {
  it('周日计划之后雷恩搬到暗房待命；当前是雷恩时先切回西奥', () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_wren_joined']);
    (t.s as unknown as { active: unknown }).active = t.s.wren;
    t.d.onFlag('flag_ch2_sunday_a');
    expect(t.s.relocated).toEqual(['char_wren@map_photo_darkroom']);
    expect((t.s.active as unknown as { id: string }).id).toBe('char_theo');
  });
  it('拿到玛琳照片 → 播雷恩入队；flag_wren_in_party → 回到队伍跟随', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_sunday_a']);
    t.s.wren.map = 'map_photo_darkroom'; t.s.wren.mode = 'wait';
    t.d.onFlag('flag_has_marlene_photo');
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_wren_joins_team']);
    t.d.onFlag('flag_wren_in_party');
    expect(t.s.wren).toMatchObject({ map: null, mode: 'follow' });
  });
});

describe('第 2 段 A 警局、第 3 段修招牌的串联', () => {
  it('警长坦白后露丝进门 → 周二八点 → 出门', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch1_trust_adults']);
    t.d.onFlag('flag_ch2_sheriff_met');
    await t.flush();
    expect(t.f.has('flag_ch2_ruth_enters')).toBe(true);
    expect(t.played).toEqual(['dlg_ch2_station_ruth', 'dlg_ch2_station_tuesday', 'dlg_ch2_station_leave']);
  });
  it('拿到"桥"的线索 → 修招牌目标', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_bridge_lead');
    expect(t.objectives).toEqual(['obj_ch2_fix_sign']);
  });
  it('第一次碰配电箱先播勘察；没有变压器时琼说缺变压器', () => {
    const t = fakeCh2(['flag_ch2_start']);
    const o = (id: string) => ({ def: { id } }) as never;
    expect(t.d.onInteract(o('door_pry_soda_box'))).toBe(true);
    expect(t.d.onInteract(o('door_pry_soda_box'))).toBe(false);
    expect(t.d.onInteract(o('device_soda_transformer'))).toBe(true);
    expect(t.played).toEqual(['dlg_ch2_sign_survey', 'dlg_ch2_sign_transformer_missing']);
  });
});

describe('第 3 段：回五金店玛琳的对白', () => {
  it('地图上玛琳的 npc 属性是 char_marlene，规则按 npc_marlene 写：两个 ID 都查', async () => {
    const { ch2NpcDialogueAny } = await import('../game/ch2/npc_dialogue');
    const fl = ['flag_ch2_start', 'flag_has_marlene_photo', 'flag_check_marlene_fail'];
    const c = { hasFlag: (f: string) => fl.includes(f), getVar: () => 0, seen: () => false, canStart: (d: string) => d !== 'dlg_ch2_hardware_return_pass' && !d.endsWith('_b') }; // A 线：_b 版要 flag_ch1_keep_secret
    expect(ch2NpcDialogueAny(['char_marlene', 'npc_marlene'], c)).toBe('dlg_ch2_hardware_return_fail');
  });
});

describe('第 3 → 4 段衔接', () => {
  it('招牌修好就给去河湾桥的目标；第一步指向汽水红光点，进暗面后设 flag_ch2_dark_entered', async () => {
    const { DATA } = await import('../data');
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_gate_soda_open');
    expect(t.objectives).toContain('obj_ch2_bridge');
    expect(DATA.objectives.obj_ch2_bridge.steps![0]).toMatchObject({ until: 'flag_ch2_dark_entered', object: 'gate_main_street_soda' });
    const d = fakeCh2(['flag_ch2_start', 'flag_ch2_gate_soda_open'], { layer: 'layer_dark' });
    d.d.onMapLoaded('map_main_street');
    expect(d.f.has('flag_ch2_dark_entered')).toBe(true);
  });
});

describe('第 4、5 段分队默认菲利克斯留守', () => {
  it('招牌修好后分队默认留菲利克斯；桥上逃脱后取消', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_gate_soda_open');
    expect(t.s.forced).toEqual({ stay: ['char_felix'] });
    const r = fakeCh2(['flag_ch2_start', 'flag_ch2_gate_soda_open', 'flag_ch2_bridge_revealed']);
    r.d.onMapLoaded('map_library');
    expect(r.s.forced).toBeNull();
  });
});

describe('第 4 段开场：穿过汽水红光点', () => {
  it('同一张图换层进暗面主街也播 dlg_ch2_dark_enter、加目标', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_gate_soda_open']);
    t.d.onGateCrossed('map_main_street', 'layer_dark');
    await new Promise((r) => setTimeout(r, 0));
    expect(t.played).toEqual(['dlg_ch2_dark_enter']);
    expect(t.objectives).toContain('obj_ch2_bridge');
    expect(t.f.has('flag_ch2_dark_entered')).toBe(true);
  });
});

describe('被抓回检查点不重播进图对白', () => {
  it('快照的 flag 取并集、变量取当前（含 ev_*），var_gate_power 取快照', async () => {
    const { checkpointRestoreSnap } = await import('../core/save');
    const snap = { flags: { a: true }, vars: { var_gate_power: 3, x: 1 } } as never;
    const r = checkpointRestoreSnap(snap, { b: true }, { ev_ch2_dark_enter: 1, var_gate_power: 9, x: 2 });
    expect(r.flags).toEqual({ a: true, b: true });
    expect(r.vars).toEqual({ ev_ch2_dark_enter: 1, var_gate_power: 3, x: 2 });
  });
});

describe('第 4 段门框对白', () => {
  it('走进 trg_main_dark_frame 播 dlg_ch2_dark_frame 一次', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_gate_soda_open'], { layer: 'layer_dark' });
    t.d.onTrigger('trg_main_dark_frame'); t.d.onTrigger('trg_main_dark_frame');
    await new Promise((r) => setTimeout(r, 0));
    expect(t.played).toEqual(['dlg_ch2_dark_frame']);
  });
});

describe('第 5 段跳段 / 旧存档：桥上不再指回汽水红光点', () => {
  it('到了河湾桥（flag_ch2_river_arrived）前三步跳过', async () => {
    const { DATA } = await import('../data');
    const { currentStepIndex } = await import('../game/guide_runtime');
    const done = (f: string) => ['flag_ch2_river_arrived'].includes(f);
    const steps = DATA.objectives.obj_ch2_bridge.steps!;
    expect(steps[currentStepIndex(steps, done)].until).toBe('flag_river_film_seen');
  });
});

describe('第 5 → 6 段衔接', () => {
  it('桥上逃出来就给图书馆缩微胶片的目标', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_bridge_revealed');
    expect(t.objectives).toContain('obj_ch2_read_microfilm');
  });
});

describe('第 6 → 7 段衔接', () => {
  it('读完缩微胶片、线索板连出"周三满开"才给第 7 段目标（Q-5，用户裁决 2026-12-17；推论提示见 q_rulings_1217.test.ts）', () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_library_microfilm_read']);
    t.d.onFlag('flag_library_microfilm_read');
    expect(t.objectives).toEqual([]);
    const u = fakeCh2(['flag_ch2_start', 'flag_library_microfilm_read', 'flag_deduced_wednesday']);
    u.d.onFlag('flag_deduced_wednesday');
    expect(u.objectives).toEqual(['obj_ch2_fenn']);
  });
});

describe('落地灯教学只在第 1 段', () => {
  it('第 1 段走完后（第 7 段搜查中）切到雷恩不再弹教学', () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_wren_joined']);
    (t.s.active as unknown as { id: string }).id = 'char_wren';
    t.d.update('map_backroom');
    expect(t.played).toEqual([]);
  });
});

describe('第 7 → 8 段衔接', () => {
  it('B 线结尾：名片 → 西奥的手 → 警长文件夹，然后给第 8 段目标', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch1_keep_secret']);
    t.d.onFlag('flag_check_fenn_fail');
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_fenn_card', 'dlg_ch2_theo_fingers_guilt', 'dlg_ch2_sheriff_b_folder']);
    expect(t.objectives).toContain('obj_ch2_see_follower');
  });
});

describe('第 8 段烧底片目标：先找哈维拿底片、装进放大机', () => {
  it('分步顺序：哈维 → 装底片 → 修灯座 → 烧', async () => {
    const { DATA } = await import('../data');
    const { currentStepIndex } = await import('../game/guide_runtime');
    const steps = DATA.objectives.obj_ch2_burn_negative.steps!;
    const done = new Set<string>();
    const cur = () => steps[currentStepIndex(steps, (k) => done.has(k))];
    expect(cur().object).toBe('npc_harvey_pike');
    done.add('seen_dlg_ch2_pike_negative');
    expect(cur().until).toBe('seen_dlg_ch2_enlarger_loaded');
    done.add('seen_dlg_ch2_enlarger_loaded');
    expect(cur().until).toBe('flag_ch2_enlarger_fixed');
    expect(DATA.objectives.obj_ch2_burn_negative.hints!.length).toBe(steps.length);
  });
});

describe('修好灯座后调查放大机', () => {
  it('不再说"灯座裂了"', async () => {
    const { enlargerLookText } = await import('../game/ch2/scenes');
    expect(enlargerLookText('lamp_weak', true)).toContain('底片装好了');
    expect(enlargerLookText('lamp_burnt', true)).toContain('烧黑');
  });
});

describe('第 8 → 9 段：没有第一章存档也能去松林边缘', () => {
  it('ch2_init 补主街出口门控 flag；烧完底片给莉迪亚目标', async () => {
    const { CH2_DEFAULT_FLAGS } = await import('../game/ch2/init');
    expect(CH2_DEFAULT_FLAGS).toEqual(expect.arrayContaining(['flag_deduced_tower', 'flag_gray_house_unlocked', 'flag_forest_arrived']));
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_negative_burned');
    expect(t.objectives).toContain('obj_ch2_lydia');
  });
});

describe('第 9 段 → 尾声', () => {
  it('莉迪亚入伙后给"回后屋"目标', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_lydia_ally');
    expect(t.objectives).toEqual(['obj_ch2_return']);
  });
});

describe('第二章结束', () => {
  it('尾声之后播回顾、"第二章 完"，接第三章（2026-12-23 起不再回标题）', async () => {
    const t = fakeCh2(['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_ch2_fenn_visited', 'flag_ch2_lydia_ally', 'flag_ch1_trust_adults']);
    const calls: string[] = [];
    Object.assign(t.s, { playTime: 125, playRecap: async (c: string) => { calls.push(`recap:${c}`); }, titleCard: async (x: string) => { calls.push(x.split('\n')[0]); }, modals: { closeAll: () => {} }, startCh3: () => calls.push('ch3'), time: { delayedCall: (_: number, fn: () => void) => fn() } });
    t.d.onMapLoaded('map_backroom');
    await new Promise((r) => setTimeout(r, 0));
    expect(t.played.slice(0, 3)).toEqual(['dlg_ch2_epilogue_chips', 'dlg_ch2_epilogue_card', 'dlg_ch2_epilogue_radio']);
    expect(calls).toEqual(['recap:ch2', '第二章　完', 'ch3']);
  });
});

describe('第 5 段追逐开始切到雷恩', () => {
  it('flag_ch2_bridge_chase → forceActive(char_wren)', () => {
    const t = fakeCh2(['flag_ch2_start']);
    t.d.onFlag('flag_ch2_bridge_chase');
    expect((t.s.active as unknown as { id: string }).id).toBe('char_wren');
  });
});
