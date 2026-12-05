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

const dark = real.clone();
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
  { type: 'npc', id: 'npc_sheriff_caldwell', npc: 'npc_sheriff_caldwell', dialogue: 'dlg_ch1_sheriff_check', body: 'adult', x: 49, y: 6 },
  { type: 'inspect', id: 'obj_sheriff_folder', tier: 'key', mark_bonus: true, text: '警长一直攥着一个牛皮纸文件夹。', x: 50, y: 6, note: 'check_sheriff 的 mark_target' },
  // 汽水招牌：不稳定红光点（只能窥视 / 拍照）
  { type: 'gate', id: 'gate_main_street_soda', state: 'unstable', x: 27, y: 6 },
  { type: 'photo_spot', id: 'photo_spot_soda_sign', photo_id: 'photo_soda_sign', requires_flag: 'flag_has_camera', highlight_flag: 'flag_knows_soda_spot', x: 27, y: 7 },
  { type: 'photo_secret', id: 'photo_secret_main_window', photo_id: 'photo_secret_window_reflection', requires_flag: 'flag_has_camera', x: 46, y: 6, note: 'D4 橱窗倒影里的人影；人行道上，离主线出口都远' },
  { type: 'echo_spot', id: 'echo_main_street_soda', layer: 'real', sync: 'layer_only', requires_tune: true, radio: 'radio_ezra_echo_soda', once: true, set_flags: ['flag_knows_soda_spot'], x: 27, y: 8,
    note: 'P3 路线 B：琼调频标亮后走近触发。马路上，不挡路' },
  { type: 'inspect', id: 'inspect_main_street_soda_sign', tier: 'optional', text: '红色霓虹的"汽水"招牌，一半的灯管坏了，一闪一闪。', x: 28, y: 5 },
  { type: 'inspect', id: 'inspect_main_street_phone_booth', tier: 'play', game: 'phone', text: '公用电话亭。听筒里只有沙沙声。……沙沙声底下，好像有人在很远的地方慢慢数数。', x: 13, y: 5 },
  { type: 'inspect', id: 'inspect_main_street_police', tier: 'optional', text: '雾松镇警局。门口的告示板上，寻狗启事比通缉令还多。', x: 46, y: 5 },
];

const triggers = [
  { type: 'exit', id: 'exit_main_street_to_backroom', to_map: 'map_backroom', to_spawn: 'spawn_from_main_street', x: 6, y: 5, w: 1, h: 1, note: '街机厅正门：直接进后屋（大堂不做成场景）' },
  { type: 'exit', id: 'exit_main_street_to_photo_shop', to_map: 'map_photo_shop', to_spawn: 'spawn_from_main_street', x: 18, y: 5, w: 1, h: 1 },
  { type: 'exit', id: 'exit_main_street_to_hardware', to_map: 'map_hardware_store', to_spawn: 'spawn_from_main_street', x: 37, y: 5, w: 1, h: 1 },
  { type: 'exit', id: 'exit_main_street_to_gray_house', to_map: 'map_gray_house', to_spawn: 'spawn_from_main_street', requires_flag: 'flag_gray_house_unlocked', x: 0, y: 8, w: 1, h: 4 },
  { type: 'exit', id: 'exit_main_street_to_school', to_map: 'map_school', to_spawn: 'spawn_from_main_street', x: 63, y: 8, w: 1, h: 4 },
  { type: 'exit', id: 'exit_main_street_to_forest', to_map: 'map_forest_edge', to_spawn: 'spawn_from_main_street', requires_flag: 'flag_deduced_tower', x: 58, y: 0, w: 2, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_main_street', id: 'cp_main_street', x: 2, y: 6, w: 10, h: 2 },
  { type: 'trigger', id: 'trg_main_street_bike_hint', x: 4, y: 6, w: 5, h: 2, note: '第 2 段出后屋：提示 B 骑车' },
  { type: 'trigger', id: 'trg_main_street_soda_peek', x: 25, y: 6, w: 5, h: 3, note: '靠近汽水招牌：提示可以窥视（V）' },
];

export default {
  id: 'map_main_street', w: W, h: H,
  props: { outdoor: true, time_of_day: 'morning', display_name: '主街', music_real: 'bgm_main_street', music_dark: 'bgm_dark_street' },
  real, dark, objects, paths: [], triggers,
  check: {
    played: ['real'],
    starts: { real: ['spawn_from_backroom'] },
    spawnCheck: { real: ['spawn_from_photo_shop', 'spawn_from_hardware', 'spawn_from_gray_house', 'spawn_from_school', 'spawn_from_forest'] },
  },
};
