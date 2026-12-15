// 云端针对性测试 2026-12-12（分支 claude/cloud-playtest-2026-12-12）发现的问题的回归单测。
// 报告：docs/handover/cloud_playtest_2026-12-12/README.md
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { activeObjective } from '../game/guide_runtime';
import { Ch2Director, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';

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
  const forced: string[] = [];
  const subs: string[] = [];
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
    hud: { toast: () => {}, subtitle: (t: string) => subs.push(t) },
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
    placeMember: (id: string, at: string, mode?: string) => { placed.push([id, at]); const m = members.find((x) => x.id === id); if (m && mode) (m as FakeMember & { mode?: string }).mode = mode; },
    canStartDialogue: (id: string) => !!DATA.dialogues[id] && DialogueRunner.canStart(DATA.dialogues[id], st),
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive: (id: string) => { forced.push(id); s.active = { id, layer: 'layer_real' }; },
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
  return { st, d, s, played, setObj, removed, placed, flush, cur, objs, forced, subs, members };
}


const SEG1_DONE = ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined'];
const CALLED = [...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked', 'flag_ch2_bridge_lead', 'flag_ch2_dads_called'];

describe('P-1 B 线格雷家车库：菲利克斯一个人潜进去', () => {
  it('打完电话进格雷家：切到菲利克斯，其他人在路口（入口）等', async () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    expect(t.forced).toEqual(['char_felix']);
    expect(t.placed).toEqual([['char_theo', 'spawn_from_main_street'], ['char_june', 'spawn_from_main_street']]);
    expect(t.members.filter((m) => m.id !== 'char_felix' && !m.map).every((m) => (m as { mode?: string }).mode === 'wait')).toBe(true);
    // 字幕排在琼交钥匙（dlg_ch2_gray_key_handoff）之后，过场里弹
    await t.flush();
    expect(t.subs.length).toBe(1);
    // 被抓送回后再进（重进地图）不重复弹字幕
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.subs.length).toBe(1);
  });

  it('暗房里的雷恩（跨图）不动；打电话之前、拿到工作证之后、A 线都不切人', () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    expect(t.placed.map((p) => p[0])).not.toContain('char_wren');
    for (const flags of [[...SEG1_DONE, 'flag_ch2_sunday_b'], [...CALLED, 'flag_ch2_has_badge'], ['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch2_bridge_lead', 'flag_ch2_dads_called']]) {
      const u = harness(flags);
      u.d.onMapLoaded('map_gray_house');
      expect(u.forced).toEqual([]);
    }
  });

  it('被巡夜邻居发现：送回的是菲利克斯（当前角色），旁白点名菲利克斯对得上', async () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    t.d.onSpotted({ reset: () => {} } as never);
    await t.flush();
    expect(t.s.active.id).toBe('char_felix');
    expect(t.played).toContain('dlg_ch2_gray_watcher_caught');
  });
});

describe('P-2 会走动的 NPC 按当前位置算互动距离', () => {
  it('奥蒂斯让开 32 px 后：站在他身边能对话，站在他原来的位置（门口）不能', async () => {
    const { interactDist } = await import('../game/obj_pos');
    const { px, TILE, HALF_TILE } = await import('../core/units');
    const reach = px(14);
    const c = (t: number) => t * TILE + HALF_TILE;
    const otis = { def: { x: c(26), y: c(29) }, pos: { x: c(26) - px(32), y: c(29) } } as never;
    const up = px(12);
    // 他身边（新位置正下方一格，面朝上）
    expect(interactDist(otis, c(24), c(30), c(24), c(30) - up)).toBeLessThanOrEqual(reach);
    // 他原来的位置（门口空地）
    expect(interactDist(otis, c(26), c(30), c(26), c(30) - up)).toBeGreaterThan(reach);
    // 没有 pos 的对象照旧按地图坐标
    const box = { def: { x: 100, y: 100 } } as never;
    expect(interactDist(box, 100, 110, 100, 100)).toBe(0);
  });
});


describe('P-3 读档恢复当前角色（标题读档时队伍里还没有玛琳 / 雷恩）', () => {
  it('savedActive：按存档队伍里 mode=active 的人，其次 active_char', async () => {
    const { savedActive } = await import('../core/save');
    const party = [
      { id: 'char_theo', mode: 'follow' }, { id: 'char_june', mode: 'follow' }, { id: 'char_felix', mode: 'wait' },
      { id: 'char_wren', mode: 'follow' }, { id: 'char_marlene', mode: 'active' },
    ] as never[];
    expect(savedActive(party, 'char_marlene')).toBe('char_marlene');
    expect(savedActive(party, 'char_theo')).toBe('char_marlene'); // 队伍记录为准
    const noMode = (party as { id: string; mode: string }[]).map((m) => ({ ...m, mode: 'follow' })) as never[];
    expect(savedActive(noMode, 'char_wren')).toBe('char_wren');
    expect(savedActive(noMode, 'char_ezra', 'char_theo')).toBe('char_theo');
  });

  it('GameScene：applySave 把存档的当前角色交给 loadMap，换队伍时用它；多出来的 active 改回跟随', async () => {
    const src = (await import('../scenes/GameScene.ts?raw')).default;
    const apply = src.slice(src.indexOf('  applySave(s: SaveData): void {'), src.indexOf('  canManualSave()'));
    expect(apply).toMatch(/this\.loadActive = savedActive\(s\.party, s\.active_char\);\s*\n\s*this\.loadMap\(s\.map/);
    expect(src).toMatch(/this\.setRoster\(party\.map\(\(s\) => s\.id\), this\.loadActive \?\? savedActive\(party, undefined\)\)/);
    expect(src).toMatch(/if \(i !== this\.activeIdx && \(m\.mode as string\) === 'active'\) m\.mode = 'follow'/);
  });

  it('setRoster 选当前角色：新队伍里有存档的当前角色就用它（不是旧队伍里的 0 号）', async () => {
    // setRoster 的选择规则：want = activeId ?? 旧当前角色；activeIdx = 新队伍里 want 的位置（找不到为 0）
    const ids = ['char_theo', 'char_june', 'char_felix', 'char_wren', 'char_marlene'];
    const pick = (want: string | undefined) => Math.max(0, ids.indexOf(want ?? ''));
    const { savedActive } = await import('../core/save');
    expect(pick(savedActive(ids.map((id) => ({ id, mode: id === 'char_marlene' ? 'active' : 'follow' })) as never[], undefined))).toBe(4);
    expect(pick(undefined)).toBe(0); // 以前：标题界面的旧队伍里没有玛琳 → 0 号西奥
  });
});

describe('P-4 第 5 段追逐被抓回 cp_bridge_chase：三只小叠影回出生点再追，不在重生点旁边秒抓', () => {
  it('叠影快照在重生点 2 格外、状态 CHASE → 读回后回到地图出生点、PATROL，1.2 s 后重新追', async () => {
    const { AfterimageBrain } = await import('../systems/afterimage');
    const { BRIDGE_CHASERS } = await import('../story/ch2_director');
    const mapObjs = (DATA.maps.map_river_bridge as { layers: { type: string; objects?: { x: number; y: number; properties?: { name: string; value: unknown }[] }[] }[] }).layers
      .filter((l) => l.type === 'objectgroup').flatMap((l) => l.objects ?? [])
      .map((o) => ({ id: String(o.properties?.find((p) => p.name === 'id')?.value ?? ''), type: 'monster', x: o.x, y: o.y, props: {} }))
      .filter((o) => BRIDGE_CHASERS.includes(o.id));
    expect(mapObjs.length).toBe(3);
    const def = DATA.monsters.monster_afterimage;
    const respawn = { x: 22 * 16 + 8, y: 16 * 16 + 8 };
    const monsters = mapObjs.map((o) => ({ id: o.id, brain: new AfterimageBrain(o.id, def, { x: respawn.x - 32, y: respawn.y }, [], 'CHASE' as never) }));
    const timers: (() => void)[] = [];
    const chases: string[][] = [];
    const flags = new Set(['flag_ch2_start', 'flag_ch2_bridge_chase']);
    const mk = (id: string) => ({ id, map: null, layer: 'layer_dark', x: respawn.x, y: respawn.y, hidden: false, mode: 'follow' });
    const members = ['char_theo', 'char_wren', 'char_marlene'].map(mk);
    const s = {
      active: members[2], members, monsters,
      world: { id: 'map_river_bridge', parsed: { objects: mapObjs, triggers: [] }, obj: () => undefined },
      state: { hasFlag: (f: string) => flags.has(f) },
      hud: { toast: () => {} },
      time: { delayedCall: (_ms: number, fn: () => void) => timers.push(fn) },
      scriptedChase: (ids: string[]) => chases.push(ids),
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive: () => {},
    };
    const ctx: Ch2DirectorCtx = { s: s as unknown as GameScene, once: () => true, cut: (fn) => { void fn(); }, dlg: async () => true, later: (fn) => { void fn(); } };
    new Ch2Director(ctx).onCheckpointRestored('map_river_bridge');
    for (const m of monsters) {
      const o = mapObjs.find((x) => x.id === m.id)!;
      // 1 号按 R-5（2026-12-14）重来时摆回桥面中段 E1 (15,12)，其余回出生点
      expect([m.brain.x, m.brain.y]).toEqual(m.id === 'afterimage_bridge_1' ? [15 * 16 + 8, 12 * 16 + 8] : [o.x, o.y]);
      expect(m.brain.state).toBe('PATROL');
      // 出生点离重生点至少 4 格（以前 2 格、CHASE，1.5 s 内必被抓）
      expect(Math.hypot(m.brain.x - respawn.x, m.brain.y - respawn.y)).toBeGreaterThanOrEqual(4 * 16);
    }
    expect(chases).toEqual([]);
    timers.forEach((fn) => fn());
    expect(chases).toEqual([BRIDGE_CHASERS]);
  });
});

describe('P-5 第 5 段终点：玛琳进信号灯区 → 雷恩推到灯前、追击叠影定住 6 s', () => {
  async function chase(marlenePos: { x: number; y: number }) {
    const { AfterimageBrain } = await import('../systems/afterimage');
    const { BRIDGE_CHASERS, SIGNAL_FREEZE_S } = await import('../story/ch2_director');
    const flags = new Set(['flag_ch2_start', 'flag_ch2_bridge_chase']);
    const mk = (id: string, x: number, y: number, mode: string) => ({ id, map: null, layer: 'layer_dark', x, y, hidden: false, mode });
    const wren = mk('char_wren', 17 * 16, 12 * 16, 'follow');
    const marlene = mk('char_marlene', marlenePos.x, marlenePos.y, 'active');
    const members = [mk('char_theo', 18 * 16, 12 * 16, 'follow'), wren, marlene];
    const monsters = BRIDGE_CHASERS.map((id) => { const b = new AfterimageBrain(id, DATA.monsters.monster_afterimage, { x: 20 * 16, y: 12 * 16 }, []); b.startScriptedChase(64); return { id, brain: b }; });
    const placed: [string, { x: number; y: number }][] = [];
    const gate = { def: { id: 'gate_river_signal', x: 12 * 16 + 8, y: 9 * 16 + 8 }, s: { state: 'broken' } };
    const s = {
      active: marlene as typeof marlene, members, monsters,
      world: { id: 'map_river_bridge', obj: (id: string) => (id === 'gate_river_signal' ? gate : undefined), parsed: { objects: [], triggers: [{ id: 'trg_bridge_signal_zone', left: 10 * 16, top: 8 * 16, w: 5 * 16, h: 4 * 16 }] } },
      state: { hasFlag: (f: string) => flags.has(f) },
      hud: { toast: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      placeMember: (id: string, p: { x: number; y: number }) => { placed.push([id, p]); const m = members.find((x) => x.id === id)!; m.x = p.x; m.y = p.y; },
      forceActive(id: string) { const n = members.find((m) => m.id === id)!; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
    };
    const ctx: Ch2DirectorCtx = { s: s as unknown as GameScene, once: () => true, cut: (fn) => { void fn(); }, dlg: async () => true, later: (fn) => { void fn(); } };
    const d = new Ch2Director(ctx);
    d.update('map_river_bridge');
    return { s, wren, marlene, monsters, placed, SIGNAL_FREEZE_S };
  }

  it('进区（离灯 3 格外的区边 (13,11)）：切雷恩，雷恩在玛琳的位置，三只叠影 STUNNED', async () => {
    const t = await chase({ x: 14 * 16 + 4, y: 11 * 16 + 8 });
    expect(t.s.active.id).toBe('char_wren');
    expect(t.placed).toEqual([['char_wren', { x: 14 * 16 + 4, y: 11 * 16 + 8 }]]);
    expect(t.monsters.every((m) => m.brain.state === 'STUNNED')).toBe(true);
    // 定住 6 s：5.9 s 时还定着，过了之后继续剧本追逐
    const env = { isSafe: () => false, solid: () => false, nearestFree: (p: { x: number; y: number }) => p, findPath: () => [] } as never;
    const inp = { beam: 'none', lamp_on_feet: false, player: { x: t.wren.x, y: t.wren.y }, speed_mul: 1 } as never;
    for (let i = 0; i < 59; i++) t.monsters.forEach((m) => m.brain.update(0.1, inp, env));
    expect(t.monsters.every((m) => m.brain.state === 'STUNNED')).toBe(true);
    for (let i = 0; i < 3; i++) t.monsters.forEach((m) => m.brain.update(0.1, inp, env));
    expect(t.monsters.every((m) => m.brain.state === 'SCRIPTED_CHASE')).toBe(true);
  });

  it('还在桥面上（区外、离灯远）不交接', async () => {
    const t = await chase({ x: 18 * 16, y: 12 * 16 });
    expect(t.s.active.id).toBe('char_marlene');
    expect(t.monsters.every((m) => m.brain.state === 'SCRIPTED_CHASE')).toBe(true);
  });
});
