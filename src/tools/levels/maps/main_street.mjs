// map_main_street · 主街（第 2 段、第 5 段前半）。64×20，东西向长街，可骑车（骑车约 8 s 走完，步行约 15 s）。
// 北侧店面：火箭街机厅 / 电话亭 / 派克照相馆 / 汽水招牌（药店）/ 赫斯五金店 / 警局。南侧是小公园。
// 出口：西 → 格雷家；东 → 学校；东北土路 → 松林边缘（推出"北岭水塔"后开放）。
// 暗面：第一章不能进入，只能在汽水招牌下窥视；布局一致，橱窗自动变黑镜子（_dark 图集）。
import { Grid, gid, chalkGid } from '../lib.mjs';

const W = 64, H = 20;
const real = new Grid(W, H, ' ');
// 北侧：屋顶两行 + 立面四行（y0..5），人行道 y6，路缘 y7，马路 y8..11，路缘 y12，人行道 y13，公园 y14..19
real.rect(0, 0, 63, 1, 'Y');
real.rect(0, 6, 63, 6, '_');
real.rect(0, 7, 63, 7, 'c');
real.rect(0, 8, 63, 11, '=');
for (let x = 0; x < W; x += 2) real.set(x, 9, '-');
real.rect(0, 12, 63, 12, 'c');
real.rect(0, 13, 63, 13, '_');
real.rect(0, 14, 63, 19, '.');

/** 店面：x0..x1，外墙材质，门 x（null = 没有门），窗字符 */
function shop(x0, x1, wall, doorX, win = 'W') {
  real.rect(x0, 0, x1, 0, '^');
  real.rect(x0, 1, x1, 1, 'v');
  real.rect(x0, 2, x1, 5, wall);
  for (let x = x0 + 1; x < x1; x += 2) real.set(x, 3, win);
  if (doorX != null) { real.set(doorX, 4, 'P'); real.set(doorX, 5, 'Q'); real.set(doorX, 3, wall); }
}
const MS = 'tiles_main_street';
const sign = (x, y, prefix, cols) => real.piece(x, y, MS, prefix, 1, cols, []);
shop(2, 11, 'T', 6, 'L');      // 火箭街机厅（亮着的窗）
sign(5, 2, 'sign_rocket', 2);
shop(15, 22, 'S', 18, 'L');    // 派克照相馆
sign(17, 2, 'sign_photo', 2);
real.piece(15, 3, MS, 'window_photo', 1, 2, []); // 橱窗里摆着旧相框
shop(24, 31, 'D', null);       // 药店（关着），墙上挂"汽水"红霓虹
sign(27, 3, 'sign_soda', 2);   // 坏了一半；sign_soda_flicker 交替由程序做
shop(33, 41, 'S', 37);         // 赫斯五金店
sign(36, 2, 'sign_hardware', 3);
real.piece(33, 3, MS, 'window_shop', 1, 2, []);
shop(43, 54, 'B', 48);         // 警局
sign(47, 2, 'sign_police', 2);
real.put(48, 6, gid(MS, 'police_steps'));            // 警局台阶（不挡路）
real.put(53, 5, gid(MS, 'flagpole_0_0')).put(53, 6, gid(MS, 'flagpole_1_0'), true); // 旗杆
// 店之间的空隙是树
for (const x of [0, 1, 12, 14, 23, 32, 42, 55, 56, 57, 60, 61, 62, 63]) real.rect(x, 2, x, 5, 'Y');
real.set(13, 2, 'Y').set(13, 3, 'Y');
// 电话亭 1×2（下半挡路）
real.set(13, 4, '_').set(13, 5, '_');
real.put(13, 4, gid(MS, 'phone_booth_0_0')).put(13, 5, gid(MS, 'phone_booth_1_0'), true);
// 路灯 1×2（立在人行道上，灯头叠在立面/树上）
for (const x of [23, 42]) { real.put(x, 5, gid(MS, 'street_lamp_0_0')); real.set(x, 6, '_'); real.put(x, 6, gid(MS, 'street_lamp_1_0'), true); }
// 东北土路 → 松林边缘（x58..59）
real.rect(58, 0, 59, 5, ':');
// 南侧公园：松树、长椅、邮筒
for (const [x, y] of [[3, 16], [9, 17], [16, 15], [22, 18], [29, 16], [35, 17], [41, 15], [47, 18], [53, 16], [60, 17]]) real.pine(x, y);
for (const x of [11, 25]) real.piece(x, 14, MS, 'bench', 1, 2);
real.put(44, 14, gid(MS, 'mailbox'), true);
real.rect(0, 19, 63, 19, 'Y');
real.rect(30, 15, 33, 18, ';');

// ───── 第二章地形（设计 docs/levels/ch2_levels.md §5.1；第一章里靠 blocker 封住，行为不变）─────
shop(60, 63, 'S', 62);                 // 图书馆立面（原来是四棵树）；门格 (62,4)(62,5)；招牌 sign_library 待美术（missing_tiles）
real.set(3, 16, '.').unput(3, 15);     // 河湾路：把 (3,16) 的松树挪走
real.rect(4, 14, 5, 19, ':');          // 河湾路土路 x4–5，南缘 (4–5,19) 开口（需要新瓦片 dirt_path，现用 dirt_a 占位）
real.rect(32, 2, 32, 5, ':');          // 汽水后巷：1 格宽、4 格深的死胡同，北端 (32,2) 是配电箱

const dark = real.clone();
// 暗面西南角：门框走廊只留 (4,17)(4,18) 一格宽，(3,·)(5,·) 实心
for (const [x, y] of [[3, 17], [3, 18], [5, 17], [5, 18]]) dark.set(x, y, 'y');
dark.set(16, 15, '.').unput(16, 14);   // 公园巡逻线 y15 上原来有一棵松树（16,15）：暗面里不存在
dark.rect(19, 6, 21, 7, 'M');          // 感光苔 moss_main_dark_a：x19–21,y6–7，手电照开（绕马路 y8–11 也行）
dark.put(27, 7, chalkGid('sym_arrow_down')); // 汽水招牌下地面上的"向下箭头"（photo_soda_sign 冲洗后看到）

const objects = [
  // 出生点：都在路缘 y7，避开门格（出口触发区）
  { type: 'spawn', spawn_id: 'spawn_from_backroom', x: 6, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_from_photo_shop', x: 18, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_from_hardware', x: 37, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_from_gray_house', x: 2, y: 10 },
  { type: 'spawn', spawn_id: 'spawn_from_school', x: 61, y: 10 },
  { type: 'spawn', spawn_id: 'spawn_from_forest', x: 58, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_main_street_van', x: 51, y: 9, note: '第 2.1 段白色货车停的位置（演出，开走）' },
  // NPC / 检定
  { type: 'npc', id: 'npc_sheriff_caldwell', npc: 'npc_sheriff_caldwell', dialogue: 'dlg_ch1_sheriff_check', body: 'adult', skip_if_flag: 'flag_ch1_complete', x: 49, y: 6 },
  { type: 'inspect', id: 'obj_sheriff_folder', tier: 'key', mark_bonus: true, bang_until: 'flag_gray_house_unlocked', skip_if_flag: 'flag_ch1_complete', text: '警长一直攥着一个牛皮纸文件夹。', x: 50, y: 6, note: 'check_sheriff 的 mark_target' },
  // 汽水招牌：不稳定红光点（只能窥视 / 拍照）
  { type: 'gate', id: 'gate_main_street_soda', state: 'unstable', open_when_flag: 'flag_ch2_gate_soda_open', x: 27, y: 6, note: '第二章：unstable → open，由 flag_ch2_gate_soda_open 驱动（三步修复见 device_soda_*）' },
  { type: 'photo_spot', id: 'photo_spot_soda_sign', photo_id: 'photo_soda_sign', skip_if_flag: 'flag_ch1_complete', requires_flag: 'flag_has_camera', highlight_flag: 'flag_knows_soda_spot', x: 27, y: 7 },
  { type: 'photo_secret', id: 'photo_secret_main_window', photo_id: 'photo_secret_window_reflection', requires_flag: 'flag_has_camera', x: 46, y: 6, note: 'D4 橱窗倒影里的人影；人行道上，离主线出口都远' },
  { type: 'echo_spot', id: 'echo_main_street_soda', skip_if_flag: 'flag_ch1_complete', layer: 'real', sync: 'layer_only', requires_tune: true, radio: 'radio_ezra_echo_soda', once: true, set_flags: ['flag_knows_soda_spot'], x: 27, y: 8,
    note: 'P3 路线 B：琼调频标亮后走近触发。马路上，不挡路' },
  { type: 'inspect', id: 'inspect_main_street_soda_sign', tier: 'optional', skip_if_flag: 'flag_ch2_start', text: '红色霓虹的"汽水"招牌，一半的灯管坏了，一闪一闪。', text_ch2_fixed: '现在亮得很稳。', x: 28, y: 5 },
  { type: 'inspect', id: 'inspect_main_street_phone_booth', tier: 'play', tier_if: 'obj_ch2_bridge_lead,obj_ch2_call_dad', game: 'phone', text: '公用电话亭。听筒里只有沙沙声。……沙沙声底下，好像有人在很远的地方慢慢数数。', x: 13, y: 5 },
  { type: 'inspect', id: 'inspect_main_street_police', tier: 'optional', text: '雾松镇警局。门口的告示板上，寻狗启事比通缉令还多。', x: 46, y: 5 },
];

// ───── 第二章对象（所有新对象带 requires_flag: flag_ch2_start / flag_ch1_*；ID 见 ch2_levels.md §5.1.4）─────
const C2 = { requires_flag: 'flag_ch2_start' };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_from_police', x: 48, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_from_library', x: 62, y: 7 },
  { type: 'spawn', spawn_id: 'spawn_from_river', x: 4, y: 18, note: '河湾路出来；现实层要在货车撤走后才站得到（暗面里是 door_frame_dark 的位置）' },
  { type: 'spawn', spawn_id: 'spawn_main_street_sheriff_b', layer: 'real', x: 19, y: 7, note: 'B 线：警长从警局方向（东）进画面，走到 (11,7) 停下拦人，路线 path_main_sheriff_b' },
  { type: 'spawn', spawn_id: 'spawn_main_dark_pushdemo', layer: 'dark', x: 10, y: 18, note: '推开教学：afterimage_main_dark_pushdemo 的出生位置' },
  // 汽水招牌三步（顺序固定：箱 → 变压器 → 干扰）
  { type: 'door_pry', id: 'door_pry_soda_box', layer: 'real', sync: 'layer_only', variant: 'bars', pry_s: 2, noise_radius: 64, open: false, tier: 'key', ...C2, x: 32, y: 2,
    on_pry: [{ type: 'set_flag', flag: 'flag_soda_box_open' }], text: '配电箱，被人用铁条焊死了。', note: '站 (32,3)。玛琳 door_pry 2 s（目标 obj_ch2_fix_sign 第 1 步）' },
  { type: 'device', id: 'device_soda_transformer', device_type: 'transformer', layer: 'real', state: 'burnt', repair_requires_item: 'item_transformer', repair_s: 3, tier: 'key', requires_flag: 'flag_soda_box_open', x: 32, y: 2,
    note: '站 (32,3)。琼修理 3 s（标记 1.5 s），消耗 1 个 item_transformer（对白给，保底 ensure_item）。箱开后才显示' },
  { type: 'device', id: 'device_soda_neon', device_type: 'neon_sign', layer: 'real', state: 'half_dead', mark_bonus: true, tier: 'key', ...C2,
    emp: { class: 'large', effect: 'power_on', to_state: 'lit', requires_flags_all: ['flag_soda_box_open', 'flag_soda_transformer_fitted'], consent: 'dlg_ch2_wren_consent_soda', consent_decline: true, ignore_lock: false, invalid_bark: '没有电，点不亮' },
    on_success: [{ type: 'set_flag', flag: 'flag_ch2_gate_soda_open' }], x: 28, y: 5, text: '红色霓虹的"汽水"招牌，氖管一半是死的。',
    note: '取代第一章 inspect_main_street_soda_sign 的位置；雷恩站 (27,8)（离 gate 32 px，80 px 射程内）；前两步没做完不画圈' },
  // 暗面：河湾路门框 / 木板 / 电话亭来电 / 汽水
  { type: 'door_frame_dark', id: 'door_frame_dark_a', layer: 'dark', sync: 'layer_only', ...C2, x: 4, y: 17, note: '"显影不完全"的门框，只留 1 格宽；现实里这格是路障栏' },
  { type: 'door_frame_dark', id: 'door_frame_dark_b', layer: 'dark', sync: 'layer_only', ...C2, x: 4, y: 18 },
  { type: 'door_pry', id: 'door_pry_main_dark_boards', layer: 'dark', sync: 'layer_only', variant: 'board', pry_s: 2, noise_radius: 64, open: false, tier: 'key', ...C2,
    on_pry: [{ type: 'set_flag', flag: 'flag_ch2_dark_boards_pried' }], text: '一摞钉死的木板，堵住了出口缝隙。', x: 4, y: 19,
    note: '只在暗面。door_pry 本身没有碰撞，挡路靠同 flag 的 blocker col_main_dark_boards（两格，Q-7）。撬开后导演生成 afterimage_main_dark_pushdemo，强制玛琳教学推开，推开后设 flag_ch2_dark_shove_done' },
  { type: 'inspect', id: 'inspect_main_street_dark_booth', tier: 'key', layer: 'dark', sync: 'layer_only', phone_incoming: 'incoming_dark_booth', requires_flag: 'flag_ch2_dark_shove_done', text: '电话亭。听筒是湿的。', x: 13, y: 5,
    note: '站 (13,6)。机制 §4.2：flag_ch2_dark_shove_done 后、暗面且 ≤ 8 格时响铃（20 s，最多 3 次，每 2 s 一圈 64 px）。公园巡逻线离电话亭 10 格，铃声不会引到叠影' },
  { type: 'pickup', id: 'pickup_main_dark_soda', layer: 'dark', item: 'item_soda', count: 1, ...C2, x: 16, y: 6, note: '暗面散落汽水之一（另一瓶在河湾桥西岸 (2,6)）' },
  { type: 'monster', id: 'afterimage_main_dark_park', monster: 'monster_afterimage', patrol_path: 'path_main_dark_park', start_state: 'PATROL', ...C2, x: 9, y: 15, note: '公园巡逻线 (9,15)↔(21,15)，单程 12 格 6 s，两端各停 2 s；离门框 87 px，不进玩家路线' },
  { type: 'monster', id: 'afterimage_main_dark_pushdemo', monster: 'monster_afterimage', patrol_path: 'path_main_ref_pushdemo', start_state: 'CHASE', requires_flag: 'flag_ch2_dark_pushdemo', x: 10, y: 18, note: '剧本叠影：撬开木板后由导演 spawnMapMonster（置 flag_ch2_dark_pushdemo），CHASE 冲向队伍，强制教学推开' },
  // 货车封路（现实，flag_dark_main_street_done 之前封死）
  { type: 'prop', id: 'blocker_main_van_a', layer: 'real', sync: 'layer_only', span: '2,16,3,18', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_dark_main_street_done', x: 3, y: 17, note: '白色货车 A（2–3,16–18）；碰撞见 triggers 里 col_main_van_a' },
  { type: 'prop', id: 'blocker_main_van_b', layer: 'real', sync: 'layer_only', span: '6,16,7,18', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_dark_main_street_done', x: 7, y: 17, note: '白色货车 B（6–7,16–18）' },
  // B 线：警长拦人；A 线：警局 / 图书馆 / 河湾路出口见 triggers
);
const paths = [
  { id: 'path_main_dark_park', pts: [[9, 15], [21, 15]], note: '第 4 段暗面公园巡逻线（和 afterimage_main_dark_park 对应）' },
  { id: 'path_main_sheriff_b', loop: false, pts: [[19, 7], [11, 7]], note: 'B 线警长走位：从东边进画面走到拦人点（剧本，3 秒内走完）' },
  { id: 'path_main_ref_pushdemo', loop: false, pts: [[10, 18], [6, 16], [5, 16]], note: '参考：推开教学叠影的冲刺路线（剧本）' },
];
const triggers = [
  { type: 'exit', id: 'exit_main_street_to_police', to_map: 'map_police_station', to_spawn: 'spawn_from_main_street', requires_flag: 'flag_ch1_trust_adults', x: 48, y: 5, w: 1, h: 1, note: 'A 线进警局；B 线整章锁（门上文本"警长说周一之前不知道你们在哪"）' },
  { type: 'exit', id: 'exit_main_street_to_library', to_map: 'map_library', to_spawn: 'spawn_from_main_street', ...C2, x: 62, y: 5, w: 1, h: 1 },
  { type: 'exit', id: 'exit_main_street_to_river', to_map: 'map_river_bridge', to_spawn: 'spawn_from_main_street', ...C2, x: 4, y: 19, w: 2, h: 1, note: '现实层货车撤走后通；暗面是第 4 段的出口（木板撬开后）' },
  { type: 'blocker', id: 'col_main_van_a', layer: 'real', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_dark_main_street_done', x: 2, y: 16, w: 2, h: 3, note: '货车 A 碰撞（hide_if_flag flag_dark_main_street_done：货车撤走）' },
  { type: 'blocker', id: 'col_main_van_b', layer: 'real', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_dark_main_street_done', x: 6, y: 16, w: 2, h: 3, note: '货车 B 碰撞' },
  { type: 'blocker', id: 'col_main_barrier', layer: 'real', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_dark_main_street_done', x: 4, y: 17, w: 2, h: 2, note: '两辆货车中间的路障栏（现实）' },
  { type: 'blocker', id: 'col_main_river_closed', layer: 'real', skip_if_flag: 'flag_ch2_start', x: 4, y: 19, w: 2, h: 1, note: '第一章里河湾路出口缝隙是封死的（第二章开始后才开）' },
  { type: 'blocker', id: 'col_main_alley_closed', layer: 'both', skip_if_flag: 'flag_ch2_start', x: 32, y: 2, w: 1, h: 4, note: '第一章里汽水后巷是封死的（原来是一棵树）' },
  { type: 'blocker', id: 'col_main_dark_boards', layer: 'dark', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_ch2_dark_boards_pried', x: 4, y: 19, w: 2, h: 1, note: '暗面钉死的木板碰撞：出口 x4–5 两格都挡（Q-7），撬开 door_pry_main_dark_boards 后两格一起放行' },
  { type: 'trigger', id: 'trg_street_sheriff_stop', layer: 'real', requires_flag: 'flag_ch1_keep_secret', skip_if_flag: 'flag_ch2_sheriff_cold', x: 8, y: 6, w: 2, h: 2, note: 'B 线第 2 段：玩家第一次从街机厅门口 (6,5) 上主街、往警局方向（东）走约 3 格 (x8–9,y6–7) 触发；警长从 spawn_main_street_sheriff_b (19,7) 沿 path_main_sheriff_b 走到 (11,7) 拦人。条件：flag_ch1_keep_secret（requires）+ 没设过 flag_ch2_sheriff_cold（skip，拦截结局设它）；导演还需判断 flag_ch2_start（第一章没有 ch2 flag 时不要响应）' },
  { type: 'trigger', id: 'trg_main_dark_frame', layer: 'dark', ...C2, x: 3, y: 16, w: 3, h: 3, note: '暗面门框 door_frame_dark_a/b (4,17)(4,18) 附近，播 dlg_ch2_dark_frame（一次）' },
  { type: 'checkpoint', cp_id: 'cp_main_street_dark', id: 'cp_main_street_dark', layer: 'dark', ...C2, x: 24, y: 6, w: 7, h: 2 },
  { type: 'trigger', id: 'trg_main_dark_peek_teach', layer: 'dark', ...C2, x: 26, y: 10, w: 3, h: 3, note: '雷恩窥视教学站点：从这里窥视能看到公园方向 (9–21,15) 的叠影巡逻线（X 键，无需红光点）' },
  { type: 'trigger', id: 'trg_main_dark_booth', layer: 'dark', ...C2, x: 10, y: 5, w: 7, h: 4, note: '暗面电话亭来电触发区（响铃判定按机制 §4.2：≤ 8 格）' },
  { type: 'exit', id: 'exit_main_street_to_backroom', to_map: 'map_backroom', to_spawn: 'spawn_from_main_street', x: 6, y: 5, w: 1, h: 1, note: '街机厅正门：直接进后屋（大堂不做成场景）' },
  { type: 'exit', id: 'exit_main_street_to_photo_shop', to_map: 'map_photo_shop', to_spawn: 'spawn_from_main_street', x: 18, y: 5, w: 1, h: 1 },
  { type: 'exit', id: 'exit_main_street_to_hardware', to_map: 'map_hardware_store', to_spawn: 'spawn_from_main_street', x: 37, y: 5, w: 1, h: 1 },
  { type: 'exit', id: 'exit_main_street_to_gray_house', to_map: 'map_gray_house', to_spawn: 'spawn_from_main_street', requires_flag: 'flag_gray_house_unlocked', x: 0, y: 8, w: 1, h: 4 },
  { type: 'exit', id: 'exit_main_street_to_school', to_map: 'map_school', to_spawn: 'spawn_from_main_street', x: 63, y: 8, w: 1, h: 4 },
  { type: 'exit', id: 'exit_main_street_to_forest', to_map: 'map_forest_edge', to_spawn: 'spawn_from_main_street', requires_flag: 'flag_deduced_tower', x: 58, y: 0, w: 2, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_main_street', id: 'cp_main_street', x: 2, y: 6, w: 10, h: 2 },
  { type: 'trigger', id: 'trg_main_street_bike_hint', x: 4, y: 6, w: 5, h: 2, note: '第 2 段出后屋：提示 B 骑车' },
  { type: 'trigger', id: 'trg_main_street_soda_peek', x: 25, y: 6, w: 5, h: 3, note: '靠近汽水招牌：提示可以窥视（X）' },
];

// ───── 第三章第 2 段跑图 + 第 3 段傍晚（requires_flag: flag_ch3_start；设计 ch3_levels.md §4.6）：布景和站位，不改碰撞，不改背景 ─────
// 第二章遗留 trg_street_sheriff_stop（B 线，靠 flag_ch2_sheriff_cold 防重复）：只能挂一个 skip_if_flag，没加 flag_ch2_complete → 写给程序（交接 §P9）。
const C3 = { requires_flag: 'flag_ch3_start' };
objects.push(
  ...[[1, 5, 10], [2, 7, 10], [3, 9, 10], [4, 6, 12], [5, 8, 12]].map(([n, x, y]) => ({ type: 'spawn', spawn_id: `spawn_ch3_street_squad_${n}`, layer: 'real', x, y, note: '第 3 段整队站位（马路上空旷处，间隔 ≥ 1 格）' })),
  { type: 'npc', id: 'npc_gus_albright', npc: 'npc_gus_albright', dialogue: 'dlg_ch3_gus_street', body: 'adult', ...C3, layer: 'real', sync: 'layer_only', x: 7, y: 8, note: '古斯第三章位置：在后屋门口外的马路边，离 exit_main_street_to_backroom (6,5) 3 格；对讲机基站接到后屋' },
  { type: 'inspect', id: 'inspect_ch3_gus_board', tier: 'key', ...C3, layer: 'real', sync: 'layer_only', text: '古斯的黑板上用粉笔写着五个名字。最下面一行：今晚没人落单。', x: 4, y: 8, note: '站 (4,9)。避开 trg_main_street_bike_hint x4–8,y6–7（触发区，不挡）' },
  { type: 'prop', id: 'prop_ch3_pickup', layer: 'real', sync: 'layer_only', ...C3, span: '11,13,13,14', art_key: 'st_prop_ch3_pickup', x: 12, y: 13, note: '玛琳的老皮卡（俯视，车斗里五个小人）。演出道具，没有碰撞' },
  { type: 'inspect', id: 'inspect_ch3_pickup', tier: 'key', ...C3, layer: 'real', sync: 'layer_only', text: '玛琳拍了拍车斗。"上来。"', x: 12, y: 13, note: '站 (12,12)。互动 → 5 人上车 → 淡出（flag_ch3_departed）' },
  ...[10, 13, 16, 20, 22, 30, 33, 35, 39, 42, 44, 46].map((x, i) => ({ type: 'prop', id: `prop_ch3_pumpkin_${i + 1}`, layer: 'real', sync: 'layer_only', ...C3, span: `${x},6,${x},6`, art_key: `st_prop_ch3_pumpkin_${['smile', 'tri', 'round'][i % 3]}`, x, y: 6, note: '南瓜灯（3 种脸，亮/灭）；人行道沿墙，无碰撞，不挡 y6–7 的可走宽度' })),
  ...[['a', 14, 7], ['b', 25, 7], ['c', 33, 7], ['d', 42, 7]].map(([k, x, y]) => ({ type: 'npc', id: `npc_ch3_kid_${k}`, npc: 'npc_ch3_kid', body: 'child', decor: true, wander: true, wander_radius: 3, ...C3, layer: 'real', sync: 'layer_only', x, y, note: '装饰小孩（提小桶的普通小孩，不可交互，随机慢走；不要变装造型，致敬边界）' })),
);

export default {
  id: 'map_main_street', w: W, h: H,
  props: { outdoor: true, time_of_day: 'morning', time_of_day_ch2: 'noon', time_of_day_ch2_seg4: 'afternoon', time_of_day_ch3: 'dusk', display_name: '主街', music_real: 'bgm_main_street', music_dark: 'bgm_dark_street' },
  real, dark, objects, paths, triggers,
  check: {
    played: ['real'],
    starts: { real: ['spawn_from_backroom'] },
    spawnCheck: { real: ['spawn_from_photo_shop', 'spawn_from_hardware', 'spawn_from_gray_house', 'spawn_from_school', 'spawn_from_forest'] },
    variants: [
      { name: '第一章', flags: [] },
      // 第二章货车在：河湾路现实层封死，暗面从汽水招牌红光点开始，撬开木板后可走到出口（没撬时出口两格被 col_main_dark_boards 挡死）
      { name: '第二章·货车在', flags: ['flag_ch2_start', 'flag_ch1_trust_adults', 'flag_ch1_keep_secret', 'flag_soda_box_open', 'flag_ch2_dark_boards_pried'], played: ['real', 'dark'],
        exitLayers: { exit_main_street_to_river: ['dark'] }, spawnCheck: { real: ['spawn_from_photo_shop', 'spawn_from_hardware', 'spawn_from_police', 'spawn_from_library', 'spawn_main_street_sheriff_b'], dark: ['spawn_from_river', 'spawn_main_dark_pushdemo'] } },
      { name: '第三章（傍晚）', flags: ['flag_ch2_start', 'flag_dark_main_street_done', 'flag_ch1_trust_adults', 'flag_ch1_keep_secret', 'flag_soda_box_open', 'flag_ch2_complete', 'flag_ch3_start'], played: ['real'],
        spawnCheck: { real: ['spawn_from_river', 'spawn_from_police', 'spawn_from_library', 'spawn_ch3_street_squad_1', 'spawn_ch3_street_squad_2', 'spawn_ch3_street_squad_3', 'spawn_ch3_street_squad_4', 'spawn_ch3_street_squad_5'] } },
      { name: '第二章·货车撤走', flags: ['flag_ch2_start', 'flag_dark_main_street_done', 'flag_ch1_trust_adults', 'flag_ch1_keep_secret', 'flag_soda_box_open'], played: ['real'],
        spawnCheck: { real: ['spawn_from_river', 'spawn_from_police', 'spawn_from_library'] } },
    ],
  },
};
