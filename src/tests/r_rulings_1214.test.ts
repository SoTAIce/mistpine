// 用户 2026-12-14 对云端测试 R-1～R-10 的裁决（程序部分）的回归单测。
// 报告：docs/handover/cloud_playtest_2026-12-12/README.md 第三节；关卡 docs/levels/ch2_levels.md §2.7。
import { afterEach, describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { activeObjective } from '../game/guide_runtime';
import { AfterimageBrain } from '../systems/afterimage';
import { CallZoneRun, parseCallZone } from '../game/ch2/call_zone';
import {
  B_MONDAY_CARD, B_MONDAY_SPAWN, B_MONDAY_VAR, BELL_LURE_S, BRIDGE_BELL_TILE, BRIDGE_CHASERS, CHASE_E1_TILE, Ch2Director, E1_HINT, E2_HINT, LAMP_GUARD_TILE, LAMP_GUARD_WAKE_PX,
  ENLARGER_REST_TOAST, SNEAK_SWITCH_BLOCK, lydiaBadgeDialogue, type Ch2DirectorCtx,
} from '../story/ch2_director';
import { PRESETS } from '../story/segments';
import { CH2_PRESETS, ROUTE_SEG2_DONE, routeFlags } from '../story/ch2_segments';
import type { GameScene } from '../scenes/GameScene';
import type { DialogueDef } from '../types/data';

const T = 16;
const ENLARGER_REST_DLG = 'dlg_ch2_enlarger_need_rest';
const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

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

interface FM { id: string; map: string | null; layer: string; x: number; y: number; hidden: boolean; mode: string; ability_cooldown: number }
const mkMember = (id: string, over: Partial<FM> = {}): FM => ({ id, map: null, layer: 'layer_real', x: 0, y: 0, hidden: false, mode: 'follow', ability_cooldown: 0, ...over });

/** 第二章导演 + 假场景：记录换图、黑屏字幕、检查点、toast、对白 */
function harness(flags: string[], opts: { map?: string; members?: FM[]; active?: string; monsters?: { id: string; brain: AfterimageBrain }[]; spawns?: Record<string, { x: number; y: number }>; objs?: Record<string, unknown> } = {}) {
  const st = newState();
  for (const f of flags) st.setFlag(f);
  const played: string[] = [];
  const toasts: string[] = [];
  const cards: (string | null)[] = [];
  const loads: [string, string | null, string][] = [];
  const cps: string[] = [];
  const laters: (() => Promise<void>)[] = [];
  const fades: string[] = [];
  const members = opts.members ?? [mkMember('char_theo'), mkMember('char_june'), mkMember('char_felix'), mkMember('char_wren', { map: 'map_photo_darkroom' })];
  const objs: Record<string, unknown> = {
    pickup_daniel_badge_garage: { def: { id: 'pickup_daniel_badge_garage' }, s: { taken: false } },
    ...opts.objs,
  };
  const world = {
    id: opts.map ?? 'map_gray_house',
    setObj: (id: string, p: Record<string, unknown>) => { const o = objs[id] as { s: Record<string, unknown> } | undefined; if (o) Object.assign(o.s, p); },
    removeObject: () => {},
    spawn: (id: string) => opts.spawns?.[id] ?? null,
    parsed: { triggers: [], objects: [] },
    obj: (id: string) => objs[id],
  };
  const s = {
    state: st,
    active: members.find((m) => m.id === (opts.active ?? 'char_theo'))!,
    members,
    monsters: opts.monsters ?? [],
    todOverride: null,
    watchers: [],
    world,
    hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: (t: string | null) => cards.push(t) },
    cameras: { main: { fadeOut: () => fades.push('out'), fadeIn: () => fades.push('in') } },
    waitSec: async () => {},
    loadMap: (map: string, spawn: string | null, layer: string) => {
      loads.push([map, spawn, layer]);
      world.id = map;
      for (const m of members) if (!m.map && (m.mode === 'wait' || m.mode === 'guard')) m.mode = 'follow';
    },
    setCheckpoint: (id: string) => cps.push(id),
    placeMember: (id: string, _at: unknown, mode?: string) => { const m = members.find((x) => x.id === id); if (m && mode) m.mode = mode; },
    canStartDialogue: (id: string) => !!DATA.dialogues[id] && DialogueRunner.canStart(DATA.dialogues[id], st),
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive(id: string) { const n = members.find((m) => m.id === id)!; if (n === this.active) return; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
    relocateMember: () => {},
    setMember: () => {},
    time: { delayedCall: () => {} },
    scriptedChase: () => {},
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
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  const cur = () => activeObjective(st.d.objectives.active, (k) => st.hasFlag(k) || !!st.getVar(k));
  return { st, d, s, played, toasts, cards, loads, cps, fades, flush, cur, members, objs };
}

const SEG1_DONE = ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined'];
const CALLED = [...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked', 'flag_ch2_bridge_lead', 'flag_ch2_dads_called'];

// ─────────────────────────── R-2 ───────────────────────────
describe('R-2 B 线车库拿到工作证 → 黑屏"周一，上午"→ 白天主街', () => {
  it('工作证对白播完：淡出 → 字幕 → 全队到主街出生点（西奥当前、路口等的人跟随、暗房的雷恩不动）→ 淡入 → 检查点（自动存档）', async () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house'); // P-1：切菲利克斯，其他人在路口等
    expect(t.s.active.id).toBe('char_felix');
    expect(t.d.onInteract(t.objs.pickup_daniel_badge_garage as never)).toBe(true);
    await t.flush();
    expect(t.played).toContain('dlg_ch2_gray_garage_badge');
    expect(t.st.hasFlag('flag_ch2_has_badge')).toBe(true);
    expect(t.fades).toEqual(['out', 'in']);
    expect(t.cards).toEqual([B_MONDAY_CARD, null]);
    expect(B_MONDAY_CARD).toBe('周一，上午');
    expect(t.loads).toEqual([['map_main_street', B_MONDAY_SPAWN, 'layer_real']]);
    expect(t.cps.length).toBe(1); // setCheckpoint = 写一次自动存档
    expect(t.s.active.id).toBe('char_theo');
    expect(t.members.filter((m) => !m.map && m.id !== 'char_theo').every((m) => m.mode === 'follow')).toBe(true);
    expect(t.members.find((m) => m.id === 'char_wren')!.map).toBe('map_photo_darkroom');
    expect(t.st.getVar(B_MONDAY_VAR)).toBe(1);
    expect(t.st.d.objectives.active).toContain('obj_ch2_fix_sign');
  });

  it('主街有这个出生点（白天）', () => {
    const raw = DATA.maps.map_main_street as { layers: { type: string; objects?: { type?: string; properties?: { name: string; value: unknown }[] }[] }[]; properties?: { name: string; value: unknown }[] };
    const spawns = raw.layers.filter((l) => l.type === 'objectgroup').flatMap((l) => l.objects ?? []).map((o) => o.properties?.find((p) => p.name === 'spawn_id')?.value);
    expect(spawns).toContain(B_MONDAY_SPAWN);
    expect(raw.properties?.find((p) => p.name === 'time_of_day_ch2')?.value).toBe('noon');
  });

  it('读档保底：存档在车库、已有工作证但没跳周一 → 进格雷家直接跳；跳过之后（变量在存档里）不再跳', async () => {
    const t = harness([...CALLED, 'flag_ch2_has_badge']);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.loads).toEqual([['map_main_street', B_MONDAY_SPAWN, 'layer_real']]);
    // 存档 → 读回：变量带着
    const saved = JSON.parse(JSON.stringify(t.st.serialize()));
    expect(saved.vars[B_MONDAY_VAR]).toBe(1);
    const u = harness([...CALLED, 'flag_ch2_has_badge']);
    u.st.setVar(B_MONDAY_VAR, 1);
    u.d.onMapLoaded('map_gray_house');
    await u.flush();
    expect(u.loads).toEqual([]);
  });

  it('A 线格雷家（白天、警局给过工作证）不跳', async () => {
    const t = harness(['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch2_has_badge', 'flag_ch2_bridge_lead']);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.loads).toEqual([]);
  });
});

// ─────────────────────────── 潜入禁切人 ───────────────────────────
describe('潜入格雷家：菲利克斯独自潜入期间不能切到路口等着的人', () => {
  it('潜入中切别人 → 原因（toast 用）；切菲利克斯自己不挡', () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    expect(t.d.switchBlock('char_theo')).toBe(SNEAK_SWITCH_BLOCK);
    expect(t.d.switchBlock('char_june')).toBe(SNEAK_SWITCH_BLOCK);
    expect(t.d.switchBlock('char_felix')).toBeNull();
  });

  it('出了格雷家、跳到周一之后、打电话之前（白天）、A 线：都不挡', async () => {
    const t = harness(CALLED, { active: 'char_felix' });
    t.s.world.id = 'map_main_street';
    expect(t.d.switchBlock('char_theo')).toBeNull();
    const u = harness([...CALLED, 'flag_ch2_has_badge'], { active: 'char_felix' });
    u.st.setVar(B_MONDAY_VAR, 1);
    expect(u.d.switchBlock('char_theo')).toBeNull();
    const day = harness([...SEG1_DONE, 'flag_ch2_sunday_b'], { active: 'char_felix' });
    expect(day.d.switchBlock('char_theo')).toBeNull();
    const a = harness(['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch2_dads_called'], { active: 'char_felix' });
    expect(a.d.switchBlock('char_theo')).toBeNull();
  });

  it('GameScene 的切人判定（键盘、头像点按都走 switchBlockReason → trySwitch 弹 toast）接了导演的限制', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const body = src.slice(src.indexOf('switchBlockReason(i: number)'), src.indexOf('private nearOpenGate'));
    expect(body).toContain('this.director.switchBlock(t.id)');
    const dsrc = (await import('../story/director.ts?raw')).default as string;
    expect(dsrc).toMatch(/switchBlock\(target: string\): string \| null \{ return this\.inCh2 && !this\.inCh3 \? this\.ch2\.switchBlock\(target\) : null; \}/);
  });
});

// ─────────────────────────── R-3 ───────────────────────────
describe('R-3 合唱叫名字期间对讲机来电不发声波', () => {
  it('合唱进行中 radioLocked，唱完 / 应答后解锁', () => {
    const run = new CallZoneRun(parseCallZone('call_bridge', {}, { chorus_end_at: 34, response_strain: 40 }));
    expect(run.radioLocked).toBe(true);
    for (let i = 0; i < 20; i++) run.step(1);
    expect(run.radioLocked).toBe(true);
    for (let i = 0; i < 20; i++) run.step(1);
    expect(run.radioLocked).toBe(false);
  });

  it('GameScene.radio：暗面来电的声波要求 !ch2live.radioLocked', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const body = src.slice(src.indexOf('  radio(id: string, opts'), src.indexOf('  scriptedChase(ids'));
    expect(body).toMatch(/if \(a\.layer === 'layer_dark' && !this\.ch2live\.radioLocked\) this\.noise\.emit\(a\.x, a\.y, 'layer_dark'/);
  });
});

// ─────────────────────────── R-5 ───────────────────────────
const env = { isSafe: () => false, solid: () => false, nearestFree: (p: { x: number; y: number }) => p, findPath: () => [] } as never;
const inpAt = (p: { x: number; y: number }) => ({ beam: 'none', lamp_on_feet: false, player: p, speed_mul: 1 }) as never;

function bridge(opts: { spawns?: Record<string, { x: number; y: number }>; marlene?: { x: number; y: number }; chasing?: boolean } = {}) {
  const monsters = BRIDGE_CHASERS.map((id, i) => ({ id, brain: new AfterimageBrain(id, DATA.monsters.monster_afterimage, [{ x: 26 * T, y: 12 * T }, { x: 9 * T, y: 18 * T }, { x: 28 * T, y: 12 * T }][i], []) }));
  if (opts.chasing !== false) monsters.forEach((m) => m.brain.startScriptedChase(72));
  const members = [
    mkMember('char_theo', { layer: 'layer_dark', x: 23 * T, y: 16 * T }),
    mkMember('char_wren', { layer: 'layer_dark', x: 24 * T, y: 16 * T }),
    mkMember('char_marlene', { layer: 'layer_dark', x: opts.marlene?.x ?? 24 * T, y: opts.marlene?.y ?? 16 * T, mode: 'active' }),
    mkMember('char_felix', { layer: 'layer_real', x: 8 * T + 8, y: 9 * T + 8, mode: 'wait' }),
  ];
  const bell = { def: { id: 'noise_river_rail_bell', x: 11 * T + 8, y: 5 * T + 8 }, s: {} };
  return harness(['flag_ch2_start', 'flag_ch2_bridge_chase'], { map: 'map_river_bridge', members, active: 'char_marlene', monsters, spawns: opts.spawns, objs: { noise_river_rail_bell: bell } });
}

describe('R-5 第 5 段追逐 E1：1 号叠影脚本站位 + "R 推开"教学', () => {
  it('追逐开始（flag_ch2_bridge_chase）：1 号摆到 mk_chase_e1；地图没有这个标记时兜底 (15,12)', () => {
    const t = bridge({ spawns: { mk_chase_e1: { x: 15 * T, y: 12 * T } } });
    t.d.onFlag('flag_ch2_bridge_chase');
    const b1 = t.s.monsters[0].brain;
    expect([b1.x, b1.y]).toEqual([15 * T, 12 * T]);
    expect(b1.state).toBe('SCRIPTED_CHASE');
    const u = bridge();
    u.d.onFlag('flag_ch2_bridge_chase');
    expect([u.s.monsters[0].brain.x, u.s.monsters[0].brain.y]).toEqual([CHASE_E1_TILE.x * T + 8, CHASE_E1_TILE.y * T + 8]);
    // 2、3 号不动
    expect([u.s.monsters[1].brain.x, u.s.monsters[1].brain.y]).toEqual([9 * T, 18 * T]);
  });

  it('1 号靠近玛琳（4 格内）时提示一次"R 推开"，之后不再提示', () => {
    const t = bridge({ marlene: { x: 18 * T, y: 12 * T } });
    t.d.onFlag('flag_ch2_bridge_chase');
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === E1_HINT).length).toBe(1);
    expect(E1_HINT).toContain('R');
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === E1_HINT).length).toBe(1);
  });

  it('被抓回检查点：1 号重新摆回 E1、2 号的铃声引开清掉、菲利克斯的弹弓冷却清零（可再打一次铃）', () => {
    const t = bridge();
    t.d.onFlag('flag_ch2_bridge_chase');
    t.d.onNoiseHit('noise_river_rail_bell');
    expect(t.s.monsters[1].brain.scriptedLure).not.toBeNull();
    t.members.find((m) => m.id === 'char_felix')!.ability_cooldown = 5;
    t.s.monsters[0].brain.teleport({ x: 23 * T, y: 16 * T });
    (t.s.world.parsed.objects as unknown[]).push(...BRIDGE_CHASERS.map((id, i) => ({ id, type: 'monster', x: [26, 9, 28][i] * T, y: [12, 18, 12][i] * T, props: {} })));
    t.d.onCheckpointRestored('map_river_bridge');
    expect([t.s.monsters[0].brain.x, t.s.monsters[0].brain.y]).toEqual([CHASE_E1_TILE.x * T + 8, CHASE_E1_TILE.y * T + 8]);
    expect(t.s.monsters[1].brain.scriptedLure).toBeNull();
    expect([t.s.monsters[1].brain.x, t.s.monsters[1].brain.y]).toEqual([9 * T, 18 * T]);
    expect(t.members.find((m) => m.id === 'char_felix')!.ability_cooldown).toBe(0);
  });
});

describe('R-5 第 5 段追逐 E2：菲利克斯用对讲机打桥头的铃，引开 2 号', () => {
  it('地图：桥头的铃 radio_ok，在菲利克斯待命点 8 格内（对讲机菜单"叫菲利克斯：打桥头的铃"会出现）', () => {
    const raw = DATA.maps.map_river_bridge as { layers: { type: string; objects?: { x: number; y: number; properties?: { name: string; value: unknown }[] }[] }[] };
    const objs = raw.layers.filter((l) => l.type === 'objectgroup').flatMap((l) => l.objects ?? []).map((o) => ({ x: o.x, y: o.y, p: Object.fromEntries((o.properties ?? []).map((q) => [q.name, q.value])) }));
    const bell = objs.find((o) => o.p.id === 'noise_river_rail_bell')!;
    const felix = objs.find((o) => o.p.spawn_id === 'spawn_river_felix_real')!;
    expect(bell.p.radio_ok).toBe(true);
    expect(bell.p.radio_label).toBe('桥头的铃');
    expect(Math.hypot(bell.x - felix.x, bell.y - felix.y)).toBeLessThanOrEqual(8 * T);
    expect([Math.floor(bell.x / T), Math.floor(bell.y / T)]).toEqual([BRIDGE_BELL_TILE.x, BRIDGE_BELL_TILE.y]);
  });

  it('追逐中打铃：2 号转去铃下 BELL_LURE_S 秒（不追玩家），到时再接着追', () => {
    const t = bridge({ spawns: { device_bridge_bell: { x: 11 * T + 8, y: 5 * T + 8 } } });
    t.d.onFlag('flag_ch2_bridge_chase');
    const b2 = t.s.monsters[1].brain;
    b2.teleport({ x: 11 * T + 8, y: 9 * T + 8 }); // 守在信号灯前
    t.d.onNoiseHit('noise_river_rail_bell');
    expect(t.toasts.some((x) => x.includes('铃声'))).toBe(true);
    const player = { x: 14 * T, y: 12 * T };
    for (let i = 0; i < 30; i++) b2.update(0.1, inpAt(player), env);
    // 3 秒后在铃附近，而不是贴着玩家
    expect(Math.hypot(b2.x - (11 * T + 8), b2.y - (5 * T + 8))).toBeLessThan(T);
    expect(b2.state).toBe('SCRIPTED_CHASE');
    for (let i = 0; i < (BELL_LURE_S - 3) * 10 + 2; i++) b2.update(0.1, inpAt(player), env);
    expect(b2.scriptedLure).toBeNull();
    const d0 = Math.hypot(b2.x - player.x, b2.y - player.y);
    for (let i = 0; i < 10; i++) b2.update(0.1, inpAt(player), env);
    expect(Math.hypot(b2.x - player.x, b2.y - player.y)).toBeLessThan(d0);
  });

  it('不在追逐里（巡逻、或已经过桥）打铃，不走这条（普通声音照常由声波处理）', () => {
    const t = bridge({ chasing: false });
    t.d.onNoiseHit('noise_river_rail_bell');
    expect(t.s.monsters[1].brain.scriptedLure).toBeNull();
    const u = bridge();
    u.st.setFlag('flag_ch2_bridge_revealed');
    u.d.onNoiseHit('noise_river_rail_bell');
    expect(u.s.monsters[1].brain.scriptedLure).toBeNull();
    const v = bridge();
    v.d.onNoiseHit('noise_something_else');
    expect(v.s.monsters[1].brain.scriptedLure).toBeNull();
  });

  it('Q-15：追逐一开始（玛琳还在起点、2 号还在西岸）就提示一次"叫菲利克斯打铃"', () => {
    const t = bridge({ marlene: { x: 24 * T, y: 16 * T } });
    t.s.monsters[1].brain.teleport({ x: 9 * T, y: 18 * T });
    t.d.update('map_river_bridge');
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === E2_HINT).length).toBe(1);
  });

  it('Q-15：打铃前 2 号守在信号灯前不上桥；玛琳走近 4 格才扑上来', () => {
    const t = bridge();
    t.d.onFlag('flag_ch2_bridge_chase');
    const b2 = t.s.monsters[1].brain, m = t.members.find((x) => x.id === 'char_marlene')!;
    t.d.update('map_river_bridge');
    for (let i = 0; i < 60; i++) { b2.update(0.1, inpAt({ x: m.x, y: m.y }), env); t.d.update('map_river_bridge'); }
    const post = { x: LAMP_GUARD_TILE.x * T + 8, y: LAMP_GUARD_TILE.y * T + 8 };
    expect(Math.hypot(b2.x - post.x, b2.y - post.y)).toBeLessThan(T);
    expect(b2.scriptedLure).not.toBeNull();
    m.x = post.x + LAMP_GUARD_WAKE_PX - 8; m.y = post.y;
    t.d.update('map_river_bridge');
    expect(b2.scriptedLure).toBeNull();
    const d0 = Math.hypot(b2.x - m.x, b2.y - m.y);
    for (let i = 0; i < 5; i++) { b2.update(0.1, inpAt({ x: m.x, y: m.y }), env); t.d.update('map_river_bridge'); }
    expect(Math.hypot(b2.x - m.x, b2.y - m.y)).toBeLessThan(d0);
  });

  it('Q-15：守着灯的时候打铃 → 去铃下，BELL_LURE_S 秒后接着追，不再回去守灯；没石子时兜底给一颗', () => {
    const t = bridge({ spawns: { device_bridge_bell: { x: 11 * T + 8, y: 5 * T + 8 } } });
    expect(t.st.itemCount('item_pebble')).toBe(0);
    t.d.onFlag('flag_ch2_bridge_chase');
    expect(t.st.itemCount('item_pebble')).toBe(1);
    t.d.update('map_river_bridge');
    const b2 = t.s.monsters[1].brain;
    t.d.onNoiseHit('noise_river_rail_bell');
    expect(b2.scriptedLure!.t).toBe(BELL_LURE_S);
    for (let i = 0; i < BELL_LURE_S * 10 + 2; i++) { b2.update(0.1, inpAt({ x: 24 * T, y: 16 * T }), env); t.d.update('map_river_bridge'); }
    expect(b2.scriptedLure).toBeNull();
  });

  it('Q-15：第一趟追逐三只也从出生点起追（3 号不会停在梯口），1 号照旧摆到 E1', () => {
    const t = bridge();
    (t.s.world.parsed.objects as unknown[]).push(...BRIDGE_CHASERS.map((id, i) => ({ id, type: 'monster', x: [26, 9, 28][i] * T, y: [12, 18, 12][i] * T, props: {} })));
    t.s.monsters[2].brain.teleport({ x: 18 * T, y: 12 * T });
    t.d.onFlag('flag_ch2_bridge_chase');
    expect([t.s.monsters[2].brain.x, t.s.monsters[2].brain.y]).toEqual([28 * T, 12 * T]);
    expect([t.s.monsters[0].brain.x, t.s.monsters[0].brain.y]).toEqual([CHASE_E1_TILE.x * T + 8, CHASE_E1_TILE.y * T + 8]);
  });

  it('GameScene：弹弓 / 对讲机指令命中 noise_target 后通知导演', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const body = src.slice(src.indexOf('private pebbleHit('), src.indexOf('// ── 剧本 effect 宿主'));
    expect(body).toContain('this.director.onNoiseHit(hit.def.id)');
  });
});

// ─────────────────────────── R-8 ───────────────────────────
describe('R-8 跳段预设补齐', () => {
  it('第一章尾声（及之后的第 6 段预设）有 deduce_fourth_gray_spot，输入线索也都在', () => {
    for (const key of ['epilogue', 'seg6', 'seg6d', 'seg6o']) {
      const p = PRESETS[key] as { deductions?: string[]; clues?: string[]; flags: string[] };
      expect(p.deductions).toContain('deduce_fourth_gray_spot');
      expect(p.flags).toContain('flag_knows_soda_spot');
      for (const c of DATA.deductions.deduce_fourth_gray_spot.inputs) expect(p.clues).toContain(c);
    }
  });

  it('第二章第 3 段以后：A 线有警局给的工作证（flag + 道具）', () => {
    for (const key of ['ch2_seg3', 'ch2_seg4', 'ch2_seg5', 'ch2_seg6', 'ch2_seg8']) {
      const f = routeFlags(CH2_PRESETS[key].flags, 'A');
      expect(f).toContain('flag_ch2_has_badge');
      expect(f).toContain('flag_ch2_sheriff_met');
    }
    expect(ROUTE_SEG2_DONE.A.items).toContain('item_daniel_badge');
  });

  it('B 线：去掉 A 线专属（警长、露丝），换成 B 线（周日计划 B、街口、电话、车库工作证、已到周一）', () => {
    const f = routeFlags(CH2_PRESETS.ch2_seg7b.flags, 'B');
    for (const x of ['flag_ch2_sunday_a', 'flag_ch2_sheriff_met', 'flag_ch2_ruth_met']) expect(f).not.toContain(x);
    for (const x of ['flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked', 'flag_ch2_dads_called', 'flag_ch2_has_badge', 'flag_ch2_bridge_lead']) expect(f).toContain(x);
    expect(ROUTE_SEG2_DONE.B.items).toEqual(expect.arrayContaining(['item_daniel_badge', 'item_transformer']));
    expect(ROUTE_SEG2_DONE.B.vars).toContain(B_MONDAY_VAR);
    // B 线这些 flag 都是对白真会设的（不是编的）
    const setsAnywhere = new Set(Object.values(DATA.dialogues).flatMap((d) => Object.values((d as DialogueDef).nodes ?? {}).flatMap((n) => [...(n.set_flags ?? []), ...(n.choices ?? []).flatMap((c) => c.set_flags ?? [])])));
    for (const x of ROUTE_SEG2_DONE.B.flags) if (x !== 'flag_sheriff_check_pass') expect(setsAnywhere.has(x)).toBe(true);
  });

  it('第 2 段之前的预设（没有桥的线索）不动', () => {
    expect(routeFlags(CH2_PRESETS.ch2_seg2b.flags, 'B')).toBe(CH2_PRESETS.ch2_seg2b.flags);
    expect(routeFlags(CH2_PRESETS.ch2_seg1.flags, 'A')).toBe(CH2_PRESETS.ch2_seg1.flags);
  });
});

// ─────────────────────────── R-10 ───────────────────────────
describe('R-10 第 8 段放大机第一次大型干扰没烧完 → 提示先休息', () => {
  const had = DATA.dialogues[ENLARGER_REST_DLG];
  afterEach(() => { if (had) DATA.dialogues[ENLARGER_REST_DLG] = had; else delete DATA.dialogues[ENLARGER_REST_DLG]; });

  it('对白存在：播 dlg_ch2_enlarger_need_rest，只播一次', async () => {
    DATA.dialogues[ENLARGER_REST_DLG] = { start: 'n1', nodes: { n1: { speaker: 'char_wren', text: '……还差一点。', next: null } } } as never;
    const t = harness(['flag_ch2_start', 'flag_ch2_follower_seen'], { map: 'map_photo_darkroom' });
    t.d.onEnlargerFizzled();
    await t.flush();
    t.d.onEnlargerFizzled();
    await t.flush();
    expect(t.played).toEqual([ENLARGER_REST_DLG]);
  });

  it('对白不存在：退回 toast，也记 seen_（目标步骤往下走）', async () => {
    delete DATA.dialogues[ENLARGER_REST_DLG];
    const t = harness(['flag_ch2_start', 'flag_ch2_follower_seen'], { map: 'map_photo_darkroom' });
    t.d.onEnlargerFizzled();
    await t.flush();
    expect(t.toasts).toEqual([ENLARGER_REST_TOAST]);
    expect(ENLARGER_REST_TOAST).toBe('还差一点……先去长椅上歇一会儿再来。');
    expect(t.st.getVar(`seen_${ENLARGER_REST_DLG}`)).toBe(1);
  });

  it('底片已经烧掉：不提示', async () => {
    const t = harness(['flag_ch2_start', 'flag_negative_burned'], { map: 'map_photo_darkroom' });
    t.d.onEnlargerFizzled();
    await t.flush();
    expect(t.played).toEqual([]);
    expect(t.toasts).toEqual([]);
  });

  it('GameScene：过曝结束（idle）、没烧完时通知导演', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default as string;
    const body = src.slice(src.indexOf('private updateEnlargers('), src.indexOf('private useEnlarger('));
    expect(body).toMatch(/r === 'idle'\) \{[\s\S]*this\.director\.onEnlargerFizzled\(\)/);
  });
});

// ─────────────────────────── R-6 ───────────────────────────
describe('R-6 莉迪亚"激活工作证"：有证原版、没证无证版', () => {
  const has = (...f: string[]) => (x: string) => f.includes(x);
  it('选哪段', () => {
    const all = () => true;
    expect(lydiaBadgeDialogue(has('flag_ch2_has_badge'), all)).toBe('dlg_ch2_lydia_badge');
    expect(lydiaBadgeDialogue(has(), all)).toBe('dlg_ch2_lydia_badge_nobadge');
    // 无证版还没写：保持原行为
    expect(lydiaBadgeDialogue(has(), (id) => id !== 'dlg_ch2_lydia_badge_nobadge')).toBe('dlg_ch2_lydia_badge');
    expect(lydiaBadgeDialogue(has(), () => false)).toBeNull();
  });

  it('松林边缘触发区：没有工作证、无证版存在 → 播无证版（不再播"重新激活丹尼尔的卡"）', async () => {
    const had = DATA.dialogues.dlg_ch2_lydia_badge_nobadge;
    DATA.dialogues.dlg_ch2_lydia_badge_nobadge = { start: 'n1', nodes: { n1: { speaker: 'narrator', text: '……', set_flags: ['flag_ch2_lydia_ally'], next: null } } } as never;
    try {
      const t = harness(['flag_ch2_start', 'flag_negative_burned'], { map: 'map_forest_edge' });
      t.d.onTrigger('trg_forest_lydia_talk');
      await t.flush();
      expect(t.played).toContain('dlg_ch2_lydia_badge_nobadge');
      expect(t.played).not.toContain('dlg_ch2_lydia_badge');
      expect(t.st.hasFlag('flag_ch2_lydia_ally')).toBe(true);
      const u = harness(['flag_ch2_start', 'flag_negative_burned', 'flag_ch2_has_badge'], { map: 'map_forest_edge' });
      u.d.onTrigger('trg_forest_lydia_talk');
      await u.flush();
      expect(u.played).toContain('dlg_ch2_lydia_badge');
      expect(u.played).not.toContain('dlg_ch2_lydia_badge_nobadge');
    } finally {
      if (had) DATA.dialogues.dlg_ch2_lydia_badge_nobadge = had; else delete DATA.dialogues.dlg_ch2_lydia_badge_nobadge;
    }
  });
});
