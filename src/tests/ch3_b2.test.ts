// 第三章第二批（第 5～7 段）：红灯换乘走不死、分队勾选、对质规则、读卡门、档案室门控、池厅两种结果、存档
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { ROLLBACK_VARS } from '../core/save';
import { ch3Silent, mapCheckpointId } from '../core/checkpoints';
import { isCh3Map, overviewLayout, guidePoint } from '../game/guide_runtime';
import { NPC_OBJ_TEX, gatePeekable, gateUsable } from '../game/ch2/objects';
import { compassSeat } from '../game/ch3/seat';
import { ch3Tuning } from '../game/ch3/tuning';
import { ConfrontRun, missingAccept } from '../game/ch3/confront';
import { CH3_OWN_ART, ch3Decor } from '../game/ch3/decor';
import * as R from '../game/ch3/red_lamp';
import * as S from '../game/ch2/strain';
import { parseTiledMap } from '../world/tiled';
import { CH3_PRESETS } from '../story/ch3_segments';
import { ch3ExitBlock } from '../story/ch3_director';
import { TUNNEL_HINTS, tunnelNext } from '../story/ch3_b2';
import { CH3_TEXT } from '../story/ch3_text';
import worldSrc from '../game/world.ts?raw';
import manifestRaw from '../../public/assets/manifest.json?raw';

const TEAM = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
const TUNNEL = parseTiledMap(DATA.maps.map_station_tunnel, 'map_station_tunnel');
const RULE = R.darkRule(TUNNEL.props);

describe('红灯换乘', () => {
  it('地图：三盏灯的趟数 1 / 2 / 1，一共点三次、过四趟；西奥只能进一次', () => {
    const lamps = TUNNEL.objects.filter((o) => R.isRedLamp(o));
    expect(lamps.map((o) => [o.id, o.props.state, o.props.charges])).toEqual([['lamp_red_gate_1', 'off', 1], ['lamp_red_gate_2', 'off', 2], ['lamp_red_gate_3', 'off', 1]]);
    expect(RULE).toEqual({ forbid: [], limit: { char_theo: 1 } });
    expect(R.darkRule({ dark_forbid: 'char_theo' }).forbid).toEqual(['char_theo']);
  });
  it('灭着、烧断、趟数用完都不能穿；灭着和烧断的不能当窥视起点', () => {
    expect(R.lampUsable({ state: 'on', charges: 0 }, {})).toBe(false);
    expect(R.lampUsable({ state: 'on' }, { charges: 2 })).toBe(true);
    expect(R.lampUsable({ state: 'off' }, { charges: 2 })).toBe(false);
    expect([gateUsable('open'), gateUsable('on', 1), gateUsable('on', 0), gateUsable('spent')]).toEqual([true, true, false, false]);
    expect([gatePeekable('off'), gatePeekable('spent'), gatePeekable('on')]).toEqual([false, false, true]);
    expect(worldSrc).toContain("'charges'");
    expect(ROLLBACK_VARS).toContain('var_ch3_theo_dark_entries');
  });
  const env = (active: string, entries = 0, ids = TEAM): R.PickEnv => ({ ids, active, room: 4, must: ['char_wren'], blocked: (x) => R.darkBlocked(x, RULE, entries) });
  it('默认菲利克斯留守；西奥去就固定菲利克斯留；雷恩必须去；最多四人', () => {
    expect(R.defaultLampPicks(env('char_wren'))).toEqual(['char_theo', 'char_june', 'char_wren', 'char_marlene']);
    // 勾菲利克斯 → 西奥让出来；再勾西奥 → 菲利克斯退下
    const f = R.toggleLampPick(R.defaultLampPicks(env('char_wren')), 'char_felix', env('char_wren'));
    expect(f).toEqual(['char_june', 'char_felix', 'char_wren', 'char_marlene']);
    expect(R.toggleLampPick(f, 'char_theo', env('char_wren'))).toEqual(['char_theo', 'char_june', 'char_wren', 'char_marlene']);
    expect(R.toggleLampPick(f, 'char_wren', env('char_june'))).toEqual(f);
    expect(R.pickLock('char_theo', [], env('char_felix'))).toBe('theo_active');
    expect(R.defaultLampPicks(env('char_felix'))).not.toContain('char_theo');
  });
  it('西奥进过一次以后自动变成留守的人，其余四个都能去', () => {
    expect(R.pickLock('char_theo', [], env('char_wren', 1))).toBe('blocked');
    const p = R.lampPicks(TEAM, env('char_wren', 1));
    expect(p).toEqual(['char_june', 'char_felix', 'char_wren', 'char_marlene']);
  });

  it('把所有走法枚举一遍：换任何人留守、任何人打头、先点哪盏、灯用完，从每个状态都能走到段 C', () => {
    type St = { at: Record<string, 'A' | 'B' | 'C' | 'dark'>; act: string; L: Record<1 | 2 | 3, R.LampState>; n: number };
    const key = (s: St) => JSON.stringify([TEAM.map((t) => s.at[t]), s.act, s.L, s.n]);
    const SEC = { 1: 'A', 2: 'B', 3: 'C' } as const;
    const use = (l: R.LampState): R.LampState => { const c = l.charges - 1; return { state: c > 0 ? 'on' : 'spent', charges: c }; };
    const next = (s: St): St[] => {
      const out: St[] = [], here = s.at[s.act], with_ = TEAM.filter((t) => s.at[t] === here);
      for (const t of with_) if (t !== s.act) out.push({ ...s, act: t });
      for (const n of [1, 2, 3] as const) {
        if (here !== 'dark' && here !== SEC[n]) continue;
        if (s.L[n].state === 'off' && s.act === 'char_wren') out.push({ ...s, L: { ...s.L, [n]: { ...s.L[n], state: 'on' } } });
        if (!R.lampUsable(s.L[n] as never, {})) continue;
        const L = { ...s.L, [n]: use(s.L[n]) };
        if (here === 'dark') { // 全员出来；落在后面的人从支援点跟上
          const at = Object.fromEntries(TEAM.map((t) => [t, SEC[n]])) as St['at'];
          out.push({ at, act: s.act, L, n: s.n });
          continue;
        }
        const e: R.PickEnv = { ids: with_, active: s.act, room: 4 - TEAM.filter((t) => s.at[t] === 'dark').length, must: ['char_wren'], blocked: (x) => R.darkBlocked(x, RULE, s.n) };
        if (e.blocked(s.act) || !with_.includes('char_wren')) continue;
        for (let m = 0; m < 1 << with_.length; m++) {
          const go = R.lampPicks(with_.filter((_, i) => m & (1 << i)), e);
          expect(go.length).toBeLessThanOrEqual(4);
          expect(go).toContain('char_wren'); expect(go).toContain(s.act);
          expect(go.includes('char_theo') && go.includes('char_felix')).toBe(false);
          out.push({ at: { ...s.at, ...Object.fromEntries(go.map((t) => [t, 'dark' as const])) }, act: s.act, L, n: s.n + (go.includes('char_theo') ? 1 : 0) });
        }
      }
      return out;
    };
    const start: St = { at: Object.fromEntries(TEAM.map((t) => [t, 'A'])) as St['at'], act: 'char_theo', L: { 1: { state: 'off', charges: 1 }, 2: { state: 'off', charges: 2 }, 3: { state: 'off', charges: 1 } }, n: 0 };
    const seen = new Map<string, St>([[key(start), start]]), back = new Map<string, string[]>(), q = [start];
    while (q.length) {
      const s = q.pop()!;
      // 兜底规则在正常走法里从不触发
      expect(R.rescueLamp(s.at[s.act], s.L), key(s)).toBeNull();
      expect(s.n).toBeLessThanOrEqual(1);
      for (const t of next(s)) { const k = key(t); (back.get(k) ?? back.set(k, []).get(k)!).push(key(s)); if (!seen.has(k)) { seen.set(k, t); q.push(t); } }
    }
    const good = new Set([...seen].filter(([, s]) => s.at[s.act] === 'C').map(([k]) => k)), stack = [...good];
    while (stack.length) for (const p of back.get(stack.pop()!) ?? []) if (!good.has(p)) { good.add(p); stack.push(p); }
    expect(seen.size).toBeGreaterThan(50);
    expect([...seen.keys()].filter((k) => !good.has(k))).toEqual([]);
  });
  it('脏存档：站着的那一段没有灯可用时，恢复该走的那盏', () => {
    const off = { state: 'off', charges: 1 }, dead = { state: 'spent', charges: 0 };
    expect(R.rescueLamp('A', { 1: dead, 2: off, 3: off })).toBe(1);
    expect(R.rescueLamp('B', { 1: dead, 2: dead, 3: off })).toBe(2);
    expect(R.rescueLamp('dark', { 1: dead, 2: dead, 3: dead })).toBe(3);
    expect(R.rescueLamp('C', { 1: dead, 2: dead, 3: dead })).toBeNull();
  });
  it('头痛最费的走法：不休息不喝水连点三盏，每次都点得亮，过灯后才跪', () => {
    const T = DATA.tuning.strain as unknown as S.StrainTuning, A = DATA.abilities.ability_emp, st = S.newStrain(30);
    let kneels = 0;
    for (let i = 0; i < 3; i++) {
      for (let t = 0; S.abilityBlock(st) && t < 60; t++) S.tick(st, 0.5, { layer: 'layer_dark', running: true, rest_mul: 0 }, { ...T, regen_dark: 0, regen_real: 0 });
      expect(S.abilityBlock(st)).toBeNull();
      expect(S.press(st, S.empCost('large', false, A.strain_cost, A.marked_discount), T, 'kneel_after_cross').collapsed).toBe(false);
      if (st.pending_collapse) { kneels++; S.startCollapse(st, T); }
    }
    expect(kneels).toBe(2);
  });
  it('铁闸分段和留守者的落点', () => {
    expect([52, 33, 32, 19, 18, 4].map(R.sectionAt)).toEqual(['A', 'A', 'B', 'B', 'C', 'C']);
    expect(R.frontSection([40, 24])).toBe('B');
    for (const [sec, id] of Object.entries(R.SUPPORT_SPAWN)) expect(R.sectionAt(Math.floor(TUNNEL.objects.find((o) => o.id === id)!.x / 16)), id).toBe(sec);
  });
});

describe('座位罗盘', () => {
  it('两个岔口都在 6 格内拉得到；按住 0.8 秒停下；不按也只是走到', () => {
    const T = ch3Tuning().seat;
    for (const id of ['trg_tunnel_fork_1', 'trg_tunnel_fork_2']) {
      const t = TUNNEL.triggers.find((z) => z.id === id)!, g = TUNNEL.objects.find((o) => o.id === t.props.pull_to)!;
      const run = (hold: boolean) => { const p = compassSeat(T, { x: g.x, y: g.y }, 16), pos = { x: (Number(t.props.call_x) + 0.5) * 16, y: (Number(t.props.call_y) + 0.5) * 16 }; p.start(); let ev = null; for (let i = 0; i < 600 && ev !== 'held' && ev !== 'arrived'; i++) ev = p.step(1 / 60, pos, hold); return { ev, d: Math.hypot(pos.x - g.x, pos.y - g.y) }; };
      expect(run(false)).toMatchObject({ ev: 'arrived' });
      expect(run(false).d).toBeLessThan(1);
      expect(run(true).ev).toBe('held');
    }
  });
});

describe('示范出示（第三批两轮正式对质共用）', () => {
  const def = DATA.confrontations.confront_demo;
  it('选对、专属错误、通用错误、错两次给提示并高亮；示范不记失误', () => {
    const r = new ConfrontRun(def);
    expect(r.show('clue_trial_record_open')).toEqual({ ok: false, dialogue: 'dlg_ch3_conf_demo_wrong_record', hint: null });
    expect(r.glow(def.accept[0])).toBe(false);
    expect(r.show('clue_ezra_note')).toEqual({ ok: false, dialogue: def.wrong_generic, hint: def.hint });
    expect(r.show('clue_ezra_note').hint).toBeNull();
    expect(r.glow(def.accept[0])).toBe(true);
    for (const a of def.accept) expect(new ConfrontRun(def).show(a).ok).toBe(true);
    expect(r.misses).toBe(0);
  });
  it('正式对质：失误封顶 2；手上没有能用的卡就补一张', () => {
    const r = new ConfrontRun({ ...def, mode: 'round', counts_misses: true });
    for (let i = 0; i < 5; i++) r.show('x');
    expect(r.misses).toBe(2);
    expect(missingAccept(def, ['clue_ezra_note'])).toBe(def.accept[0]);
    expect(missingAccept(def, [def.accept[1]])).toBeNull();
  });
  it('用到的对白、线索都在', () => {
    for (const d of [def.intro!, def.fenn_line, def.ok, def.wrong_generic, def.hint!, ...Object.values(def.wrong_by_card!)]) expect(DATA.dialogues[d], d).toBeTruthy();
    for (const c of [...def.accept, ...Object.keys(def.wrong_by_card!)]) expect(DATA.clues[c], c).toBeTruthy();
  });
});

describe('地图、章节选择、贴图', () => {
  it('第三章的图不进小镇总览；在第三章的图里只画第三章的', () => {
    const town = [...overviewLayout('map_main_street').keys()], st = [...overviewLayout('map_station_archive').keys()];
    expect(town.some(isCh3Map)).toBe(false);
    expect(town).toContain('map_northridge_outskirts');
    expect(st.sort()).toEqual(['map_station_archive', 'map_station_tunnel', 'map_tower_pool']);
  });
  it('第一章指路不经过第三章；第三章的目标在隔壁图时指到出口', () => {
    expect(guidePoint('map_northridge_outskirts', { map: 'map_station_tunnel', object: 'lamp_red_gate_1' }, () => true)?.exit?.to).toBe('map_station_tunnel');
    for (const o of ['obj_ch3_tunnel', 'obj_ch3_archive', 'obj_ch3_pool_talk']) { const t = DATA.objectives[o].target!; expect(guidePoint(t.map, t, () => true)?.kind, o).toBe('target'); }
  });
  it('第一、二章踩到泵房门格没有提示；进图检查点登记', () => {
    const p = { requires_flag: 'flag_ch3_pump_door_open' };
    expect(ch3Silent(p, () => false)).toBe(true);
    expect(ch3Silent(p, (f) => f === 'flag_ch3_start')).toBe(false);
    expect(ch3Silent({ requires_flag: 'flag_made_red_gate' }, () => false)).toBe(false);
    expect(['map_station_tunnel', 'map_station_archive', 'map_tower_pool'].map((m) => mapCheckpointId(m))).toEqual(['cp_tunnel_1', 'cp_archive', 'cp_pool_real']);
  });
  it('进去以后只能往里走', () => {
    const f = (x: string) => x === 'flag_ch3_departed';
    for (const e of ['exit_tunnel_to_archive', 'exit_archive_to_tunnel', 'exit_archive_to_pool', 'exit_pool_to_archive']) expect(ch3ExitBlock(e, f), e).toBeNull();
    expect(ch3ExitBlock('exit_tunnel_to_outskirts_pump', f)).toBe(CH3_TEXT.key_door_back);
  });
  it('第 5～7 段预设：A / B 各三条，flag、线索、推论、出生点都存在，前置齐全', () => {
    for (const n of [5, 6, 7]) for (const r of ['a', 'b'] as const) {
      const p = CH3_PRESETS[`ch3_seg${n}${r}`], m = parseTiledMap(DATA.maps[p.map], p.map);
      expect(p.route).toBe(r.toUpperCase());
      expect(m.objects.some((o) => o.id === p.spawn), p.label).toBe(true);
      for (const f of p.flags) expect(DATA.flags[f], f).toBeTruthy();
      for (const c of p.clues ?? []) expect(DATA.clues[c], c).toBeTruthy();
      for (const d of p.deductions ?? []) expect(DATA.deductions[d], d).toBeTruthy();
      expect(p.flags.includes('flag_ch3_gate_late')).toBe(r === 'b');
    }
  });
  it('配色、灯、门的图都有；隧道三扇锁着的门不另画', () => {
    for (const k of [...Object.values(NPC_OBJ_TEX), ...['1', '2', '3', 'pool'].flatMap((n) => [`st_lamp_red_gate_${n}_on`, `st_lamp_red_gate_${n}_off`])]) expect(manifestRaw.includes(`"${k}"`), k).toBe(true);
    const c = (open: boolean) => ({ state: null, hasFlag: () => open, lit: true, rollTaken: false });
    for (const id of ['door_pump_key', 'door_archive_reader', 'prop_tunnel_shutter_s1', 'prop_tunnel_shutter_s2']) for (const o of [true, false]) for (const d of ch3Decor(id, {}, c(o))!) expect(manifestRaw.includes(`"${d.key}"`), d.key).toBe(true);
    for (const id of ['door_tunnel_boiler_locked', 'door_tunnel_dead_end_locked', 'door_tunnel_annex_locked']) expect(ch3Decor(id, {}, c(false))).toEqual([]);
  });
  it('走廊的指引跟着进度走，不会指回走过的灯', () => {
    expect(tunnelNext('layer_real', 50, false, undefined)).toBe('door_pump_key');
    expect([40, 24, 10].map((x) => tunnelNext('layer_real', x, true, {}))).toEqual(['lamp_red_gate_1', 'lamp_red_gate_2', 'door_archive_reader']);
    expect(tunnelNext('layer_dark', 38, true, { state: 'on', charges: 2 })).toBe('lamp_red_gate_2');
    expect(tunnelNext('layer_dark', 24, true, { state: 'spent', charges: 0 })).toBe('lamp_red_gate_3');
  });
  it('隧道的躲藏点用背景里的木箱 / 铁柜，不叠通用柜子图', () => {
    const c = { state: null, hasFlag: () => false, lit: true, rollTaken: false }, spots = TUNNEL.objects.filter((o) => o.type === 'hide_spot');
    expect(spots.length).toBe(16);
    for (const o of spots) { expect(CH3_OWN_ART, o.id).toContain(o.id); expect(ch3Decor(o.id, {}, c), o.id).toEqual([]); }
  });
  it('暗面叠影每趟在壁龛里停够久，四个人的队伍过得去', () => {
    for (const id of ['path_tunnel_d1', 'path_tunnel_d2']) {
      const pts = TUNNEL.paths[id].pts.map((p) => `${Math.floor(p.x / 16)},${Math.floor(p.y / 16)}`);
      const nook = pts.filter((p) => p.endsWith(',12')); // 南壁龛最里一行：离走廊三行都 ≥ 2 格
      expect(nook.length, id).toBe(3);
    }
  });
  it('能力提示的对白都在', () => { for (const d of Object.values(TUNNEL_HINTS)) expect(DATA.dialogues[`dlg_ch3_${d}`], d).toBeTruthy(); });
});
