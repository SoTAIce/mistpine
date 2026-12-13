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
  it('打完电话进格雷家：切到菲利克斯，其他人在路口（入口）等', () => {
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    expect(t.forced).toEqual(['char_felix']);
    expect(t.placed).toEqual([['char_theo', 'spawn_from_main_street'], ['char_june', 'spawn_from_main_street']]);
    expect(t.members.filter((m) => m.id !== 'char_felix' && !m.map).every((m) => (m as { mode?: string }).mode === 'wait')).toBe(true);
    expect(t.subs.length).toBe(1);
    // 被抓送回后再进（重进地图）不重复弹字幕
    t.d.onMapLoaded('map_gray_house');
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

