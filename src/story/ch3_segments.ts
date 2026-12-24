// 第三章开局和跳段预设（章节选择、第二章通关后接续）。第二章的状态直接复用 ch2_segments 的最后一段预设。
import type { GameScene } from '../scenes/GameScene';
import { saveToState, type SaveData } from '../core/save';
import type { StateData } from '../core/state';
import { DATA } from '../data';
import { CH2_PRESETS, ROUTE_SEG2_DONE, SEG6_DEDUCTION, presetEnsureClues, routeFlags } from './ch2_segments';
import { ARCHIVE_MAP, ensureBridgeFilm, TUNNEL_INTRO_VAR } from './ch3_b2';
import { POOL_MAP, TUNNEL_MAP } from '../game/ch3/red_lamp';
import { DUSK_VAR, PROLOGUE_VAR, SEG1_DONE_VAR, SQUAD_VAR, TEAM4, TEAM5 } from './ch3_director';
import { GATE_MAP } from '../scenes/ch3_live';

export const CH2_DONE_FLAGS = [...CH2_PRESETS.ch2_seg8.flags, 'flag_ch2_follower_seen', 'flag_ch2_enlarger_fixed', 'flag_negative_burned', 'flag_ch2_lydia_ally', 'flag_ch2_complete'];
const P1 = ['flag_ch3_prologue_done', 'flag_ch3_symbols_right'];
const P2 = [...P1, 'flag_ch3_start', 'flag_ch3_theo_fade_root', 'flag_ch3_seat_practice_done'];
const P3 = [...P2, 'flag_ch3_roll_developed', 'flag_ch3_marlene_father_known', 'flag_ch3_toolbox_open', 'flag_ch3_ezra_rule_found', 'flag_ch3_deduced_stop', 'flag_ch3_plan_set'];

export interface Ch3Preset { label: string; map: string; spawn: string; flags: string[]; vars?: string[]; roster: string[]; items?: string[]; clues?: string[]; deductions?: string[]; objectives?: string[]; route?: 'A' | 'B'; /** 丹尼尔的卡已经用掉 */ badgeUsed?: boolean }
const SEG3_THINGS = { items: ['item_daniel_last_prints', 'item_hess_badge'], clues: ['clue_stop_not_fix', 'clue_daniel_roll_names', 'clue_hess_ledger', 'clue_session_close_rule'], deductions: ['deduce_stop_not_fix'], objectives: ['obj_ch3_gate'] };
const P5 = [...P3, 'flag_ch3_departed', 'flag_ch3_gate_open_card', 'flag_ch3_pump_door_open'];
const P6 = [...P5, 'flag_ch3_key_door_open', 'flag_ch3_gate_entered', 'flag_ch3_pa_call_1', 'flag_ch3_wren_used_reflex_compass', 'flag_ch3_archive_door_open', 'flag_ch3_red_lamp_route_done'];
const P7 = [...P6, 'flag_ch3_archive_tapes_seen', 'flag_ch3_ezra_call_done', 'flag_ch3_deduced_cable', 'flag_ch3_deduced_close', 'flag_ch3_pa_call_2', 'flag_ch3_archive_done'];
/** A 线按时进门；B 线走绕路、迟到（多一名看守），两条线的内容都能试到 */
const TIMING = { A: ['flag_ch3_gate_on_time'], B: ['flag_ch3_roadblock_failed', 'flag_ch3_gate_late'] };
const V4 = [SEG1_DONE_VAR, DUSK_VAR, SQUAD_VAR];
const seg = (n: 5 | 6 | 7, r: 'A' | 'B'): Ch3Preset => {
  const base = { vars: n === 5 ? V4 : [...V4, TUNNEL_INTRO_VAR], roster: TEAM5, route: r, items: [...SEG3_THINGS.items], clues: [...SEG3_THINGS.clues], deductions: [...SEG3_THINGS.deductions] };
  if (n === 5) return { ...base, label: `第 5 段 ${r} 红灯走廊`, map: TUNNEL_MAP, spawn: 'spawn_tunnel_a', flags: [...P5, ...TIMING[r]], objectives: ['obj_ch3_tunnel'] };
  if (n === 6) return { ...base, label: `第 6 段 ${r} 档案室`, map: ARCHIVE_MAP, spawn: 'spawn_archive_in', flags: [...P6, ...TIMING[r]], clues: [...base.clues, 'clue_tunnel_route'], objectives: ['obj_ch3_archive'], badgeUsed: true };
  return { ...base, label: `第 7 段 ${r} 池厅`, map: POOL_MAP, spawn: 'spawn_pool_real_party', flags: [...P7, ...TIMING[r]], items: [...base.items, 'item_ezra_pool_map'], clues: [...base.clues, 'clue_tunnel_route', 'clue_trial_record_open', 'clue_fade_index', 'clue_transfer_forms', 'clue_nora_tape', 'clue_ezra_pool_map'], deductions: [...base.deductions, 'deduce_seven_are_shutter_cable', 'deduce_close_the_shutter'], objectives: ['obj_ch3_pool_talk'], badgeUsed: true };
};
const P8 = [...P7, 'flag_ch3_fenn_met', 'flag_ch3_demo_rebuttal_done', 'flag_ch3_theo_vote_called', 'flag_ch3_fenn_offer_refused', 'flag_ch3_split'];
const P9 = [...P8, 'flag_ch3_round_1_first_try', 'flag_ch3_round_1_done', 'flag_ch3_round_2_first_try', 'flag_ch3_round_2_done', 'flag_ch3_valve_echo', 'flag_ch3_valve_hook', 'flag_ch3_valve_wheel', 'flag_ch3_valve_motor',
  'flag_ch3_pool_stopped', 'flag_ch3_roll_complete', 'flag_ch3_ezra_adjourned', 'flag_ch3_shutter_closed', 'flag_ch3_ezra_freed'];
const late = (n: 8 | 9 | 10, r: 'A' | 'B'): Ch3Preset => {
  const b = seg(7, r), vars = [...(b.vars ?? []), 'ch3_pool_in'];
  if (n === 8) return { ...b, label: `第 8 段 ${r} 轮换和阀门`, vars, flags: [...P8, ...TIMING[r]], objectives: ['obj_ch3_pool_stop'] };
  if (n === 9) return { ...b, label: `第 9 段 ${r} 撤离`, spawn: 'spawn_pool_return_5', vars: [...vars, 'ch3_pool_dark_in'], flags: [...P9, ...TIMING[r]], objectives: ['obj_ch3_exit'] };
  return { ...b, label: `尾声 ${r}`, map: 'map_gray_house', spawn: 'spawn_ch3_porch_team', vars: [...vars, 'ch3_pool_dark_in'], flags: [...P9, 'flag_ch3_drain_exit', ...TIMING[r]], objectives: ['obj_ch3_exit'] };
};
export const CH3_PRESETS: Record<string, Ch3Preset> = {
  ch3_prologue: { label: '序章 第十九夜', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: [], roster: TEAM5 },
  ch3_seg1: { label: '第 1 段 后屋（牵手练习）', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: P1, roster: TEAM5 },
  ch3_seg2: { label: '第 2 段 三处调查', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: P2, vars: [SEG1_DONE_VAR], roster: TEAM4, objectives: ['obj_ch3_prepare'] },
  ch3_seg3a: { label: '第 3 段 A 主街傍晚', map: 'map_main_street', spawn: 'spawn_from_backroom', flags: P3, vars: [SEG1_DONE_VAR, DUSK_VAR], roster: TEAM5, route: 'A', ...SEG3_THINGS },
  ch3_seg3b: { label: '第 3 段 B 主街傍晚（路障检定）', map: 'map_main_street', spawn: 'spawn_from_backroom', flags: P3, vars: [SEG1_DONE_VAR, DUSK_VAR], roster: TEAM5, route: 'B', ...SEG3_THINGS },
  ch3_seg4: { label: '第 4 段 东门十分钟', map: GATE_MAP, spawn: 'spawn_ch3_east_gate', flags: [...P3, 'flag_ch3_departed'], vars: [SEG1_DONE_VAR, DUSK_VAR], roster: TEAM5, ...SEG3_THINGS },
  ch3_seg5a: seg(5, 'A'), ch3_seg5b: seg(5, 'B'), ch3_seg6a: seg(6, 'A'), ch3_seg6b: seg(6, 'B'), ch3_seg7a: seg(7, 'A'), ch3_seg7b: seg(7, 'B'),
  ch3_seg8a: late(8, 'A'), ch3_seg8b: late(8, 'B'), ch3_seg9a: late(9, 'A'), ch3_seg9b: late(9, 'B'), ch3_ep_a: late(10, 'A'), ch3_ep_b: late(10, 'B'),
};

/** 前两章没做完的目标收起来，第三章从干净的目标栏开始 */
function closeOldObjectives(s: GameScene): void {
  const o = s.state.d.objectives;
  for (const id of o.active) if (!o.done.includes(id)) o.done.push(id);
  o.active = [];
}

/** 旧地图的物件状态重置（第三章按自己的初始状态摆），只记住捡过的东西，免得能再捡一次；第一章红光门的电量也不带过来 */
export function resetWorldForCh3(d: { world: StateData['world']; vars: StateData['vars'] }): void {
  for (const m of Object.values(d.world)) for (const [id, o] of Object.entries(m.objects)) if (o.taken) m.objects[id] = { taken: true }; else delete m.objects[id];
  delete d.vars.var_gate_power;
}

export function jumpToCh3(s: GameScene, key: string, route?: 'A' | 'B'): void {
  const p = CH3_PRESETS[key];
  if (!p) return;
  const r = route ?? p.route ?? 'A';
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  s.resetState();
  const st = s.state;
  if (r === 'B') st.setFlag('flag_ch1_keep_secret');
  st.applyEffect({ type: 'ch2_init', fresh: true });
  // 先标记第三章，免得补 flag 时第二章导演又动起来
  st.d.vars[PROLOGUE_VAR] = 1;
  for (const f of [...routeFlags(CH2_DONE_FLAGS, r), ...p.flags]) st.d.flags[f] = true;
  if (p.flags.includes('flag_ch3_seat_practice_done')) st.d.flags[r === 'A' ? 'flag_ch3_guardian_signed' : 'flag_ch3_no_guardian'] = true;
  for (const v of [...(p.vars ?? []), 'var_map_transitions', 'ch2_a_monday', 'ch2_b_monday']) st.d.vars[v] = 1;
  presetEnsureClues(st);
  const clue = (c: string) => { if (DATA.clues[c] && !st.d.clues.includes(c)) st.d.clues.push(c); };
  ROUTE_SEG2_DONE[r].clues.forEach(clue);
  for (const id of [SEG6_DEDUCTION, ...(p.deductions ?? [])]) { DATA.deductions[id]?.inputs.forEach(clue); if (!st.d.deductions.includes(id)) st.d.deductions.push(id); }
  (p.clues ?? []).forEach(clue);
  ensureBridgeFilm(st.d.clues);
  for (const it of ['item_crowbar_marlene', ...(p.badgeUsed ? [] : ['item_daniel_badge_active']), ...(p.items ?? [])]) if (DATA.items[it] && st.itemCount(it) <= 0) st.giveItem(it);
  if (st.itemCount('item_soda') < 3) st.giveItem('item_soda', 3 - st.itemCount('item_soda'));
  for (const m of ['map_main_street', 'map_library', 'map_police_station', 'map_photo_darkroom', 'map_gray_house', 'map_hardware_store']) st.unlockMap(m);
  closeOldObjectives(s);
  for (const o of p.objectives ?? []) st.addObjective(o);
  s.setRoster(p.roster, 'char_theo');
  s.loadMap(p.map, p.spawn, 'layer_real');
  s.hud.clearTransient();
}

/** 第二章刚演完：状态原样接过来，直接进第三章序章 */
export function enterCh3(s: GameScene): void {
  s.state.d.vars[PROLOGUE_VAR] = 1;
  ensureBridgeFilm(s.state.d.clues);
  resetWorldForCh3(s.state.d);
  s.gatePowerLocked = false;
  closeOldObjectives(s);
  s.setRoster(TEAM5, 'char_theo');
  for (const m of s.members) { m.map = null; m.hidden = false; m.hide_spot_id = null; m.switchable = true; m.grey_text = null; if (m !== s.active) m.mode = 'follow'; }
  s.loadMap('map_backroom', 'spawn_backroom_start', 'layer_real');
}
/** 第二章通关存档 → 第三章开头（标题"继续" / 读档） */
export function continueCh3FromSave(s: GameScene, save: SaveData): void {
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  s.resetState();
  s.state.load(saveToState(save));
  s.playTime = save.play_time_sec ?? 0;
  s.dlog.load(save.dialogue_log ?? []);
  s.visitedMaps = new Set(save.visited_maps ?? []);
  enterCh3(s);
}
