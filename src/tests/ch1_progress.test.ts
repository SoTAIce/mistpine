// 2026-12-10 用户反馈："进学校之后，明明冲洗好了还让我重新去冲洗相纸；格雷家也有类似的"
// 1) 分步目标：后面的步做完了，前面没触发的步不能把目标退回去；2) 存档 → 读档后目标不回退；3) 跳段预设带齐已完成的东西
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { saveToState, stateToSave, type SaveData } from '../core/save';
import { activeObjective, currentStepIndex } from '../game/guide_runtime';
import { PRESETS, doneVarsFor } from '../story/segments';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
const doneOf = (st: GameState) => (k: string) => st.hasFlag(k) || !!st.getVar(k);

/** 存档往返：只走 stateToSave / saveToState（和游戏读档同一路径） */
function roundTrip(st: GameState): GameState {
  const save = { ...stateToSave(st.d), party: st.d.roster.map((id) => ({ id })) } as unknown as SaveData;
  const back = newState();
  back.load(saveToState(JSON.parse(JSON.stringify(save))));
  return back;
}

describe('分步目标不回退', () => {
  it('当前步 = 第一个没完成、也没被 skip_if 跳过的步', () => {
    const steps = [{ until: 'a', skip_if: 'b' }, { until: 'b' }, { until: 'c' }];
    expect(currentStepIndex(steps, () => false)).toBe(0);
    expect(currentStepIndex(steps, (k) => k === 'a')).toBe(1);
    expect(currentStepIndex(steps, (k) => k === 'b')).toBe(2); // a 是指路步，b 做完就跳过
    expect(currentStepIndex([{ until: 'a' }, { until: 'b' }], (k) => k === 'b')).toBe(0); // 没写 skip_if 的照旧按顺序
    expect(currentStepIndex(steps, () => true)).toBe(-1);
  });

  it('obj_develop：没经过学校院子触发区、但胶卷已经交给哈维 → 指向"回后屋取照片"，不再说"先出学校"', () => {
    const st = newState();
    st.addObjective('obj_develop');
    st.setVar('ev_film_handed', 1);
    const a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.obj).toBe('obj_develop');
    expect(a.text).not.toContain('先出学校');
    expect(a.target?.object).toBe('inspect_backroom_pool_table');
  });

  it('obj_visit_gray_house：先冲了相纸、还没找露丝看卧室 → 仍指第 2 步（不跳到"修相机"）；都做完 → 第 4 步', () => {
    const st = newState();
    st.addObjective('obj_visit_gray_house');
    st.setFlag('flag_met_ruth');
    st.setFlag('flag_contact_sheet_developed');
    expect(activeObjective(st.d.objectives.active, doneOf(st))!.target?.object).toBe('inspect_ezra_desk');
    st.setFlag('flag_ruth_camera_offered');
    const a = activeObjective(st.d.objectives.active, doneOf(st))!;
    expect(a.target?.object).toBe('npc_ruth_gray');
    expect(a.text).not.toContain('相纸');
  });

  it('序章做完 → 存档 → 读档：序章目标不回来，放大机 / 显影盘的进度还在', () => {
    const st = newState();
    st.addObjective('obj_prologue');
    st.setVar('ev_prologue_enlarger', 1); st.setVar('ev_prologue_trays', 1);
    st.setFlag('flag_prologue_done');
    st.addObjective('obj_leave_backroom');
    const back = roundTrip(st);
    expect(back.d.objectives.active).not.toContain('obj_prologue');
    expect(back.d.objectives.done).toContain('obj_prologue');
    expect(back.getVar('ev_prologue_trays')).toBe(1);
    // 再 addObjective 也不会重新激活已完成的目标
    back.addObjective('obj_prologue');
    expect(back.d.objectives.active).not.toContain('obj_prologue');
  });

  it('交了胶卷 → 存档 → 读档：obj_develop 还在"取照片"这一步', () => {
    const st = newState();
    st.addObjective('obj_develop');
    st.setVar('ev_film_handed', 1);
    const back = roundTrip(st);
    expect(activeObjective(back.d.objectives.active, doneOf(back))?.target?.object).toBe('inspect_backroom_pool_table');
  });

  it('格雷家相纸冲好 → 存档 → 读档：附属目标"冲出相纸"已完成、不再激活', () => {
    const st = newState();
    st.addObjective('obj_visit_gray_house');
    st.addObjective('obj_garage_darkroom');
    st.setFlag('flag_contact_sheet_developed');
    const back = roundTrip(st);
    expect(back.d.objectives.active).not.toContain('obj_garage_darkroom');
    back.addObjective('obj_garage_darkroom');
    expect(back.d.objectives.active).not.toContain('obj_garage_darkroom');
  });
});

describe('第二章第 5、7 段目标（剧情 919a2dc）', () => {
  it('桥上五步逐步切换；"不要出声"那步不指路（不退回主街出口）', () => {
    const st = newState();
    st.addObjective('obj_ch2_bridge');
    const cur = () => activeObjective(st.d.objectives.active, doneOf(st))!;
    // 云端测试 B：前面加了一步"穿过汽水红光点进暗面"
    expect(cur().target).toEqual({ map: 'map_main_street', object: 'gate_main_street_soda' });
    st.setFlag('flag_ch2_dark_entered');
    expect(cur().target?.object).toBe('door_pry_main_dark_boards');
    st.setFlag('flag_ch2_dark_shove_done');
    expect(cur().target?.object).toBe('inspect_main_street_dark_booth');
    st.setFlag('flag_ch2_booth_call');
    expect(cur().target).toEqual({ map: 'map_main_street', object: 'exit_main_street_to_river' });
    st.setFlag('flag_ch2_river_arrived');
    expect(cur().target?.object).toBe('inspect_river_film_main');
    st.setFlag('flag_river_film_seen');
    expect(cur().target?.object).toBe('trg_bridge_gap_view');
    st.setFlag('flag_ch2_bridge_gap_view');
    expect(cur().text).toContain('不要回答');
    expect(cur().target).toBeNull();
    st.setFlag('flag_ch2_bridge_chase');
    expect(cur().target?.object).toBe('gate_river_signal');
  });
  it('obj_ch2_fenn：A 线跳过躲藏步、B 线跳过警长步', () => {
    for (const [route, other] of [['flag_ch1_trust_adults', '躲好'], ['flag_ch1_keep_secret', '警长']] as const) {
      const st = newState();
      st.setFlag(route);
      st.addObjective('obj_ch2_fenn');
      st.setFlag('flag_ch2_gus_blocks_door');
      const a = activeObjective(st.d.objectives.active, doneOf(st))!;
      expect(a.text).not.toContain(other);
    }
  });
});

describe('跳段预设（选择章节 / 调试面板）带齐已完成的东西', () => {
  it('第 4 段起：车库相纸已冲好、线索在；序章暗房和车库的调查点算看过', () => {
    for (const k of ['seg4', 'seg4d', 'seg5', 'seg6']) {
      expect(PRESETS[k].flags, k).toContain('flag_contact_sheet_developed');
      expect(PRESETS[k].clues, k).toContain('clue_ezra_contact_sheet');
      expect(doneVarsFor(k), k).toEqual(expect.arrayContaining(['insp_inspect_darkroom_enlarger', 'insp_inspect_gray_garage_tray']));
    }
    expect(doneVarsFor('seg2')).toContain('ev_prologue_trays');
    expect(doneVarsFor('seg2')).not.toContain('insp_inspect_gray_garage_tray');
  });

  it('每个预设：进行中的目标没有已经满足完成条件的（否则一进图就被判完成 / 或预设漏了 done）', () => {
    for (const [k, p] of Object.entries(PRESETS)) {
      const flags = new Set(p.flags);
      for (const id of p.objectives?.active ?? []) {
        const c = DATA.objectives[id]?.complete_when as { flag?: string; any_flags?: string[] } | undefined;
        if (!c) continue;
        const met = (c.flag && flags.has(c.flag)) || (c.any_flags ?? []).some((f) => flags.has(f));
        expect(met, `${k} 的进行中目标 ${id} 已满足完成条件`).toBeFalsy();
      }
    }
  });
});
