// 第三章第一批接线（ch3_mechanics §15.3 的 2、6 存档部分、18、19、24、25；关卡 §9.2 P9）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { pauseOver } from '../core/dialogue';
import { checkpointLive } from '../core/checkpoints';
import { checkpointRestoreSnap, rollbackVars, type SaveData } from '../core/save';
import { monsterTarget } from '../game/party_rules';
import { empConfigOf, empValid } from '../game/ch2/emp';
import { ch2TimeOfDay } from '../game/ch2/objects';
import { SoftClock } from '../game/ch3/soft_clock';
import { ch3Tuning } from '../game/ch3/tuning';
import { Watcher } from '../game/watcher';
import { CH3_OWN_ART, ch3Decor, HIDE_CRATES } from '../game/ch3/decor';
import seg3raw from '../data/dialogue/ch3/seg3_halloween.json?raw';
import manifestRaw from '../../public/assets/manifest.json?raw';
import type { WObj } from '../game/world';
import { parseTiledMap } from '../world/tiled';
import { CH2_LEFTOVERS, ch3Active, ch3ExitBlock, Ch3Director, DLG, GATE_HINTS, HALLOWEEN_IDS, isCh2FinishedSave, PRY_DOOR_FLAG, PUMP_EXIT, seg2Done } from '../story/ch3_director';
import { CH3_PRESETS, CH2_DONE_FLAGS, resetWorldForCh3 } from '../story/ch3_segments';
import { dlgText } from '../story/ch3_text';
import dsrc from '../story/ch3_director.ts?raw';
import ssrc from '../story/ch3_segments.ts?raw';
import lsrc from '../scenes/ch3_live.ts?raw';

const has = (...f: string[]) => (x: string) => f.includes(x);
const SITES = ['flag_ch3_roll_developed', 'flag_ch3_toolbox_open', 'flag_ch3_ezra_rule_found'];
/** 比 setTimeout(0) 快（Windows 上那个一次约 15 ms） */
const tick = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const flush = async () => { for (let i = 0; i < 40; i++) await tick(); };

/** 只有导演用得到的那部分场景 */
function fake(mapId: string, flags: string[] = [], vars: Record<string, number | string> = {}) {
  const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
  for (const f of flags) st.d.flags[f] = true;
  Object.assign(st.d.vars, vars);
  const log: string[] = [], played: string[] = [], toasts: string[] = [], later: (() => Promise<void>)[] = [];
  const objs = new Map<string, { def: { id: string; type: string; props: Record<string, unknown> }; s: Record<string, unknown> }>();
  const load = (m: string) => { objs.clear(); for (const o of parseTiledMap(DATA.maps[m], m).objects) objs.set(o.id, { def: { id: o.id, type: o.type, props: o.props }, s: {} }); s.world.id = m; };
  const mk = (id: string) => ({ id, x: 0, y: 0, layer: 'layer_real', mode: 'follow', map: null as string | null, hidden: false, hide_spot_id: null });
  const s = {
    state: st, cutscene: 0, playTime: 0, todOverride: null as string | null, viewLayer: 'layer_real', members: ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'].map(mk),
    get active() { return s.members[0]; }, memberById: (id: string) => s.members.find((m) => m.id === id),
    setRoster: (ids: string[]) => { s.members = ids.map(mk); }, forceRoster: () => {}, forceActive: () => {}, placeMember: () => {}, setBike: () => {}, rebuildWatchers: () => {},
    setStrain: (_: string, v: number, m: string) => log.push(`strain:${m}:${v}`), setCheckpoint: (id: string) => log.push(`cp:${id}`), restoreCheckpoint: () => log.push('restore'),
    waitSec: async () => {}, titleCard: async (t: string) => { log.push(`card:${t.split('\n')[0]}`); }, showTitle: () => log.push('title'), addActor: () => {}, removeActor: () => {}, say: (t: string) => toasts.push(t),
    loadMap: (m: string) => { load(m); log.push(`map:${m}`); d.onMapLoaded(m); },
    cameras: { main: { fadeOut: () => {}, fadeIn: () => {}, shake: () => {}, resetFX: () => {} } }, modals: { closeAll: () => {}, open: false },
    hud: { toast: (t: string) => toasts.push(t), subtitle: (t: string) => toasts.push(t), setVisible: () => {} },
    world: { id: mapId, obj: (id: string) => objs.get(id), safeZones: () => [], setObj: (id: string, p: object) => Object.assign(objs.get(id)!.s, p), removeObject: (id: string) => objs.delete(id), refreshSprite: () => {}, spawn: () => null, nearestFree: (_: string, p: object) => p, parsed: { triggers: [] } },
    ch3live: { clock: null as { status: string } | null, seatBusy: false, breath: async () => 0, symbols: async () => ({ r: 'right' as const, first: ['key', 'hand', 'lamp'] }), practice: async () => ({ tries: 2, held: true }), startClock: () => log.push('clock'), stopClock: () => { log.push('clock_stop'); st.setFlag('flag_ch3_gate_on_time'); }, openLock: (_: string, done: (a: boolean) => void) => done(false), openDarkroom: (done: () => void) => done(), onCheckpointRestored: () => {} },
  };
  let busy: Promise<void> = Promise.resolve();
  const ctx = {
    s, once: (k: string) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)),
    cut: (fn: () => Promise<void>) => { s.cutscene++; busy = busy.then(fn).finally(() => { s.cutscene--; }); },
    later: (fn: () => Promise<void>) => { later.push(fn); void Promise.resolve().then(() => { const f = later.shift(); if (f) ctx.cut(f); }); },
    dlg: async (...ids: string[]) => {
      for (const id of ids) {
        const def = DATA.dialogues[id];
        if (!def || !(def.require_flags ?? []).every((f) => st.hasFlag(f))) continue;
        played.push(id);
        // 按 next 走一遍节点，设 flag / 给东西（检定默认过）
        for (let k: string | null | undefined = def.start, n = 0; k && n < 40; n++) {
          const v = def.nodes[k] as (typeof def.nodes)[string];
          v.set_flags?.forEach((f) => st.setFlag(f));
          v.give?.forEach((g) => (g.startsWith('clue_') ? st.giveClue(g) : st.giveItem(g)));
          st.applyEffects(v.effects);
          k = v.check ? (v.check as unknown as { success: string }).success : v.next;
        }
        return true;
      }
      return false;
    },
  };
  const d = new Ch3Director(ctx as never);
  st.events.on('flag', (e) => d.onFlag(e.id));
  load(mapId);
  const use = async (id: string) => { const o = objs.get(id); expect(o, id).toBeTruthy(); expect(d.onInteract(o as unknown as WObj), id).toBe(true); await flush(); };
  return { d, s, st, log, played, toasts, objs, use };
}

describe('第三章状态', () => {
  it('变量或 flag 任一有就算进了第三章；第二章通关存档才接续，进过第三章的不再接续', () => {
    expect(ch3Active(has('flag_ch2_start', 'flag_ch2_complete'), () => undefined)).toBe(false);
    expect(ch3Active(has(), (v) => (v === 'ch3_prologue' ? 1 : undefined))).toBe(true);
    expect(ch3Active(has('flag_ch3_start'), () => undefined)).toBe(true);
    expect(isCh2FinishedSave({ flag_ch2_complete: true }, {})).toBe(true);
    expect(isCh2FinishedSave({ flag_ch2_complete: true }, { ch3_prologue: 1 })).toBe(false);
    expect(isCh2FinishedSave({ flag_ch2_start: true }, {})).toBe(false);
    expect(isCh2FinishedSave(undefined, undefined)).toBe(false);
  });
  it('进第三章：旧图物件重置，捡过的不再出现，红光门电量清掉', () => {
    const d = { world: { m: { objects: { a: { taken: true, state: 'x' }, b: { state: 'broken' } } } }, vars: { var_gate_power: 40, keep: 1 } } as never as Parameters<typeof resetWorldForCh3>[0];
    resetWorldForCh3(d);
    expect(d.world.m.objects).toEqual({ a: { taken: true } });
    expect(d.vars).toEqual({ keep: 1 });
  });
});

describe('第 2 段门控（§15.3-2）', () => {
  it('三处 + 推论缺一不可', () => {
    expect(seg2Done(has(...SITES))).toBe(false);
    for (const s of SITES) expect(seg2Done(has(...SITES.filter((x) => x !== s), 'flag_ch3_deduced_stop'))).toBe(false);
    expect(seg2Done(has(...SITES, 'flag_ch3_deduced_stop'))).toBe(true);
  });
  it('出口：三处齐了没连推论不让出后屋；主街只去得了三处和后屋；上车后只能往泵房走', () => {
    expect(ch3ExitBlock('exit_backroom_to_main_street', has('flag_ch3_start'))).toBeNull();
    expect(ch3ExitBlock('exit_backroom_to_main_street', has(...SITES))).toBeTruthy();
    expect(ch3ExitBlock('exit_backroom_to_main_street', has(...SITES, 'flag_ch3_deduced_stop'))).toBeNull();
    const exits = parseTiledMap(DATA.maps.map_main_street, 'map_main_street').triggers.filter((t) => t.type === 'exit').map((t) => t.id);
    const open = exits.filter((e) => !ch3ExitBlock(e, has('flag_ch3_start')));
    expect(open.sort()).toEqual(['exit_main_street_to_backroom', 'exit_main_street_to_gray_house', 'exit_main_street_to_hardware', 'exit_main_street_to_photo_shop']);
    expect(ch3ExitBlock('exit_outskirts_to_forest', has('flag_ch3_departed'))).toBeTruthy();
    expect(ch3ExitBlock(PUMP_EXIT, has('flag_ch3_departed'))).toBeNull();
  });
});

describe('从序章走到水泵房（导演，A / B 线）', () => {
  for (const route of ['A', 'B'] as const) it(`${route} 线：每一段都能接上，最后存档、字卡、回标题`, async () => {
    const t = fake('map_backroom', [...CH2_DONE_FLAGS, route === 'A' ? 'flag_ch1_trust_adults' : 'flag_ch1_keep_secret'], { ch3_prologue: 1 });
    t.d.onMapLoaded('map_backroom');
    await flush();
    for (const f of ['flag_ch3_prologue_done', 'flag_ch3_symbols_right', 'flag_ch3_start', 'flag_ch3_seat_practice_done', 'flag_ch3_theo_fade_root', route === 'A' ? 'flag_ch3_guardian_signed' : 'flag_ch3_no_guardian']) expect(t.st.hasFlag(f), f).toBe(true);
    expect(t.st.getVar('var_ch3_symbols')).toBe('key,hand,lamp');
    expect(t.st.getVar('var_ch3_seat_tries')).toBe(2);
    expect(t.log).toEqual(expect.arrayContaining(['strain:set:70', 'strain:at_most:20', 'cp:cp_backroom']));
    expect(t.s.members.map((m) => m.id)).not.toContain('char_marlene'); // 她在店里
    expect(t.st.d.objectives.active).toContain('obj_ch3_prepare');

    t.s.loadMap('map_photo_darkroom');
    await t.use('npc_harvey_pike');
    expect(t.st.itemCount('item_daniel_last_roll')).toBe(1);
    await t.use('inspect_darkroom_trays');
    expect([t.st.itemCount('item_daniel_last_roll'), t.st.itemCount('item_daniel_last_prints')]).toEqual([0, 1]);
    expect(t.st.hasClue('clue_stop_not_fix') && t.st.hasClue('clue_daniel_roll_names')).toBe(true);

    t.s.loadMap('map_hardware_store');
    expect(t.objs.get('npc_marlene')!.def.props.skip_if_flag).toBeUndefined();
    await t.use('npc_marlene');
    await t.use('inspect_hess_toolbox');
    expect([t.st.itemCount('item_hess_badge'), t.st.itemCount('item_crowbar_marlene')]).toEqual([1, 1]);

    t.s.loadMap('map_gray_house');
    await flush();
    await t.use('inspect_ezra_desk_ch3');
    expect(t.played).toContain(route === 'A' ? 'dlg_ch3_gray_ruth_a' : 'dlg_ch3_gray_ruth_b');
    expect(t.d.beforeExit('exit_gray_house_to_main_street')).toBe(route === 'B'); // A 线先播手套
    await flush();
    expect(t.played.includes('dlg_ch3_gray_gloves')).toBe(route === 'A');

    t.s.loadMap('map_backroom');
    expect(t.st.hasFlag('flag_ch3_plan_set')).toBe(false);
    t.st.setFlag('flag_ch3_deduced_stop');
    await flush();
    expect(t.st.hasFlag('flag_ch3_plan_set')).toBe(true);
    expect(t.log).toEqual(expect.arrayContaining(['card:周三，傍晚', 'map:map_main_street']));
    expect(t.s.todOverride).toBe('dusk');
    expect(t.s.members).toHaveLength(5);

    await t.use('inspect_ch3_pickup');
    expect(t.played).toContain(route === 'A' ? 'dlg_ch3_road_a' : 'dlg_ch3_road_block_b');
    expect(t.s.world.id).toBe('map_northridge_outskirts');
    expect(t.log.slice(-2)).toEqual(['clock', 'cp:cp_ch3_gate']);
    expect(t.st.hasFlag('flag_ch3_gate_open_card')).toBe(true);
    expect([t.st.itemCount('item_soda') >= 1, t.st.itemCount('item_pebble') >= 3, t.st.itemCount('item_battery') >= 2]).toEqual([true, true, true]);
    expect(t.d.watcherEnabled()).toBe(true);

    t.st.setFlag(PRY_DOOR_FLAG);
    await flush();
    // 泵房门撬开：时钟结算、进隧道；卡和 gate_entered 留到里面的钥匙门
    expect(t.log).toContain('clock_stop');
    expect(t.s.world.id).toBe('map_station_tunnel');
    expect(t.st.hasFlag('flag_ch3_gate_entered')).toBe(false);
    // 第一批的结尾存档（钥匙门已经开过、卡没了）：接着进隧道，开场对白照播
    const u = fake('map_northridge_outskirts', [...Object.keys(t.st.d.flags), 'flag_ch3_key_door_open', 'flag_ch3_gate_entered']);
    u.d.onMapLoaded('map_northridge_outskirts');
    await flush();
    expect(u.s.world.id).toBe('map_station_tunnel');
    expect(u.played).toContain('dlg_ch3_tunnel_enter');
    expect(u.st.getVar('ch3_tunnel_intro')).toBe(1);
    expect(u.st.getVar('var_ch3_theo_dark_entries')).toBe(0); // 进图就写 0：快照里没有的话，被抓后不会回滚
  });

  it('B 线路障没过：设 gate_late、播绕路字卡，照样到东门；不经过松林', async () => {
    const t = fake('map_main_street', [...CH3_PRESETS.ch3_seg3b.flags, 'flag_ch1_keep_secret', 'flag_ch3_roadblock_failed'], { ch3_dusk: 1, ch3_seg1_done: 1, ch3_squad_done: 1 });
    t.d.onMapLoaded('map_main_street');
    await t.use('inspect_ch3_pickup');
    expect(t.st.hasFlag('flag_ch3_gate_late')).toBe(true);
    expect(t.st.hasFlag('flag_ch3_roadblock_passed')).toBe(false);
    expect(t.log).toContain('card:车子拐进林子里的土路。');
    expect(t.log.filter((x) => x.startsWith('map:'))).toEqual(['map:map_northridge_outskirts']);
  });

  it('被发现：次数 +1 后回检查点', async () => {
    const t = fake('map_northridge_outskirts', ['flag_ch3_start', 'flag_ch3_departed', 'flag_ch3_gate_open_card']);
    t.d.onSpotted(); t.d.onSpotted(); // 同一次被两个看守看见只算一次
    await flush();
    expect(t.st.getVar('var_ch3_gate_caught')).toBe(1);
    expect(t.log).toEqual(['restore']);
  });
});

describe('第二章遗留在第三章不出现（关卡 §9.2 P9）', () => {
  it('后屋：费恩一行和躲藏点拿掉；周二的主街没有万圣节布置，周三傍晚有', () => {
    const t = fake('map_backroom', ['flag_ch3_start'], { ch3_seg1_done: 1 });
    t.d.onMapLoaded('map_backroom');
    for (const id of CH2_LEFTOVERS) expect(t.objs.has(id), id).toBe(false);
    const u = fake('map_main_street', ['flag_ch3_start'], { ch3_seg1_done: 1 });
    for (const id of HALLOWEEN_IDS) expect(u.objs.has(id), id).toBe(true);
    u.d.onMapLoaded('map_main_street');
    for (const id of HALLOWEEN_IDS) expect(u.objs.has(id), id).toBe(false);
    const w = fake('map_main_street', ['flag_ch3_start', 'flag_ch3_plan_set'], { ch3_dusk: 1, ch3_squad_done: 1 });
    w.d.onMapLoaded('map_main_street');
    for (const id of HALLOWEEN_IDS) expect(w.objs.has(id), id).toBe(true);
  });
  it('触发区在第三章落空：街口拦截、回后屋不会播第二章对白', async () => {
    const t = fake('map_main_street', ['flag_ch3_start', 'flag_ch1_keep_secret']);
    for (const id of ['trg_street_sheriff_stop', 'trg_backroom_return']) t.d.onTrigger(id);
    await flush();
    expect(t.played).toEqual([]);
  });
  it('主街时段：第三章白天按原时段，定了计划才是傍晚', () => {
    const p = { time_of_day: 'noon', time_of_day_ch2: 'night', time_of_day_ch3: 'dusk' };
    expect(ch2TimeOfDay(p, has('flag_ch2_start'))).toBe('night');
    expect(ch2TimeOfDay(p, has('flag_ch2_start', 'flag_ch3_start'))).toBe('noon');
    expect(ch2TimeOfDay(p, has('flag_ch2_start', 'flag_ch3_start', 'flag_ch3_plan_set'))).toBe('dusk');
  });
  it('第三章的检查点在第一、二章不存在（不会弹"现在还不能去那里"）；第二章原有的照旧', () => {
    const cp = { requires_flag: 'flag_ch3_start', skip_if_flag: 'flag_ch3_gate_entered' };
    expect(checkpointLive(cp, has('flag_ch2_start'))).toBe(false);
    expect(checkpointLive(cp, has('flag_ch3_start'))).toBe(true);
    expect(checkpointLive(cp, has('flag_ch3_start', 'flag_ch3_gate_entered'))).toBe(false);
    expect(checkpointLive({ requires_flag: 'flag_ch2_start' }, has())).toBe(true);
  });
});

describe('软时钟随检查点回滚（§15.3-6 存档部分）', () => {
  it('已用秒数按快照，被抓次数按当前；快照里没有就清掉', () => {
    const snap = { flags: {}, vars: { var_ch3_gate_used: 40, var_ch3_gate_seconds_left: 140, var_ch3_gate_caught: 0 } } as never as SaveData;
    const r = checkpointRestoreSnap(snap, {}, { var_ch3_gate_used: 120, var_ch3_gate_seconds_left: 60, var_ch3_gate_caught: 3, x: 1 });
    expect(r.vars).toEqual({ var_ch3_gate_used: 40, var_ch3_gate_seconds_left: 140, var_ch3_gate_caught: 3, x: 1 });
    expect(checkpointRestoreSnap({ ...snap, vars: {} } as SaveData, {}, { var_ch3_gate_used: 9, var_gate_power: 3 }).vars).toEqual({});
    expect(rollbackVars({ var_gate_power: 5, y: 2 })).toEqual({ var_gate_power: 5 });
    const c = new SoftClock(ch3Tuning().soft_clock);
    c.start();
    c.rollback(Number(r.vars.var_ch3_gate_used), Number(r.vars.var_ch3_gate_caught));
    expect(c.secondsLeft).toBe(180 + 30 - 40);
  });
});

describe('叠影目标（§15.3-18）', () => {
  const m = (id: string, x: number, layer: string, hidden = false) => ({ id, x, y: 0, layer, hidden });
  it('当前角色在现实层：追暗面里最近的、没躲的队员；在暗面：仍追当前角色', () => {
    const a = m('theo', 0, 'layer_real'), b = m('june', 100, 'layer_dark'), c = m('felix', 40, 'layer_dark'), h = m('wren', 10, 'layer_dark', true);
    expect(monsterTarget(a, [a, b, c, h], { x: 0, y: 0 }).id).toBe('felix');
    expect(monsterTarget(a, [a], { x: 0, y: 0 }).id).toBe('theo');
    expect(monsterTarget(b, [a, b, c], { x: 40, y: 0 }).id).toBe('june');
  });
});

describe('对话等待 pause_before_s（§15.3-19）', () => {
  it('前 1 s 按了没用，之后按了就过；不按到时间过；没写不等；最多 4 s', () => {
    expect(pauseOver(3, 0.9, true)).toBe(false);
    expect(pauseOver(3, 1.1, false)).toBe(false);
    expect(pauseOver(3, 1.1, true)).toBe(true);
    expect(pauseOver(3, 3, false)).toBe(true);
    expect(pauseOver(undefined, 0, false)).toBe(true);
    expect(pauseOver(60, 4, false)).toBe(true);
  });
});

describe('地图、对白、flag 对得上（§15.3-24、25）', () => {
  const outskirts = parseTiledMap(DATA.maps.map_northridge_outskirts, 'map_northridge_outskirts');
  it('导演用到的对白都已交付', () => {
    for (const id of Object.values(DLG).flat()) expect(DATA.dialogues[`dlg_ch3_${id}`], id).toBeTruthy();
    for (const id of [...Object.values(GATE_HINTS).filter(Boolean), 'dlg_ch3_gate_spotted_1', 'dlg_ch3_gate_spotted_2', 'dlg_ch3_gate_spotted_3', 'dlg_ch3_gate_warn_60', 'dlg_ch3_gate_warn_20', 'dlg_ch3_toolbox_hint']) expect(dlgText(id), id).not.toBe('');
  });
  it('代码里写到的 flag 都注册了', () => {
    const used = new Set([...(dsrc + ssrc + lsrc).matchAll(/'(flag_[a-z0-9_]+)'/g)].map((x) => x[1]));
    expect([...used].filter((f) => !DATA.flags[f])).toEqual([]);
  });
  it('跳段预设：地图、出生点、flag、目标、道具都存在', () => {
    for (const [k, p] of Object.entries(CH3_PRESETS)) {
      const map = parseTiledMap(DATA.maps[p.map], p.map);
      expect(map.objects.concat(map.triggers).some((o) => o.id === p.spawn || o.props.spawn_id === p.spawn) || JSON.stringify(DATA.maps[p.map]).includes(`"${p.spawn}"`), `${k} ${p.spawn}`).toBe(true);
      for (const f of p.flags) expect(DATA.flags[f], f).toBeTruthy();
      for (const o of p.objectives ?? []) expect(DATA.objectives[o], o).toBeTruthy();
      for (const i of p.items ?? []) expect(DATA.items[i], i).toBeTruthy();
      for (const c of p.clues ?? []) expect(DATA.clues[c], c).toBeTruthy();
    }
  });
  it('东门的看守、探照灯能按地图数据建出来；干扰能关探照灯；两只铁桶各引一个看守', () => {
    const get = (id: string) => outskirts.objects.find((o) => o.id === id)!;
    const w = (id: string) => new Watcher({ def: get(id), s: {} } as unknown as WObj);
    const lane = w('npc_guard_ch3_lane'), field = w('npc_guard_ch3_field'), light = w('searchlight_ch3_yard');
    expect([lane.mode, field.mode, light.mode]).toEqual(['patrol', 'patrol', 'sweep']);
    const b1 = get('noise_ch3_bucket_lane'), b2 = get('noise_ch3_bucket_field');
    expect(lane.routeDist(b1)).toBeLessThan(field.routeDist(b1));
    expect(field.routeDist(b2)).toBeLessThan(lane.routeDist(b2));
    const cfg = empConfigOf('searchlight', get('searchlight_ch3_yard').props)!;
    expect([cfg.class, cfg.effect, cfg.duration_s]).toEqual(['small', 'off', 20]);
    expect(empValid(cfg, '', () => false)).toBe(true);
    light.turnOff(cfg.duration_s!);
    expect(light.lit).toBe(false);
  });
  it('布景表：每个第三章布景都有图，图都在 manifest 里（有状态的两态都有）', () => {
    const keys = new Set((manifestRaw.match(/"key":\s*"[^"]+"/g) ?? []).map((x) => x.split('"')[3]));
    for (const m of ['map_northridge_outskirts', 'map_main_street', 'map_backroom', 'map_hardware_store', 'map_photo_darkroom']) for (const o of parseTiledMap(DATA.maps[m], m).objects) for (const on of [true, false]) {
      const list = ch3Decor(o.id, o.props, { state: on ? 'open' : 'closed', hasFlag: () => on, lit: on, rollTaken: on });
      if (o.type === 'prop' && /ch3/.test(o.id)) expect(list, o.id).toBeTruthy();
      for (const d of list ?? []) expect(keys.has(d.key), d.key).toBe(true);
    }
  });
  it('东门的躲藏点都有自己的图，木箱就立在躲藏点那一格', () => {
    const spots = outskirts.objects.filter((o) => o.type === 'hide_spot' && /^hide_ch3_/.test(o.id));
    expect(spots.length).toBe(8);
    for (const o of spots) {
      expect(CH3_OWN_ART, o.id).toContain(o.id);
      if (HIDE_CRATES[o.id]) expect([Math.floor(o.x / 16), Math.floor(o.y / 16)], o.id).toEqual(HIDE_CRATES[o.id]);
    }
  });
  it('万圣夜的对白不提变装（致敬边界）', () => {
    expect(seg3raw).not.toMatch(/床单|面具|变装|扮成|扮鬼/);
  });
  it('软时钟的窗口按地图写的 180 秒', () => {
    expect(outskirts.triggers.find((t) => t.type === 'soft_clock')?.props.window_s).toBe(180);
  });
});
