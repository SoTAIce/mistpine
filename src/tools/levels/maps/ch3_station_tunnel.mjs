// map_station_tunnel · 观测站地下通道（第三章第 5 段，红灯走廊）。56×14，现实 + 暗面。
// 设计：docs/levels/ch3_levels.md §1；机制：docs/mechanics/ch3_mechanics.md §1、§7、§8。碰撞和设计草图不同处见 docs/levels/ch3_b2_layout/README.md。
// 一条 3 格宽的东西走廊 y8–10；北壁龛是红灯门（5 格宽，躲藏点在两个后角），南壁龛放水桶 / 长椅。
// 现实层：铁闸 S2 (x19)、S1 (x33) 实心；暗面层：铁闸不存在。门（钥匙门、档案室门）用 blocker，开门的 flag 一设就撤。
import { Grid } from '../lib.mjs';

const W = 56, H = 14;
const real = new Grid(W, H, '#');
const carve = (x0, y0, x1, y1) => real.rect(x0, y0, x1, y1, 'o');

carve(46, 4, 53, 12);                 // 泵房
real.rect(49, 3, 51, 3, 'Q');         // 泵房外门 → 外围
real.rect(45, 8, 45, 10, 'U');        // 钥匙铁门（blocker）
carve(34, 8, 44, 10);                 // C1
carve(20, 8, 32, 10);                 // C2
carve(9, 8, 18, 10);                  // C3
carve(4, 5, 8, 12);                   // 大厅
real.rect(3, 7, 3, 9, 'U');           // 档案室门（blocker）
carve(42, 2, 44, 7);                  // F1 错路
carve(10, 2, 12, 7);                  // F2 错路
carve(36, 6, 40, 7);                  // N2（灯 1）
carve(29, 6, 33, 7);                  // N6（空壁龛，白板）
carve(22, 6, 26, 7);                  // N4（灯 2）
carve(14, 6, 18, 7);                  // N8（灯 3）
carve(36, 11, 42, 12);                // N1
carve(26, 11, 32, 12);                // N3
carve(20, 11, 24, 12);                // N7
carve(10, 11, 14, 12);                // N9
real.block(5, 12);                    // 大厅值班桌

const dark = real.clone();
dark.rect(19, 8, 19, 10, 'o');        // 暗面没有铁闸 S2
dark.rect(33, 8, 33, 10, 'o');        // 暗面没有铁闸 S1

const C3 = { requires_flag: 'flag_ch3_start' };
const R = { layer: 'real', sync: 'layer_only' };
const D = { layer: 'dark', sync: 'layer_only' };
// 第 9 段是过场（以斯拉救出后再进本图）：看守撤掉，岔口和检查点不再触发
const FLEE = { skip_if_flag: 'flag_ch3_ezra_freed' };
const clue = (id, ...extra) => [{ type: 'give_clue', clue: id }, ...extra];

/** 红灯门：灯在壁龛北墙上，正下方一格是站位 */
const redLamp = (id, x, section, charges, note) => ({
  type: 'gate', id, variant: 'red_lamp', state: 'off', charges, section, must_include: 'char_wren', x, y: 5,
  emp: { class: 'large', effect: 'repair_to', to_state: 'on', requires_state: 'off', channel_s: 2.0, consent: null, ignore_lock: false, collapse_mode: 'kneel_after_cross', invalid_bark: '灯丝是凉的，点不亮' },
  note,
});
const hide = (id, x, y, note) => ({ type: 'hide_spot', id, capacity: 2, x, y, ...(note ? { note } : {}) });
const barrel = (id, label, x, y, note) => ({ type: 'noise_target', id, radio_ok: true, radio_label: label, noise_radius: 80, x, y, note });
const guard = (id, npc, x, y, more) => ({ type: 'npc', id, npc, body: 'adult', watcher: true, fov_deg: 60, speed: 40, ...R, ...FLEE, x, y, ...more });
const bulb = (n, x, y) => ({ type: 'lamp', id: `lamp_tunnel_ambient_${n}`, state: 'on', color: 'red', ambient: true, radius: 0, ...R, x, y });
// 应急灯是暗白光：红色只留给红灯门，免得认错
const light = (id, x, y) => ({ type: 'lamp', id, state: 'on', radius: 40, ...R, x, y });

const objects = [
  // ───── 出生点 ─────
  { type: 'spawn', spawn_id: 'spawn_tunnel_a', x: 50, y: 6, note: '从外围泵房门进来；跟随者排在北面 (50,5)(50,4)，不压外门' },
  { type: 'spawn', spawn_id: 'spawn_tunnel_from_archive', x: 4, y: 7, note: '从档案室回来；在 G3 射程外（距 (4,12) 5 格整）' },
  { type: 'spawn', spawn_id: 'spawn_tunnel_b_support', layer: 'real', x: 24, y: 7, note: '段 B 留守者落点（灯 2 下方 2 格，两个躲藏点之间）' },
  { type: 'spawn', spawn_id: 'spawn_tunnel_c_support', layer: 'real', x: 16, y: 7, note: '段 C 留守者落点（灯 3 下方 2 格）' },

  // ───── 段 A：泵房 + C1 ─────
  { type: 'device', id: 'door_pump_key', device_type: 'card_reader', requires_item: 'item_daniel_badge_active', x: 45, y: 9, ...C3,
    on_use: [{ type: 'set_flag', flag: 'flag_ch3_key_door_open' }, { type: 'set_flag', flag: 'flag_ch3_gate_entered' }],
    text: '钥匙符号的铁门。门边的读卡器亮着红灯。', note: '站 (46,9)。3 格门 (45,8–10) 由 blocker col_tunnel_pump_door 挡着；flag_ch3_key_door_open 一设就开，不再关上（关上会把回 cp_tunnel_1 的人困在泵房）' },
  { type: 'pickup', id: 'pickup_tunnel_soda_1', tier: 'key', item: 'item_soda', count: 1, ...C3, x: 52, y: 5 },
  { type: 'inspect', id: 'inspect_tunnel_pump_room', tier: 'optional', ...C3, text: '两台矮胖的绿色泵机，阀轮上积着灰。管道一路伸进墙里。', x: 52, y: 8 },
  guard('npc_guard_tunnel_g1', 'npc_guard_security', 38, 9, { facing: 'left', patrol: '38,9;35,9', patrol_mode: 'pingpong', patrol_pause_s: 4, ...C3, note: '起点 (38,9) 朝西；单程 3 格 1.2 s，两端停 4 s，一圈约 10 s。视野盖满走廊，只能跟在背后或引开' }),
  redLamp('lamp_red_gate_1', 38, 'A', 1, '站 (38,6)。现实侧点亮'),
  hide('hide_tunnel_n2a', 36, 6), hide('hide_tunnel_n2b', 40, 6),
  { type: 'seat_goal', id: 'seat_goal_tunnel_1', goal_kind: 'waypoint', layer: 'real', x: 38, y: 7, note: '第一个岔口的正确落点：N2 壁龛里（从 (43,9) 约 5.4 格）' },
  hide('hide_tunnel_n1a', 36, 12), hide('hide_tunnel_n1b', 42, 12),
  barrel('noise_tunnel_barrel_1', '走廊的铁桶', 38, 12, 'G1 走进 N1 查看 10 s，背对走廊'),
  { type: 'rest_spot', id: 'rest_tunnel_1', rate_mul: 1.5, ...R, x: 40, y: 12, note: '站 (40,11)。到灯 1 约 7.3 格' },
  { type: 'door_locked', id: 'door_tunnel_boiler_locked', open: false, ...R, ...C3, x: 43, y: 1, text: '锁着。里面有人说话。', note: 'F1 尽头，无惩罚' },

  // ───── 段 B：C2 ─────
  redLamp('lamp_red_gate_2', 24, 'B', 2, '站 (24,6)。第一次从暗面侧点亮（段 A→B），第二次（段 B→C）免干扰'),
  hide('hide_tunnel_n4a', 22, 6), hide('hide_tunnel_n4b', 26, 6),
  hide('hide_tunnel_n6a', 30, 6), hide('hide_tunnel_n6b', 32, 6),
  { type: 'inspect', id: 'inspect_tunnel_whiteboard', tier: 'key', ...C3, ...R, text: '白板上贴着红色圆点的日程：周三 21:00 例行试验，周三 24:00 满开。', on_interact: clue('clue_wed_schedule'), x: 28, y: 7, note: '站 (28,8)，在 G2 巡逻线旁：等他走远或打水桶 2。可选线索' },
  guard('npc_guard_tunnel_g2', 'npc_guard_grey', 20, 9, { facing: 'right', patrol: '20,9;32,9', patrol_mode: 'pingpong', patrol_pause_s: 3, ...C3, note: '单程 12 格 4.8 s，停 3 s，一圈约 15.6 s' }),
  hide('hide_tunnel_n3a', 26, 12), hide('hide_tunnel_n3b', 30, 12),
  barrel('noise_tunnel_barrel_2', '走廊的铁桶', 28, 12, 'G2 走进 N3 查看 10 s，面朝南'),
  { type: 'pickup', id: 'pickup_tunnel_soda_2', tier: 'key', item: 'item_soda', count: 1, ...C3, x: 32, y: 12 },
  hide('hide_tunnel_n7a', 20, 12), hide('hide_tunnel_n7b', 24, 12),
  { type: 'rest_spot', id: 'rest_tunnel_2', rate_mul: 1.5, ...R, x: 22, y: 12, note: '站 (22,11)。到灯 2 约 7.3 格' },
  { type: 'inspect', id: 'inspect_tunnel_pipes', tier: 'optional', ...C3, ...R, text: '裸露的灰色管道沿着天花板往西走，接头处缠着旧胶布。', x: 20, y: 7, note: '站 (20,8)' },

  // ───── 段 C：C3 + 大厅 ─────
  redLamp('lamp_red_gate_3', 16, 'C', 1, '站 (16,6)。从暗面侧点亮'),
  hide('hide_tunnel_n8a', 14, 6), hide('hide_tunnel_n8b', 18, 6),
  { type: 'seat_goal', id: 'seat_goal_tunnel_2', goal_kind: 'waypoint', layer: 'real', x: 8, y: 8, note: '第二个岔口的正确落点：走廊口里侧、大厅东墙边（从 (12,9) 约 4.1 格，直线不蹭墙角，在 G3 射程外）' },
  guard('npc_guard_tunnel_late', 'npc_guard_security', 13, 9, { facing: 'right', patrol: '13,9;16,9', patrol_mode: 'pingpong', patrol_pause_s: 3, requires_flag: 'flag_ch3_gate_late', note: '第 4 段超时才出现' }),
  guard('npc_guard_tunnel_b', 'npc_guard_security', 4, 6, { facing: 'right', patrol: '4,6;7,6', patrol_mode: 'pingpong', patrol_pause_s: 3, requires_flag: 'flag_ch1_keep_secret', note: 'B 线多一名看守，守大厅北三排' }),
  hide('hide_tunnel_n9a', 10, 12), hide('hide_tunnel_n9b', 14, 12),
  barrel('noise_tunnel_barrel_3', '走廊的铁桶', 12, 12, '引 late 看守进 N9 10 s'),
  guard('npc_guard_tunnel_g3', 'npc_guard_grey', 4, 12, { facing: 'up', facing_seq: 'up,right,up,left', ...C3, note: '门卫，站岗不动，每 3 s 转头（程序只认 up/down/left/right）。射程 5 格：大厅南半部和门格 (3,8) 在内；门格 (3,7)、大厅北两排、走廊口 (9,8) 在外' }),
  { type: 'door_locked', id: 'door_tunnel_annex_locked', open: false, ...R, ...C3, x: 7, y: 13, text: '门牌写着"资料附楼"。锁着。', note: '站 (7,12)，错岔假门，无惩罚' },
  { type: 'door_locked', id: 'door_tunnel_dead_end_locked', open: false, ...R, ...C3, x: 11, y: 1, text: '锁着。门缝里没有光。', note: 'F2 尽头，无惩罚' },
  { type: 'device', id: 'door_archive_reader', device_type: 'card_reader', requires_item: 'item_hess_badge', ...C3, x: 3, y: 8,
    on_use: [{ type: 'set_flag', flag: 'flag_ch3_archive_door_open' }, { type: 'set_flag', flag: 'flag_ch3_red_lamp_route_done' }],
    text: '档案室的读卡门。', note: '站 (4,8)。3 格门 (3,7–9) 由 blocker col_tunnel_archive_door 挡着。无证（调试状态）时琼修读卡器 3 s 同样放行' },
  { type: 'pickup', id: 'pickup_tunnel_soda_3', tier: 'key', item: 'item_soda', count: 1, ...C3, x: 5, y: 5 },

  // ───── 灯光（氛围）─────
  ...[[9, 7], [13, 7], [21, 7], [27, 7], [34, 7], [41, 7]].map(([x, y], i) => bulb(i + 1, x, y)),
  light('lamp_tunnel_emergency_pump_n', 48, 5), light('lamp_tunnel_emergency_pump_s', 48, 11),
  light('lamp_tunnel_emergency_hall_n', 6, 5), light('lamp_tunnel_emergency_hall_s', 7, 11),

  // ───── 铁闸贴图（现实层；碰撞在瓦片层）─────
  { type: 'prop', id: 'prop_tunnel_shutter_s1', ...R, ...C3, span: '33,8,33,10', art_key: 'st_prop_tunnel_shutter', x: 33, y: 9 },
  { type: 'prop', id: 'prop_tunnel_shutter_s2', ...R, ...C3, span: '19,8,19,10', art_key: 'st_prop_tunnel_shutter', x: 19, y: 9 },

  // ───── 暗面叠影 ─────
  { type: 'monster', id: 'afterimage_tunnel_1', monster: 'monster_afterimage', patrol_path: 'path_tunnel_d1', start_state: 'PATROL', ...D, x: 29, y: 12 },
  { type: 'monster', id: 'afterimage_tunnel_2', monster: 'monster_afterimage', patrol_path: 'path_tunnel_d2', start_state: 'PATROL', ...D, x: 21, y: 12 },

  // ───── 第 9 段过场：三个静止镜头（西 → 东）。西奥开路、琼带路、菲利克斯扶雷恩、玛琳背以斯拉殿后 ─────
  // x 依次是 西奥、琼、菲利克斯、雷恩、玛琳；避开看守对象的摆放格 (13,9)(38,9)（看守过场里不在场）
  ...[[1, [18, 17, 15, 14, 12], 'C3 段'], [2, [30, 28, 26, 25, 23], 'C2 段'], [3, [43, 42, 40, 39, 37], 'C1 段']].flatMap(([n, xs, where]) => [
    ...['theo', 'june', 'felix', 'wren', 'marlene'].map((who, i) => ({ type: 'spawn', spawn_id: `spawn_ch3_flee${n}_${who}`, layer: 'real', x: xs[i], y: 9, note: `第 9 段过场镜头 ${n}（${where}）：${who}` })),
    { type: 'camera_point', id: `cam_ch3_flee${n}`, layer: 'real', sync: 'layer_only', unreachable_ok: true, x: xs[2] + 2, y: 8, note: `第 9 段过场镜头 ${n}，钉住不跟人` },
  ]),
];

const paths = [
  // 四人一队走不能和它在 3 格宽的走廊里错身：每趟拐进南壁龛最里面停 6 s（同一点写三次 = 停三回 2 s），走廊三行都离它 ≥ 2 格
  { id: 'path_tunnel_d1', pts: [[29, 12], [29, 12], [29, 12], [34, 9]], routed: true, note: '段 A→B 暗面行走（灯 1 → 灯 2）；停在 N3 里时整队能过' },
  { id: 'path_tunnel_d2', pts: [[21, 12], [21, 12], [21, 12], [17, 9]], routed: true, note: '段 B→C 暗面行走（灯 2 → 灯 3）；停在 N7 里时整队能过' },
];

const fork = (id, pull_to, x, y, w, h, call, more = {}) => ({ type: 'seat_fork', id, fork_id: id, pull_to, call_x: call[0], call_y: call[1], repeat_every_s: 45, wrong_branch_dead_end: true, layer: 'real', ...C3, x, y, w, h, ...more });

const triggers = [
  { type: 'blocker', id: 'col_tunnel_outer_door', requires_flag: 'flag_ch3_gate_entered', layer: 'real', x: 49, y: 3, w: 3, h: 1, note: '过了钥匙门，泵房外门锁死（运行时出口不认 skip_if_flag，要靠它挡）。门在最外圈，后面没有地方，不用标 blocks_sight' },
  { type: 'blocker', id: 'col_tunnel_pump_door', skip_if_flag: 'flag_ch3_key_door_open', blocks_sight: true, x: 45, y: 8, w: 1, h: 3, note: '钥匙铁门（两层）。整扇铁门，挡视线' },
  { type: 'blocker', id: 'col_tunnel_archive_door', skip_if_flag: 'flag_ch3_archive_door_open', blocks_sight: true, x: 3, y: 7, w: 1, h: 3, note: '档案室读卡门（两层）。整扇铁门，挡视线' },
  { type: 'exit', id: 'exit_tunnel_to_outskirts_pump', layer: 'real', skip_if_flag: 'flag_ch3_gate_entered', to_map: 'map_northridge_outskirts', to_spawn: 'spawn_ch3_pump_door', x: 49, y: 3, w: 3, h: 1 },
  { type: 'exit', id: 'exit_tunnel_to_archive', layer: 'real', requires_flag: 'flag_ch3_archive_door_open', to_map: 'map_station_archive', to_spawn: 'spawn_archive_in', x: 3, y: 7, w: 1, h: 3 },
  fork('trg_tunnel_fork_1', 'seat_goal_tunnel_1', 41, 8, 4, 3, [43, 9], { pa_call_flag: 'flag_ch3_pa_call_1', ...FLEE }),
  fork('trg_tunnel_fork_2', 'seat_goal_tunnel_2', 10, 8, 4, 3, [12, 9], FLEE),
  { type: 'checkpoint', cp_id: 'cp_tunnel_1', id: 'cp_tunnel_1', layer: 'real', ...FLEE, x: 46, y: 4, w: 8, h: 9, note: '泵房（进图时）' },
  { type: 'checkpoint', cp_id: 'cp_tunnel_2', id: 'cp_tunnel_2', layer: 'real', ...FLEE, x: 22, y: 6, w: 5, h: 5, note: '灯 2 壁龛 + 门前走廊（段 B 起点）' },
  { type: 'checkpoint', cp_id: 'cp_tunnel_3', id: 'cp_tunnel_3', layer: 'real', ...FLEE, x: 14, y: 6, w: 5, h: 5, note: '灯 3 壁龛 + 门前走廊（段 C 起点）' },
];

export default {
  id: 'map_station_tunnel', w: W, h: H,
  props: { outdoor: false, time_of_day: 'night', display_name: '观测站地下通道', music_real: 'bgm_northridge', music_dark: 'bgm_dark_tower', chapter: 3, dark_entry_limit: { char_theo: 1 } },
  real, dark, objects, paths, triggers,
  check: {
    gateStarts: false,
    variants: [
      { name: '钥匙门开、档案室门关', flags: ['flag_ch3_start', 'flag_ch3_key_door_open'], played: ['real'], starts: { real: ['spawn_tunnel_a', 'spawn_tunnel_b_support', 'spawn_tunnel_c_support'] }, exitLayers: { exit_tunnel_to_archive: [] } },
      { name: '全开', flags: ['flag_ch3_start', 'flag_ch3_key_door_open', 'flag_ch3_archive_door_open', 'flag_ch3_gate_late', 'flag_ch1_keep_secret'], played: ['real', 'dark'],
        starts: { real: ['spawn_tunnel_a', 'spawn_tunnel_b_support', 'spawn_tunnel_c_support'], dark: ['spawn_tunnel_c_support', 'spawn_tunnel_b_support'] },
        spawnCheck: { real: ['spawn_tunnel_a', 'spawn_tunnel_b_support', 'spawn_tunnel_c_support', 'spawn_tunnel_from_archive'] },
        skip: { dark: ['lamp_red_gate_1'] } },
      { name: '第 9 段过场', flags: ['flag_ch3_start', 'flag_ch3_key_door_open', 'flag_ch3_archive_door_open', 'flag_ch3_gate_entered', 'flag_ch3_ezra_freed'], played: ['real'], starts: { real: ['spawn_ch3_flee1_theo', 'spawn_ch3_flee2_theo', 'spawn_ch3_flee3_theo'] }, exitLayers: { exit_tunnel_to_outskirts_pump: [] },
        spawnCheck: { real: [1, 2, 3].flatMap((n) => ['theo', 'june', 'felix', 'wren', 'marlene'].map((w) => `spawn_ch3_flee${n}_${w}`)) } },
    ],
  },
};
