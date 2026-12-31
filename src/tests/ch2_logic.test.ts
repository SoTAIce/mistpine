// 第二章机制单测（ch2_mechanics §9.7）：纯逻辑部分。
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { previewCheck, type CheckContext } from '../core/d20';
import type { DialogueCheck, LayerId } from '../types/data';
import * as S from '../game/ch2/strain';
import * as E from '../game/ch2/emp';
import * as M from '../game/ch2/marlene';
import * as P from '../game/ch2/party';
import * as O from '../game/ch2/objects';
import { CallZoneRun, callZoneAllowed, parseCallZone } from '../game/ch2/call_zone';
import { DarkBoothCall, FennSearch, MicrofilmReader, enlargerEmpReady, enlargerLoad, enlargerOverbright, enlargerRepair, enlargerStep, newEnlarger, ringsOnLayer } from '../game/ch2/scenes';
import { ch2Init, ensureClue, ensureItem } from '../game/ch2/init';

const TS = DATA.tuning.strain as unknown as S.StrainTuning;
const EMP = DATA.abilities.ability_emp as unknown as { strain_cost: { small: number; large: number }; marked_discount: number };
const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives, ensure: DATA.ch2_ensure });

describe('ch2 §9.7-1 头痛增量', () => {
  it('小型 20 / 大型 35，标记 10 / 25，override 覆盖', () => {
    expect(S.empCost('small', false, EMP.strain_cost, EMP.marked_discount)).toBe(20);
    expect(S.empCost('large', false, EMP.strain_cost, EMP.marked_discount)).toBe(35);
    expect(S.empCost('small', true, EMP.strain_cost, EMP.marked_discount)).toBe(10);
    expect(S.empCost('large', true, EMP.strain_cost, EMP.marked_discount)).toBe(25);
    expect(S.empCost('large', true, EMP.strain_cost, EMP.marked_discount, 55)).toBe(55);
  });
});

describe('ch2 §9.7-2 阈值', () => {
  it('49/50/79/80 分档，重度移速 48 不能跑', () => {
    expect(S.strainLevel(49, TS)).toBe('normal');
    expect(S.strainLevel(50, TS)).toBe('mild');
    expect(S.strainLevel(79, TS)).toBe('mild');
    expect(S.strainLevel(80, TS)).toBe('severe');
    expect(S.strainSpeed(S.newStrain(80), TS, 64, 48)).toEqual({ speed: 48, canRun: false });
    expect(S.strainSpeed(S.newStrain(79), TS, 64, 48).canRun).toBe(true);
  });
});

describe('ch2 §9.7-3 透支', () => {
  it('超额封顶 → 蹲 4 s → 70 + 锁 10 s；锁期间能力拒绝，ignore_lock 例外', () => {
    const st = S.newStrain(90);
    expect(S.press(st, 35, TS).collapsed).toBe(true);
    expect(st.strain).toBe(100);
    expect(S.abilityBlock(st)).toBeTruthy();
    let ended = false;
    for (let i = 0; i < 45 && !ended; i++) ended = S.tick(st, 0.1, { layer: 'layer_dark', running: true, rest_mul: 0 }, TS);
    expect(ended).toBe(true);
    expect(st.strain).toBe(70);
    expect(st.ability_lock).toBe(10);
    expect(S.abilityBlock(st)).toMatch(/用不了/);
    expect(S.abilityBlock(st, true)).toBeNull();
    for (let i = 0; i < 101; i++) S.tick(st, 0.1, { layer: 'layer_dark', running: true, rest_mul: 0 }, TS);
    expect(S.abilityBlock(st)).toBeNull();
  });
  it('kneel_after_cross 推迟透支', () => {
    const st = S.newStrain(80);
    expect(S.press(st, 40, TS, 'kneel_after_cross').collapsed).toBe(false);
    expect(st.pending_collapse).toBe(true);
    expect(st.collapse).toBe(0);
  });
});

describe('ch2 §9.7-5 恢复', () => {
  it('加压 3 s 后才恢复；现实 1.5 / 暗面 0.5；不运行时不恢复', () => {
    const st = S.newStrain(0); S.press(st, 50, TS);
    for (let i = 0; i < 29; i++) S.tick(st, 0.1, { layer: 'layer_real', running: true, rest_mul: 0 }, TS);
    expect(st.strain).toBe(50);
    for (let i = 0; i < 11; i++) S.tick(st, 0.1, { layer: 'layer_real', running: true, rest_mul: 0 }, TS);
    expect(st.strain).toBeLessThan(50);
    const r = st.strain;
    S.tick(st, 1, { layer: 'layer_real', running: false, rest_mul: 0 }, TS);
    expect(st.strain).toBe(r);
    const d = S.newStrain(50); d.since_press = 10;
    S.tick(d, 1, { layer: 'layer_dark', running: true, rest_mul: 0 }, TS);
    expect(d.strain).toBeCloseTo(49.5);
  });
});

describe('ch2 §9.7-6/7 休息、汽水', () => {
  it('休息 15/s，红灯 ×1.5，到 0 为止', () => {
    const st = S.newStrain(30); st.since_press = 0;
    S.tick(st, 1, { layer: 'layer_real', running: true, rest_mul: 1 }, TS);
    expect(st.strain).toBe(15);
    S.tick(st, 1, { layer: 'layer_real', running: true, rest_mul: TS.rest_red_light_mul! }, TS);
    expect(st.strain).toBe(0);
  });
  it('汽水 −30 下限 0；不同层 / 头痛 0 / 透支中 / 没货 拒绝', () => {
    const st = S.newStrain(20);
    expect(S.sodaBlock(st, true, 1)).toBeNull();
    S.drinkSoda(st, TS); expect(st.strain).toBe(0);
    expect(S.sodaBlock(st, true, 1)).toBe('不渴');
    expect(S.sodaBlock(S.newStrain(50), false, 1)).toBe('雷恩不在这一层');
    expect(S.sodaBlock(S.newStrain(50), true, 0)).toBe('没有汽水了');
    const c = S.newStrain(90); S.press(c, 20, TS);
    expect(S.sodaBlock(c, true, 1)).toBe('collapse');
    const st2 = newState(); st2.giveItem('item_soda', 5);
    expect(st2.itemCount('item_soda')).toBe(3);
  });
});

describe('ch2 §9.7-8 确认对白', () => {
  const cfg: E.EmpConfig = { class: 'large', effect: 'power_on', consent: 'dlg_x', consent_decline: true };
  const base = { termsSet: true, others: [{ id: 'char_june', dist: 30 }, { id: 'char_theo', dist: 30 }], lastConsentAt: null, now: 100, memory_s: 60 };
  it('条件齐全才问；同距离按西奥优先；60 s 记忆', () => {
    expect(E.consentAsker(cfg, base)).toBe('char_theo');
    expect(E.consentAsker(cfg, { ...base, others: [{ id: 'char_felix', dist: 10 }, { id: 'char_theo', dist: 50 }] })).toBe('char_felix');
    expect(E.consentAsker(cfg, { ...base, termsSet: false })).toBeNull();
    expect(E.consentAsker(cfg, { ...base, others: [] })).toBeNull();
    expect(E.consentAsker(cfg, { ...base, lastConsentAt: 50 })).toBeNull();
    expect(E.consentAsker(cfg, { ...base, lastConsentAt: 30 })).toBe('char_theo');
    expect(E.consentAsker({ ...cfg, consent: null }, base)).toBeNull();
  });
  it('单选版没有"等一下"', () => {
    expect(E.consentChoices(cfg)).toEqual(['cast', 'cancel']);
    expect(E.consentChoices({ ...cfg, consent_decline: false })).toEqual(['cast']);
  });
});

describe('ch2 §9.7-9 干扰目标', () => {
  it('默认表、requires_flag / requires_flags_all 门控、范围外不算、对讲机永远最后', () => {
    expect(E.empConfigOf('lamp', {})?.class).toBe('small');
    expect(E.empConfigOf('device', { device_type: 'neon_sign' })?.class).toBe('large');
    expect(E.empConfigOf('gate', {})).toBeNull();
    const g = E.empConfigOf('gate', { emp: JSON.stringify({ class: 'large', effect: 'repair_to', to_state: 'open', requires_flag: 'flag_ch2_bridge_chase' }) })!;
    expect(g.to_state).toBe('open');
    expect(E.empValid(g, 'broken', () => false)).toBe(false);
    expect(E.empValid(g, 'broken', () => true)).toBe(true);
    const neon: E.EmpConfig = { class: 'large', effect: 'power_on', requires_flags_all: ['flag_soda_box_open', 'flag_soda_transformer_fitted'] };
    expect(E.empValid(neon, 'half_dead', (f) => f === 'flag_soda_box_open')).toBe(false);
    expect(E.empValid(neon, 'half_dead', () => true)).toBe(true);
    const cands: E.EmpCandidate[] = [
      { id: 'far', x: 200, y: 0, cfg: { class: 'small', effect: 'toggle' }, valid: true },
      { id: 'near', x: 30, y: 0, cfg: { class: 'small', effect: 'toggle' }, valid: true },
      { id: 'bad', x: 10, y: 0, cfg: { class: 'large', effect: 'power_on', invalid_bark: '没有电，点不亮' }, valid: false },
    ];
    const t = E.empTargets({ x: 0, y: 0 }, cands, 80);
    expect(t.map((x) => x.id)).toEqual(['near', E.WALKIE_TARGET]);
    expect(E.empTargets({ x: 0, y: 0 }, [], 80).map((x) => x.id)).toEqual([E.WALKIE_TARGET]);
    expect(E.invalidBark({ x: 0, y: 0 }, cands, 80)).toBe('没有电，点不亮');
  });
});

describe('ch2 §9.7-23 读条', () => {
  it('large 缺省 2 s、small 瞬发、可覆盖', () => {
    const T = DATA.tuning as unknown as { emp: { channel_s_large: number; channel_s_small: number } };
    expect(E.channelTime({ class: 'large', effect: 'power_on' }, T.emp)).toBe(2);
    expect(E.channelTime({ class: 'small', effect: 'toggle' }, T.emp)).toBe(0);
    expect(E.channelTime({ class: 'large', effect: 'power_on', channel_s: 1 }, T.emp)).toBe(1);
    const ch: E.EmpChannel = { target: 'x', t: 0, total: 2 };
    expect(E.channelStep(ch, 1)).toBe('running');
    expect(E.channelStep(ch, 1)).toBe('done');
  });
});

describe('ch2 §9.7-10/11/27 玛琳', () => {
  it('只有玛琳能撬；松手清零；属性默认值', () => {
    expect(M.canPry('char_theo', false)).toMatch(/玛琳/);
    expect(M.canPry('char_marlene', false)).toBeNull();
    let r = M.pryStep(0, true, 1.5, 2); expect(r.done).toBe(false);
    r = M.pryStep(r.t, false, 0.1, 2); expect(r.t).toBe(0);
    r = M.pryStep(1.9, true, 0.2, 2); expect(r.done).toBe(true);
    const p = M.pryProps({ variant: 'board', sync: 'shared' }, { pry_time: 2, pry_noise: 64 });
    expect(p).toEqual({ pry_s: 2, noise_radius: 64, shared: true, variant: 'board' });
    expect(M.pryProps({ pry_s: 3, noise_radius: 40 }, { pry_time: 2, pry_noise: 64 }).pry_s).toBe(3);
    expect(M.pryResultPatch('board').taken).toBe(true);
  });
  it('推开：只对 CHASE / SCRIPTED_CHASE、20 px 内、可推的；剧本追逐继续追', () => {
    const ms: M.ShoveTarget[] = [
      { id: 'p', x: 10, y: 0, state: 'PATROL', shovable: true },
      { id: 'b', x: 5, y: 0, state: 'CHASE', shovable: false },
      { id: 'c', x: 18, y: 0, state: 'CHASE', shovable: true },
      { id: 'far', x: 25, y: 0, state: 'SCRIPTED_CHASE', shovable: true },
    ];
    expect(M.shoveTarget({ x: 0, y: 0 }, ms, 20)?.id).toBe('c');
    expect(M.shoveTarget({ x: 0, y: 0 }, ms.slice(0, 2), 20)).toBeNull();
    expect(M.shoveAfter('CHASE')).toBe('RETREAT');
    expect(M.shoveAfter('SCRIPTED_CHASE')).toBe('SCRIPTED_CHASE');
    const k = M.knockback({ x: 0, y: 0 }, { x: 10, y: 0 }, 24); expect(k.dx).toBe(24);
  });
});

describe('ch2 §9.7-12/13 队伍', () => {
  const mk = (id: string, layer: LayerId, mode = 'follow', map: string | null = null): P.PMember => ({ id, layer, mode, hidden: false, autoHidden: false, map });
  const cap = DATA.tuning.party as unknown as { layer_cap: P.LayerCap };
  it('花名册排序；暗面上限 4；超员弹面板；满员拒绝；暗面→现实不限', () => {
    expect(P.sortRoster(['char_marlene', 'char_theo', 'char_wren'])).toEqual(['char_theo', 'char_wren', 'char_marlene']);
    const real5 = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'].map((id) => mk(id, 'layer_real'));
    const plan = P.planCross(real5, real5[0], 'layer_dark', cap.layer_cap, 'm', real5);
    expect(plan.needPanel).toBe(true);
    const full = [...real5.slice(0, 4).map((m) => ({ ...m, layer: 'layer_dark' as LayerId })), real5[4]];
    expect(P.planCross(full, full[4], 'layer_dark', cap.layer_cap, 'm', [full[4]]).blocked).toMatch(/4/);
    expect(P.planCross(full, full[0], 'layer_real', cap.layer_cap, 'm', full.slice(0, 4)).needPanel).toBe(false);
  });
  it('分队勾选：当前角色固定、不超 room、force_roster', () => {
    const goers = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
    expect(P.defaultPicks(goers, 'char_theo', 4)).toEqual(['char_theo', 'char_june', 'char_felix', 'char_wren']);
    expect(P.defaultPicks(goers, 'char_theo', 4, { dark: ['char_theo', 'char_wren', 'char_marlene', 'char_june'], stay: ['char_felix'] })).toEqual(['char_theo', 'char_wren', 'char_marlene', 'char_june']);
    let p = P.togglePick(['char_theo', 'char_june'], 'char_theo', 'char_theo', 4); expect(p).toContain('char_theo');
    p = P.togglePick(['char_theo', 'char_june', 'char_felix', 'char_wren'], 'char_marlene', 'char_theo', 4); expect(p).toHaveLength(4);
    p = P.togglePick(p, 'char_felix', 'char_theo', 4, ['char_felix']); expect(p).toContain('char_felix');
  });
  it('自动收回：暗面 4 人时不收；support_spawn；跨图不可切', () => {
    const ms = [mk('a', 'layer_dark', 'active'), mk('b', 'layer_dark'), mk('c', 'layer_dark'), mk('d', 'layer_dark'), mk('e', 'layer_real', 'wait')];
    expect(P.recallList(ms, ms[0], false, cap.layer_cap, 'm')).toEqual([]);
    const ms2 = [mk('a', 'layer_dark', 'active'), mk('e', 'layer_real', 'wait')];
    expect(P.recallList(ms2, ms2[0], false, cap.layer_cap, 'm').map((m) => m.id)).toEqual(['e']);
    expect(P.recallList(ms2, ms2[0], true, cap.layer_cap, 'm')).toEqual([]);
    expect(P.mapChangePlacement(ms2, ms2[0], 'spawn_x').map((x) => x.where)).toEqual(['with_active', 'support_spawn']);
    expect(P.mapChangePlacement(ms2, ms2[0], null).map((x) => x.where)).toEqual(['with_active', 'with_active']);
    expect(P.switchBlock(mk('x', 'layer_real', 'wait', 'map_other'), 'map_here')).toBe('不在这里');
    expect(P.switchBlock({ ...mk('x', 'layer_real'), switchable: false }, 'map_here', '雷恩在暗房休息')).toBe('雷恩在暗房休息');
  });
});

describe('ch2 §9.7-19/24/25/26 对象', () => {
  it('skip_if_flag / requires_flag 对称；出口等保持原语义', () => {
    const has = (f: string) => f === 'flag_a';
    expect(O.objectPresent('npc', { requires_flag: 'flag_a' }, has)).toBe(true);
    expect(O.objectPresent('npc', { requires_flag: 'flag_b' }, has)).toBe(false);
    expect(O.objectPresent('door', { skip_if_flag: 'flag_a' }, has)).toBe(false);
    expect(O.objectPresent('door', { skip_if_flag: 'flag_b' }, has)).toBe(true);
    expect(O.objectPresent('exit', { requires_flag: 'flag_b' }, has)).toBe(true);
  });
  it('信号灯 broken → open → spent；spent 不可用、不可窥视；图对应', () => {
    expect(O.signalNext('broken', 'light')).toBe('open');
    expect(O.signalNext('open', 'crossed_done')).toBe('spent');
    expect(O.signalNext('spent', 'light')).toBeNull();
    expect(O.gateUsable('spent')).toBe(false);
    expect(O.gatePeekable('spent')).toBe(false);
    expect(O.gatePeekable('broken')).toBe(true);
    expect(O.signalArt('open', null, true)).toBe('lit');
    expect(O.signalArt('broken', 'powering', true)).toBe('flicker');
    expect(O.signalArt('broken', 'powering', false)).toBe('lit');
    expect(O.signalArt('spent', null, false)).toBe('broken');
  });
  it('shared 噪声：现实命中暗面 80 px，非 shared / 暗面命中 0；dark_unplayable', () => {
    expect(O.sharedEcho({}, 'shared', 'layer_real')).toBe(80);
    expect(O.sharedEcho({}, 'none', 'layer_real')).toBe(0);
    expect(O.sharedEcho({}, 'shared', 'layer_dark')).toBe(0);
    expect(O.darkUnplayable({ dark_unplayable: true })).toBe(true);
    expect(O.darkUnplayable({})).toBe(false);
  });
});

describe('ch2 §9.7-14 call_zone', () => {
  const def = () => parseCallZone('trg_river_no_reply_zone', {}, DATA.tuning as unknown as { chorus_end_at: number; response_strain: number } & never);
  it('只在河湾桥；按时叫名字；30 s 结束', () => {
    expect(callZoneAllowed('map_river_bridge')).toBe(true);
    expect(callZoneAllowed('map_main_street')).toBe(false);
    const d = parseCallZone('z', {}, { chorus_end_at: 30, response_strain: 40 });
    const run = new CallZoneRun(d);
    const names: string[] = [];
    let finished = false;
    for (let i = 0; i < 310; i++) for (const e of run.step(0.1)) { if (e.kind === 'call') names.push(e.name); if (e.kind === 'finish') finished = true; }
    expect(names).toEqual(['char_theo', 'char_june', 'char_marlene', 'char_wren']);
    expect(finished).toBe(true);
    expect(run.radioLocked).toBe(false);
    void def;
  });
  it('区内 E / 对话 / 对讲机 = 应答；移动、R、窥视、汽水、区外不算', () => {
    const run = new CallZoneRun(parseCallZone('z', {}, { chorus_end_at: 30, response_strain: 40 }));
    run.step(6);
    expect(run.radioLocked).toBe(true);
    for (const a of ['move', 'ability', 'peek', 'soda', 'photo']) expect(run.isResponse(a, true)).toBe(false);
    expect(run.isResponse('interact', false)).toBe(false);
    expect(run.isResponse('interact', true)).toBe(true);
    expect(run.respond()).toEqual([{ kind: 'response' }]);
    expect(run.active).toBe(false);
    expect(run.step(30)).toEqual([]);
  });
});

describe('ch2 §9.7-15 暗面来电', () => {
  const T = { ring_seconds: 20, ring_noise: 64, ring_interval: 2, max_rings: 3, trigger_radius_tiles: 8 };
  it('layer dark 只让暗面响；默认 real 行为不变', () => {
    expect(ringsOnLayer({ object: 'x', layer: 'dark' }, true)).toBe(true);
    expect(ringsOnLayer({ object: 'x', layer: 'dark' }, false)).toBe(false);
    expect(ringsOnLayer({ object: 'x' }, false)).toBe(true);
    expect(ringsOnLayer({ object: 'x' }, true)).toBe(false);
  });
  it('8 格内开始；每 2 s 脉冲；20 s 超时；3 次后算没接到；接听 once', () => {
    const c = new DarkBoothCall({ object: 'booth', layer: 'dark' }, T);
    expect(c.step(0.1, { flagOk: true, inDark: true, distTiles: 9 }).event).toBeNull();
    expect(c.step(0.1, { flagOk: false, inDark: true, distTiles: 2 }).event).toBeNull();
    expect(c.step(0.1, { flagOk: true, inDark: true, distTiles: 2 }).event).toBe('start');
    let pulses = 0, ev: string | null = null;
    for (let i = 0; i < 200 && !ev; i++) { const r = c.step(0.1, { flagOk: true, inDark: true, distTiles: 2 }); if (r.pulse) pulses++; ev = r.event; }
    expect(ev).toBe('timeout');
    expect(pulses).toBeGreaterThanOrEqual(9);
    for (let k = 0; k < 2; k++) { c.step(0.1, { flagOk: true, inDark: true, distTiles: 2 }); ev = null; for (let i = 0; i < 210 && !ev; i++) ev = c.step(0.1, { flagOk: true, inDark: true, distTiles: 2 }).event; }
    expect(ev).toBe('missed');
    const d = new DarkBoothCall({ object: 'booth', layer: 'dark' }, T);
    expect(d.answer()).toBe(false);
    d.step(0, { flagOk: true, inDark: true, distTiles: 1 });
    expect(d.answer()).toBe(true);
    expect(d.answer()).toBe(false);
    expect(d.step(1, { flagOk: true, inDark: true, distTiles: 1 }).event).toBeNull();
  });
});

describe('ch2 §9.7-16 现实潜行', () => {
  const T = DATA.tuning as unknown as { fenn_search: ConstructorParameters<typeof FennSearch>[0] };
  const pts = [{ id: 'P1', spots: ['crates'] }, { id: 'P2', spots: ['pool_w', 'pool_e'] }, { id: 'P3', spots: ['cabinet'] }, { id: 'P4', spots: ['vent'] }];
  it('扫视停留时占着被查躲藏点 = 暴露；握手成功；结束', () => {
    const f = new FennSearch(T.fenn_search, pts);
    const occ = { crates: 'char_june', pool_w: null, pool_e: 'char_theo', cabinet: null, vent: null } as Record<string, string | null>;
    const evs: string[] = [];
    let held: boolean | null = null;
    for (let i = 0; i < 420; i++) {
      const felix = f.t > 31 && f.t < 31.2;
      for (const e of f.step(0.1, occ, felix)) { evs.push(e.kind); if (e.kind === 'qte_result') held = e.held; }
    }
    expect(f.exposedCount).toBe(2);
    expect(held).toBe(true);
    expect(evs).toContain('codeword');
    expect(evs[evs.length - 1]).toBe('end');
  });
  it('握手失败也通过（不加暴露）；全员不躲 0 暴露也能结束', () => {
    const f = new FennSearch(T.fenn_search, pts);
    let held: boolean | null = null;
    for (let i = 0; i < 420; i++) for (const e of f.step(0.1, {}, false)) if (e.kind === 'qte_result') held = e.held;
    expect(held).toBe(false);
    expect(f.exposedCount).toBe(0);
    expect(f.ended).toBe(true);
  });
});

describe('ch2 §9.7-17 底片曝光', () => {
  it('错误顺序不可施放；dose ≥ 4 才成功', () => {
    const e = newEnlarger();
    expect(enlargerEmpReady(e)).toMatch(/底片/);
    expect(enlargerOverbright(e, 6)).toBe(false);
    expect(enlargerLoad(e, true)).toBe(true);
    expect(enlargerEmpReady(e)).toMatch(/灯座/);
    expect(enlargerRepair(e)).toBe(true);
    expect(enlargerEmpReady(e)).toBeNull();
    expect(enlargerOverbright(e, 6)).toBe(true);
    expect(enlargerStep(e, 3, 4)).toBe('burning');
    expect(enlargerStep(e, 1.1, 4)).toBe('burned');
    expect(e.state).toBe('lamp_burnt');
    expect(enlargerOverbright(e, 6)).toBe(false);
  });
});

describe('ch2 §9.7-18 缩微胶片', () => {
  const reel = { frames: Array.from({ length: 12 }, (_, i) => ({ id: `f${String(i + 1).padStart(2, '0')}`, text: 't', clue: i === 3 ? 'clue_microfilm_seven_staff' : i === 8 ? 'clue_microfilm_wednesday_tests' : null })) };
  it('12 帧恰 2 个线索；重复阅读不重复给；两条都拿到才完成', () => {
    expect(reel.frames.filter((f) => f.clue)).toHaveLength(2);
    const have = new Set<string>();
    const r = new MicrofilmReader(reel, (c) => have.has(c));
    for (let i = 0; i < 3; i++) r.turn(1);
    expect(r.marked).toBe(true);
    const c = r.read(); expect(c).toBe('clue_microfilm_seven_staff'); have.add(c!);
    expect(r.read()).toBeNull();
    expect(r.complete()).toBe(false);
    for (let i = 0; i < 5; i++) r.turn(1);
    have.add(r.read()!);
    expect(r.complete()).toBe(true);
    r.turn(-1); expect(r.idx).toBe(7);
  });
});

describe('ch2 §9.7-20 d20', () => {
  const ctx = (over: Partial<CheckContext> = {}): CheckContext => ({
    stats: { char_june: { stat_nerve: 3, stat_speech: 1, stat_wits: 5, stat_agility: 2 }, char_wren: { stat_nerve: 2, stat_speech: 3, stat_wits: 4, stat_agility: 3 } },
    names: {}, hasFlag: () => false, itemCount: () => 0, hasClue: () => false, marked: new Set(), marker: 'char_theo', bonus_cap: 5, stat_offset: 2, mark_bonus: 2, ...over,
  });
  const fenn: DialogueCheck = {
    stat: 'stat_wits', dc: 14, bonus_flags: { flag_ch2_gus_blocks_door: 1 }, mark_target: 'npc_dr_fenn',
    bonus_vars: { var_ch2_fenn_exposed: { '0': 2, '1': -1, '2': -2, '3+': -3 } },
    penalties: [{ when: 'strain_wren_ge', value: 80, delta: -2, scope: 'scene' }], success: 'a', fail: 'b',
  };
  it('check_fenn 示例：75% / 45% / 35%', () => {
    const a = previewCheck(fenn, 'char_june', ctx({ hasFlag: (f) => f === 'flag_ch2_gus_blocks_door', marked: new Set(['npc_dr_fenn']), getVar: () => 0 }));
    expect(a.need).toBe(6); expect(a.chance).toBe(0.75);
    const b = previewCheck(fenn, 'char_june', ctx({ hasFlag: (f) => f === 'flag_ch2_gus_blocks_door', getVar: () => 2 }));
    expect(b.need).toBe(12); expect(b.chance).toBe(0.45);
    const c = previewCheck(fenn, 'char_june', ctx({ hasFlag: (f) => f === 'flag_ch2_gus_blocks_door', getVar: () => 2, penaltyActive: () => true }));
    expect(c.need).toBe(14); expect(c.chance).toBe(0.35);
    const d = previewCheck(fenn, 'char_june', ctx({ getVar: () => 7 }));
    expect(d.bonuses.find((x) => x.label === 'var_ch2_fenn_exposed')?.value).toBe(-3);
  });
  it('penalties 不占 +5 上限', () => {
    const big = previewCheck({ ...fenn, bonus_flags: { f: 9 } }, 'char_june', ctx({ hasFlag: () => true, getVar: () => 0, penaltyActive: () => true }));
    expect(big.bonus_total).toBe(3); // min(9+2, 5) − 2
  });
  it('雷恩 ≥ 80 自己出面 −2，与场景惩罚合并成一次', () => {
    const self = { when: 'strain_wren_ge', value: 80, delta: -2 };
    const plain: DialogueCheck = { stat: 'stat_speech', dc: 12, success: 'a', fail: 'b' };
    expect(previewCheck(plain, 'char_wren', ctx({ selfPenalty: () => self })).bonus_total).toBe(-2);
    expect(previewCheck(fenn, 'char_wren', ctx({ getVar: () => 1, penaltyActive: () => true, selfPenalty: () => self })).bonus_total).toBe(-1 - 2);
  });
  it('check_marlene 示例 75%', () => {
    const m: DialogueCheck = { stat: 'stat_speech', dc: 13, bonus_flags: { flag_met_marlene: 1, flag_ch2_sheriff_met: 1 }, bonus_items: { clue_red_bulbs: 2 }, mark_target: 'npc_marlene', success: 'a', fail: 'b' };
    const p = previewCheck(m, 'char_felix', ctx({ stats: { char_felix: { stat_nerve: 3, stat_speech: 4, stat_wits: 2, stat_agility: 5 } }, hasFlag: () => true, hasClue: () => true, marked: new Set(['npc_marlene']) }));
    expect(p.bonus_total).toBe(5); expect(p.chance).toBe(0.75);
  });
  it('bonus_items 里的线索查线索、不查背包：有 +2，没有不加，封顶 +5', () => {
    const m = DATA.dialogues.dlg_ch2_hardware_marlene.nodes.n6.check!;
    const st = newState(), of = (sp: string, o: Partial<CheckContext> = {}) => previewCheck(m, sp, ctx({ itemCount: (i) => st.itemCount(i), hasClue: (c) => st.hasClue(c), ...o }));
    expect(of('char_june').bonuses).toEqual([]);
    st.giveClue('clue_red_bulbs');
    expect(of('char_june').bonuses).toEqual([{ label: 'clue_red_bulbs', value: 2 }]); expect(of('char_june').bonus_total).toBe(2);
    const full = of('char_june', { hasFlag: () => true, marked: new Set(['npc_marlene']) });
    expect(full.bonuses.reduce((n, b) => n + b.value, 0)).toBe(6); expect(full.bonus_total).toBe(5);
    expect(previewCheck({ ...m, bonus_items: { item_soda: 1 } }, 'char_june', ctx({ itemCount: () => 1 })).bonus_total).toBe(1);
  });
  it('所有检定的 bonus_items 都有中文名，面板不露 ID', () => {
    for (const [id, d] of Object.entries(DATA.dialogues)) for (const n of Object.values(d.nodes)) for (const k of Object.keys(n.check?.bonus_items ?? {})) expect(k.startsWith('clue_') ? DATA.clues[k]?.title : DATA.items[k]?.name, `${id} ${k}`).toMatch(/[\u4e00-\u9fff]/);
  });
});

describe('ch2 §9.7-21 ch2_init 与保底', () => {
  it('无存档设 A 并补齐；脏档清 B；只有 B 保持；幂等', () => {
    const s = newState();
    expect(ch2Init(s, true)).toBe('A');
    expect(s.hasFlag('flag_ch1_trust_adults')).toBe(true);
    expect(s.hasClue('clue_ezra_warning')).toBe(true);
    expect(s.d.unlocked_maps).toContain('map_photo_darkroom');
    expect(s.itemCount('item_pebble')).toBe(15);
    expect(s.d.roster).toContain('char_wren');
    const snap = JSON.stringify(s.d);
    ch2Init(s, true);
    expect(JSON.stringify(s.d)).toBe(snap);
    const d = newState(); d.setFlag('flag_ch1_trust_adults'); d.setFlag('flag_ch1_keep_secret');
    expect(ch2Init(d, false)).toBe('A'); expect(d.hasFlag('flag_ch1_keep_secret')).toBe(false);
    const b = newState(); b.setFlag('flag_ch1_keep_secret');
    expect(ch2Init(b, false)).toBe('B'); expect(b.hasFlag('flag_ch1_trust_adults')).toBe(false);
  });
  it('ensure_item / ensure_clue 幂等；effect 走 state', () => {
    const s = newState();
    expect(ensureItem(s, 'item_soda', 1)).toBe(1);
    expect(ensureItem(s, 'item_soda', 1)).toBe(0);
    expect(ensureClue(s, 'clue_ezra_warning', 'flag_ch2_default')).toBe(true);
    expect(s.hasFlag('flag_ch2_default')).toBe(true);
    expect(ensureClue(s, 'clue_ezra_warning')).toBe(false);
    s.applyEffect({ type: 'ensure_item', item: 'item_transformer', count: 1 });
    expect(s.itemCount('item_transformer')).toBe(1);
    s.applyEffect({ type: 'ch2_init', fresh: false });
    expect(s.hasFlag('flag_ch1_trust_adults')).toBe(true);
  });
});
