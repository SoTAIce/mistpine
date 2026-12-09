// 第二章调试跳段（整合验收用）：ch2_init（无存档默认）+ 各段开头需要的 flag / 队伍，传送到段落入口。
// 导演的第二章剧情串联还没做（director 只有第一章），这里只摆好状态，方便实机走图。
import type { GameScene } from '../scenes/GameScene';
import type { LayerId } from '../types/data';

interface Ch2Preset {
  label: string;
  map: string;
  spawn: string;
  layer?: LayerId;
  flags: string[];
  roster: string[];
  active?: string;
  strain?: number;
  route?: 'A' | 'B';
  after?: (s: GameScene) => void;
}

const TEAM = ['char_theo', 'char_june', 'char_felix', 'char_wren'];
const TEAM5 = [...TEAM, 'char_marlene'];
const SEG3 = ['flag_ch2_start', 'flag_ch2_wren_terms', 'flag_ch2_electroscope_built'];
const SEG4 = [...SEG3, 'flag_marlene_joined', 'flag_soda_box_open', 'flag_soda_transformer_fitted', 'flag_soda_sign_fixed', 'flag_ch2_gate_soda_open'];
const SEG5 = [...SEG4, 'flag_ch2_dark_shove_done', 'flag_ch2_dark_boards_pried', 'flag_ch2_booth_call', 'flag_dark_main_street_done', 'flag_ch2_bridge_lead'];

export const CH2_PRESETS: Record<string, Ch2Preset> = {
  ch2_seg1: { label: '第 1 段 后屋', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: ['flag_ch2_start'], roster: TEAM },
  ch2_seg3: { label: '第 3 段 主街（修招牌）', map: 'map_main_street', spawn: 'spawn_from_hardware', flags: SEG3, roster: TEAM5 },
  ch2_seg4: { label: '第 4 段 主街暗面', map: 'map_main_street', spawn: 'gate_main_street_soda', layer: 'layer_dark', flags: SEG4, roster: TEAM5, strain: 30 },
  ch2_seg5: { label: '第 5 段 河湾桥（暗面）', map: 'map_river_bridge', spawn: 'spawn_from_main_street', layer: 'layer_dark', flags: [...SEG5, 'flag_river_film_seen'], roster: TEAM5, strain: 40 },
  ch2_seg5_gap: { label: '第 5 段 桥上断口（合唱前）', map: 'map_river_bridge', spawn: 'spawn_cp_bridge_chase', layer: 'layer_dark', flags: [...SEG5, 'flag_river_film_seen', 'flag_ch2_bridge_gap_view'], roster: TEAM5, strain: 40 },
  ch2_seg6: { label: '第 6 段 图书馆', map: 'map_library', spawn: 'spawn_from_main_street', flags: [...SEG5, 'flag_ch2_bridge_revealed', 'flag_river_chorus_done'], roster: TEAM5 },
  ch2_seg7b: {
    label: '第 7 段 B 后屋（费恩搜查）', map: 'map_backroom', spawn: 'spawn_backroom_start', flags: [...SEG5, 'flag_ch2_bridge_revealed', 'flag_library_microfilm_read'], roster: TEAM5, route: 'B', strain: 82,
    after: (s) => s.ch2live.startFenn(),
  },
  ch2_seg8: { label: '第 8 段 暗房', map: 'map_photo_darkroom', spawn: 'spawn_from_photo_shop', flags: [...SEG5, 'flag_ch2_bridge_revealed', 'flag_library_microfilm_read'], roster: TEAM5, strain: 70 },
};

export function jumpToCh2(s: GameScene, key: string): void {
  const p = CH2_PRESETS[key];
  if (!p) return;
  s.modals.closeAll();
  s.hud.setVisible(true);
  s.director.reset();
  s.resetState();
  const st = s.state;
  if (p.route === 'B') st.setFlag('flag_ch1_keep_secret');
  st.applyEffect({ type: 'ch2_init', fresh: true });
  for (const f of p.flags) if (s.state.d.flags[f] === undefined) st.d.flags[f] = true;
  if (p.flags.includes('flag_marlene_joined')) st.giveItem('item_crowbar_marlene');
  st.giveItem('item_soda', 3);
  for (const m of ['map_main_street', 'map_river_bridge', 'map_library', 'map_police_station', 'map_photo_darkroom']) st.unlockMap(m);
  st.d.vars.var_map_transitions = 1;
  s.setRoster(p.roster, p.active ?? (p.layer === 'layer_dark' ? 'char_wren' : 'char_theo'));
  s.loadMap(p.map, p.spawn, p.layer ?? 'layer_real');
  const w = s.memberById('char_wren');
  if (w && p.strain !== undefined) w.strain = p.strain;
  p.after?.(s);
}
