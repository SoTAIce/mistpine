// map_school · 雾松镇初中（序章、第 4 段）。56×40。
// 现实：前院（奥蒂斯守正门）→ 门厅 → 南走廊 → 暗房；体育馆侧门是另一条进法。北翼（长走廊、教室）现实里锁着。
// 暗面：暗房 → a 声波（南走廊东段）→ b 感光苔（南走廊西段）→ 西走廊 c 躲藏 → d 长走廊（30 格）→ 教室 → 追逐经东侧通道回暗房。
import { Grid, gid, chalkGid } from '../lib.mjs';

const SC = 'tiles_school';

const W = 56, H = 40;

const real = new Grid(W, H, ' ');
// 建筑体（墙填满，再挖房间）
real.rect(2, 1, 53, 27, '#');
// 北翼：长走廊 d（x4..39, y6..8）+ 噪声支道（x32..34, y3..5）
real.rect(4, 6, 39, 8, 'o');
real.rect(32, 3, 34, 5, 'O');
// 西走廊 c（x4..6, y9..19）
real.rect(4, 9, 6, 19, 'o');
// 教室 A、B（绕行穿堂），门洞在走廊南侧
real.rect(8, 10, 18, 12, 'O');
real.rect(20, 10, 31, 12, 'O');
real.set(16, 9, 'E').set(27, 9, 'E').set(19, 11, 'E');
// 目标教室（x41..50, y3..12），西门洞 (40,7)，课桌三排
real.rect(41, 3, 50, 12, 'o');
real.set(40, 7, 'E');
for (const y of [5, 7, 9]) for (const x of [42, 43, 45, 46, 48, 49]) real.put(x, y, gid(SC, 'school_desk'), true);
real.put(44, 2, gid(SC, 'blackboard_left')).put(45, 2, gid(SC, 'blackboard_mid')).put(46, 2, gid(SC, 'blackboard_right')); // 黑板（暗面版中间格有粉笔塔）
// 暗房（x20..26, y14..18）：水槽、放大机、显影盘
real.rect(20, 14, 26, 18, 'o');
real.put(24, 14, gid(SC, 'darkroom_sink'), true).put(25, 14, gid(SC, 'darkroom_sink'), true); // 水槽
real.put(21, 14, gid(SC, 'darkroom_enlarger'), true);                                     // 放大机
real.put(20, 18, gid(SC, 'darkroom_tray_dev'), true).put(21, 18, gid(SC, 'darkroom_tray_stop'), true); // 显影盘
real.put(22, 18, gid(SC, 'darkroom_tray_fix'), true);
real.put(25, 13, gid(SC, 'darkroom_safelight_off'));                                     // 红色安全灯（坏的；修好后由程序换亮）
real.set(23, 19, 'U');                  // 暗房门
// 东侧通道（追逐回暗房用）：横向 x28..43 y15..17；教室南门下面是一间开敞的储藏室 x44..54 y14..17。
// GDD §11 #37：截击叠影从储藏室东端 (54,16) 出发，和拐角 (45,16) 在同一行：
//   玩家一出教室南门 (45,13) 就能看到它（约 150 px）；站在拐角朝东，它是沿着光锥正中直线过来的，聚光 1 s 能稳稳定住；
//   不停步冲刺的话，它还没走到拐角玩家就已经拐进西边通道了。
real.rect(28, 15, 43, 17, 'o');
real.rect(44, 14, 54, 17, 'O');
real.put(49, 17, gid('tiles_furniture', 'crate'), true).put(50, 17, gid('tiles_furniture', 'crate'), true);
// 南走廊（x4..28, y20..22）、门厅（x25..27, y23..26）
real.rect(4, 20, 28, 22, 'o');
real.rect(25, 23, 27, 26, 'O');
// 体育馆（x30..44, y19..26），西门通南走廊，南墙侧门
real.rect(30, 19, 44, 26, 'O');
real.set(29, 21, 'U');
// 外立面：南墙砖 + 窗，体育馆东墙砖
real.rect(2, 27, 45, 27, 'B');
for (const x of [5, 9, 13, 17, 21, 34, 38, 42]) real.set(x, 27, 'W');
real.rect(45, 20, 45, 27, 'B');
real.set(26, 27, 'U'); // 正门
real.set(30, 27, 'U'); // 体育馆侧门（"后门"）
// 现实层：北翼防火门锁着
real.set(4, 19, '#').set(6, 19, '#').set(5, 19, 'U');
real.put(22, 19, gid(SC, 'caution_tape')).put(24, 19, gid(SC, 'caution_tape')); // 暗房门口的警戒线
// 储物柜（嵌在墙里）：c 段三个躲藏柜、教室 A/B 各一个、死胡同尽头的噪声柜
for (const y of [11, 12, 13]) real.put(3, y, gid(SC, 'locker_bottom'), true);
real.put(3, 10, gid(SC, 'locker_top'));
real.put(8, 13, gid(SC, 'locker_bottom'), true).put(31, 13, gid(SC, 'locker_bottom'), true);
real.put(33, 2, gid(SC, 'locker_top')).put(33, 3, gid(SC, 'locker_bottom'));

// 前院
real.rect(0, 28, 55, 38, '.');
real.rect(46, 20, 54, 27, '.');
const fence = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) real.put(x, y, gid('tiles_fence', (x + y) % 6 === 0 ? 'chain_fence_post' : 'chain_fence'), true); };
real.rect(0, 39, 55, 39, '.').rect(55, 20, 55, 39, '.');
fence(0, 39, 55, 39); fence(55, 20, 55, 39); fence(0, 28, 0, 31); fence(0, 34, 0, 39);
real.rect(25, 28, 27, 31, '_'); // 正门台阶前的步道
real.rect(0, 32, 44, 33, '_');  // 院内主步道（从主街进来）
for (let x = 1; x <= 44; x++) if (![8, 20, 36].includes(x)) real.set(x, 35, 'y'); // 灌木带
real.put(34, 30, gid('tiles_forest', 'bush'));                  // 侧门外的灌木（躲藏点）
for (const [x, y] of [[4, 30], [14, 29], [48, 24], [52, 31], [50, 22]]) real.pine(x, y);
real.rect(1, 36, 54, 37, ':');  // 南侧土路：奥蒂斯看不到（距正门 ≥ 7 格）
real.set(32, 30, ',').set(33, 31, ',').set(47, 30, ';').set(50, 34, ';');

// ───── 暗面：同布局 + 差异 ─────
const dark = real.clone();
dark.set(5, 19, 'o');                      // 防火门不存在（门全开着）
dark.set(27, 16, 'o');                     // 暗房东墙→卡死的门（追逐时撞开）
dark.set(45, 13, 'o');                     // 教室南门（追逐时撞开）
dark.rect(14, 14, 19, 18, 'O');            // 暗房变成"巨大的空洞"：西墙消失
dark.rect(28, 20, 28, 22, '#');
for (const y of [11, 12, 13]) dark.put(3, y, gid(SC, 'locker_open_bottom'), true); // 暗面：柜门全开着
dark.put(3, 10, gid(SC, 'locker_open_top'));
dark.put(8, 13, gid(SC, 'locker_open_bottom'), true).put(31, 13, gid(SC, 'locker_open_bottom'), true);            // 南走廊东段塌成墙：暗面里去不了体育馆
dark.rect(25, 23, 27, 23, '#');            // 门厅封死
dark.rect(16, 20, 16, 22, 'm');            // b：第一道感光苔
dark.rect(9, 20, 9, 22, 'm');              // b：第二道感光苔（间隔 6 格）
dark.rect(20, 6, 22, 8, 'g');              // d：碎玻璃 3 格

// 黑板上的"塔"在 tiles_school_dark 的 blackboard_mid 里。暗房空洞墙上的粉笔涂鸦（氛围）：
dark.put(15, 13, chalkGid('sym_eye')).put(18, 13, chalkGid('sym_hand'));

const objects = [
  // 出生点
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 2, y: 32 },
  { type: 'spawn', spawn_id: 'spawn_prologue', x: 23, y: 17 },
  { type: 'spawn', spawn_id: 'spawn_school_hall', x: 26, y: 21 },
  { type: 'spawn', spawn_id: 'spawn_school_gym_side', x: 40, y: 31 },
  { type: 'spawn', spawn_id: 'spawn_school_dark_entry', x: 24, y: 16 },
  { type: 'spawn', spawn_id: 'spawn_school_long_hall', x: 5, y: 9 },
  { type: 'spawn', spawn_id: 'spawn_school_classroom', x: 44, y: 11 },
  { type: 'spawn', spawn_id: 'spawn_school_chase_intercept', x: 54, y: 16, note: '4.4 截击叠影的出现位置（储藏室东端，出教室南门即可看到）' },
  { type: 'spawn', spawn_id: 'spawn_cp_school_yard', layer: 'real', x: 2, y: 32, note: '进图检查点 cp_school_yard 的复活位置（= 从主街进来的位置）' },

  // 4.1 进入学校（现实）
  { type: 'npc', id: 'npc_otis_miller', npc: 'npc_otis_miller', dialogue: 'dlg_ch1_otis', body: 'adult', watcher: true, fov_deg: 60, facing_seq: 'down,left,down,right', x: 26, y: 29 },
  { type: 'door', id: 'door_school_front', open: false, x: 26, y: 27 },
  { type: 'door', id: 'door_school_gym_back', open: false, x: 30, y: 27 },
  { type: 'door', id: 'door_school_gym_hall', open: false, x: 29, y: 21 },
  { type: 'noise_target', id: 'noise_school_gym_bell', layer: 'real', sync: 'layer_only', radius: 80, x: 43, y: 28, note: '体育馆的铃：打响后奥蒂斯离开正门查看 10 s' },
  { type: 'pebble_pile', id: 'pebbles_school_gym_side', layer: 'real', x: 40, y: 30 },
  { type: 'hide_spot', id: 'hide_school_yard_bush', layer: 'real', sync: 'layer_only', capacity: 1, x: 34, y: 30, note: '侧门外的灌木：等奥蒂斯转头' },
  { type: 'door_locked', id: 'door_school_real_fire', layer: 'real', sync: 'layer_only', open: false, text: '防火门锁着。周六北翼不开。门上还贴着去年科学展的海报，第二名是一座会冒烟的火山。', x: 5, y: 19 },

  // 4.2 暗房（现实）/ 序章
  { type: 'door', id: 'door_school_darkroom', open: false, x: 23, y: 19, note: '序章：交互固定返回"门打不开"（程序脚本）' },
  { type: 'inspect', id: 'inspect_school_police_tape', tier: 'optional', text: '门口拉着警戒线。门锁已经被撬掉了。', x: 24, y: 19 },
  { type: 'gate', id: 'gate_school_darkroom', state: 'broken', repaired_state: 'open', ch3_keep: true, x: 25, y: 15 },
  // 第三章尾声最后一个镜头：奥蒂斯停在暗房门口，门缝透红光（3 秒，无对白）。奥蒂斯用现有的 npc_otis_miller，由脚本挪到起点走到终点
  { type: 'spawn', spawn_id: 'spawn_ch3_school_otis_start', layer: 'real', x: 30, y: 21, note: '尾声：奥蒂斯推拖把从这里往西走' },
  { type: 'spawn', spawn_id: 'spawn_ch3_school_otis_stop', layer: 'real', x: 23, y: 20, note: '尾声：停在暗房门 (23,19) 正前方，面朝北' },
  { type: 'camera_point', id: 'cam_ch3_school_end', requires_flag: 'flag_ch3_gates_dead', layer: 'real', sync: 'layer_only', x: 23, y: 19, note: '尾声固定镜头' },
  { type: 'prop', id: 'fx_school_darkroom_door_red', layer: 'real', sync: 'layer_only', requires_flag: 'flag_ch3_darkroom_light_on', unreachable_ok: true, x: 23, y: 19, art_key: 'st_fx_school_darkroom_door_red', note: '暗房门缝里的一线红光（叠加在门上）' },
  { type: 'inspect', id: 'inspect_darkroom_sink', tier: 'optional', action: 'hold', text: '水槽里还有半槽水，冷得发白。', x: 24, y: 14, note: '4.2 红光亮起后触碰水面 = 第一次穿越（剧情演出）' },
  { type: 'inspect', id: 'inspect_darkroom_enlarger', tier: 'key', text: '放大机。灯泡还是温的。', x: 21, y: 14, note: '序章目标 1' },
  { type: 'inspect', id: 'inspect_darkroom_trays', tier: 'key', text: '三只显影盘排成一排。', x: 21, y: 18, note: '序章目标 2' },
  { type: 'inspect', id: 'inspect_darkroom_floor_tile', tier: 'secret', hidden: true, text: '这块地砖颜色不对……像是有台相机在这儿摔过。', x: 22, y: 16, note: '4.2 西奥标记后显形' },
  { type: 'photo_spot', id: 'photo_spot_darkroom', photo_id: 'photo_darkroom', x: 22, y: 13 },
  { type: 'photo_secret', id: 'photo_secret_school_yard', photo_id: 'photo_secret_yard_glow', requires_flag: 'flag_has_camera', x: 50, y: 29, note: 'D4 前院东侧荧光涂鸦；远离正门 (26,27) 和南侧土路主线' },
  { type: 'echo_spot', id: 'echo_school_darkroom', radio: 'radio_ezra_echo_darkroom', once: true, x: 23, y: 16 },

  // 4.3 暗面学校
  // a 声波：没有叠影；b 感光苔 + 电池；c 三个储物柜；d 长走廊
  { type: 'pickup', id: 'pickup_school_dark_battery', layer: 'dark', item: 'item_battery', count: 1, x: 12, y: 20 },
  { type: 'pebble_pile', id: 'pebbles_school_dark_hall', layer: 'dark', x: 19, y: 22 },
  { type: 'hide_spot', id: 'hide_school_locker_1', capacity: 1, x: 3, y: 11 },
  { type: 'hide_spot', id: 'hide_school_locker_2', capacity: 1, x: 3, y: 12 },
  { type: 'hide_spot', id: 'hide_school_locker_3', capacity: 1, x: 3, y: 13 },
  { type: 'hide_spot', id: 'hide_school_class_a', capacity: 1, x: 8, y: 13 },
  { type: 'hide_spot', id: 'hide_school_class_b', capacity: 1, x: 31, y: 13 },
  { type: 'lamp', id: 'lamp_school_dark_projector', layer: 'dark', sync: 'layer_only', state: 'on', radius: 40, x: 12, y: 11, note: '教室 A 里自己亮着的放映机：绕行路线上的安全区' },
  { type: 'lamp_faulty', id: 'lamp_school_dark_hall_faulty', layer: 'dark', sync: 'layer_only', state: 'faulty', radius: 32, x: 25, y: 6, note: '解法 B：聚光 1 s → 闪 8 s，叠影在灯下停 6 s，玩家走教室穿堂绕过' },
  { type: 'noise_target', id: 'noise_school_dark_lockers', layer: 'dark', sync: 'layer_only', radius: 80, x: 33, y: 3, note: '解法 A：北侧死胡同尽头的一排柜门，从走廊 (30..34, 6..8) 打得到' },
  { type: 'inspect', id: 'inspect_school_blackboard_real', tier: 'optional', action: 'hold', layer: 'real', text: '黑板擦得很干净。角落里有人用很小的字写着"星期一小测"，旁边画了个哭脸。', x: 45, y: 2 },
  { type: 'inspect', id: 'inspect_school_dark_blackboard', tier: 'key', layer: 'dark', dialogue: 'dlg_ch1_school_dark_blackboard', text: '黑板上用粉笔画着一个符号：一座塔。旁边的粉笔头还是温的。', on_interact: [{ type: 'give_clue', clue: 'clue_symbol_tower' }], x: 45, y: 2 },
  { type: 'inspect', id: 'inspect_school_dark_hanging_film', tier: 'key', layer: 'dark', text: '天花板垂下一条底片。', on_interact: [{ type: 'give_clue', clue: 'clue_how_ezra_vanished' }], x: 46, y: 11, note: '拿到后触发 4.4 强制追逐' },
  // 4.4 追逐：两扇卡死的门由程序在追逐开始时打开（event_open）
  { type: 'door_locked', id: 'door_school_dark_classroom_south', layer: 'dark', sync: 'layer_only', open: false, event_open: true, text: '门卡死了。', x: 45, y: 13 },
  { type: 'door_locked', id: 'door_school_dark_darkroom_east', layer: 'dark', sync: 'layer_only', open: false, event_open: true, text: '门卡死了。', x: 27, y: 16 },
  { type: 'monster', id: 'afterimage_school_hall', monster: 'monster_afterimage', patrol_path: 'path_school_dark_long_hall', start_state: 'PATROL', x: 8, y: 7 },
  { type: 'monster', id: 'afterimage_school_intercept', monster: 'monster_afterimage', patrol_path: 'path_school_dark_intercept_idle', start_state: 'PATROL', requires_flag: 'flag_school_chase_started', x: 54, y: 16,
    note: '4.4 从储藏室东端出发：离教室南门 (45,13) 约 152 px、离拐角 (45,16) 144 px 且在同一行；追逐开始前不生成' },
];

const paths = [
  { id: 'path_school_dark_long_hall', pts: [[8, 7], [37, 7]], note: 'd：长走廊往返，单程 29 格 ≈ 14.5 s，两端各停 2 s' },
  { id: 'path_school_dark_demo', pts: [[16, 7], [6, 7], [6, 15], [6, 7]], note: 'c：教学演示，经过储物柜前（离柜子 32 px），由程序脚本临时指派' },
  { id: 'path_school_dark_intercept_idle', pts: [[54, 16], [54, 15]] },
  { id: 'path_school_dark_ref_chase', loop: false, pts: [[46, 12], [45, 12], [45, 16], [28, 16], [25, 15]], note: '参考：4.4 追逐路线约 26 格；截击叠影从东边储藏室 (54,16) 沿 y16 迎面过来，拐角在 (45,16)' },
];

const triggers = [
  { type: 'exit', id: 'exit_school_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_school', x: 0, y: 32, w: 1, h: 2 },
  { type: 'checkpoint', cp_id: 'cp_school_hall', id: 'cp_school_hall', layer: 'real', x: 24, y: 20, w: 4, h: 3 },
  { type: 'checkpoint', cp_id: 'cp_school_dark_entry', id: 'cp_school_dark_entry', layer: 'dark', x: 14, y: 14, w: 13, h: 5 },
  { type: 'checkpoint', cp_id: 'cp_school_long_hall', id: 'cp_school_long_hall', layer: 'dark', x: 4, y: 9, w: 3, h: 2 },
  { type: 'checkpoint', cp_id: 'cp_school_classroom', id: 'cp_school_classroom', layer: 'dark', x: 41, y: 3, w: 10, h: 10 },
  { type: 'trigger', id: 'trg_school_yard_out', layer: 'real', x: 24, y: 28, w: 10, h: 2, note: '正门和体育馆侧门外的台阶：4.4 之后走到这里 = 出了教学楼（目标分步 ev_left_school_after_dark）' },
  { type: 'trigger', id: 'trg_school_otis_zone', layer: 'real', x: 20, y: 28, w: 14, h: 6, note: '4.1 第一次进入：提示"别让他看见你"，地上画奥蒂斯视野' },
  { type: 'trigger', id: 'trg_school_darkroom_enter', layer: 'real', x: 20, y: 14, w: 7, h: 5, note: '4.2 进暗房：标记提示 / 对讲机回声 / 停电' },
  { type: 'trigger', id: 'trg_school_dark_tut_sound', layer: 'dark', x: 22, y: 20, w: 5, h: 3, note: '4.3a：菲利克斯踢罐子 + 跑步提示' },
  { type: 'trigger', id: 'trg_school_dark_tut_moss', layer: 'dark', x: 17, y: 20, w: 2, h: 3, note: '4.3b：手电照苔提示' },
  { type: 'trigger', id: 'trg_school_dark_tut_hide', layer: 'dark', x: 4, y: 15, w: 3, h: 2, note: '4.3c：远处出现叠影，"快躲起来"' },
];

export default {
  id: 'map_school', w: W, h: H,
  wallFace: 'wall_face_school',
  props: { outdoor: false, time_of_day: 'afternoon', display_name: '雾松镇初中', music_real: 'bgm_school', music_dark: 'bgm_dark_school' },
  real, dark, objects, paths, triggers,
  check: {
    starts: { real: ['spawn_from_main_street'], dark: ['spawn_school_dark_entry'] },
    skip: {
      real: ['hide_school_locker_1', 'hide_school_locker_2', 'hide_school_locker_3', 'hide_school_class_a', 'hide_school_class_b', 'inspect_school_blackboard_real'],
      dark: ['door_school_front', 'door_school_gym_back', 'door_school_gym_hall'],
    },
    exitLayers: { exit_school_to_main_street: ['real'] },
    spawnCheck: { real: ['spawn_prologue', 'spawn_school_hall', 'spawn_school_gym_side', 'spawn_ch3_school_otis_start', 'spawn_ch3_school_otis_stop'], dark: ['spawn_school_long_hall', 'spawn_school_classroom'] },
  },
};
