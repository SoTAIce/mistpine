// 第二章整合：字段对齐的纯逻辑（状态图映射、NPC 换对白、text_ch2、时段、tier_if、保底线索文字）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { GameState } from '../core/state';
import { ch2Decor, envDecor } from '../game/ch2/decor';
import { ch2NpcDialogue } from '../game/ch2/npc_dialogue';
import { ch2InspectText, ch2PropDefaults, ch2Text, ch2TimeOfDay, monsterSprite, npcTexCandidates, objectPresent } from '../game/ch2/objects';
import { ensureClue } from '../game/ch2/init';
import { tierOf } from '../game/inspect_hint';
import { poseAnim, wrenPose } from '../game/ch2/strain';
import { ch2Active, pickDialogue } from '../story/ch2_director';

const has = (...fs: string[]) => (f: string) => fs.includes(f);
const tex = () => true;

describe('第二章物件状态图', () => {
  const base = { type: 'gate', present: true, dark: false, hasFlag: has(), hasTex: tex };
  it('信号灯：broken / spent 用 broken，open 用 lit，暗面读条中 flicker，暗面优先 _dark', () => {
    expect(ch2Decor({ ...base, id: 'gate_river_signal', state: 'broken' })?.key).toBe('st_gate_river_signal_broken');
    expect(ch2Decor({ ...base, id: 'gate_river_signal', state: 'spent' })?.key).toBe('st_gate_river_signal_broken');
    expect(ch2Decor({ ...base, id: 'gate_river_signal', state: 'open', dark: true })?.key).toBe('st_gate_river_signal_lit_dark');
    expect(ch2Decor({ ...base, id: 'gate_river_signal', state: 'broken', dark: true, transition: 'powering' })?.key).toBe('st_gate_river_signal_flicker_dark');
  });
  it('路障：第二章在场 present，车撤走后 gone；第一章不画', () => {
    const v = { ...base, id: 'blocker_main_van_a', type: 'prop', state: undefined };
    expect(ch2Decor({ ...v, hasFlag: has() })).toBeNull();
    expect(ch2Decor({ ...v, hasFlag: has('flag_ch2_start') })).toMatchObject({ key: 'st_main_street_roadblock_present', anchor: 'tl', at: [1.5, 16] });
    expect(ch2Decor({ ...v, present: false, hasFlag: has('flag_ch2_start') })?.key).toBe('st_main_street_roadblock_gone');
    expect(ch2Decor({ ...v, id: 'blocker_main_van_b', hasFlag: has('flag_ch2_start') })).toBeNull();
  });
  it('汽水招牌只在 open 后盖图；桥上大团只在暗面；晾挂底片三张', () => {
    expect(ch2Decor({ ...base, id: 'gate_main_street_soda', state: 'unstable' })).toBeNull();
    expect(ch2Decor({ ...base, id: 'gate_main_street_soda', state: 'open', dark: true })?.key).toBe('st_gate_main_street_soda_open_dark');
    expect(ch2Decor({ ...base, id: 'monster_bridge_mass', type: 'prop', state: 'rest' })).toBeNull();
    expect(ch2Decor({ ...base, id: 'monster_bridge_mass', type: 'prop', state: 'turning', dark: true })?.anim).toBe('monster_bridge_mass_turn');
    expect(envDecor('env_hanging_film', tex).map((d) => d.tx)).toEqual([20, 22, 24]);
  });
});

describe('第二章字段', () => {
  it('普通触发区的 requires_flag 也是存在门控（出口、检查点保留第一章语义）', () => {
    expect(objectPresent('trigger', { requires_flag: 'flag_ch2_start' }, has())).toBe(false);
    expect(objectPresent('blocker', { skip_if_flag: 'flag_ch2_start' }, has('flag_ch2_start'))).toBe(false);
    expect(objectPresent('exit', { requires_flag: 'flag_x' }, has())).toBe(true);
  });
  it('text_ch2 / text_ch2_fixed；剧情调查文字：专属句、翻页、看过之后', () => {
    const p = { text: 'a', text_ch2: 'b', text_ch2_fixed: 'c' };
    expect(ch2Text(p, has())).toBe('a');
    expect(ch2Text(p, has('flag_ch2_start'))).toBe('b');
    expect(ch2Text(p, has('flag_ch2_start', 'flag_ch2_gate_soda_open'))).toBe('c');
    const e = { text: 't', text_after: 'after', char_lines: { char_june: 'j' } };
    expect(ch2InspectText(e, 0, 'char_june')).toBe('j');
    expect(ch2InspectText(e, 0, 'char_theo')).toBe('t');
    expect(ch2InspectText(e, 1, 'char_june')).toBe('after');
    expect(ch2InspectText({ pages: ['1', '2'] }, 3, 'char_theo')).toBe('2');
  });
  it('时段：第二章 time_of_day_ch2，第 4 段 _seg4', () => {
    const mp = { time_of_day: 'morning', time_of_day_ch2: 'noon', time_of_day_ch2_seg4: 'afternoon' };
    expect(ch2TimeOfDay(mp, has())).toBe('morning');
    expect(ch2TimeOfDay(mp, has('flag_ch2_start'))).toBe('noon');
    expect(ch2TimeOfDay(mp, has('flag_ch2_start', 'flag_ch2_gate_soda_open'))).toBe('afternoon');
    expect(ch2TimeOfDay(mp, has('flag_ch2_start', 'flag_ch2_gate_soda_open', 'flag_dark_main_street_done'))).toBe('noon');
  });
  it('tier_if：所列目标进行中时按 K', () => {
    const p = { tier: 'play', tier_if: 'obj_ch2_bridge_lead,obj_ch2_call_dad' };
    expect(tierOf(p)).toBe('play');
    expect(tierOf(p, ['obj_ch2_call_dad'])).toBe('key');
  });
  it('NPC 按 flag 换第二章对白：哈维第 3 段照片 → 第 8 段底片 → 烧完后柜子（透支过先播变体一次）', () => {
    const ctx = (flags: string[], v = 0, seen: string[] = []) => ({ hasFlag: has(...flags), getVar: () => v, seen: (d: string) => seen.includes(d), canStart: () => true });
    expect(ch2NpcDialogue('npc_harvey_pike', ctx([]))).toBeNull();
    expect(ch2NpcDialogue('npc_harvey_pike', ctx(['flag_ch2_start']))).toBe('dlg_ch2_pike_photo');
    expect(ch2NpcDialogue('npc_harvey_pike', ctx(['flag_ch2_start', 'flag_ch2_follower_seen']))).toBe('dlg_ch2_pike_negative');
    expect(ch2NpcDialogue('npc_harvey_pike', ctx(['flag_negative_burned'], 2))).toBe('dlg_ch2_pike_collapse_variant');
    expect(ch2NpcDialogue('npc_harvey_pike', ctx(['flag_negative_burned'], 2, ['dlg_ch2_pike_collapse_variant']))).toBe('dlg_ch2_pike_cabinet');
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start', 'flag_marlene_joined']))).toBeNull();
  });
  it('玛琳：检定过了、还没拿照片时冒旁白，不落回第一章对白；拿到照片回店', () => {
    const ctx = (flags: string[]) => ({ hasFlag: has(...flags), getVar: () => 0, seen: () => false, canStart: (d: string) => d !== 'dlg_ch2_hardware_return_fail' && !d.endsWith('_b') }); // A 线：_b 版要 flag_ch1_keep_secret
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start']))).toBe('dlg_ch2_hardware_marlene');
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start', 'flag_check_marlene_pass']))?.startsWith('say:')).toBe(true);
    expect(ch2NpcDialogue('npc_marlene', ctx(['flag_ch2_start', 'flag_check_marlene_pass', 'flag_has_marlene_photo']))).toBe('dlg_ch2_hardware_return_pass');
  });
  it('第二章导演：第二章状态判定、pick 取第一个能播的', () => {
    expect(ch2Active(has())).toBe(false);
    expect(ch2Active(has('flag_ch2_prologue_active'))).toBe(true);
    expect(pickDialogue(['dlg_nope', 'dlg_ch2_lydia_soft', 'dlg_ch2_lydia_hard'], (d) => d !== 'dlg_ch2_lydia_soft')).toBe('dlg_ch2_lydia_hard');
  });
  it('动作帧：雷恩透支 > 休息 > 窥视 > 头痛（走动时不用头痛帧）；玛琳撬朝左翻转、推朝上用朝下', () => {
    const T = DATA.tuning.strain as unknown as Parameters<typeof wrenPose>[1];
    expect(wrenPose({ strain: 100, collapse: 2, moving: true }, T, { peeking: true, resting: true })).toBe('overload');
    expect(wrenPose({ strain: 90, collapse: 0, moving: false }, T, { peeking: false, resting: false })).toBe('headache');
    expect(wrenPose({ strain: 60, collapse: 0, moving: false }, T, { peeking: false, resting: false })).toBe('static_hair');
    expect(wrenPose({ strain: 90, collapse: 0, moving: true }, T, { peeking: false, resting: false })).toBeNull();
    expect(poseAnim('pry', 'left')).toEqual({ suffix: 'pry_right', flip: true });
    expect(poseAnim('shove', 'up')).toEqual({ suffix: 'shove_down', flip: false });
  });
  it('过桥小叠影用 spr_afterimage_small（地图写 sprite 优先）；费恩随行贴图候选含 spr_fenn_aide', () => {
    expect(monsterSprite('afterimage_bridge_2', {})).toBe('spr_afterimage_small');
    expect(monsterSprite('afterimage_main_dark_park', {})).toBeNull();
    expect(monsterSprite('afterimage_bridge_1', { sprite: 'spr_x' })).toBe('spr_x');
    expect(npcTexCandidates('npc_fenn_aide')).toContain('spr_fenn_aide');
    expect(npcTexCandidates('npc_neighbor')[0]).toBe('spr_npc_neighbor_watcher');
  });
  it('NPC 表里的对白都存在', () => {
    for (const id of ['dlg_ch2_pike_photo', 'dlg_ch2_pike_negative', 'dlg_ch2_pike_cabinet', 'dlg_ch2_pike_collapse_variant', 'dlg_ch2_hardware_marlene', 'dlg_ch2_hardware_return_pass', 'dlg_ch2_hardware_return_fail', 'dlg_ch2_lydia_soft', 'dlg_ch2_lydia_hard', 'dlg_ch2_gus_chair']) expect(DATA.dialogues[id], id).toBeTruthy();
  });
  it('保底补发的线索卡显示 ch2_ensure.json 的文字；本来就有的不改', () => {
    const st = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives, ensure: DATA.ch2_ensure });
    expect(ensureClue(st, 'clue_red_bulbs')).toBe(true);
    expect(st.clueDetail('clue_red_bulbs').detail).toBe(DATA.ch2_ensure.clue_red_bulbs.detail);
    const st2 = new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives, ensure: DATA.ch2_ensure });
    st2.giveClue('clue_red_bulbs');
    expect(ensureClue(st2, 'clue_red_bulbs')).toBe(false);
    expect(st2.clueDetail('clue_red_bulbs').detail).not.toBe(DATA.ch2_ensure.clue_red_bulbs.detail);
  });
  it('信号灯补机制默认：自动穿越、kneel_after_cross、穿越设两个 flag；地图写了以地图为准', () => {
    const p: Record<string, unknown> = { emp: { class: 'large' } };
    ch2PropDefaults('gate_river_signal', p);
    expect(p.auto_cross).toBe(true);
    expect((p.emp as Record<string, unknown>).collapse_mode).toBe('kneel_after_cross');
    expect((p.on_cross as { flag: string }[]).map((e) => e.flag)).toEqual(['flag_ch2_bridge_revealed', 'flag_gate_river_signal_open']);
    const q: Record<string, unknown> = { auto_cross: false };
    ch2PropDefaults('gate_river_signal', q);
    expect(q.auto_cross).toBe(false);
  });
  it('缩微胶片：12 帧，f04、f09 带线索', () => {
    const fr = DATA.microfilm.reel_1982.frames;
    expect(fr.length).toBe(12);
    expect(fr.filter((f) => f.clue).map((f) => f.id)).toEqual(['f04', 'f09']);
  });
});
