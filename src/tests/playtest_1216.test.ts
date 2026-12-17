// 2026-12-16 第二章全程实机测试修掉的问题（报告 docs/handover/playtest_2026-12-16/README.md）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import {
  ENLARGER_WAIT_TOAST, enlargerBurning, enlargerFinishOnLeave, enlargerOverbright, enlargerStep, newEnlarger,
} from '../game/ch2/scenes';
import { speakerLabel } from '../game/speaker_name';
import { CHASE_LEAD_TOAST, CHASE_TOAST_WAIT, Ch2Director, type Ch2DirectorCtx } from '../story/ch2_director';
import type { GameScene } from '../scenes/GameScene';

const tune = () => (DATA.tuning as unknown as { enlarger: { overbright_s: number; dose_needed_s: number } }).enlarger;
const ready = () => { const e = newEnlarger(); e.loaded = true; e.state = 'lamp_weak'; return e; };

// ─────────────── R-10 放大机 ───────────────
describe('R-10 放大机：一次大型干扰就够；过曝中不能走出暗房', () => {
  it('现有数值下过曝跑满一定烧掉（overbright_s ≥ dose_needed_s），"先休息"只是保险', () => {
    const { overbright_s, dose_needed_s } = tune();
    expect(overbright_s).toBeGreaterThanOrEqual(dose_needed_s);
    const e = ready();
    expect(enlargerOverbright(e, overbright_s)).toBe(true);
    let r: string = 'burning';
    for (let i = 0; i < 1000 && r === 'burning'; i++) r = enlargerStep(e, 1 / 60, dose_needed_s);
    expect(r).toBe('burned');
    expect(e.state).toBe('lamp_burnt');
  });

  it('过曝中出口拦住（enlargerBurning），烧完或没在烧就放行', () => {
    const e = ready();
    expect(enlargerBurning([e])).toBe(false);
    enlargerOverbright(e, tune().overbright_s);
    expect(enlargerBurning([e])).toBe(true);
    enlargerStep(e, 10, tune().dose_needed_s);
    expect(enlargerBurning([e])).toBe(false);
    expect(ENLARGER_WAIT_TOAST).toContain('等底片烧完');
  });

  it('过曝中被换图（剧本传送等）：底片照样算烧掉，不会白扣头痛', () => {
    const e = ready();
    expect(enlargerFinishOnLeave(e)).toBe(false); // 没在烧：什么都不做
    enlargerOverbright(e, tune().overbright_s);
    enlargerStep(e, 0.5, tune().dose_needed_s);
    expect(enlargerFinishOnLeave(e)).toBe(true);
    expect(e.state).toBe('lamp_burnt');
    expect(enlargerFinishOnLeave(e)).toBe(false); // 不重复烧
  });
});

// ─────────────── P-12 说话人名字 ───────────────
describe('P-12 第二章对白里雷恩显示"雷恩"，不是第一章尾声的"穿黄雨衣的女孩"', () => {
  it('第二章对白按自己文件的 speakers 表', () => {
    expect(DATA.dialogues.dlg_ch2_darkroom_follower).toBeTruthy();
    expect(speakerLabel('char_wren', 'dlg_ch2_darkroom_follower', true)).toBe('雷恩');
    expect(speakerLabel('char_wren', 'dlg_ch2_enlarger_burned', false)).toBe('雷恩');
  });
  it('第一章尾声照旧是"穿黄雨衣的女孩"', () => {
    const id = Object.keys(DATA.dialogue_speakers).find((k) => DATA.dialogue_speakers[k]?.char_wren?.name === '穿黄雨衣的女孩');
    expect(id).toBeTruthy();
    expect(speakerLabel('char_wren', id!, false)).toBe('穿黄雨衣的女孩');
  });
  it('没有文件的单句（放大机确认的"……可以。"、调查变体）：第二章用角色名，第一章不变', () => {
    expect(speakerLabel('char_wren', null, true)).toBe('雷恩');
    expect(speakerLabel('char_wren', null, false)).toBe(DATA.speakers.char_wren?.name ?? '雷恩');
    expect(speakerLabel('narrator', null, true)).toBe('');
  });
});

// ─────────────── P-13 追逐开场提示顺序 ───────────────
describe('P-13 第 5 段追逐："雷恩抱着头蹲了下去"在前，"玛琳一把拽起雷恩"在后', () => {
  function bridge() {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    st.setFlag('flag_ch2_start');
    const toasts: string[] = [];
    const mk = (id: string) => ({ id, map: null as string | null, layer: 'layer_dark', x: 0, y: 0, hidden: false, mode: 'follow', collapse: 0, ability_cooldown: 0 });
    const members = ['char_theo', 'char_june', 'char_wren', 'char_marlene'].map(mk);
    const s = {
      state: st, members, monsters: [], active: members[2],
      world: { id: 'map_river_bridge', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: (t: string) => toasts.push(t), subtitle: () => {}, card: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive(id: string) { const n = members.find((m) => m.id === id)!; this.active.mode = 'follow'; n.mode = 'active'; this.active = n; },
      time: { delayedCall: () => {} },
    };
    const ctx: Ch2DirectorCtx = { s: s as unknown as GameScene, once: () => true, cut: () => {}, dlg: async () => false, later: () => {} };
    const d = new Ch2Director(ctx);
    const wren = members[2];
    return { st, d, s, toasts, wren };
  }

  it('flag 先设、雷恩下一帧才透支：等她蹲下再弹', () => {
    const t = bridge();
    t.st.setFlag('flag_ch2_bridge_chase');
    t.d.onFlag('flag_ch2_bridge_chase');
    expect(t.s.active.id).toBe('char_marlene');
    expect(t.toasts).not.toContain(CHASE_LEAD_TOAST);
    t.d.update('map_river_bridge');
    expect(t.toasts).not.toContain(CHASE_LEAD_TOAST);
    t.toasts.push('雷恩抱着头蹲了下去……'); // GameScene.onCollapse
    t.wren.collapse = 4;
    t.d.update('map_river_bridge');
    expect(t.toasts).toEqual(['雷恩抱着头蹲了下去……', CHASE_LEAD_TOAST]);
    t.d.update('map_river_bridge');
    expect(t.toasts.filter((x) => x === CHASE_LEAD_TOAST)).toHaveLength(1);
  });

  it('已经蹲下：立刻弹；一直没蹲下：最多等 CHASE_TOAST_WAIT 帧也会弹', () => {
    const a = bridge();
    a.wren.collapse = 4;
    a.st.setFlag('flag_ch2_bridge_chase');
    a.d.onFlag('flag_ch2_bridge_chase');
    expect(a.toasts).toEqual([CHASE_LEAD_TOAST]);
    const b = bridge();
    b.st.setFlag('flag_ch2_bridge_chase');
    b.d.onFlag('flag_ch2_bridge_chase');
    for (let i = 0; i < CHASE_TOAST_WAIT; i++) b.d.update('map_river_bridge');
    expect(b.toasts.filter((x) => x === CHASE_LEAD_TOAST)).toHaveLength(1);
  });
});

// ─────────────── P-14 追逐被抓回后玛琳推开冷却清零 ───────────────
describe('P-14 第 5 段追逐被抓回 cp_bridge_chase：玛琳的推开冷却清零（E1 能再推一次）', () => {
  it('onCheckpointRestored 清掉玛琳、菲利克斯的能力冷却', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
    for (const f of ['flag_ch2_start', 'flag_ch2_bridge_chase']) st.setFlag(f);
    const mk = (id: string, cd: number) => ({ id, map: null, layer: 'layer_dark', x: 0, y: 0, hidden: false, mode: 'follow', collapse: 0, ability_cooldown: cd });
    const members = [mk('char_wren', 0), mk('char_marlene', 14), mk('char_felix', 5)];
    const s = {
      state: st, members, monsters: [], active: members[1],
      world: { id: 'map_river_bridge', parsed: { triggers: [], objects: [] }, obj: () => undefined, spawn: () => null },
      hud: { toast: () => {}, subtitle: () => {}, card: () => {} },
      memberById: (id: string) => members.find((m) => m.id === id),
      forceActive() {},
      time: { delayedCall: () => {} },
    };
    const d = new Ch2Director({ s: s as unknown as GameScene, once: () => true, cut: () => {}, dlg: async () => false, later: () => {} });
    d.onCheckpointRestored('map_river_bridge');
    expect(members.map((m) => m.ability_cooldown)).toEqual([0, 0, 0]);
  });
});
