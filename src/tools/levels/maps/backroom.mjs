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

const paths = [];
const triggers = [
  { type: 'exit', id: 'exit_backroom_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_backroom', x: 3, y: 11, w: 1, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_backroom', id: 'cp_backroom', x: 1, y: 2, w: 18, h: 9 },
  { type: 'trigger', id: 'trg_backroom_return', x: 2, y: 9, w: 3, h: 2, note: '第 5 段回到后屋：照片冲洗好、漏拍提醒；尾声入口' },
];

// ───── 第二章（所有新对象带 requires_flag: flag_ch2_start，第一章行为不变；设计 docs/levels/ch2_levels.md §5.3）─────
const C2 = { requires_flag: 'flag_ch2_start' };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_backroom_wren_arrive', x: 3, y: 10, note: '第 1 段雷恩后门进来，湿透；古斯站 (18,5)' },
  { type: 'spawn', spawn_id: 'spawn_backroom_seat_wren', layer: 'real', x: 12, y: 8, note: '尾声雷恩入座点（= chair_backroom_seat）' },
  { type: 'prop', id: 'chair_backroom_seat', layer: 'real', sync: 'layer_only', states: 'absent,empty,occupied', state: 'absent', seat_goal: true, goal_kind: 'chair', ...C2, x: 12, y: 8,
    note: '雷恩的椅子：第 1 段末古斯拉出一把（empty）；第 7 段 B 暗语让雷恩走向它；尾声雷恩坐上（occupied）。不和 (9,6) 的主持人空位冲突' },
  { type: 'rest_spot', id: 'rest_spot_backroom', layer: 'real', sync: 'layer_only', rate_mul: 1.0, ...C2, x: 15, y: 7, note: '站 (15,8)。台球桌东侧一条长椅，15/s（需要长椅瓦片，美术）' },
  { type: 'pickup', id: 'pickup_backroom_soda_cooler', tier: 'key', item: 'item_soda', count: 3, refill_to: 3, text: '红色的汽水冷柜，盖子一推就开。', ...C2, x: 16, y: 2, note: '站 (16,3)。补满到 3 瓶；第 1 段菲利克斯递汽水的来源' },
  { type: 'hide_spot', id: 'hide_spot_fenn_cabinet', layer: 'real', sync: 'layer_only', capacity: 2, label: '工具柜', ...C2, skip_if_flag: 'flag_ch2_complete', x: 5, y: 2, note: '北墙边新增的工具柜（美术）；aide_a 第一个检查' },
  { type: 'hide_spot', id: 'hide_spot_fenn_pool', layer: 'real', sync: 'layer_only', capacity: 1, label: '台球桌下', ...C2, skip_if_flag: 'flag_ch2_complete', x: 10, y: 7, note: 'aide_b 第一个检查；第 1 段雷恩躲台球桌下也用它' },
  { type: 'hide_spot', id: 'hide_spot_fenn_vent', layer: 'real', sync: 'layer_only', capacity: 1, label: '通风口', ...C2, skip_if_flag: 'flag_ch2_complete', x: 14, y: 2, note: '通风口栅格；aide_a 第二个检查' },
  { type: 'hide_spot', id: 'hide_spot_fenn_bar', layer: 'real', sync: 'layer_only', capacity: 1, label: '纸箱后', ...C2, skip_if_flag: 'flag_ch2_complete', x: 17, y: 10, note: '后屋没有吧台，ID 沿用机制，放在纸箱后；aide_b 第二个检查' },
  { type: 'npc', id: 'npc_dr_fenn', npc: 'npc_dr_fenn', dialogue: 'dlg_ch2_fenn_arrive', body: 'adult', ...C2, skip_if_flag: 'flag_ch2_complete', x: 17, y: 5, note: '和古斯 (18,5) 在前门口说话，不动（第 7 段）；requires_flag 对程序是"第 7 段才出现"的占位，实际条件由导演设' },
  { type: 'npc', id: 'npc_fenn_aide_a', npc: 'npc_fenn_aide', body: 'adult', watcher: true, fov_deg: 60, ...C2, skip_if_flag: 'flag_ch2_complete', x: 18, y: 3, note: '随行 A：搜查点 1（柜子）→ 3（通风口）' },
  { type: 'npc', id: 'npc_fenn_aide_b', npc: 'npc_fenn_aide', body: 'adult', watcher: true, fov_deg: 60, ...C2, skip_if_flag: 'flag_ch2_complete', x: 18, y: 7, note: '随行 B：搜查点 2（台球桌下）→ 4（纸箱后）' },
);
paths.push(
  { id: 'search_node_1', pts: [[6, 3]], note: '查柜子（aide_a），停 4 s' },
  { id: 'search_node_2', pts: [[10, 8]], note: '查台球桌下（aide_b），停 4 s' },
  { id: 'search_node_3', pts: [[14, 3]], note: '查通风口（aide_a），停 4 s' },
  { id: 'search_node_4', pts: [[16, 10]], note: '查纸箱后（aide_b），停 4 s' },
);

// ───── 第三章（所有新对象带 requires_flag: flag_ch3_start；设计 ch3_levels.md §4.2）：第 1 段站位 + 座位反射练习、A 线 7:40 警长和露丝、尾声两把椅子 ─────
// 第二章遗留的费恩来访对象（npc_dr_fenn、aide、hide_spot_fenn_*）在第三章用 skip_if_flag: flag_ch2_complete 屏蔽（第二章尾声才设这个旗，第二章行为不变）。
const C3 = { requires_flag: 'flag_ch3_start' };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_theo', layer: 'real', x: 9, y: 3, note: '第 1 段站位：西奥（线索板下，离 inspect_backroom_clue_board (9,1) 2 格）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_june', layer: 'real', x: 13, y: 6, note: '琼（= spawn_backroom_seat_june 的位置）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_felix', layer: 'real', x: 7, y: 6, note: '菲利克斯（= spawn_backroom_seat_felix 的位置）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_wren', layer: 'real', x: 8, y: 8, note: '雷恩：座位反射练习起点，离 chair_backroom_seat (12,8) 4 格，路径 y8 不碰台球桌 (x8–11,y5–6)' },
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_marlene', layer: 'real', x: 15, y: 9, note: '玛琳（纸箱 (16–17,8–9) 西侧）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_felix_radio', layer: 'real', x: 12, y: 3, note: '座位反射练习：菲利克斯站这里播 device_backroom_radio (12,2) 里的费恩录音（口令）；玩家按住互动牵手，半径 2 格、累计 0.8 s（第一次 1.2 s）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_sheriff', layer: 'real', x: 18, y: 4, ...{ requires_flag: 'flag_ch1_trust_adults' }, note: 'A 线 7:40：警长从前门 (19,4) 进来站这里；古斯 (18,5) 站旁边。B 线没有这一幕（B 线门口的灰西装只是台词）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_ruth', layer: 'real', x: 17, y: 3, ...{ requires_flag: 'flag_ch1_trust_adults' }, note: 'A 线 7:40：露丝站这里' },
  { type: 'prop', id: 'chair_backroom_host', layer: 'real', sync: 'layer_only', states: 'absent,empty,occupied', state: 'absent', ...C3, x: 9, y: 7, note: '尾声以斯拉的主持人座：台球桌南侧 (9,7)（桌格 (9,6) 本身是实心；第二章写的"(9,6) 空位"就是桌子的位置）。古斯推椅子的路径 (18,5)→(13,8)→(9,7)，可砍：直接出现' },
  ...[['1', 7, 8, '西奥'], ['2', 13, 6, '琼'], ['3', 7, 6, '菲利克斯'], ['4', 15, 8, '玛琳'], ['5', 9, 7, '以斯拉'], ['6', 12, 8, '雷恩']].map(([n, x, y, who]) => ({ type: 'spawn', spawn_id: `spawn_ch3_backroom_epilogue_${n}`, layer: 'real', x, y, note: `尾声静态画面（六人围台球桌）站位：${who}。只用于演出，不是操作段；两两不重叠` })),
  { type: 'spawn', spawn_id: 'spawn_ch3_backroom_gus', layer: 'real', x: 13, y: 8, note: '尾声：古斯推两把椅子的中途点（从 (18,5) 走来，推到 chair_backroom_host (9,7)）' },
  { type: 'camera_point', id: 'cam_ch3_backroom_epilogue', ...C3, layer: 'real', sync: 'layer_only', x: 11, y: 7, note: '尾声后屋镜头：两把椅子和六个人，钉住' },
);

export default {
  id: 'map_backroom', w: W, h: H,
  props: { outdoor: false, time_of_day: 'morning', display_name: '火箭街机厅·后屋', music_real: 'bgm_backroom' },
  real, dark, objects, paths, triggers,
  check: {
    played: ['real'],
    starts: { real: ['spawn_backroom_start'] },
    spawnCheck: { real: ['spawn_from_main_street', 'spawn_backroom_epilogue', 'spawn_backroom_wren_arrive', 'spawn_backroom_seat_wren', 'spawn_ch3_backroom_theo', 'spawn_ch3_backroom_june', 'spawn_ch3_backroom_felix', 'spawn_ch3_backroom_wren', 'spawn_ch3_backroom_marlene', 'spawn_ch3_felix_radio', 'spawn_ch3_sheriff', 'spawn_ch3_ruth', 'spawn_ch3_backroom_epilogue_1', 'spawn_ch3_backroom_epilogue_2', 'spawn_ch3_backroom_epilogue_3', 'spawn_ch3_backroom_epilogue_4', 'spawn_ch3_backroom_epilogue_5', 'spawn_ch3_backroom_epilogue_6', 'spawn_ch3_backroom_gus'] },
    variants: [{ name: '第一章', flags: [] }, { name: '第二章', flags: ['flag_ch2_start'] }, { name: '第三章', flags: ['flag_ch2_start', 'flag_ch2_complete', 'flag_ch3_start', 'flag_ch1_trust_adults'] }],
  },
};
