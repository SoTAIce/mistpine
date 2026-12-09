// map_backroom · 火箭街机厅后屋（第 1 段、第 5 段后半、尾声）。20×12，正好一屏多一点。
// 小队据点：台球桌（跑团地图）、墙上线索板、两台旧街机、纸箱、吊灯；前门通街机厅大堂（古斯挡着），后门插销卡住（只有琼能开）。
// 暗面层只在尾声照片里出现（不进入），布局与现实一致。
import { Grid, gid } from '../lib.mjs';

const W = 20, H = 12;
const real = new Grid(W, H, ' ');
real.room(0, 0, 19, 11, '#', 'o');
real.rect(1, 1, 18, 1, '%');            // 北墙（自动铺成墙面）
real.rect(6, 4, 13, 8, 'R');            // 地毯
real.rect(7, 5, 12, 7, 'r');
real.piece(8, 5, 'tiles_backroom', 'pool_table', 2, 4);          // 台球桌 4×2
real.put(2, 1, gid('tiles_backroom', 'arcade_rocket_0_0')).put(2, 2, gid('tiles_backroom', 'arcade_rocket_1_0'), true); // 街机（上半在墙面上）
real.put(3, 1, gid('tiles_backroom', 'arcade_mole_0_0')).put(3, 2, gid('tiles_backroom', 'arcade_mole_1_0'), true);
real.piece(9, 1, 'tiles_backroom', 'clue_board_wall', 1, 2, []); // 墙上线索板 2×1
for (const [x, y] of [[16, 8], [17, 8], [17, 9]]) real.put(x, y, gid('tiles_backroom', 'crate'), true); // 纸箱
real.put(15, 2, gid('tiles_furniture', 'chair'), true);          // 旧椅子
real.put(10, 4, gid('tiles_backroom', 'hanging_lamp'));          // 吊灯（不挡路）
real.set(19, 4, 'U');                   // 前门（通大堂；整图背景里门板画在 (19,4)）
real.set(3, 11, 'U');                   // 后门（通主街）
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_backroom_start', x: 6, y: 3, note: '第 1 段开场：西奥' },
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 3, y: 9 },
  { type: 'spawn', spawn_id: 'spawn_backroom_epilogue', x: 10, y: 8, note: '尾声：三人坐在台球桌边' },
  { type: 'spawn', spawn_id: 'spawn_backroom_seat_june', layer: 'real', x: 13, y: 6 },
  { type: 'spawn', spawn_id: 'spawn_backroom_seat_felix', layer: 'real', x: 7, y: 6 },
  { type: 'npc', id: 'npc_gus_albright', npc: 'npc_gus_albright', dialogue: 'dlg_ch1_gus', body: 'adult', x: 18, y: 5 },
  { type: 'door_locked', id: 'door_backroom_front', layer: 'real', sync: 'layer_only', open: false, text: '古斯说前门有客人，让我们走后门。门缝里飘进来炸薯条的味道。', x: 19, y: 4 },
  { type: 'door_locked', id: 'door_backroom_back', open: false, event_open: true, text: '插销卡住了。', x: 3, y: 11,
    note: '第 1 段：只有琼能拉开插销（且至少切换过一次角色）。之后保持打开' },
  { type: 'inspect', id: 'inspect_backroom_pool_table', tier: 'key', dice: 'flag_backroom_open_done', bang_until: 'flag_backroom_open_done', dialogue: 'dlg_ch1_backroom_open', text: '《灰塔编年史》的地图摊在台球桌上，主持人的位置空着。', x: 9, y: 6 },
  { type: 'inspect', id: 'inspect_backroom_clue_board', tier: 'key', text: '软木线索板，钉着图钉和红线。', x: 9, y: 1, note: '线索板入口（C 键之外的场景交互）' },
  { type: 'inspect', id: 'inspect_backroom_arcade', tier: 'play', game: 'arcade', text: '一台旧街机，屏幕上是像素宇航员。', x: 2, y: 2 },
  { type: 'inspect', id: 'inspect_backroom_boxes', tier: 'secret', text: '纸箱里全是坏掉的摇杆。最底下压着一张手写的最高分榜，第一名的缩写被人用修正液涂掉了三次。', x: 17, y: 9 },
  { type: 'device', id: 'device_backroom_radio', device_type: 'radio', state: 'on', x: 12, y: 2, note: 'D3 收音机：北墙边，从 (12,3) 交互' },
  { type: 'device', id: 'device_backroom_sticker_machine', device_type: 'sticker_machine', state: 'on', x: 17, y: 2, note: 'E14 贴纸机（原扭蛋机，固定顺序出贴纸）；device_type 值 sticker_machine 待主会话裁决；从 (17,3) 交互，不挡前门→古斯的路' },
  { type: 'photo_secret', id: 'photo_secret_backroom_glow', photo_id: 'photo_secret_backroom_glow', requires_flag: 'flag_has_camera', x: 1, y: 10, note: 'D4 西南角荧光涂鸦，取景框里才可见；离后门 (3,11) 两格，不在主线必经格' },
  { type: 'lamp', id: 'lamp_backroom_ceiling', state: 'on', radius: 64, circuit: 'circuit_backroom', x: 10, y: 4 },
];

const triggers = [
  { type: 'exit', id: 'exit_backroom_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_backroom', x: 3, y: 11, w: 1, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_backroom', id: 'cp_backroom', x: 1, y: 2, w: 18, h: 9 },
  { type: 'trigger', id: 'trg_backroom_return', x: 2, y: 9, w: 3, h: 2, note: '第 5 段回到后屋：照片冲洗好、漏拍提醒；尾声入口' },
];

export default {
  id: 'map_backroom', w: W, h: H,
  props: { outdoor: false, time_of_day: 'morning', display_name: '火箭街机厅·后屋', music_real: 'bgm_backroom' },
  real, dark, objects, paths: [], triggers,
  check: {
    played: ['real'],
    starts: { real: ['spawn_backroom_start'] },
    spawnCheck: { real: ['spawn_from_main_street', 'spawn_backroom_epilogue'] },
  },
};
