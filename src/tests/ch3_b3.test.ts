// 第三章第三批（第 8、9 段、尾声）：对质失误 → flag → 叠影数、阀门 24 种顺序、广播误答、点名计数、旧存档接续、红光点失效
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { ch3Tuning } from '../game/ch3/tuning';
import { ch3Decor } from '../game/ch3/decor';
import { confrontFlags, finaleStage, gateDead, gateKept, inExclude, PoolCallRun, poolMonsterLive, poolStage, RollCallRun, VALVE_STEPS, valveHint, valveLeft, valveMask, valveReady } from '../game/ch3/pool';
import { CH3_PRESETS } from '../story/ch3_segments';
import manifestRaw from '../../public/assets/manifest.json?raw';
import gsrc from '../scenes/GameScene.ts?raw';
import b3src from '../story/ch3_b3.ts?raw';

const POOL = parseTiledMap(DATA.maps.map_tower_pool, 'map_tower_pool');
const set = (...f: string[]) => { const s = new Set(f); return (x: string) => s.has(x); };
const pool = (has: (f: string) => boolean) => POOL.objects.filter((o) => o.type === 'monster' && poolMonsterLive(o, has)).map((o) => o.id).sort();

describe('对质失误数 → flag → 叠影数', () => {
  it('每轮 0 / 1 / 2 次以上分别是 1 / 2 / 3 只，_done 最后设', () => {
    for (const n of [1, 2] as const) for (const [miss, count] of [[0, 1], [1, 2], [2, 3], [5, 3]]) {
      const fl = confrontFlags(n, miss);
      expect(fl[fl.length - 1]).toBe(`flag_ch3_round_${n}_done`);
      for (const f of fl) expect(DATA.flags[f], f).toBeTruthy();
      const ids = pool(set(...(n === 2 ? confrontFlags(1, 2) : []), ...fl));
      expect(ids.length, `第 ${n} 轮失误 ${miss}`).toBe(count);
      expect(ids.every((x) => x.startsWith(`afterimage_pool_${n}`))).toBe(true); // 第一轮的已经撤掉
    }
  });
  it('停池以后一只不剩，读档也不再生成', () => expect(pool(set(...confrontFlags(1, 2), ...confrontFlags(2, 2), 'flag_ch3_pool_stopped'))).toEqual([]));
  it('没开始对质时没有叠影', () => expect(pool(set('flag_ch3_split'))).toEqual([]));
});

describe('阀门四步', () => {
  const perms = <T>(a: T[]): T[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  it('24 种顺序都只在第四步停', () => {
    const all = perms([...VALVE_STEPS]);
    expect(all.length).toBe(24);
    for (const p of all) p.forEach((_, i) => {
      const has = set('flag_ch3_split', 'flag_ch3_round_1_done', 'flag_ch3_round_2_done', ...p.slice(0, i + 1).map((s) => s.flag));
      expect(valveLeft(has).length).toBe(3 - i);
      expect(valveReady(has)).toBe(i === 3);
      expect(poolStage(has, 0)).toBe(i === 3 ? 'stop' : 'dark_2');
    });
    expect(valveMask(set(...VALVE_STEPS.map((s) => s.flag)))).toBe(15);
  });
  it('提示先说当前角色自己那一步，做完了再点下一个人', () => {
    expect(valveHint(set(), 'char_wren')?.who).toBe('char_wren');
    expect(valveHint(set('flag_ch3_valve_motor'), 'char_wren')?.who).toBe('char_june');
    expect(valveHint(set(...VALVE_STEPS.map((s) => s.flag)), 'char_wren')).toBeNull();
  });
  it('四个物件都在地图上，每步都有"轮到你""不是你""做完了"的话', () => {
    for (const s of VALVE_STEPS) {
      expect(POOL.objects.some((o) => o.id === s.obj), s.obj).toBe(true);
      for (const d of [`valve_${s.key}_ready`, `valve_${s.key}_done`, `valve_need_${s.who.slice(5)}`]) expect(DATA.dialogues[`dlg_ch3_${d}`], d).toBeTruthy();
    }
  });
});

describe('停池前的广播', () => {
  const T = ch3Tuning().pool_call;
  it('先预警再叫名，窗口里应声才算，一声只算一次', () => {
    const c = new PoolCallRun(T, 4), ev: string[] = [];
    expect(c.respond()).toBe(false);
    for (let t = 0; t < T.first_at_s + 0.2; t += 0.1) ev.push(...c.step(0.1, true));
    expect(ev).toEqual(['warn', 'call']);
    expect(c.phase).toBe('window');
    expect(c.respond()).toBe(true);
    expect(c.respond()).toBe(false);
  });
  it('窗口过了再动不算；代号轮着叫', () => {
    const c = new PoolCallRun(T, 4), codes: number[] = [];
    for (let t = 0; t < T.first_at_s + T.interval_s * 5; t += 0.1) if (c.step(0.1, true).includes('call')) codes.push(c.code);
    expect(codes.slice(0, 5)).toEqual([1, 2, 3, 4, 1]);
    for (let t = 0; t < T.window_s + 0.2; t += 0.1) c.step(0.1, true);
    expect(c.respond()).toBe(false);
  });
  it('走进粉笔圈就停，出来以后重新等', () => {
    const c = new PoolCallRun(T, 4);
    for (let t = 0; t < T.first_at_s + 0.2; t += 0.1) c.step(0.1, true);
    c.step(0.1, false);
    expect(c.respond()).toBe(false);
    expect(c.next).toBeGreaterThanOrEqual(T.first_at_s);
    const z = POOL.triggers.find((t) => t.type === 'call_zone')!;
    expect(inExclude(z.props.exclude, 20, 15)).toBe(true);
    expect(inExclude(z.props.exclude, 28, 15)).toBe(false);
  });
});

describe('点名', () => {
  const def = DATA.roll_call.roll_pool;
  const play = (miss: number[]) => { const r = new RollCallRun(def); for (let i = 0; !r.done; i++) { for (let k = 0; k < (miss[i] ?? 0); k++) r.pick('char_nobody'); expect(r.pick(r.entry!.answer_by)).toBe('right'); r.finish(); } return r; };
  it('全对、每个错一次都是 7 / 7；错两次的不算', () => {
    expect(play([])).toMatchObject({ answered: 7, full: true });
    expect(play([1, 1, 1, 1, 1, 1, 1])).toMatchObject({ answered: 7, full: true });
    expect(play([0, 2])).toMatchObject({ answered: 6, full: false, done: true });
    expect(play([3, 3, 3, 3, 3, 3, 3])).toMatchObject({ answered: 0, done: true });
  });
  it('第一个名字头像一直亮，其余错两次才亮并给提示', () => {
    const r = new RollCallRun(def);
    expect(r.glow).toBe(def.entries[0].answer_by);
    r.pick(def.entries[0].answer_by); r.finish();
    expect(r.glow).toBeNull();
    expect([r.pick('x'), r.pick('x')]).toEqual(['wrong', 'hint']);
    expect(r.glow).toBe(def.entries[1].answer_by);
  });
  it('中途读档从下一个名字接着数', () => { const r = new RollCallRun(def, 5, 4); r.pick(r.entry!.answer_by); r.finish(); expect(r).toMatchObject({ index: 6, answered: 5 }); });
  it('名字、线索、对白、胶片带都在', () => {
    for (const e of def.entries) {
      expect(DATA.characters[e.npc]?.name ?? DATA.speakers[e.npc]?.name, e.npc).toBeTruthy();
      expect(DATA.clues[e.clue], e.clue).toBeTruthy();
      expect(def.options).toContain(e.answer_by);
      expect(POOL.objects.some((o) => o.id === e.ribbon), e.ribbon).toBe(true);
      for (const d of [e.ask, e.answer, e.hint, e.unfinished]) expect(DATA.dialogues[d], d).toBeTruthy();
    }
  });
});

describe('旧存档和进度', () => {
  it('停在第二批结尾的存档接到第一轮对质；每一步都有唯一的接法', () => {
    const order: [string[], number, string][] = [
      [[], 0, 'before'], [['flag_ch3_split'], 0, 'round_1'], [['flag_ch3_round_1_done'], 0, 'dark_1'], [['flag_ch3_round_2_done'], 0, 'dark_2'],
      [VALVE_STEPS.map((s) => s.flag), 0, 'stop'], [['flag_ch3_pool_stopped'], 0, 'roll'], [[], 4, 'roll'], [[], 7, 'adjourn'], [['flag_ch3_ezra_adjourned'], 7, 'shutter'], [['flag_ch3_shutter_closed'], 7, 'lamp'], [['flag_ch3_ezra_freed'], 7, 'freed'],
    ];
    const acc: string[] = [];
    for (const [f, i, want] of order) { acc.push(...f); expect(poolStage(set(...acc), i)).toBe(want); }
  });
  it('撤离、门廊、后屋、最后镜头按 flag 接', () => {
    const f = ['flag_ch3_ezra_freed', 'flag_ch3_drain_exit', 'flag_ch3_gates_dead', 'flag_ch3_complete'];
    expect([0, 1, 2, 3, 4].map((n) => finaleStage(set(...f.slice(0, n))))).toEqual([null, 'drain', 'porch', 'backroom', 'end']);
  });
  it('第 8、9 段和尾声的预设：地图、出生点、flag、进度都对得上', () => {
    for (const [k, want] of [['ch3_seg8', 'round_1'], ['ch3_seg9', 'drain'], ['ch3_ep_', 'porch']]) for (const r of ['a', 'b']) {
      const p = CH3_PRESETS[`${k}${r}`], m = parseTiledMap(DATA.maps[p.map], p.map), has = set(...p.flags);
      expect(p.route).toBe(r.toUpperCase());
      expect(m.objects.some((o) => o.id === p.spawn), p.label).toBe(true);
      for (const f of p.flags) expect(DATA.flags[f], f).toBeTruthy();
      expect(finaleStage(has) ?? poolStage(has, 0)).toBe(want);
    }
  });
  it('通关后红光点失效，学校暗房那处留着', () => {
    const g = (id: string, map: string) => parseTiledMap(DATA.maps[map], map).objects.find((o) => o.id === id)!;
    const has = set('flag_ch3_gates_dead', 'flag_ch3_darkroom_light_on'), dark = g('gate_school_darkroom', 'map_school');
    expect(gateDead('gate', dark.props, has)).toBe(false);
    expect(gateKept('gate', dark.props, has)).toBe(true);
    expect(gateDead('gate', {}, has)).toBe(true);
    expect(gateDead('gate', {}, set())).toBe(false);
  });
});

it('第三批物件的图都在清单里', () => {
  const ids = ['membrane_pool', 'valve_wheel', 'valve_motor', 'valve_hook', 'valve_echo_point', 'exposure_lamp_pool', 'fx_school_darkroom_door_red', 'ribbon_nora', 'ribbon_karl', 'chair_backroom_host'];
  for (const all of [true, false]) for (const id of ids) for (const st of ['tied', 'lifting', 'released', 'occupied']) for (const d of ch3Decor(id, {}, { state: st, hasFlag: () => all, lit: true, rollTaken: false })!) expect(manifestRaw.includes(`"${d.key}"`), d.key).toBe(true);
});

describe('总控复核补的', () => {
  it('被抓时正在播过场对白：先作废过场再回滚，不会锁死', () => {
    const body = gsrc.slice(gsrc.indexOf('private caught('), gsrc.indexOf('  rebuildWatchers(): void {'));
    expect(body.indexOf('this.director.reset()')).toBeGreaterThan(0);
    expect(body.indexOf('this.director.reset()')).toBeLessThan(body.indexOf('this.restoreCheckpoint('));
  });
  it('两轮对质都切到现实层看西奥和费恩，谈完切回来', () => {
    expect(b3src).toMatch(/cutTo\('char_theo', 'cam_pool_real_talk'\)[\s\S]*?b2\.confront[\s\S]*?cutTo\(back\)/);
  });
});
