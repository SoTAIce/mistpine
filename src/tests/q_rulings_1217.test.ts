// 用户裁决 2026-12-17（实机测试 12-16 的 Q 项）：程序负责的 Q-1、Q-3、Q-5、Q-8、Q-10
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { TILE } from '../core/units';
import { PadHold } from '../core/pad_hold';
import { FennSearch } from '../game/ch2/scenes';
import { activeObjective, currentStepIndex } from '../game/guide_runtime';
import { CONTROLS } from '../ui/keyguide';
import { Ch2Live, FENN_FACE_VAR, chorusFinishCollapse } from '../scenes/ch2_live';
import { CALENDAR_CLUE, DEDUCE_HINT, E2_HINT, E2_HINT_ONCE, Ch2Director, seg6Done } from '../story/ch2_director';
import { CH2_PRESETS, SEG6_DEDUCTION, presetEnsureClues } from '../story/ch2_segments';
import type { GameScene } from '../scenes/GameScene';
import type { Member } from '../game/member';
import { Director } from '../story/director';
import { DialogueRunner } from '../core/dialogue';
import { ENLARGER_WAIT_TOAST } from '../game/ch2/scenes';
import { FENN_FACE_DIALOGUE, darkExitBlock, fennFaceDialogue, wednesdayPrompt } from '../story/ch2_director';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
/** 导演的 once：和 Director 一样存进 vars 的 ev_<key> */
const onceOf = (st: GameState) => (k: string) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true));

// ─────────────── Q-1 ───────────────
describe('Q-1 第 5 段追逐被抓重来后，E2"按 V 叫菲利克斯打铃"再提示一次', () => {
  function bridge() {
    const st = newState();
    for (const f of ['flag_ch2_start', 'flag_ch2_bridge_chase']) st.setFlag(f);
    const toasts: string[] = [];
    const mk = (id: string, layer: string, x: number) => ({ id, map: null as string | null, layer, x, y: 5 * TILE, hidden: false, mode: 'follow', collapse: 0, ability_cooldown: 0 });
    const members = [mk('char_wren', 'layer_dark', 10 * TILE), mk('char_marlene', 'layer_dark', 10 * TILE), mk('char_felix', 'layer_real', 0)];
    const brain = { state: 'SCRIPTED_CHASE', x: 12 * TILE, y: 5 * TILE, scriptedLure: null, restore() {}, teleport() {}, lureScripted: () => true, endScriptedLure() {} };
    const s = {
      state: st, members, monsters: [{ id: 'afterimage_bridge_2', brain }], active: members[1],
      world: { id: 'map_river_bridge', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive() {}, time: { delayedCall: () => {} },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: onceOf(st), cut: () => {}, dlg: async () => false, later: () => {} });
    return { st, d, toasts };
  }
  it('第一趟提示一次、同一趟不重复；被抓回检查点后再提示', () => {
    const t = bridge();
    t.d.update('map_river_bridge');
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === E2_HINT)).toHaveLength(1);
    expect(t.st.getVar(`ev_${E2_HINT_ONCE}`)).toBeTruthy();
    t.d.onCheckpointRestored('map_river_bridge');
    expect(t.st.getVar(`ev_${E2_HINT_ONCE}`)).toBeFalsy();
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === E2_HINT)).toHaveLength(2);
  });
});

// ─────────────── Q-3 ───────────────
describe('Q-3 合唱结束雷恩一定透支倒地，不管进桥时头痛多少', () => {
  const wren = (strain: number, collapse = 0, layer = 'layer_dark') => ({ id: 'char_wren', strain, collapse, layer }) as unknown as Member;
  it('头痛 10：拉到上限、剧本透支，播倒地对白', () => {
    const w = wren(10), hit: Member[] = [];
    expect(chorusFinishCollapse(w, 100, (m) => hit.push(m))).toBe(true);
    expect(w.strain).toBe(100);
    expect(hit).toEqual([w]);
  });
  it('已经蹲着：不再蹲一次，倒地对白照播', () => {
    const w = wren(100, 3), hit: Member[] = [];
    expect(chorusFinishCollapse(w, 100, (m) => hit.push(m))).toBe(true);
    expect(hit).toEqual([]);
  });
  it('雷恩不在暗面 / 不在队伍：什么都不做', () => {
    const hit: Member[] = [];
    expect(chorusFinishCollapse(wren(10, 0, 'layer_real'), 100, (m) => hit.push(m))).toBe(false);
    expect(chorusFinishCollapse(undefined, 100, (m) => hit.push(m))).toBe(false);
    expect(hit).toEqual([]);
  });
});

// ─────────────── Q-5 ───────────────
describe('Q-5 第 6 段推论必做：连出"周三满开"才进第 7 段', () => {
  it('目标分三步：胶片 → 挂历 → 线索板；连出推论才算完成', () => {
    const o = DATA.objectives.obj_ch2_read_microfilm;
    expect(o.steps!.map((s) => s.until)).toEqual(['flag_library_microfilm_read', 'flag_library_calendar_seen', 'flag_deduced_wednesday']);
    expect(o.complete_when?.flag).toBe('flag_deduced_wednesday');
    expect(o.hints!.length).toBe(o.steps!.length);
    const done = (k: string) => ['flag_library_microfilm_read', 'flag_library_calendar_seen'].includes(k);
    expect(o.steps![currentStepIndex(o.steps!, done)].until).toBe('flag_deduced_wednesday');
    // 线索板那一步不指路（没有箭头指回别的东西）
    expect(activeObjective(['obj_ch2_read_microfilm'], done)?.target).toBeNull();
    const st = newState();
    st.addObjective('obj_ch2_read_microfilm');
    st.setFlag('flag_library_microfilm_read');
    expect(st.d.objectives.active).toContain('obj_ch2_read_microfilm');
    st.setFlag('flag_deduced_wednesday');
    expect(st.d.objectives.done).toContain('obj_ch2_read_microfilm');
  });
  it('推论本身设 flag_deduced_wednesday 并加第 7 段目标', () => {
    const d = DATA.deductions[SEG6_DEDUCTION];
    expect(d.effects).toContainEqual({ type: 'set_flag', flag: 'flag_deduced_wednesday' });
    expect(d.effects).toContainEqual({ type: 'add_objective', id: 'obj_ch2_fenn' });
    expect(d.inputs).toContain(CALENDAR_CLUE);
  });
  it('seg6Done 两个条件都要', () => {
    expect(seg6Done((f) => f === 'flag_library_microfilm_read')).toBe(false);
    expect(seg6Done((f) => f === 'flag_deduced_wednesday')).toBe(false);
    expect(seg6Done(() => true)).toBe(true);
  });

  function scene(mapId: string, flags: string[]) {
    const st = newState();
    for (const f of ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', ...flags]) st.setFlag(f);
    const toasts: string[] = [];
    const cuts: (() => Promise<void>)[] = [];
    let fenn = 0;
    const removed: string[] = [];
    const s = {
      state: st, members: [], monsters: [], watchers: [], active: { id: 'char_theo', layer: 'layer_real' },
      world: { id: mapId, parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null, setObj: () => {}, removeObject: (id: string) => removed.push(id) },
      hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: () => {} },
      memberById: () => undefined, forceActive() {}, forceRoster() {}, setStrain() {}, time: { delayedCall: () => {} }, canStartDialogue: () => true,
      ch2live: { startFenn: () => { fenn++; } },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: onceOf(st), cut: (fn) => { cuts.push(fn); }, dlg: async () => true, later: (fn) => { cuts.push(fn); } });
    return { st, d, toasts, cuts, removed, fenn: () => fenn };
  }
  it('只读完胶片回后屋：费恩不来、随行被移走；连出推论后才来', async () => {
    const a = scene('map_backroom', ['flag_library_microfilm_read']);
    a.d.onMapLoaded('map_backroom');
    expect(a.cuts).toHaveLength(0);
    expect(a.removed).toContain('npc_dr_fenn');
    const b = scene('map_backroom', ['flag_library_microfilm_read', 'flag_deduced_wednesday']);
    b.d.onMapLoaded('map_backroom');
    expect(b.removed).not.toContain('npc_dr_fenn');
    expect(b.cuts).toHaveLength(1);
    await b.cuts.shift()!();
    expect(b.fenn()).toBe(1);
  });
  it('读完胶片不再直接给第 7 段目标；连出推论才给', () => {
    const t = scene('map_library', ['flag_library_microfilm_read']);
    t.d.onFlag('flag_library_microfilm_read');
    expect(t.st.d.objectives.active).not.toContain('obj_ch2_fenn');
    t.st.setFlag('flag_deduced_wednesday');
    t.d.onFlag('flag_deduced_wednesday');
    expect(t.st.d.objectives.active).toContain('obj_ch2_fenn');
  });
  it('线索齐了（胶片 + 挂历）还没连：在图书馆提示一次去线索板；连过就不提示', () => {
    const t = scene('map_library', ['flag_library_microfilm_read']);
    t.d.onTrigger('trg_library_deduce');
    expect(t.toasts).toEqual([]); // 还没挂历卡
    t.st.giveClue(CALENDAR_CLUE);
    t.d.onTrigger('trg_library_deduce');
    t.d.onTrigger('trg_library_deduce');
    expect(t.toasts).toEqual([DEDUCE_HINT]);
    const u = scene('map_library', ['flag_library_microfilm_read', 'flag_deduced_wednesday']);
    u.st.giveClue(CALENDAR_CLUE);
    u.d.onTrigger('trg_library_deduce');
    expect(u.toasts).toEqual([]);
  });
  it('第 7 段起的跳段预设带上推论（flag、线索板上的推论）', () => {
    for (const k of ['ch2_seg7b', 'ch2_seg8']) {
      const p = CH2_PRESETS[k] as unknown as { flags: string[]; deductions?: string[] };
      expect(p.flags, k).toContain('flag_deduced_wednesday');
      expect(p.flags, k).toContain('flag_library_microfilm_read');
      expect(p.deductions, k).toContain(SEG6_DEDUCTION);
    }
    expect((CH2_PRESETS.ch2_seg6 as unknown as { flags: string[] }).flags).not.toContain('flag_deduced_wednesday');
  });
  it('第 6 段预设补发保底线索（实机发现：缺红灯泡卡连不出推论）', () => {
    const st = newState();
    for (const f of (CH2_PRESETS.ch2_seg6 as unknown as { flags: string[] }).flags) st.d.flags[f] = true;
    presetEnsureClues(st);
    expect(st.hasClue('clue_red_bulbs')).toBe(true);
    expect(st.hasClue('clue_lydia_warning')).toBe(false); // 要读完胶片才补
  });
});

// ─────────────── Q-8 ───────────────
describe('Q-8 check_fenn 选谁出面：选中的人走出躲藏点，站着没躲的其他人算暴露', () => {
  const T = (DATA.tuning as unknown as { fenn_search: ConstructorParameters<typeof FennSearch>[0] }).fenn_search;
  const pts = [{ id: 'p1', spots: ['spot_a'] }];
  it('exposedIf：每个候选出面时的暴露数（给检定面板算成功率）', () => {
    const f = new FennSearch(T, pts);
    f.step(T.end_at_s - 1, { spot_a: 'char_june' }, false); // 琼在被扫的点里 → 暴露 1
    f.noteStanding(['char_theo', 'char_felix']);
    expect(f.exposedCount).toBe(1);
    expect(f.exposedIf('char_theo')).toBe(2);
    expect(f.exposedIf('char_june')).toBe(3); // 躲着的人出面：站着的两个都算
    expect(f.exposedIf('char_felix')).toBe(2);
  });
  it('Ch2Live.fennFace：出面的人走出躲藏点，暴露写进 var_ch2_fenn_exposed，记下出面的人；只结算一次', () => {
    const st = newState();
    st.setVar('var_ch2_fenn_exposed', 1);
    const toasts: string[] = [];
    const left: string[] = [];
    const mem: Record<string, { id: string; name: string; hidden: boolean }> = {
      char_theo: { id: 'char_theo', name: '西奥', hidden: false },
      char_june: { id: 'char_june', name: '琼', hidden: true },
      char_felix: { id: 'char_felix', name: '菲利克斯', hidden: false },
    };
    const host = { state: st, world: { id: 'map_backroom' }, toast: (x: string) => toasts.push(x), memberById: (id: string) => mem[id], leaveHide: (m: { id: string }) => left.push(m.id) };
    const live = new Ch2Live(host as never, DATA.tuning as never, {} as never);
    const f = new FennSearch(T, pts);
    f.step(T.hide_window_s + 0.1, { spot_a: null }, false);
    f.noteStanding(['char_theo', 'char_felix']);
    live.fennPick = f;
    expect(live.fennExposedIf('char_june')).toBe(2);
    live.fennFace('char_june');
    expect(left).toEqual(['char_june']);
    expect(st.getVar('var_ch2_fenn_exposed')).toBe(3);
    expect(st.getVar(FENN_FACE_VAR)).toBe('char_june');
    expect(toasts.some((x) => x.includes('西奥被看见了'))).toBe(true);
    expect(toasts.some((x) => x.includes('琼朝费恩走了过去'))).toBe(true);
    expect(live.fennPick).toBeNull();
    expect(live.fennExposedIf('char_theo')).toBeNull();
    live.fennFace('char_theo');
    expect(st.getVar('var_ch2_fenn_exposed')).toBe(3);
  });
  it('检定对白仍是玩家选人（没有 speaker_lock）', () => {
    const n = DATA.dialogues.dlg_ch2_fenn_b_check.nodes.n3;
    expect(n.check?.id).toBe('check_fenn');
    expect((n.check as { speaker_lock?: string }).speaker_lock).toBeUndefined();
  });
});

// ─────────────── Q-10 ───────────────
describe('Q-10 手柄补键：L3 喝汽水；BACK 短按线索板 / 长按地图；十字键上 短按骑车 / 长按对话记录', () => {
  const B = DATA.bindings as unknown as { gamepad: Record<string, string>; gamepad_tap_hold: Record<string, { tap: string; hold: string }>; hold_threshold_ms: Record<string, number> };
  it('绑定表', () => {
    expect(B.gamepad.quick_item).toBe('L3');
    expect(B.gamepad_tap_hold.BACK).toEqual({ tap: 'clue_board', hold: 'map' });
    expect(B.gamepad_tap_hold.DPAD_UP).toEqual({ tap: 'bike', hold: 'dialogue_log' });
    // 同一个键不能同时在普通绑定里（否则短按 / 长按都会顺带触发）
    for (const btn of Object.keys(B.gamepad_tap_hold)) expect(Object.values(B.gamepad), btn).not.toContain(btn);
    expect(Object.values(B.gamepad).filter((b) => b === 'L3')).toHaveLength(1);
  });

  const TH = 500;
  const run = (frames: [number, boolean][]) => {
    const p = new PadHold({ BACK: { tap: 'clue_board', hold: 'map' } }, TH);
    const out: [number, string][] = [];
    for (const [t, down] of frames) for (const a of p.step((b) => b === 'BACK' && down, t)) out.push([t, a]);
    return out;
  };
  it('短按：松开那一帧发一次 tap，不发 hold', () => {
    expect(run([[0, true], [100, true], [200, false], [300, false]])).toEqual([[200, 'clue_board']]);
  });
  it('长按：到阈值发一次 hold，继续按着、松开都不再发（不会顺带开线索板）', () => {
    expect(run([[0, true], [499, true], [500, true], [900, true], [1000, false], [1100, false]])).toEqual([[500, 'map']]);
  });
  it('连按两次短按：两次 tap', () => {
    expect(run([[0, true], [50, false], [100, true], [150, false]])).toEqual([[50, 'clue_board'], [150, 'clue_board']]);
  });
  it('reset：按着时断开不补发', () => {
    const p = new PadHold({ BACK: { tap: 'clue_board', hold: 'map' } }, TH);
    p.step(() => true, 0);
    p.reset();
    expect(p.step(() => false, 100)).toEqual([]);
  });
  it('操作说明有手柄一栏，写了新键位', () => {
    const pad = CONTROLS().map((r) => r[3]).join(' | ');
    for (const s of ['长按 BACK', '短按 BACK', '长按十字键上', '短按十字键上', 'L3']) expect(pad).toContain(s);
  });
});

// ─────────────── 合并收尾：剧情定稿文字、关卡 Q-2 漏洞 ───────────────
describe('剧情定稿接线（docs/story/ch2_q_rulings_text.md）', () => {
  it('Q-4 三句提示', () => {
    expect(ENLARGER_WAIT_TOAST).toBe('底片还没烧完呢。再等几秒。');
    expect(darkExitBlock(() => false)).toBe('木板钉得死死的。这活儿得玛琳的撬棍来。');
    expect(darkExitBlock((f) => f === 'flag_ch2_dark_boards_pried')).toBe('……那部电话还没人接。接了再走。');
  });
  it('Q-5 目标第 3 步不写答案', () => {
    const steps = DATA.objectives.obj_ch2_read_microfilm.steps!;
    expect(steps.map((x) => x.text)).toEqual(['在图书馆里查 1982 年的日报', '好像还缺一条：看看墙上的挂历', '线索板：周三会出什么事？']);
    expect(steps[2].text).not.toContain('满开');
    expect(DEDUCE_HINT.startsWith('东西齐了')).toBe(true);
  });
  it('Q-5 琼的引导：按有没有看过挂历二选一，两段都存在；读完胶片时排队播一次', async () => {
    expect(wednesdayPrompt(false)).toBe('dlg_ch2_library_wednesday_prompt');
    expect(wednesdayPrompt(true)).toBe('dlg_ch2_library_wednesday_prompt_cal');
    for (const id of [wednesdayPrompt(false), wednesdayPrompt(true)]) expect(DATA.dialogues[id], id).toBeTruthy();
    expect(DATA.dialogues.dlg_ch2_library_wednesday_prompt_cal.nodes.n2.text).toContain('摆一块儿');
    const st = newState();
    for (const f of ['flag_ch2_start', 'flag_library_calendar_seen', 'flag_library_microfilm_read']) st.setFlag(f);
    const played: string[][] = [];
    const laters: (() => Promise<void>)[] = [];
    const s = { state: st, world: { id: 'map_library' }, hud: { toast() {} }, canStartDialogue: () => true };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: onceOf(st), cut: () => {}, dlg: async (...ids) => { played.push(ids); return true; }, later: (fn) => { laters.push(fn); } });
    d.onFlag('flag_library_microfilm_read');
    d.onFlag('flag_library_microfilm_read');
    expect(laters).toHaveLength(1);
    await laters[0]();
    expect(played.flat()).toContain('dlg_ch2_library_wednesday_prompt_cal');
  });
  it('Q-8 五人应付台词都在，旧存档（变量为空）跳过', () => {
    for (const [c, id] of Object.entries(FENN_FACE_DIALOGUE)) {
      expect(fennFaceDialogue(c)).toBe(id);
      expect(DATA.dialogues[id].nodes.n1.speaker).toBe(c);
    }
    expect(fennFaceDialogue(undefined)).toBeNull();
    expect(fennFaceDialogue('')).toBeNull();
  });
  it('Q-8 没过时费恩按出面的人分版（fail_by_var）；变量为空播原句；flag 照设', () => {
    const def = DATA.dialogues.dlg_ch2_fenn_b_check;
    const run = (face?: string) => {
      const st = newState();
      st.setFlag('flag_ch1_keep_secret');
      if (face) st.setVar('ch2_fenn_face', face);
      const r = new DialogueRunner('dlg_ch2_fenn_b_check', def, st);
      while (r.view().kind === 'line') r.advance();
      const v = r.resolveCheck('fail');
      return { text: v.kind === 'line' ? v.node.text : '', st };
    };
    expect(run('char_marlene').text).toContain('保险丝');
    expect(run('char_wren').text).toContain('我们没有见过');
    expect(run().text).toBe('……西奥。你的手。冷吗？');
    const t = run('char_june');
    expect(t.st.hasFlag('flag_check_fenn_fail') && t.st.hasFlag('flag_fenn_saw_fingers')).toBe(true);
    expect(def.nodes.n3.text).toBe('他在等一个人开口。谁去？');
  });
});

describe('关卡 Q-2 漏洞：第二章桥头追逐算"剧情强制追逐"，不换检查点', () => {
  const d = (flags: string[]) => {
    const st = newState();
    for (const f of flags) st.setFlag(f);
    return new Director({ state: st, hud: { toast() {} } } as unknown as GameScene);
  };
  it('合唱后到点灯穿越前：是；合唱前、穿越后：不是', () => {
    expect(d(['flag_ch2_start', 'flag_ch2_bridge_chase']).inForcedChase()).toBe(true);
    expect(d(['flag_ch2_start']).inForcedChase()).toBe(false);
    expect(d(['flag_ch2_start', 'flag_ch2_bridge_chase', 'flag_ch2_bridge_revealed']).inForcedChase()).toBe(false);
  });
});
