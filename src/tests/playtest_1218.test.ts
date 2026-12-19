// 实机测试 2026-12-18（分支 claude/ch2-playtest-1218-4d4923）：修掉的 bug 的单测
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { Ch2Director, FENN_NPCS, SEG6_DONE_FLAG, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';
import { CH2_PRESETS } from '../story/ch2_segments';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });

/** 第 6 段走完、只差推论（= 第 7 段预设的 flag 去掉推论） */
const SEG6_NO_DEDUCE = CH2_PRESETS.ch2_seg7b.flags.filter((f) => f !== SEG6_DONE_FLAG && f !== 'flag_ch1_keep_secret');

function harness(route: 'A' | 'B', layer = 'layer_real') {
  const st = newState();
  for (const f of SEG6_NO_DEDUCE) st.setFlag(f);
  if (route === 'B') st.setFlag('flag_ch1_keep_secret');
  const played: string[] = [];
  const laters: (() => Promise<void>)[] = [];
  const present = new Set<string>(FENN_NPCS);
  const added: string[] = [];
  let rebuilt = 0, fennStarted = 0;
  const s = {
    state: st,
    active: { id: 'char_theo', layer },
    members: [],
    watchers: [] as { o: { def: { id: string } } }[],
    hud: { toast: () => {} },
    world: {
      id: 'map_backroom',
      parsed: { objects: FENN_NPCS.map((id) => ({ id, type: 'npc', props: {} })), triggers: [] },
      setObj: () => {},
      obj: (id: string) => (present.has(id) ? { def: { id } } : undefined),
      removeObject: (id: string) => present.delete(id),
      addRuntimeObject: (def: { id: string }) => { present.add(def.id); added.push(def.id); },
    },
    rebuildWatchers: () => { rebuilt++; },
    canStartDialogue: (id: string) => !!DATA.dialogues[id],
    setStrain: () => {},
    ch2live: { startFenn: () => { fennStarted++; } },
  };
  const ctx: Ch2DirectorCtx = {
    s: s as unknown as GameScene,
    once: (k) => (st.getVar(`ev_${k}`) ? false : (st.setVar(`ev_${k}`, 1), true)),
    cut: (fn) => { laters.push(fn); },
    dlg: async (...ids) => { for (const id of ids) if (DATA.dialogues[id]) { played.push(id); return true; } return false; },
    later: (fn) => { laters.push(fn); },
  };
  const d = new Ch2Director(ctx);
  st.events.on('flag', (e) => { if (e.value) d.onFlag(e.id); });
  const flush = async () => { while (laters.length) await laters.shift()!(); };
  return { st, d, s, played, present, added, flush, rebuilt: () => rebuilt, fennStarted: () => fennStarted };
}

describe('P-23 第 6 段推论在后屋里连出：费恩来访当场开始', () => {
  it('A 线：没连推论进后屋什么都不发生；在后屋连出推论 → 费恩三人放回、来访开始（只一次）', async () => {
    const t = harness('A');
    t.d.onMapLoaded('map_backroom');
    await t.flush();
    expect(t.played).toEqual([]);
    expect(t.present.size).toBe(0);
    t.st.setFlag(SEG6_DONE_FLAG);
    await t.flush();
    expect(t.added.sort()).toEqual([...FENN_NPCS].sort());
    expect(t.rebuilt()).toBe(1);
    expect(t.played[0]).toBe('dlg_ch2_fenn_arrive');
    expect(t.played).toContain('dlg_ch2_fenn_a_sheriff');
    expect(t.st.d.objectives.active).not.toContain('obj_ch2_read_microfilm');
    // 再进一次后屋不重播（flag_ch2_fenn_visited 由 seg7_fenn.json 的对白设；这里的假 dlg 不跑对白，手动设）
    t.st.setFlag('flag_ch2_fenn_visited');
    t.played.length = 0;
    t.d.onMapLoaded('map_backroom');
    await t.flush();
    expect(t.played).not.toContain('dlg_ch2_fenn_arrive');
  });

  it('B 线：在后屋连出推论 → 搜查开始', async () => {
    const t = harness('B');
    t.d.onMapLoaded('map_backroom');
    t.st.setFlag(SEG6_DONE_FLAG);
    await t.flush();
    expect(t.played).toEqual(['dlg_ch2_fenn_arrive', 'dlg_ch2_fenn_b_intro']);
    expect(t.fennStarted()).toBe(1);
  });

  it('不在后屋（图书馆）连出推论：不开始，等回后屋', async () => {
    const t = harness('A');
    (t.s.world as { id: string }).id = 'map_library';
    t.st.setFlag(SEG6_DONE_FLAG);
    await t.flush();
    expect(t.played).not.toContain('dlg_ch2_fenn_arrive');
    expect(t.added).toEqual([]);
  });
});

describe('跳段预设：留守的人摆好之后再存检查点', () => {
  it('第 4、5 段预设有留守（菲利克斯）', () => {
    expect(CH2_PRESETS.ch2_seg4.stay).toHaveProperty('char_felix');
    expect(CH2_PRESETS.ch2_seg5.stay).toHaveProperty('char_felix');
  });
});
