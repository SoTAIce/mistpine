// 第二章待裁决（2026-12-12 PST 用户拍板）的机制改动：A-14、A-16、B 线警长、L3、L4、莉迪亚软版
// 警长默认失望版的单测在 ch2_bline.test.ts，A-16 的 canKnock 另见 interactions_browser_fixes.test.ts
import { describe, expect, it, vi } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { DialogueRunner } from '../core/dialogue';
import { saveToState, stateToSave, type SaveData } from '../core/save';
import { CH2_DEFAULT_ITEMS, CH2_DEFAULT_MAPS, ch2FromCh1, isCh1FinishedSave } from '../game/ch2/init';
import { canKnock } from '../game/minigames';
import { ch2NpcDialogue, lydiaOpening } from '../game/ch2/npc_dialogue';
import { BRIDGE_CHASERS, CHASE_HANDOFF_PX, Ch2Director, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';

vi.mock('phaser', () => ({ default: {} }));

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

/** 第一章通关时的存档（尾声结束写的那一次）：保守秘密、警长检定过了、给莉迪亚看过工作证照片 */
function ch1EndSave(extra: string[] = []): SaveData {
  const st = newState();
  for (const f of ['flag_ch1_escape_done', 'flag_ch1_complete', 'flag_met_wren', 'flag_ch1_keep_secret', 'flag_sheriff_check_pass', 'flag_lydia_badge_shown', 'flag_has_camera', 'flag_clueboard_unlocked', 'flag_found_ezra', 'flag_deduced_tower', 'flag_gray_house_unlocked', 'flag_forest_arrived', 'flag_backroom_door_open', ...extra]) st.setFlag(f);
  st.giveItem('item_dad_camera', 1);
  st.giveItem('item_pebble', 3);
  st.giveClue('clue_ezra_warning');
  st.addObjective('obj_prologue');
  st.d.world = { map_backroom: { door_backroom_back: { open: true } } } as never;
  st.setVar('egg_knock', 2);
  return { ...stateToSave(st.d), map: 'map_backroom', party: ['char_theo', 'char_june', 'char_felix'].map((id) => ({ id })), play_time_sec: 3600, dialogue_log: [], visited_maps: ['map_backroom'] } as unknown as SaveData;
}

describe('A-14：第一章通关后"继续"直接进第二章开头', () => {
  it('通关存档（有 flag_ch1_complete、没进第二章）才走第二章；尾声中途的存档、第二章存档照常读', () => {
    expect(isCh1FinishedSave(ch1EndSave().flags)).toBe(true);
    expect(isCh1FinishedSave({ flag_ch1_escape_done: true })).toBe(false); // 尾声开头的检查点：照常读，播完尾声
    expect(isCh1FinishedSave({ flag_ch1_complete: true, flag_ch2_start: true })).toBe(false);
    expect(isCh1FinishedSave(undefined)).toBe(false);
  });

  it('第一章的选择 flag、道具、线索、变量都带进第二章；ch2_init 非 fresh：不发默认道具', () => {
    const st = newState();
    st.load(saveToState(ch1EndSave()));
    expect(ch2FromCh1(st)).toBe('B');
    for (const f of ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_sheriff_check_pass', 'flag_lydia_badge_shown', 'flag_ch1_complete']) expect(st.hasFlag(f), f).toBe(true);
    expect(st.hasFlag('flag_ch1_trust_adults')).toBe(false);
    expect(st.itemCount('item_pebble')).toBe(3); // fresh 会补到 15
    expect(st.itemCount('item_dad_camera')).toBe(1);
    for (const [id] of CH2_DEFAULT_ITEMS.filter(([i]) => i !== 'item_dad_camera' && i !== 'item_pebble')) expect(st.itemCount(id), id).toBe(0);
    expect(st.hasClue('clue_ezra_warning')).toBe(true);
    expect(st.getVar('egg_knock')).toBe(2);
    expect(st.d.roster).toContain('char_wren');
    for (const m of CH2_DEFAULT_MAPS) expect(st.d.unlocked_maps).toContain(m);
    // 第二章复用的地图按初始状态摆；第一章没做完的目标不留
    expect(st.d.world).toEqual({});
    expect(st.d.objectives.active).toEqual([]);
    expect(isCh1FinishedSave(st.d.flags)).toBe(false); // 再存一次就是第二章存档，"继续"不会再跳
  });

  it('第一章选了相信大人 → A 线；两个都没有（老存档）→ A 线', () => {
    const a = newState();
    a.load(saveToState({ ...ch1EndSave(), flags: { flag_ch1_complete: true, flag_ch1_trust_adults: true } } as SaveData));
    expect(ch2FromCh1(a)).toBe('A');
    const none = newState();
    none.load(saveToState({ ...ch1EndSave(), flags: { flag_ch1_complete: true } } as SaveData));
    expect(ch2FromCh1(none)).toBe('A');
    expect(none.hasFlag('flag_deduced_tower')).toBe(true); // 第一章走完必有的门控 flag 补上
  });
});

describe('A-16：后门开着时敲门框也算敲暗号', () => {
  it('门开着：手边没有别的可互动对象（或就是这扇门）→ 算敲门', () => {
    expect(canKnock(true, false, 12)).toBe(true);
    expect(canKnock(true, false, 12, 22, false)).toBe(true);
  });
  it('门开着但手边是别的对象（躲藏点、NPC）→ 照常互动，不多等 0.45 s；骑车、太远都不算', () => {
    expect(canKnock(true, false, 12, 22, true)).toBe(false);
    expect(canKnock(true, true, 12)).toBe(false);
    expect(canKnock(true, false, 40)).toBe(false);
  });
});

// ── 第 5 段追逐的假场景 ──
interface FM { id: string; map: string | null; layer: string; x: number; y: number; hidden: boolean; mode: string; collapse: number }
function bridge(flags: string[], opts: { marlene?: boolean; gate?: string } = {}) {
  const f = new Set(flags);
  const mk = (id: string, x: number, y: number): FM => ({ id, map: null, layer: 'layer_dark', x, y, hidden: false, mode: 'follow', collapse: 0 });
  const members = [mk('char_theo', 300, 200), mk('char_june', 300, 210), mk('char_wren', 310, 200)];
  if (opts.marlene !== false) members.push(mk('char_marlene', 320, 200));
  members[2].collapse = 3.8;
  const toasts: string[] = [];
  const chases: string[][] = [];
  const timers: (() => void)[] = [];
  const gate = { def: { id: 'gate_river_signal', x: 200, y: 152 }, s: { state: opts.gate ?? 'broken' } };
  const s = {
    active: members[0] as FM,
    members,
    todOverride: null,
    watchers: [],
    world: { id: 'map_river_bridge', obj: (id: string) => (id === 'gate_river_signal' ? gate : undefined), setObj: () => {}, removeObject: () => {}, parsed: { triggers: [] } },
    state: { hasFlag: (x: string) => f.has(x), setFlag: (x: string) => f.add(x), addObjective: () => {}, getVar: () => 0 },
    hud: { toast: (t: string) => toasts.push(t) },
    time: { delayedCall: (_ms: number, fn: () => void) => timers.push(fn) },
    scriptedChase: (ids: string[]) => chases.push(ids),
    canStartDialogue: () => true,
    forceRoster: () => {},
    memberById: (id: string) => members.find((m) => m.id === id),
    forceActive(id: string) { const n = members.find((m) => m.id === id)!; const p = this.active; if (p !== n) { p.mode = 'follow'; n.mode = 'active'; this.active = n; } },
  };
  const ctx: Ch2DirectorCtx = { s: s as unknown as GameScene, once: () => true, cut: (fn) => { void fn(); }, dlg: async () => true, later: (fn) => { void fn(); } };
  const d = new Ch2Director(ctx);
  return { d, s, f, members, toasts, chases, timers, gate };
}

describe('L3：合唱后玛琳拽着雷恩跑', () => {
  it('追逐开始：当前角色切到玛琳，透支跪着的雷恩是跟随（不判抓），提示去信号灯', () => {
    const t = bridge(['flag_ch2_start', 'flag_river_chorus_done']);
    t.f.add('flag_ch2_bridge_chase');
    t.d.onFlag('flag_ch2_bridge_chase');
    expect(t.s.active.id).toBe('char_marlene');
    expect(t.s.memberById('char_wren')!.mode).toBe('follow');
    expect(t.toasts.some((x) => x.includes('信号灯'))).toBe(true);
  });

  it('玛琳不在暗面队里：照旧切雷恩（不卡死，B25）', () => {
    const t = bridge(['flag_ch2_start'], { marlene: false });
    t.d.onFlag('flag_ch2_bridge_chase');
    expect(t.s.active.id).toBe('char_wren');
  });

  it('玛琳跑到信号灯跟前 → 交回雷恩点灯；离得远、灯已点亮、追逐结束都不交', () => {
    const t = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase']);
    t.d.onFlag('flag_ch2_bridge_chase');
    const m = t.s.memberById('char_marlene')!;
    m.x = 200 + CHASE_HANDOFF_PX + 10; m.y = 152;
    t.d.update('map_river_bridge');
    expect(t.s.active.id).toBe('char_marlene');
    m.x = 200 + CHASE_HANDOFF_PX - 4;
    t.d.update('map_river_bridge');
    expect(t.s.active.id).toBe('char_wren');
    expect(t.toasts.at(-1)).toContain('R');

    const lit = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase'], { gate: 'open' });
    lit.d.onFlag('flag_ch2_bridge_chase');
    Object.assign(lit.s.memberById('char_marlene')!, { x: 200, y: 152 });
    lit.d.update('map_river_bridge');
    expect(lit.s.active.id).toBe('char_marlene');

    const done = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase', 'flag_ch2_bridge_revealed']);
    done.s.active = done.s.memberById('char_marlene')!;
    Object.assign(done.s.active, { x: 200, y: 152 });
    done.d.update('map_river_bridge');
    expect(done.s.active.id).toBe('char_marlene');
  });

  it('被抓回检查点：玛琳领跑，三只小叠影重新追（延迟 1.2 s）；逃出来之后不再追', () => {
    const t = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase']);
    t.d.onCheckpointRestored('map_river_bridge');
    expect(t.s.active.id).toBe('char_marlene');
    expect(t.chases).toEqual([]);
    t.timers.forEach((fn) => fn());
    expect(t.chases).toEqual([BRIDGE_CHASERS]);
    const done = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase', 'flag_ch2_bridge_revealed']);
    done.d.onCheckpointRestored('map_river_bridge');
    done.timers.forEach((fn) => fn());
    expect(done.chases).toEqual([]);
    const other = bridge(['flag_ch2_start', 'flag_ch2_bridge_chase']);
    other.d.onCheckpointRestored('map_main_street');
    expect(other.timers.length).toBe(0);
  });

  it('地图合唱结束的 scripted_chase 带 checkpoint cp_bridge_chase（场景据此在追逐开始存检查点）', () => {
    const calls: [string[], string | undefined][] = [];
    const st = newState();
    st.host = { scriptedChase: (m: string[], cp?: string) => { calls.push([m, cp]); } };
    st.applyEffect({ type: 'scripted_chase', monsters: BRIDGE_CHASERS, checkpoint: 'cp_bridge_chase' } as never);
    expect(calls).toEqual([[BRIDGE_CHASERS, 'cp_bridge_chase']]);
  });
});

describe('L4：费恩搜查一开始就提示握手', () => {
  it('startFenn 时同时提示"让菲利克斯待在雷恩附近"', async () => {
    const { Ch2Live, FENN_HOLD_HINT } = await import('../scenes/ch2_live');
    expect(FENN_HOLD_HINT).toContain('菲利克斯');
    expect(FENN_HOLD_HINT).toContain('雷恩附近');
    const toasts: string[] = [];
    const st = newState();
    const host = { state: st, world: { id: 'map_backroom' }, toast: (x: string) => toasts.push(x), watcher: () => undefined };
    const live = new Ch2Live(host as never, DATA.tuning as never, {} as never);
    expect(live.startFenn()).toBe(true);
    expect(toasts[0]).toContain('躲好');
    expect(toasts).toContain(FENN_HOLD_HINT);
  });
});

describe('莉迪亚：第一章出示过，或第二章有工作证 → 软版', () => {
  const ctx = (flags: string[]) => {
    const st = newState();
    for (const f of flags) st.setFlag(f);
    return { hasFlag: (f: string) => st.hasFlag(f), getVar: () => 0, seen: () => false, canStart: (d: string) => !!DATA.dialogues[d] && DialogueRunner.canStart(DATA.dialogues[d], st) };
  };
  it('NPC 对话规则', () => {
    expect(ch2NpcDialogue('npc_lydia_chen', ctx(['flag_ch2_start', 'flag_lydia_badge_shown']))).toBe('dlg_ch2_lydia_soft');
    expect(ch2NpcDialogue('npc_lydia_chen', ctx(['flag_ch2_start', 'flag_ch2_has_badge']))).toBe('dlg_ch2_lydia_soft');
    expect(ch2NpcDialogue('npc_lydia_chen', ctx(['flag_ch2_start']))).toBe('dlg_ch2_lydia_hard');
    expect(ch2NpcDialogue('npc_lydia_chen', ctx(['flag_ch2_start', 'flag_ch2_has_badge', 'flag_ch2_lydia_ally']))).toMatch(/^say:/);
  });
  it('导演的松林触发区按同一条件挑', async () => {
    expect(lydiaOpening((f) => f === 'flag_ch2_has_badge')).toBe('dlg_ch2_lydia_soft');
    expect(lydiaOpening(() => false)).toBe('dlg_ch2_lydia_hard');
    for (const [flags, want] of [[['flag_ch2_has_badge'], 'dlg_ch2_lydia_soft'], [['flag_lydia_badge_shown'], 'dlg_ch2_lydia_soft'], [[], 'dlg_ch2_lydia_hard']] as [string[], string][]) {
      const f = new Set(['flag_ch2_start', ...flags]);
      const played: string[] = [];
      const s = { state: { hasFlag: (x: string) => f.has(x) }, hud: { toast: () => {} }, canStartDialogue: (d: string) => !!DATA.dialogues[d] };
      const d = new Ch2Director({ s: s as unknown as GameScene, once: () => true, cut: (fn) => { void fn(); }, dlg: async (...ids) => { played.push(ids[0]); return true; }, later: () => {} });
      d.onTrigger('trg_forest_lydia_talk');
      await new Promise((r) => setTimeout(r, 0));
      expect(played[0], flags.join()).toBe(want);
    }
  });
  it('软版台词不提"上次给我看过"（第二章才拿到工作证也说得通）', () => {
    const text = Object.values(DATA.dialogues.dlg_ch2_lydia_soft.nodes).map((n) => n.text ?? '').join('');
    expect(text).not.toMatch(/看过|上次|照片/);
    expect(DATA.dialogues.dlg_ch2_lydia_soft.require_flags ?? []).toEqual([]);
  });
});
