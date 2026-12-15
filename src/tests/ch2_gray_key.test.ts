// 第二章 B 线格雷家夜间潜入：前门 / 后门锁着，琼交给菲利克斯备用钥匙（item_gray_spare_key）才能开。
// 设计：docs/levels/ch2_levels.md §5.6；报告 docs/handover/ch2_bline/README.md §5 第 7 条。
import { afterEach, describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { saveToState, stateToSave, type SaveData } from '../core/save';
import { objectPresent } from '../game/ch2/objects';
import {
  B_MONDAY_VAR, Ch2Director, FELIX_SNEAK_SUBTITLE, GRAY_KEY, GRAY_KEY_TOAST, GRAY_NIGHT_DOORS, type Ch2DirectorCtx,
} from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';
import type { DialogueDef } from '../types/data';

/** 剧情会话写的交钥匙对白（ID 固定） */
const GRAY_KEY_DLG = 'dlg_ch2_gray_key_handoff';
const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

function runDialogue(st: GameState, id: string): boolean {
  const def = DATA.dialogues[id];
  if (!def || !DialogueRunner.canStart(def, st)) return false;
  const r = new DialogueRunner(id, def, st);
  for (let i = 0; i < 200; i++) {
    const v = r.view();
    if (v.kind === 'end') break;
    if (v.kind === 'line') r.advance();
    else if (v.kind === 'choices') r.choose(0);
    else r.resolveCheck('success');
  }
  st.setVar(`seen_${id}`, 1);
  return true;
}

interface FM { id: string; map: string | null; layer: string; x: number; y: number; hidden: boolean; mode: string }
const mkMember = (id: string, over: Partial<FM> = {}): FM => ({ id, map: null, layer: 'layer_real', x: 0, y: 0, hidden: false, mode: 'follow', ...over });

function harness(flags: string[], st = newState()) {
  for (const f of flags) st.setFlag(f);
  const log: string[] = [];
  const laters: (() => Promise<void>)[] = [];
  const members = [mkMember('char_theo'), mkMember('char_june'), mkMember('char_felix'), mkMember('char_wren', { map: 'map_photo_darkroom' })];
  const objs: Record<string, { def: { id: string }; s: Record<string, unknown> }> = {
    pickup_daniel_badge_garage: { def: { id: 'pickup_daniel_badge_garage' }, s: { taken: false } },
    door_gray_front_night: { def: { id: 'door_gray_front_night' }, s: { open: false } },
    door_gray_back_night: { def: { id: 'door_gray_back_night' }, s: { open: false } },
  };
  const world = {
    id: 'map_gray_house',
    setObj: (id: string, p: Record<string, unknown>) => { const o = objs[id]; if (o) Object.assign(o.s, p); },
    removeObject: () => {},
    spawn: () => null,
    parsed: { triggers: [], objects: [] },
    obj: (id: string) => objs[id],
  };
  const s = {
    state: st, members, world, viewLayer: 'layer_real',
    active: members[0],
    monsters: [], watchers: [], todOverride: null,
    hud: { toast: (t: string) => log.push(`toast:${t}`), subtitle: (t: string) => log.push(`sub:${t}`), card: () => {} },
    cameras: { main: { fadeOut: () => {}, fadeIn: () => {} } },
    waitSec: async () => {},
    loadMap: (map: string) => { world.id = map; for (const m of members) if (!m.map && m.mode === 'wait') m.mode = 'follow'; },
    setCheckpoint: () => {},
    placeMember: (id: string, _at: unknown, mode?: string) => { const m = members.find((x) => x.id === id); if (m && mode) m.mode = mode; },
    canStartDialogue: (id: string) => !!DATA.dialogues[id] && DialogueRunner.canStart(DATA.dialogues[id], st),
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive(id: string) { const n = members.find((m) => m.id === id)!; if (n === this.active) return; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
    relocateMember: () => {}, setMember: () => {},
    time: { delayedCall: () => {} },
  };
  const ctx: Ch2DirectorCtx = {
    s: s as unknown as GameScene,
    once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)),
    cut: (fn) => { laters.push(fn); },
    dlg: async (...ids) => { for (const id of ids) if (runDialogue(st, id)) { log.push(`dlg:${id}`); return true; } return false; },
    later: (fn) => { laters.push(fn); },
  };
  const d = new Ch2Director(ctx);
  st.events.on('flag', (e) => { if (e.value) d.onFlag(e.id); });
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  return { st, d, s, log, flush, objs, members };
}

const SEG1_DONE = ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_wren_terms', 'flag_ch2_darkroom_rest_taught', 'flag_wren_joined'];
const BEFORE_CALL = [...SEG1_DONE, 'flag_ch2_sunday_b', 'flag_ch2_sheriff_cold', 'flag_ch2_june_theo_talked'];
const CALLED = [...BEFORE_CALL, 'flag_ch2_bridge_lead', 'flag_ch2_dads_called'];

/** 地图 JSON 里按 id 找对象：类型 + 属性 */
function mapObj(id: string): { type: string; props: Record<string, unknown> } | null {
  const raw = DATA.maps.map_gray_house as { layers: { objects?: { type: string; properties?: { name: string; value: unknown }[] }[] }[] };
  for (const l of raw.layers) for (const o of l.objects ?? []) {
    const props = Object.fromEntries((o.properties ?? []).map((p) => [p.name, p.value]));
    if (props.id === id) return { type: o.type, props };
  }
  return null;
}
const present = (id: string, flags: string[]) => { const o = mapObj(id)!; return objectPresent(o.type, o.props, (f) => flags.includes(f)); };

describe('格雷家地图：普通门 ↔ 夜间锁门', () => {
  it('四个门对象都在，夜间锁门是 door_locked + event_open，同格', () => {
    for (const [plain, night] of [['door_gray_front', 'door_gray_front_night'], ['door_gray_back', 'door_gray_back_night']]) {
      expect(mapObj(plain)!.type).toBe('door');
      const n = mapObj(night)!;
      expect(n.type).toBe('door_locked');
      expect(n.props.event_open).toBe(true);
      expect(n.props.requires_flag).toBe('flag_ch2_dads_called');
    }
    expect(mapObj('door_gray_front_night')!.props.text).toBe('前门锁着。正门对着街，开锁太显眼。');
    expect(mapObj('door_gray_back_night')!.props.text).toBe('后门锁着。');
    expect(Object.keys(GRAY_NIGHT_DOORS).sort()).toEqual(['door_gray_back_night', 'door_gray_front_night']);
  });

  it('第一章、A 线、B 线打电话前：普通门；B 线打完电话：锁门', () => {
    const cases: [string, string[], boolean][] = [
      ['第一章', [], false],
      ['第一章选保守秘密之后', ['flag_ch1_keep_secret'], false],
      ['A 线', ['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch2_has_badge', 'flag_ch2_bridge_lead'], false],
      ['B 线打电话前', BEFORE_CALL, false],
      ['B 线打完电话', CALLED, true],
    ];
    for (const [name, flags, locked] of cases) {
      expect([name, present('door_gray_front', flags), present('door_gray_back', flags)]).toEqual([name, !locked, !locked]);
      expect([name, present('door_gray_front_night', flags), present('door_gray_back_night', flags)]).toEqual([name, locked, locked]);
    }
  });

  it('物品注册了', () => {
    expect(DATA.items[GRAY_KEY]?.name).toBe('露丝家的备用钥匙');
    expect(DATA.items[GRAY_KEY]?.category).toBe('key');
  });
});

describe('切到菲利克斯独自潜入：琼交钥匙 → 菲利克斯字幕', () => {
  const saved = DATA.dialogues[GRAY_KEY_DLG];
  afterEach(() => { if (saved) DATA.dialogues[GRAY_KEY_DLG] = saved; else delete DATA.dialogues[GRAY_KEY_DLG]; });

  it('对白不存在：直接给钥匙 + toast，然后字幕', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    expect(t.s.active.id).toBe('char_felix');
    await t.flush();
    expect(t.st.itemCount(GRAY_KEY)).toBe(1);
    expect(t.log).toEqual([`toast:${GRAY_KEY_TOAST}`, `sub:${FELIX_SNEAK_SUBTITLE}`]);
  });

  it('对白存在：先播对白（对白里 give），不再 toast，然后字幕', async () => {
    DATA.dialogues[GRAY_KEY_DLG] = {
      start: 'n1',
      nodes: { n1: { speaker: 'char_june', text: '拿着。', give: [GRAY_KEY], next: null } },
    } as unknown as DialogueDef;
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.st.itemCount(GRAY_KEY)).toBe(1);
    expect(t.log).toEqual([`dlg:${GRAY_KEY_DLG}`, `sub:${FELIX_SNEAK_SUBTITLE}`]);
  });

  it('再进格雷家（被发现送回、换图回来）：不重复给、不重播', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    t.log.length = 0;
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.st.itemCount(GRAY_KEY)).toBe(1);
    expect(t.log).toEqual([]);
  });

  it('打电话前（白天）、A 线进格雷家：不给钥匙', async () => {
    for (const flags of [BEFORE_CALL, ['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch2_bridge_lead']]) {
      const t = harness(flags);
      t.d.onMapLoaded('map_gray_house');
      await t.flush();
      expect(t.st.itemCount(GRAY_KEY)).toBe(0);
    }
  });
});

describe('夜间锁门：没钥匙进不去，有钥匙前后门都能开', () => {
  it('没钥匙：导演不接管（GameScene 说地图 text），门不开', () => {
    const t = harness(CALLED);
    for (const id of Object.keys(GRAY_NIGHT_DOORS)) {
      expect(t.d.onInteract(t.objs[id] as never)).toBe(false);
      expect(t.objs[id].s.open).toBe(false);
    }
  });

  it('有钥匙：前门、后门都能开（各 toast 一句），开了之后不再接管', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    for (const id of Object.keys(GRAY_NIGHT_DOORS)) {
      expect(t.d.onInteract(t.objs[id] as never)).toBe(true);
      expect(t.objs[id].s.open).toBe(true);
      expect(t.log).toContain(`toast:${GRAY_NIGHT_DOORS[id]}`);
      expect(t.d.onInteract(t.objs[id] as never)).toBe(false);
    }
  });

  it('拿到工作证 → 周一上午：钥匙收回', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.st.itemCount(GRAY_KEY)).toBe(1);
    expect(t.d.onInteract(t.objs.pickup_daniel_badge_garage as never)).toBe(true);
    await t.flush();
    expect(t.st.hasFlag('flag_ch2_has_badge')).toBe(true);
    expect(t.st.getVar(B_MONDAY_VAR)).toBe(1);
    expect(t.st.itemCount(GRAY_KEY)).toBe(0);
  });
});

describe('读档一致', () => {
  it('潜入中途存档（拿着钥匙、后门开了）→ 读档：钥匙还在、门还开着，不重复给、不重弹字幕', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const t = harness(CALLED);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    t.d.onInteract(t.objs.door_gray_back_night as never);
    // GameScene 的 world.setObj 会把门状态写进存档差量；这里模拟这一步
    t.st.setObjectDiff('map_gray_house', 'door_gray_back_night', { open: true });
    const save = { ...stateToSave(t.st.serialize()), party: [] } as unknown as SaveData;
    const st2 = newState();
    st2.load(saveToState(JSON.parse(JSON.stringify(save))));
    const u = harness([], st2);
    u.d.onMapLoaded('map_gray_house');
    await u.flush();
    expect(u.st.itemCount(GRAY_KEY)).toBe(1);
    expect(u.log).toEqual([]);
    expect(st2.objectDiff('map_gray_house', 'door_gray_back_night')).toEqual({ open: true });
  });

  it('钥匙门控之前的存档（字幕看过、没钥匙）：进格雷家补给钥匙，不重弹字幕', async () => {
    delete DATA.dialogues[GRAY_KEY_DLG];
    const st = newState();
    st.setVar('ev_ch2_felix_sneak', 1);
    const t = harness(CALLED, st);
    t.d.onMapLoaded('map_gray_house');
    await t.flush();
    expect(t.st.itemCount(GRAY_KEY)).toBe(1);
    expect(t.log).toEqual([`toast:${GRAY_KEY_TOAST}`]);
  });
});
