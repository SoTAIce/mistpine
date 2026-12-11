// 调试：跳到第一章各段开头（状态按"正常玩到这里"的样子准备好）。
import type { GameScene } from '../scenes/GameScene';
import type { LayerId } from '../types/data';

interface Preset {
  label: string;
  flags: string[];
  items?: Record<string, number>;
  clues?: string[];
  deductions?: string[];
  objectives?: { active: string[]; done: string[] };
  ev?: string[];
  world?: Record<string, Record<string, Record<string, unknown>>>;
  film?: string[];
  roster?: string[];
  gatePower?: number;
  map: string;
  /** 起点检查点（不写就用进图检查点）；从暗面开始的段落要写，否则会回到现实层的进图检查点 */
  checkpoint?: string;
  spawn: string;
  layer?: LayerId;
}

const BASE_ITEMS = { item_pebble: 15, item_walkie_talkie: 1, item_clipboard: 1 };

const P1 = ['flag_prologue_done'];
const P2 = [...P1, 'flag_ezra_missing_known', 'flag_theo_resolve', 'flag_first_dest_main_street', 'flag_backroom_open_done', 'flag_clueboard_unlocked', 'flag_backroom_door_open'];
const P3 = [...P2, 'flag_sheriff_check_pass', 'flag_gray_house_unlocked', 'flag_met_pike', 'flag_has_gray_spot_photos', 'flag_showed_gray_spot_photos', 'flag_met_marlene'];
// 第 3 段走完：车库相纸必须先冲出来才拿得到相机（obj_visit_gray_house 第 3 步），所以第 4 段起都带上
const P4 = [...P3, 'flag_met_ruth', 'flag_ruth_camera_offered', 'flag_garage_safelight_wrapped', 'flag_lamp_gray_safelight_fitted', 'flag_contact_sheet_developed', 'flag_has_camera', 'flag_photo_ezra_room', 'flag_has_father_badge'];
const P4D = [...P4, 'flag_otis_let_in', 'flag_entered_school', 'flag_school_blackout', 'flag_school_gate_repaired', 'flag_first_cross'];
const P5 = [...P4D, 'flag_saw_afterimage', 'flag_school_chase_started', 'flag_school_dark_done', 'flag_knows_soda_spot', 'flag_photo_soda_sign'];
const P6 = [...P5, 'flag_film_collected', 'flag_photos_collected', 'flag_developed_photo_ezra_room', 'flag_developed_photo_soda_sign', 'flag_deduced_message_1', 'flag_deduced_tower', 'flag_ch1_keep_secret'];
const P6D = [...P6, 'flag_forest_arrived', 'flag_made_red_gate'];
const P6O = [...P6D, 'flag_reply_key_sent', 'flag_burn_tower_wall_sym_key'];
const PE = [...P6O, 'flag_found_ezra', 'flag_saw_guardian', 'flag_ch1_escape_done'];

const C2 = ['clue_ezra_missing'];
const C3 = [...C2, 'clue_darkroom_locked', 'clue_gray_spot_photos'];
const C4 = [...C3, 'clue_fenn_visit', 'clue_father_badge', 'clue_ezra_contact_sheet'];
const C5 = [...C4, 'clue_symbol_tower', 'clue_how_ezra_vanished'];
const C6 = [...C5, 'clue_symbol_drop', 'clue_symbol_arrow_down'];
const I3 = { ...BASE_ITEMS, item_battery: 2 };
const I4 = { ...I3, item_battery: 3, item_gm_notebook: 1, item_spell_cards: 1, item_red_cellophane: 1, item_dad_camera: 1, item_film_roll: 1 };
const I6 = { ...I4, item_film_roll: 0, item_battery: 3 };
// 6.1 小屋红光门做好时红玻璃纸挂上去就消耗了（director.makeCabinGate），之后的预设不能再带（云端测试 A-13）
const I6D = { ...I6, item_red_cellophane: 0 };

export const PRESETS: Record<string, Preset> = {
  seg2: { label: '第 2 段 · 主街', flags: P2, items: BASE_ITEMS, clues: C2, objectives: { active: ['obj_find_out'], done: ['obj_prologue', 'obj_leave_backroom'] }, map: 'map_main_street', spawn: 'spawn_from_backroom' },
  seg3: { label: '第 3 段 · 格雷家', flags: P3, items: I3, clues: C3, ev: ['main_street_arrive'], objectives: { active: ['obj_visit_gray_house'], done: ['obj_find_out'] }, map: 'map_gray_house', spawn: 'spawn_from_main_street' },
  seg4: { label: '第 4 段 · 学校（4.1）', flags: P4, items: I4, clues: C4, ev: ['main_street_arrive', 'fenn_cutscene', 'gray_bedroom'], film: ['photo_ezra_room', 'photo_soda_sign'], objectives: { active: ['obj_enter_school', 'obj_find_fourth_spot'], done: ['obj_visit_gray_house', 'obj_photo_ezra_room', 'obj_garage_darkroom'] }, map: 'map_school', spawn: 'spawn_from_main_street' },
  seg4d: {
    label: '第 4 段 · 暗面学校（4.3）', flags: P4D, items: I4, clues: C4, ev: ['main_street_arrive', 'fenn_cutscene', 'gray_bedroom', 'otis_zone', 'darkroom_enter', 'school_dark_arrival'], film: ['photo_ezra_room', 'photo_soda_sign'],
    objectives: { active: ['obj_school_dark', 'obj_find_fourth_spot'], done: ['obj_enter_school', 'obj_school_darkroom', 'obj_garage_darkroom'] },
    world: { map_school: { gate_school_darkroom: { state: 'open' }, door_school_front: { open: true }, door_school_darkroom: { open: true }, echo_school_darkroom: { done: true } } },
    map: 'map_school', spawn: 'spawn_school_dark_entry', layer: 'layer_dark', checkpoint: 'cp_school_dark_entry',
  },
  seg5: {
    label: '第 5 段 · 照相馆', flags: P5, items: I4, clues: C5, ev: ['main_street_arrive', 'fenn_cutscene', 'gray_bedroom', 'otis_zone', 'darkroom_enter', 'school_dark_arrival', 'tut_sound', 'tut_moss', 'tut_hide', 'left_school_after_dark'], film: ['photo_ezra_room', 'photo_soda_sign'],
    objectives: { active: ['obj_develop'], done: ['obj_school_dark', 'obj_garage_darkroom', 'obj_find_fourth_spot'] },
    world: { map_school: { gate_school_darkroom: { state: 'closed' }, door_school_front: { open: true } } },
    map: 'map_photo_shop', spawn: 'spawn_from_main_street',
  },
  seg6: {
    label: '第 6 段 · 松林边缘', flags: P6, items: I6, clues: C6, deductions: ['deduce_ezra_message_1', 'deduce_northridge_tower'], ev: ['main_street_arrive', 'backroom_photos', 'photos_ready'],
    objectives: { active: ['obj_go_northridge'], done: ['obj_develop', 'obj_decode'] }, map: 'map_forest_edge', spawn: 'spawn_from_main_street',
  },
  seg6d: {
    label: '第 6 段 · 小屋红光门已开（6.2）', flags: P6D, items: I6D, clues: C6, deductions: ['deduce_ezra_message_1', 'deduce_northridge_tower'], ev: ['main_street_arrive', 'backroom_photos', 'forest_arrive', 'forest_fence'],
    objectives: { active: ['obj_reply'], done: ['obj_go_northridge', 'obj_red_gate'] },
    world: { map_forest_edge: { gate_forest_cabin: { state: 'open' } } }, gatePower: 100,
    map: 'map_forest_edge', spawn: 'spawn_forest_cabin',
  },
  seg6o: {
    label: '第 6 段 · 北岭外围（6.3）', flags: P6O, items: I6D, clues: C6, deductions: ['deduce_ezra_message_1', 'deduce_northridge_tower'], ev: ['main_street_arrive', 'backroom_photos', 'forest_arrive', 'forest_fence', 'forest_dark_arrival', 'dark_clearing'],
    objectives: { active: ['obj_find_ezra'], done: ['obj_reply'] }, roster: ['char_theo', 'char_felix'],
    world: { map_forest_edge: { gate_forest_cabin: { state: 'open' }, burn_tower_wall: { burned: 'sym_key' } } }, gatePower: 70,
    map: 'map_northridge_outskirts', spawn: 'spawn_from_forest', layer: 'layer_dark',
  },
  epilogue: {
    label: '尾声 · 后屋', flags: PE, items: I6D, clues: [...C6, 'clue_ezra_warning'], deductions: ['deduce_ezra_message_1', 'deduce_northridge_tower'], ev: ['main_street_arrive', 'backroom_photos'],
    objectives: { active: [], done: ['obj_escape'] }, map: 'map_backroom', spawn: 'spawn_backroom_epilogue',
  },
};

export const SEGMENT_KEYS: { key: string; label: string }[] = [
  { key: 'prologue', label: '序章 · 暗房' },
  { key: 'seg1', label: '第 1 段 · 后屋' },
  ...Object.entries(PRESETS).map(([key, p]) => ({ key, label: p.label })),
];

export function jumpToSegment(s: GameScene, key: string): void {
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  if (key === 'prologue') { s.newGame(); return; }
  s.resetState();
  for (const v of doneVarsFor(key)) s.state.d.vars[v] = 1;
  if (key === 'seg1') {
    s.state.setFlag('flag_prologue_done');
    s.director.startSeg1();
    return;
  }
  const p = PRESETS[key];
  const st = s.state;
  for (const f of p.flags) st.d.flags[f] = true;
  for (const [id, n] of Object.entries(p.items ?? BASE_ITEMS)) if (n > 0) st.d.inventory.items[id] = n;
  st.d.clues = [...(p.clues ?? [])];
  st.d.deductions = [...(p.deductions ?? [])];
  st.d.objectives = { active: [...(p.objectives?.active ?? [])], done: [...(p.objectives?.done ?? [])] };
  for (const e of p.ev ?? []) st.d.vars[`ev_${e}`] = 1;
  // 第 1 段的线索板教学强制打开过一次：之后的段落都算看过后屋那块板（A-10）
  if (p.flags.includes('flag_clueboard_unlocked')) st.d.vars.ev_clueboard_opened = 1;
  for (const [map, objs] of Object.entries(p.world ?? {})) st.d.world[map] = { objects: JSON.parse(JSON.stringify(objs)) };
  if (p.film) { st.d.film.exposures = [...p.film]; st.d.film.shots = p.film.length; }
  if (p.gatePower !== undefined) s.gatePower = p.gatePower;
  st.d.vars.var_map_transitions = 1;
  s.setRoster(p.roster ?? ['char_theo', 'char_june', 'char_felix'], 'char_theo');
  s.loadMap(p.map, p.spawn, p.layer ?? 'layer_real');
  if (p.checkpoint) s.setCheckpoint(p.checkpoint);
  s.debug.dirty();
}

/**
 * 跳段时把"正常玩到这里已经调查过 / 做过"的东西补上（2026-12-10 用户反馈：进学校后又被要求冲洗相纸）：
 * 序章以斯拉已经用过学校暗房的放大机和显影盘；第 3 段已经在车库冲过相纸。没补的话这些 K 级调查点会重新亮"!"。
 */
export const DONE_BEFORE: { from: string; vars: string[] }[] = [
  { from: 'seg1', vars: ['ev_prologue_enlarger', 'ev_prologue_trays', 'insp_inspect_darkroom_enlarger', 'insp_inspect_darkroom_trays'] },
  { from: 'seg4', vars: ['insp_inspect_gray_garage_enlarger', 'insp_inspect_gray_garage_tray', 'ev_garage_enter'] },
];
const ORDER = ['seg1', 'seg2', 'seg3', 'seg4', 'seg4d', 'seg5', 'seg6', 'seg6d', 'seg6o', 'epilogue'];
export function doneVarsFor(key: string): string[] {
  const i = ORDER.indexOf(key);
  if (i < 0) return [];
  return DONE_BEFORE.filter((d) => ORDER.indexOf(d.from) <= i).flatMap((d) => d.vars);
}
