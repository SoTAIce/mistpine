// 用户 2026-12-19 对 12-18 连续走查 Q-12～Q-14 的裁决（程序部分）的回归单测。
// 报告：docs/handover/playtest_2026-12-18/README.md 第五节。
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import * as S from '../game/ch2/strain';
import type { StrainTuning } from '../game/ch2/strain';
import { FennSearch } from '../game/ch2/scenes';
import { Ch2Live } from '../scenes/ch2_live';
import {
  A_MONDAY_CARD, A_MONDAY_CP, A_MONDAY_MAP, A_MONDAY_SPAWN, A_MONDAY_VAR, B_MONDAY_VAR, Ch2Director, SEG6_DONE_FLAG,
  aMondayDue, clueReadyMuted, type Ch2DirectorCtx,
} from '../story/ch2_director';
import { CH2_PRESETS } from '../story/ch2_segments';
import type { GameScene } from '../scenes/GameScene';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
const ST = DATA.tuning.strain as unknown as StrainTuning;
const has = (flags: string[]) => (f: string) => flags.includes(f);

// ─────────────── Q-12 ───────────────
describe('Q-12 第 7 段 B 费恩搜查期间雷恩头痛不回落', () => {
  const env = { layer: 'layer_real' as const, running: true, rest_mul: 0 };
  it('hold 时自然回落、休息都不降；汽水照常 −30；加压照常涨', () => {
    const w = S.newStrain(82);
    for (let i = 0; i < 40; i++) S.tick(w, 1, { ...env, hold: true }, ST);
    expect(w.strain).toBe(82);
    for (let i = 0; i < 5; i++) S.tick(w, 1, { ...env, rest_mul: 1, hold: true }, ST);
    expect(w.strain).toBe(82);
    S.press(w, 6, ST);
    expect(w.strain).toBe(88);
    S.drinkSoda(w, ST);
    expect(w.strain).toBe(58);
  });
  it('不 hold：照旧（3 s 后每秒 −1.5，82 约 5 s 掉到 80 以下）', () => {
    const w = S.newStrain(82);
    w.since_press = 0;
    for (let i = 0; i < 5; i++) S.tick(w, 1, env, ST);
    expect(w.strain).toBeLessThan(80);
  });
  it('Ch2Live.strainHold：搜查中、搜查完等选人掷骰时为真；掷骰（fennFace）后恢复', () => {
    const st = newState();
    const host = { state: st, world: { id: 'map_backroom' }, toast: () => {}, memberById: () => undefined, leaveHide: () => {} };
    const live = new Ch2Live(host as never, DATA.tuning as never, {} as never);
    expect(live.strainHold).toBe(false);
    const f = new FennSearch((DATA.tuning as unknown as { fenn_search: never }).fenn_search, [{ id: 'p', spots: ['spot_a'], aide: 'a' }] as never);
    live.fenn = f;
    expect(live.strainHold).toBe(true);
    live.fenn = null; live.fennPick = f; // 搜查结束 → 对白 → 检定面板
    expect(live.strainHold).toBe(true);
    live.fennFace('char_june');
    expect(live.strainHold).toBe(false);
  });
  it('GameScene 每帧头痛计时把 strainHold 传进 tick', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    expect(src).toMatch(/S\.tick\(w, dt, \{[^}]*hold: !!this\.ch2live\?\.strainHold[^}]*\}/);
  });
});

// ─────────────── Q-13 ───────────────
describe('Q-13 第 6 段看挂历之前不弹"线索好像能连起来了"', () => {
  const SEG6 = ['flag_ch2_start', 'flag_ch2_bridge_revealed'];
  it('过桥后、推论没连、挂历没看 → 静音；看过挂历 / 推论连过 → 照常', () => {
    expect(clueReadyMuted(has(SEG6))).toBe(true);
    expect(clueReadyMuted(has([...SEG6, 'flag_library_microfilm_read']))).toBe(true);
    expect(clueReadyMuted(has([...SEG6, 'flag_library_calendar_seen']))).toBe(false);
    expect(clueReadyMuted(has([...SEG6, SEG6_DONE_FLAG]))).toBe(false);
  });
  it('其他段落（过桥之前）不受影响', () => {
    expect(clueReadyMuted(has(['flag_ch2_start']))).toBe(false);
    expect(clueReadyMuted(has([]))).toBe(false);
  });
  it('GameScene.checkClueReady：静音时不弹也不记为已提示（看过挂历后再弹）', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const body = src.slice(src.indexOf('private checkClueReady'), src.indexOf('private updateIdleQuip'));
    const cond = body.indexOf('clueReadyMuted(');
    expect(cond).toBeGreaterThan(0);
    // 记 announcedReady 的语句在条件判断之后（静音时进不去）
    expect(body.indexOf('announcedReady.add')).toBeGreaterThan(cond);
  });
});

// ─────────────── Q-14 ───────────────
interface FM { id: string; map: string | null; layer: string; hidden: boolean; mode: string }
const mk = (id: string, over: Partial<FM> = {}): FM => ({ id, map: null, layer: 'layer_real', hidden: false, mode: 'follow', ...over });
/** A 线：第 5 段过桥逃出来了（第 6 段预设的 flag） */
const AFTER_BRIDGE = CH2_PRESETS.ch2_seg6.flags.filter((f) => f !== 'flag_ch1_keep_secret');

function harness(flags: string[], opts: { map?: string; layer?: string; active?: string } = {}) {
  const st = newState();
  for (const f of flags) st.setFlag(f);
  const cards: (string | null)[] = [], loads: [string, string | null, string][] = [], cps: string[] = [], fades: string[] = [];
  const laters: (() => Promise<void>)[] = [];
  const members = [mk('char_theo', { layer: opts.layer ?? 'layer_real' }), mk('char_june'), mk('char_felix', { mode: 'guard' }), mk('char_marlene'), mk('char_wren', { layer: opts.layer ?? 'layer_real' })];
  const world = { id: opts.map ?? 'map_river_bridge', setObj: () => {}, removeObject: () => {}, spawn: () => null, parsed: { triggers: [], objects: [] }, obj: () => undefined };
  const s = {
    state: st, members, world, todOverride: null, watchers: [],
    active: members.find((m) => m.id === (opts.active ?? 'char_wren'))!,
    hud: { toast: () => {}, subtitle: () => {}, card: (t: string | null) => cards.push(t) },
    cameras: { main: { fadeOut: () => fades.push('out'), fadeIn: () => fades.push('in') } },
    waitSec: async () => {},
    loadMap: (map: string, spawn: string | null, layer: string) => { loads.push([map, spawn, layer]); world.id = map; },
    setCheckpoint: (id: string) => cps.push(id),
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive(id: string) { const n = members.find((m) => m.id === id)!; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
    canStartDialogue: () => false,
  };
  const ctx: Ch2DirectorCtx = {
    s: s as unknown as GameScene,
    once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)),
    cut: (fn) => { laters.push(fn); },
    dlg: async () => false,
    later: (fn) => { laters.push(fn); },
  };
  const d = new Ch2Director(ctx);
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  return { st, d, s, cards, loads, cps, fades, flush, members };
}

describe('Q-14 A 线过桥后 → 黑屏"周一，上午"→ 图书馆', () => {
  it('A 线过桥后离开河湾桥（现实层）：淡出 → 字卡 → 图书馆门口 → 淡入 → 自动存档；只播一次', async () => {
    const t = harness(AFTER_BRIDGE);
    expect(t.d.beforeExit('exit_river_to_main_street')).toBe(false);
    expect(t.d.beforeExit('exit_river_to_main_street')).toBe(true); // 过场排队期间再踩：不重复
    await t.flush();
    expect(A_MONDAY_CARD).toBe('周一，上午');
    expect(t.fades).toEqual(['out', 'in']);
    expect(t.cards).toEqual([A_MONDAY_CARD, null]);
    expect(t.loads).toEqual([[A_MONDAY_MAP, A_MONDAY_SPAWN, 'layer_real']]);
    expect(t.cps).toEqual([A_MONDAY_CP]);
    expect(t.st.getVar(A_MONDAY_VAR)).toBe(1);
    expect(t.st.getVar(B_MONDAY_VAR)).toBeFalsy();
    expect(t.s.active.id).toBe('char_theo');
    expect(t.members.filter((m) => m.id !== 'char_theo').every((m) => m.mode === 'follow')).toBe(true);
    // 读档（变量在存档里）后再走出口：正常走
    const saved = JSON.parse(JSON.stringify(t.st.serialize()));
    expect(saved.vars[A_MONDAY_VAR]).toBe(1);
    const u = harness(AFTER_BRIDGE);
    u.st.setVar(A_MONDAY_VAR, 1);
    expect(u.d.beforeExit('exit_river_to_main_street')).toBe(true);
    u.d.onMapLoaded('map_library');
    await u.flush();
    expect(u.cards).toEqual([]);
  });
  it('B 线、过桥之前、暗面层：都不播', async () => {
    const b = harness([...AFTER_BRIDGE, 'flag_ch1_keep_secret']);
    expect(b.d.beforeExit('exit_river_to_main_street')).toBe(true);
    const before = harness(AFTER_BRIDGE.filter((f) => f !== 'flag_ch2_bridge_revealed'));
    expect(before.d.beforeExit('exit_river_to_main_street')).toBe(true);
    const dark = harness(AFTER_BRIDGE, { layer: 'layer_dark' });
    expect(dark.d.beforeExit('exit_river_to_main_street')).toBe(true);
    await b.flush(); await before.flush(); await dark.flush();
    expect([...b.cards, ...before.cards, ...dark.cards]).toEqual([]);
  });
  it('保底：没走桥的出口就到了别的图（快速移动 / 老存档）→ 就地播一次字卡，不换图；胶片读过的老存档不补', async () => {
    const t = harness(AFTER_BRIDGE, { map: 'map_main_street', active: 'char_theo' });
    t.d.onMapLoaded('map_main_street');
    t.d.onMapLoaded('map_main_street');
    await t.flush();
    expect(t.cards).toEqual([A_MONDAY_CARD, null]);
    expect(t.loads).toEqual([]);
    expect(t.cps).toEqual([A_MONDAY_CP]);
    const old = harness([...AFTER_BRIDGE, 'flag_library_microfilm_read'], { map: 'map_library', active: 'char_theo' });
    old.d.onMapLoaded('map_library');
    await old.flush();
    expect(old.cards).toEqual([]);
    // 回到桥上（还没走出口）不就地播，等出口
    const br = harness(AFTER_BRIDGE);
    br.d.onMapLoaded('map_river_bridge');
    await br.flush();
    expect(br.cards).toEqual([]);
  });
  it('aMondayDue 的条件', () => {
    const g = () => undefined;
    expect(aMondayDue(has(['flag_ch2_bridge_revealed']), g)).toBe(true);
    expect(aMondayDue(has(['flag_ch2_bridge_revealed', 'flag_ch1_keep_secret']), g)).toBe(false);
    expect(aMondayDue(has(['flag_ch2_bridge_revealed']), (v) => (v === A_MONDAY_VAR ? 1 : undefined))).toBe(false);
  });
  it('跳段预设：过桥之后的预设当作播过（jumpToCh2 写变量）；第 6 段预设的出生点在图书馆', async () => {
    const src = (await import('../story/ch2_segments.ts?raw')).default as string;
    expect(src).toContain("if (flags.includes('flag_ch2_bridge_revealed')) st.d.vars[A_MONDAY_VAR] = 1;");
    expect(CH2_PRESETS.ch2_seg6.map).toBe(A_MONDAY_MAP);
    expect(CH2_PRESETS.ch2_seg6.spawn).toBe(A_MONDAY_SPAWN);
    for (const k of ['ch2_seg5', 'ch2_seg5_gap']) expect(CH2_PRESETS[k].flags).not.toContain('flag_ch2_bridge_revealed');
  });
});
