// 2026-12-16 第二章全程实机测试修掉的问题（报告 docs/handover/playtest_2026-12-16/README.md）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import {
  ENLARGER_WAIT_TOAST, FennSearch, enlargerBurning, enlargerFinishOnLeave, enlargerOverbright, enlargerStep, newEnlarger,
} from '../game/ch2/scenes';
import { speakerLabel } from '../game/speaker_name';
import { CALENDAR_CLUE, FENN_B_STRAIN, CHASE_LEAD_TOAST, CHASE_TOAST_WAIT, Ch2Director, darkExitBlock, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';

const tune = () => (DATA.tuning as unknown as { enlarger: { overbright_s: number; dose_needed_s: number } }).enlarger;
const ready = () => { const e = newEnlarger(); e.loaded = true; e.state = 'lamp_weak'; return e; };

// ─────────────── R-10 放大机 ───────────────
describe('R-10 放大机：一次大型干扰就够；过曝中不能走出暗房', () => {
  it('现有数值下过曝跑满一定烧掉（overbright_s ≥ dose_needed_s），"先休息"只是保险', () => {
    const { overbright_s, dose_needed_s } = tune();
    expect(overbright_s).toBeGreaterThanOrEqual(dose_needed_s);
    const e = ready();
    expect(enlargerOverbright(e, overbright_s)).toBe(true);
    let r: string = 'burning';
    for (let i = 0; i < 1000 && r === 'burning'; i++) r = enlargerStep(e, 1 / 60, dose_needed_s);
    expect(r).toBe('burned');
    expect(e.state).toBe('lamp_burnt');
  });

  it('过曝中出口拦住（enlargerBurning），烧完或没在烧就放行', () => {
    const e = ready();
    expect(enlargerBurning([e])).toBe(false);
    enlargerOverbright(e, tune().overbright_s);
    expect(enlargerBurning([e])).toBe(true);
    enlargerStep(e, 10, tune().dose_needed_s);
    expect(enlargerBurning([e])).toBe(false);
    expect(ENLARGER_WAIT_TOAST).toContain('等底片烧完');
  });

  it('过曝中被换图（剧本传送等）：底片照样算烧掉，不会白扣头痛', () => {
    const e = ready();
    expect(enlargerFinishOnLeave(e)).toBe(false); // 没在烧：什么都不做
    enlargerOverbright(e, tune().overbright_s);
    enlargerStep(e, 0.5, tune().dose_needed_s);
    expect(enlargerFinishOnLeave(e)).toBe(true);
    expect(e.state).toBe('lamp_burnt');
    expect(enlargerFinishOnLeave(e)).toBe(false); // 不重复烧
  });
});

// ─────────────── P-12 说话人名字 ───────────────
describe('P-12 第二章对白里雷恩显示"雷恩"，不是第一章尾声的"穿黄雨衣的女孩"', () => {
  it('第二章对白按自己文件的 speakers 表', () => {
    expect(DATA.dialogues.dlg_ch2_darkroom_follower).toBeTruthy();
    expect(speakerLabel('char_wren', 'dlg_ch2_darkroom_follower', true)).toBe('雷恩');
    expect(speakerLabel('char_wren', 'dlg_ch2_enlarger_burned', false)).toBe('雷恩');
  });
  it('第一章尾声照旧是"穿黄雨衣的女孩"', () => {
    const id = Object.keys(DATA.dialogue_speakers).find((k) => DATA.dialogue_speakers[k]?.char_wren?.name === '穿黄雨衣的女孩');
    expect(id).toBeTruthy();
    expect(speakerLabel('char_wren', id!, false)).toBe('穿黄雨衣的女孩');
  });
  it('没有文件的单句（放大机确认的"……可以。"、调查变体）：第二章用角色名，第一章不变', () => {
    expect(speakerLabel('char_wren', null, true)).toBe('雷恩');
    expect(speakerLabel('char_wren', null, false)).toBe(DATA.speakers.char_wren?.name ?? '雷恩');
    expect(speakerLabel('narrator', null, true)).toBe('');
  });
});

// ─────────────── P-13 追逐开场提示顺序 ───────────────
describe('P-13 第 5 段追逐："雷恩抱着头蹲了下去"在前，"玛琳一把拽起雷恩"在后', () => {
  function bridge() {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    st.setFlag('flag_ch2_start');
    const toasts: string[] = [];
    const mk = (id: string) => ({ id, map: null as string | null, layer: 'layer_dark', x: 0, y: 0, hidden: false, mode: 'follow', collapse: 0, ability_cooldown: 0 });
    const members = ['char_theo', 'char_june', 'char_wren', 'char_marlene'].map(mk);
    const s = {
      state: st, members, monsters: [], active: members[2],
      world: { id: 'map_river_bridge', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive(id: string) { const n = members.find((m) => m.id === id)!; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
      time: { delayedCall: () => {} },
    };
    const ctx: Ch2DirectorCtx = { s: s as unknown as GameScene, once: () => true, cut: () => {}, dlg: async () => false, later: () => {} };
    const d = new Ch2Director(ctx);
    const wren = members[2];
    return { st, d, s, toasts, wren };
  }

  it('flag 先设、雷恩下一帧才透支：等她蹲下再弹', () => {
    const t = bridge();
    t.st.setFlag('flag_ch2_bridge_chase');
    t.d.onFlag('flag_ch2_bridge_chase');
    expect(t.s.active.id).toBe('char_marlene');
    expect(t.toasts).not.toContain(CHASE_LEAD_TOAST);
    t.d.update('map_river_bridge');
    expect(t.toasts).not.toContain(CHASE_LEAD_TOAST);
    t.toasts.push('雷恩抱着头蹲了下去……'); // GameScene.onCollapse
    t.wren.collapse = 4;
    t.d.update('map_river_bridge');
    expect(t.toasts).toEqual(['雷恩抱着头蹲了下去……', CHASE_LEAD_TOAST]);
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === CHASE_LEAD_TOAST)).toHaveLength(1);
  });

  it('已经蹲下：立刻弹；一直没蹲下：最多等 CHASE_TOAST_WAIT 帧也会弹', () => {
    const a = bridge();
    a.wren.collapse = 4;
    a.st.setFlag('flag_ch2_bridge_chase');
    a.d.onFlag('flag_ch2_bridge_chase');
    expect(a.toasts).toEqual([CHASE_LEAD_TOAST]);
    const b = bridge();
    b.st.setFlag('flag_ch2_bridge_chase');
    b.d.onFlag('flag_ch2_bridge_chase');
    for (let i = 0; i < CHASE_TOAST_WAIT; i++) b.d.update('map_river_bridge');
    expect(b.toasts.filter((x) => x === CHASE_LEAD_TOAST)).toHaveLength(1);
  });
});

// ─────────────── P-14 追逐被抓回后玛琳推开冷却清零 ───────────────
describe('P-14 第 5 段追逐被抓回 cp_bridge_chase：玛琳的推开冷却清零（E1 能再推一次）', () => {
  it('onCheckpointRestored 清掉玛琳、菲利克斯的能力冷却', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    for (const f of ['flag_ch2_start', 'flag_ch2_bridge_chase']) st.setFlag(f);
    const mk = (id: string, cd: number) => ({ id, map: null, layer: 'layer_dark', x: 0, y: 0, hidden: false, mode: 'follow', collapse: 0, ability_cooldown: cd });
    const members = [mk('char_wren', 0), mk('char_marlene', 14), mk('char_felix', 5)];
    const s = {
      state: st, members, monsters: [], active: members[1],
      world: { id: 'map_river_bridge', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: () => {}, subtitle: () => {}, card: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive() {},
      time: { delayedCall: () => {} },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: () => true, cut: () => {}, dlg: async () => false, later: () => {} });
    d.onCheckpointRestored('map_river_bridge');
    expect(members.map((m) => m.ability_cooldown)).toEqual([0, 0, 0]);
  });
});

// ─────────────── P-15 暗面主街出口门控 ───────────────
describe('P-15 第 4 段暗面主街：木板没撬、电话没接，走不出暗面出口', () => {
  function street(flags: string[]) {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    for (const f of ['flag_ch2_start', ...flags]) st.setFlag(f);
    const toasts: string[] = [];
    const cuts: unknown[] = [];
    const active = { id: 'char_marlene', map: null, layer: 'layer_dark', x: 0, y: 0, hidden: false, mode: 'active', collapse: 0, ability_cooldown: 0 };
    const s = {
      state: st, members: [active], monsters: [], active,
      world: { id: 'map_main_street', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: () => {} },
      memberById: () => active, forceActive() {}, time: { delayedCall: () => {} },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: () => true, cut: (fn) => { cuts.push(fn); }, dlg: async () => false, later: () => {} });
    return { d, toasts, cuts, active };
  }
  it('木板没撬：拦住，提示撬棍', () => {
    const t = street([]);
    expect(t.d.beforeExit('exit_main_street_to_river')).toBe(false);
    expect(t.toasts[0]).toContain('木板');
    expect(t.cuts).toHaveLength(0);
  });
  it('撬了但电话没接：拦住，提示接电话', () => {
    const t = street(['flag_ch2_dark_boards_pried']);
    expect(t.d.beforeExit('exit_main_street_to_river')).toBe(false);
    expect(t.toasts[0]).toContain('电话');
  });
  it('都做完：照旧播出口对白再走（cut）；现实层、货车撤走后不拦', () => {
    const t = street(['flag_ch2_dark_boards_pried', 'flag_ch2_booth_call']);
    expect(t.d.beforeExit('exit_main_street_to_river')).toBe(false);
    expect(t.toasts).toEqual([]);
    expect(t.cuts).toHaveLength(1);
    expect(darkExitBlock(() => true)).toBeNull();
    const r = street(['flag_dark_main_street_done']);
    r.active.layer = 'layer_real';
    expect(r.d.beforeExit('exit_main_street_to_river')).toBe(true);
  });
});

// ─────────────── P-16 交给雷恩点灯时，刚被推开的叠影也定住 6 s ───────────────
describe('P-16 第 5 段交接定身：刚被玛琳推开（僵直中）的那只也要定满 6 s', async () => {
  const { AfterimageBrain } = await import('../systems/afterimage');
  const env = { isSafe: () => false, solid: () => false, nearestFree: (p: { x: number; y: number }) => p, findPath: () => [] } as never;
  const inp = { beam: 'none', lamp_on_feet: false, player: { x: 0, y: 0 }, speed_mul: 1 } as never;
  const brain = () => { const b = new AfterimageBrain('afterimage_bridge_1', DATA.monsters.monster_afterimage, { x: 320, y: 192 }, []); b.startScriptedChase(64); return b; };
  const run = (b: InstanceType<typeof AfterimageBrain>, sec: number) => { for (let i = 0; i < Math.round(sec * 10); i++) b.update(0.1, inp, env); };

  it('推开（僵直 1.5 s）过 1 s 后交接：之后 5.9 s 还僵着，6 s 后接着剧本追逐', () => {
    const b = brain();
    b.shove(0, 0, 1.5);
    run(b, 1);
    expect(b.freezeScripted(6)).toBe(true);
    run(b, 5.9);
    expect(b.state).toBe('STUNNED');
    run(b, 0.3);
    expect(b.state).toBe('SCRIPTED_CHASE');
  });
  it('追击中的照旧定 6 s；巡逻 / 不在剧本追逐里的不管', () => {
    const b = brain();
    expect(b.freezeScripted(6)).toBe(true);
    expect(b.state).toBe('STUNNED');
    const p = new AfterimageBrain('afterimage_bridge_2', DATA.monsters.monster_afterimage, { x: 0, y: 0 }, []);
    expect(p.freezeScripted(6)).toBe(false);
    expect(p.state).not.toBe('STUNNED');
  });
});

// ─────────────── P-17 图书馆日历给线索 ───────────────
describe('P-17 第 6 段：看墙上日历拿到 clue_halloween_calendar（"周三满开"推论的四张卡之一）', () => {
  it('导演拦下日历互动播对白，播完补发线索；只一次', async () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    st.setFlag('flag_ch2_start');
    const cuts: (() => Promise<void>)[] = [];
    const s = { state: st, members: [], monsters: [], active: { id: 'char_theo', layer: 'layer_real' }, world: { id: 'map_library', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null }, hud: { toast: () => {}, subtitle: () => {}, card: () => {} }, memberById: () => undefined, forceActive() {}, time: { delayedCall: () => {} }, canStartDialogue: () => true };
    let n = 0;
    const d = new Ch2Director({ s: s as unknown as GameScene, once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)), cut: (fn) => { cuts.push(fn); }, dlg: async () => { n++; return true; }, later: (fn) => { cuts.push(fn); } });
    const cal = { def: { id: 'inspect_library_calendar', props: {} }, s: {} };
    expect(d.onInteract(cal as never)).toBe(true);
    while (cuts.length) await cuts.shift()!();
    expect(st.hasClue(CALENDAR_CLUE)).toBe(true);
    expect(st.hasFlag('flag_library_calendar_seen')).toBe(true);
    expect(DATA.deductions && JSON.stringify(DATA.deductions)).toContain(CALENDAR_CLUE);
    expect(d.onInteract(cal as never)).toBe(false); // 第二次走普通调查
  });
});

// ─────────────── P-18 读"进后屋"的自动存档后第 7 段 / 尾声还能开始 ───────────────
describe('P-18 进图段落的防重入不写进存档：读进后屋的自动存档，第 7 段费恩来访照样开始', () => {
  function backroom(flags: string[], vars: Record<string, number> = {}) {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    for (const f of ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', ...flags]) st.setFlag(f);
    for (const [k, v] of Object.entries(vars)) st.setVar(k, v);
    const cuts: (() => Promise<void>)[] = [];
    let fenn = 0;
    const strains: [string, number, string][] = [];
    const s = {
      setStrain: (c: string, v: number, m: string) => strains.push([c, v, m]),
      state: st, members: [], monsters: [], watchers: [], active: { id: 'char_theo', layer: 'layer_real' },
      world: { id: 'map_backroom', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null, setObj: () => {}, removeObject: () => {} },
      hud: { toast: () => {}, subtitle: () => {}, card: () => {} },
      memberById: () => undefined, forceActive() {}, forceRoster() {}, time: { delayedCall: () => {} }, canStartDialogue: () => true,
      ch2live: { startFenn: () => { fenn++; } },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)), cut: (fn) => { cuts.push(fn); }, dlg: async () => true, later: (fn) => { cuts.push(fn); } });
    const flush = async () => { while (cuts.length) await cuts.shift()!(); };
    return { d, st, cuts, flush, fenn: () => fenn, strains };
  }
  it('旧存档里 ev_ch2_fenn 已经是 1（以前的写法）：照样开始搜查', async () => {
    const t = backroom(['flag_library_microfilm_read', 'flag_deduced_wednesday'], { ev_ch2_fenn: 1 });
    t.d.onMapLoaded('map_backroom');
    expect(t.cuts).toHaveLength(1);
    await t.flush();
    expect(t.fenn()).toBe(1);
    // P-20：B 线开场把雷恩头痛抬到至少 82（旁白"指针停在 82"）
    expect(t.strains).toEqual([['char_wren', FENN_B_STRAIN, 'at_least']]);
    expect(FENN_B_STRAIN).toBe(82);
  });
  it('正在演（同一局里又触发一次进图）不重复开始；做完（flag_ch2_fenn_visited）不再开始', async () => {
    const t = backroom(['flag_library_microfilm_read', 'flag_deduced_wednesday']);
    t.d.onMapLoaded('map_backroom');
    t.d.onMapLoaded('map_backroom');
    expect(t.cuts).toHaveLength(1);
    await t.flush();
    const done = backroom(['flag_library_microfilm_read', 'flag_deduced_wednesday', 'flag_ch2_fenn_visited']);
    done.d.onMapLoaded('map_backroom');
    expect(done.cuts).toHaveLength(0);
  });
  it('尾声：读档后进后屋照样开始；对白里设了 flag_ch2_complete 之后不再开始', () => {
    const t = backroom(['flag_ch2_lydia_ally'], { ev_ch2_epilogue: 1 });
    t.d.onMapLoaded('map_backroom');
    expect(t.cuts).toHaveLength(1);
    const done = backroom(['flag_ch2_lydia_ally', 'flag_ch2_complete']);
    done.d.onMapLoaded('map_backroom');
    expect(done.cuts).toHaveLength(0);
  });
});

// ─────────────── P-19 费恩搜查：站着不躲也算暴露 ───────────────
describe('P-19 第 7 段 B：躲藏窗口结束时没躲的人，除了出面的一个，每人算一次暴露（机制 §4.3.2）', () => {
  const T = (DATA.tuning as unknown as { fenn_search: ConstructorParameters<typeof FennSearch>[0] }).fenn_search;
  const pts = [{ id: 'p1', spots: ['spot_a'] }];
  it('窗口内不记；窗口结束：4 人站着、西奥出面 → 暴露 3；只结算一次', () => {
    const f = new FennSearch(T, pts);
    f.step(T.hide_window_s - 1, { spot_a: null }, false);
    expect(f.noteStanding(['char_theo', 'char_june', 'char_felix', 'char_wren'])).toBe(false);
    f.step(1.5, { spot_a: null }, false);
    expect(f.noteStanding(['char_theo', 'char_june', 'char_felix', 'char_wren'])).toBe(true);
    expect(f.noteStanding(['char_theo'])).toBe(false);
    const ev = f.exposeStanding('char_theo');
    expect(ev.map((e) => (e.kind === 'exposed' ? e.who : '')).sort()).toEqual(['char_felix', 'char_june', 'char_wren']);
    expect(f.exposedCount).toBe(3);
    expect(f.exposeStanding('char_june')).toEqual([]);
  });
  it('只有一个人没躲、他出面：不加暴露；出面的是躲着的人：站着的那个算暴露', () => {
    const f = new FennSearch(T, pts);
    f.step(T.hide_window_s + 0.1, { spot_a: null }, false);
    f.noteStanding(['char_theo']);
    expect(f.exposeStanding('char_theo')).toEqual([]);
    const g = new FennSearch(T, pts);
    g.step(T.hide_window_s + 0.1, { spot_a: null }, false);
    g.noteStanding(['char_theo']);
    expect(g.exposeStanding('char_felix')).toHaveLength(1);
  });
  it('Q-8：雷恩也能出面（不再自动换人）', () => {
    const f = new FennSearch(T, pts);
    f.step(T.hide_window_s + 0.1, { spot_a: null }, false);
    f.noteStanding(['char_theo', 'char_wren']);
    const ev = f.exposeStanding('char_wren');
    expect(ev.map((e) => (e.kind === 'exposed' ? e.who : ''))).toEqual(['char_theo']);
  });
});

// ─────────────── P-21 触屏对讲机按钮 ───────────────
describe('P-21 手机上有人待命时显示"对讲机"按钮（第 5 段 E2 要靠对讲机菜单叫菲利克斯打铃）', async () => {
  const { touchRadioVisible } = await import('../ui/touch');
  it('有人待命 → 显示；静音 / 有排队 → 显示；都没有 → 不显示', () => {
    expect(touchRadioVisible(false, 0, 1)).toBe(true);
    expect(touchRadioVisible(true, 0, 0)).toBe(true);
    expect(touchRadioVisible(false, 2, 0)).toBe(true);
    expect(touchRadioVisible(false, 0, 0)).toBe(false);
  });
});

// ─────────────── P-22 手柄 X：雷恩放干扰不再顺手喝汽水 ───────────────
describe('P-22 手柄"能力"和"特写放大"同为 X：同时按下不喝汽水；键盘 Z 单按照喝', async () => {
  const { sodaKeyPressed } = await import('../game/soda_key');
  const B = (await import('../data/input_bindings.json')).default as unknown as { gamepad: Record<string, string> };
  it('手柄 zoom 与 ability 同键（前提）', () => { expect(B.gamepad.zoom).toBe(B.gamepad.ability); });
  it('判定', () => {
    expect(sodaKeyPressed(true, true)).toBe(false);
    expect(sodaKeyPressed(true, false)).toBe(true);
    expect(sodaKeyPressed(false, false)).toBe(false);
  });
});
