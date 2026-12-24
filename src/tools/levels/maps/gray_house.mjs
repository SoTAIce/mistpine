// map_gray_house · 格雷家（第 3 段）。40×26。纯收集段，没有危险。
// 院门 → 费恩来访过场（窗下偷听）→ 客厅（露丝）→ 以斯拉卧室（笔记、法术卡、父亲照片、拍照点）→ 厨房 → 车库冲洗间（红玻璃纸、电池）。
// 西侧后院：晾衣绳、灌木。暗面层第一章不进入（只出现在 photo_ezra_room 冲洗出的照片里），布局一致，卧室墙上有粉笔"水滴"。
import { Grid, gid, chalkGid } from '../lib.mjs';

const FU = 'tiles_furniture', FE = 'tiles_fence';

const W = 40, H = 26;
const real = new Grid(W, H, ' ');
real.rect(0, 0, 39, 25, '.');
real.rect(0, 0, 39, 1, 'Y');                 // 屋后树篱
real.rect(0, 0, 0, 18, 'F');                 // 后院西侧栅栏
// 房子（x8..38, y2..17）
real.rect(8, 2, 38, 17, '#');
real.rect(8, 2, 38, 2, '^');
real.rect(8, 17, 31, 17, 'S');               // 正立面
for (const x of [10, 12, 14, 24, 27]) real.set(x, 17, 'W');
real.set(19, 17, 'U');                       // 前门
real.rect(31, 17, 38, 17, 'D');              // 车库立面
for (let x = 33; x <= 36; x++) real.put(x, 17, gid(FE, 'garage_door_bottom'), true); // 车库卷帘门（关）
// 以斯拉卧室 x9..17 y3..8
real.rect(9, 3, 17, 8, 'o');
real.rect(9, 3, 17, 3, '%');                 // 北墙墙面
real.piece(10, 4, FU, 'table', 1, 2);        // 书桌
real.put(12, 4, gid(FU, 'crate'), true);     // 抽屉柜
real.piece(16, 5, FU, 'bed', 2, 1);          // 床
real.put(17, 5, gid(FU, 'chair'), true);
real.rect(12, 6, 14, 7, 'R');
real.set(13, 9, 'E');                        // 卧室门洞
// 露丝的房间 x19..24 y3..8（锁着）
real.rect(19, 3, 24, 8, 'o');
real.set(19, 9, 'U');
// 整图背景里的卧室家具（美术第三批返工）：书桌 x20–21、床 x22–23、衣柜 x24，都靠北墙，只挡 y3–4
for (const [x, y] of [[20, 3], [21, 3], [22, 3], [23, 3], [22, 4], [23, 4], [24, 3], [24, 4]]) real.block(x, y);
// 客厅 x9..20 y10..16
real.rect(9, 10, 20, 16, 'o');
real.rect(11, 13, 17, 15, 'R');
real.rect(12, 14, 16, 14, 'r');
real.piece(10, 11, FU, 'sofa', 1, 2);        // 沙发
real.put(14, 14, gid(FU, 'table_0_0'), true); // 茶几（寻人启事）
real.put(15, 14, gid(FU, 'table_0_1'), true);
real.put(9, 10, gid(FU, 'chair'), true);     // 电话桌
// 厨房 x22..30 y10..16，门洞 (21,13)
real.rect(22, 10, 30, 16, 'O');
real.set(21, 13, 'E');
real.piece(22, 10, FU, 'counter', 1, 3);     // 灶台
real.piece(25, 10, FU, 'counter', 1, 2);
real.piece(27, 13, FU, 'table', 1, 2);       // 餐桌
real.piece(27, 14, FU, 'table', 1, 2);
// 车库 x32..37 y9..16，门洞 (31,12)
real.rect(32, 9, 37, 16, 'O');
real.set(31, 12, 'E');
real.put(32, 9, gid(FU, 'crate'), true).put(33, 9, gid(FU, 'crate'), true); // 架子（电池藏在这）
real.piece(36, 9, FU, 'table', 1, 2);        // 冲洗台（小暗房）
real.piece(36, 10, FU, 'table', 1, 2);
real.put(36, 9, gid('tiles_school', 'darkroom_enlarger'), true);   // 家用放大机
real.put(37, 10, gid('tiles_school', 'darkroom_tray_dev'), true);
// 墙上的小安全灯改成对象 lamp_gray_safelight（P2），旧的纯装饰瓦片删掉
real.put(32, 15, gid(FU, 'crate'), true).put(33, 15, gid(FU, 'crate'), true); // 杂物
// 后门 (8,13)，后院
real.set(8, 13, 'U');
real.put(3, 6, gid(FE, 'clothesline_post'), true).put(3, 12, gid(FE, 'clothesline_post'), true); // 晾衣绳两根柱子
for (const y of [7, 9, 11]) real.put(3, y, gid(FE, 'clothesline_shirt'));
for (const y of [8, 10]) real.put(3, y, gid(FE, 'clothesline_sheet'));
real.rect(1, 2, 7, 2, ';');
// 前院、栅栏、人行道、马路
real.rect(1, 19, 38, 19, '.');
for (let x = 1; x <= 38; x++) if (x < 18 || x > 21) real.put(x, 19, gid(FE, 'picket_fence'), true); // 尖桩栅栏
real.rect(18, 19, 21, 19, '_');              // 院门
real.rect(18, 18, 21, 18, '_');
real.rect(0, 20, 39, 20, '_');
real.rect(0, 21, 39, 23, '=');
for (let x = 0; x < W; x += 2) real.set(x, 22, '-');
real.rect(0, 24, 39, 25, 'Y');
real.put(2, 15, gid('tiles_forest', 'bush')); // 后院灌木（躲藏点）
for (const [x, y] of [[2, 4], [5, 3], [6, 16], [39, 5], [39, 12]]) real.pine(x, y);
real.piece(5, 21, 'tiles_forest_edge', 'black_sedan', 1, 3); // 门口的黑色轿车
// GDD §11 #61：整图背景里的轿车更长，碰撞补到 x4–8、y21–22（总控在 JSON 里先改过，这里同步进生成脚本）
for (let y = 21; y <= 22; y++) for (let x = 4; x <= 8; x++) real.block(x, y);

const dark = real.clone();
dark.put(11, 3, chalkGid('sym_drop')); // 书桌那面墙：粉笔"水滴"（photo_ezra_room → clue_symbol_drop）

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 37, y: 21 },
  { type: 'spawn', spawn_id: 'spawn_gray_window_listen', layer: 'real', x: 14, y: 18, note: '费恩来访过场：小队躲在客厅窗下' },
  { type: 'spawn', spawn_id: 'spawn_gray_fenn', layer: 'real', x: 15, y: 12, note: '过场里费恩的位置，过场后从前门离开' },
  { type: 'spawn', spawn_id: 'spawn_gray_porch', layer: 'real', x: 19, y: 18 },
  { type: 'npc', id: 'npc_ruth_gray', npc: 'npc_ruth_gray', dialogue: 'dlg_ch1_ruth', body: 'adult', x: 17, y: 11 },
  // 第二章 B 线打完电话（flag_ch2_dads_called，只在 B 线设）以后：普通门换成同格的夜间锁门（见下方 B 线段 door_gray_*_night）
  { type: 'door', id: 'door_gray_front', open: false, skip_if_flag: 'flag_ch2_dads_called', x: 19, y: 17 },
  { type: 'door', id: 'door_gray_back', open: false, skip_if_flag: 'flag_ch2_dads_called', x: 8, y: 13 },
  { type: 'door_locked', id: 'door_gray_ruth_room', layer: 'real', sync: 'layer_only', open: false, text: '露丝的房间。门关着，还是别进去了。门把手上挂着她的护士外套，口袋里插着三支笔。', x: 19, y: 9 },
  // 以斯拉卧室
  { type: 'inspect', id: 'inspect_ezra_desk', tier: 'key', skip_if_flag: 'flag_ch3_start', text: '书桌上摊着《灰塔编年史》主持人笔记。', on_interact: [{ type: 'give_item', item: 'item_gm_notebook' }], x: 10, y: 4 },
  { type: 'inspect', id: 'inspect_ezra_drawer', tier: 'key', text: '抽屉里是一叠镂空的法术卡。', on_interact: [{ type: 'give_item', item: 'item_spell_cards' }], x: 12, y: 4 },
  { type: 'inspect', id: 'inspect_ezra_wall_photo', tier: 'key', text: '墙上是以斯拉父亲的照片：他戴着北岭观测站的工作证，背后是一座水塔。', on_interact: [{ type: 'give_clue', clue: 'clue_father_badge' }], x: 14, y: 3 },
  { type: 'inspect', id: 'inspect_ezra_bed', tier: 'optional', text: '床铺得很整齐，枕头底下压着一张跑团角色卡。', x: 16, y: 6 },
  { type: 'photo_spot', id: 'photo_spot_ezra_room', photo_id: 'photo_ezra_room', requires_flag: 'flag_has_camera', x: 11, y: 4, note: '拍照教学：对准书桌那面墙' },
  { type: 'photo_secret', id: 'photo_secret_gray_stain', photo_id: 'photo_secret_water_stain', requires_flag: 'flag_has_camera', x: 9, y: 16, note: 'D4 客厅西南墙上的水渍轮廓' },
  // 客厅、厨房
  { type: 'inspect', id: 'inspect_gray_flyers', tier: 'optional', text: '茶几上一沓寻人启事，照片上是以斯拉。', x: 14, y: 14 },
  { type: 'inspect', id: 'inspect_gray_phone', tier: 'optional', text: '电话旁边记满了号码，都被划掉了。最下面一行没划："学校暗房——问谁？"', x: 9, y: 10 },
  { type: 'inspect', id: 'inspect_gray_kitchen_table', tier: 'optional', text: '桌上摆着三副餐具，有一副没动过。两年了，她还是习惯摆三副。', x: 27, y: 13 },
  // 车库冲洗间
  { type: 'inspect', id: 'inspect_gray_garage_cellophane', tier: 'key', text: '冲洗台上有一卷红色玻璃纸，安全灯用的滤片。', on_interact: [{ type: 'give_item', item: 'item_red_cellophane' }], x: 36, y: 10,
    note: 'P2：从 (37,10) 挪来给显影盘让位；从 (36,11) 交互' },
  { type: 'pickup', id: 'pickup_gray_garage_battery', item: 'item_battery', count: 1, x: 33, y: 10, note: '架子边上；西奥标记会高亮，不标记也能直接捡' },
  { type: 'inspect', id: 'inspect_gray_garage_enlarger', tier: 'key', text: '一台家用放大机，罩着防尘布。', x: 36, y: 8.5,
    note: 'P2：交互结果由程序按 systems §8.3 判定。整图背景里放大机画在冲洗台左上（约 36.4,8.9 格），y 上移半格对上；从 (35,9) 朝右交互' },
  { type: 'inspect', id: 'inspect_gray_garage_tray', tier: 'key', text: '三只显影盘，药水还没倒掉。', x: 37.25, y: 9.75,
    note: 'P2：整图背景里显影盘（青色那叠）在冲洗台右侧约 (37.5,9.7) 格；从 (37,11) 朝上交互' },
  { type: 'lamp', id: 'lamp_gray_garage', layer: 'real', sync: 'layer_only', state: 'on', radius: 64, circuit: 'circuit_gray_garage', x: 34, y: 12,
    note: 'P2：车库白顶灯，不挡路。背景是俯视图没画顶灯，状态图待美术' },
  { type: 'switch', id: 'switch_gray_garage', layer: 'real', sync: 'layer_only', circuit: 'circuit_gray_garage', x: 32, y: 12,
    note: 'P2：门洞 (31,12) 一进来右手边，不挡路。背景没画开关' },
  { type: 'lamp', id: 'lamp_gray_safelight', layer: 'real', sync: 'layer_only', state: 'off', radius: 40, color: 'red',
    requires_item: 'item_red_cellophane', requires_item_text: '灯泡是白的，开了也是白光。', x: 35, y: 8,
    note: 'P2：整图背景里安全灯画在北墙 (37,7)，玩家够不着（下方是冲洗台）；交互点按机制清单放在 (35,8)，从 (35,9) 朝上交互。待美术：把背景里的灯挪到 (35,7–8) 的北墙上，状态图画在 (35,8)' },
  // 后院
  { type: 'inspect', id: 'inspect_gray_clothesline', tier: 'optional', text: '晾衣绳上夹着几张晾干的相纸，全是雾。', x: 3, y: 9 },
  { type: 'hide_spot', id: 'hide_gray_backyard_bush', layer: 'real', sync: 'layer_only', capacity: 2, x: 2, y: 15 },
  { type: 'inspect', id: 'inspect_gray_black_sedan', tier: 'optional', text: '一辆黑色轿车，车窗贴着膜。仪表盘上摊着一本鸣禽图鉴，夹满了书签。', x: 6, y: 21 },
];

// ───── 第二章 B 线夜间小潜行（requires_flag: flag_ch1_keep_secret；设计 ch2_levels.md §5.6）─────
// 夜里去车库取 item_daniel_badge；巡夜邻居被发现只是放回 spawn_from_main_street（不失败）；前门需对白给钥匙，所以后院不是唯一路径
objects.push(
  { type: 'npc', id: 'npc_neighbor_watcher', npc: 'npc_neighbor', body: 'adult', watcher: true, fov_deg: 60, facing_seq: 'left,down,right,down', requires_flag: 'flag_ch1_keep_secret', skip_if_flag: 'flag_ch3_start', x: 24, y: 20,
    note: '巡夜邻居，人行道上，手里一支手电；朝向 西→南→东→南 每 3 s 转头；朝西时覆盖院门 (18–21,19)。被发现 = 放回 spawn_from_main_street' },
  { type: 'pickup', id: 'pickup_daniel_badge_garage', tier: 'key', item: 'item_daniel_badge', count: 1, requires_flag: 'flag_ch1_keep_secret', requires_char: 'char_felix', requires_char_optional: true, text: '杂物箱旁的铁皮工具箱，里面是一枚工作证。', x: 33, y: 14, note: '站 (33,13)；建议菲利克斯拾取，不强制' },
  // 夜间锁门（关卡授权 2026-12-15）：打完电话后取代 door_gray_front / door_gray_back。琼给的备用钥匙 item_gray_spare_key 在手时导演开门（event_open）；
  // 没钥匙按 E 只说 text。第一章、A 线、B 线打电话前都不出现（flag_ch2_dads_called 只在 B 线电话里设）
  { type: 'door_locked', id: 'door_gray_front_night', open: false, event_open: true, requires_flag: 'flag_ch2_dads_called', skip_if_flag: 'flag_ch3_start', text: '前门锁着。正门对着街，开锁太显眼。', x: 19, y: 17,
    note: '前门：拿着 item_gray_spare_key 能开，但正对院门、在巡夜邻居视野里' },
  { type: 'door_locked', id: 'door_gray_back_night', open: false, event_open: true, requires_flag: 'flag_ch2_dads_called', skip_if_flag: 'flag_ch3_start', text: '后门锁着。', x: 8, y: 13,
    note: '后门：拿着 item_gray_spare_key 能开；绕后院灌木过来，更隐蔽' },
);
const triggers = [
  { type: 'exit', id: 'exit_gray_house_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_gray_house', x: 39, y: 21, w: 1, h: 3 },
  { type: 'checkpoint', cp_id: 'cp_gray_house', id: 'cp_gray_house', x: 18, y: 18, w: 4, h: 2 },
  { type: 'trigger', id: 'trg_gray_fenn_cutscene', x: 18, y: 18, w: 4, h: 2, note: '第 3 段：进院门自动播放费恩来访过场（一次）' },
  { type: 'trigger', id: 'trg_gray_garage', x: 32, y: 9, w: 6, h: 8, dark_room_circuit: 'circuit_gray_garage', note: 'P2：车库 x32..37 y9..16。第一次进入：琼的台词 + 附属目标；电路关着时套局部暗房遮罩' },
  { type: 'trigger', id: 'trg_gray_bedroom', x: 9, y: 4, w: 9, h: 5, note: '露丝让孩子们进卧室后的提示；拍照教学' },
];

// ───── 第三章第 2.3 段 + 尾声门廊（requires_flag: flag_ch3_start；设计 ch3_levels.md §4.5） ─────
// 第三章是白天、不夜潜：第二章 B 线的巡夜邻居和夜间锁门在第三章用 skip_if_flag: flag_ch3_start 退场（flag_ch1_keep_secret / flag_ch2_dads_called 到第三章仍为真）。
const C3 = { requires_flag: 'flag_ch3_start' };
objects.push(
  { type: 'inspect', id: 'inspect_ezra_desk_ch3', tier: 'key', ...C3, text: '书桌最底下压着一册没装订的草稿：《灰塔编年史·第二卷》。', on_interact: [{ type: 'give_clue', clue: 'clue_session_close_rule' }], x: 10, y: 4,
    note: '站 (10,5)。同格取代第一章的 inspect_ezra_desk（item_gm_notebook 第一章已拿）；(11,4) 拍照点、(12,4) 抽屉本来就挤，不再加点。K：clue_session_close_rule。特写 cu_ezra_vol2_map / cu_ezra_close_rule（最好有）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_porch_team', layer: 'real', x: 19, y: 18, note: '尾声门廊：队伍沿小径 y18 向西排 (19,18)→(15,18)。y18 小径只有 1 格宽，所以门廊只做过场（不让玩家走）；以斯拉由玛琳背着' },
  { type: 'spawn', spawn_id: 'spawn_ch3_porch_ruth', layer: 'real', x: 19, y: 17, note: '尾声门廊：露丝站前门格 (19,17)' },
  ...[['theo', 18, '西奥'], ['june', 17, '琼'], ['felix', 16, '菲利克斯'], ['wren', 15, '雷恩']].map(([k, x, who]) => ({ type: 'spawn', spawn_id: `spawn_ch3_porch_${k}`, layer: 'real', x, y: 18, note: `尾声门廊站位：${who}（玛琳背以斯拉站 spawn_ch3_porch_team (19,18)）` })),
  { type: 'camera_point', id: 'cam_ch3_porch', ...C3, layer: 'real', sync: 'layer_only', x: 17, y: 17, note: '尾声门廊镜头，钉住' },
);

export default {
  id: 'map_gray_house', w: W, h: H,
  wallFace: 'wall_face_base',
  props: { outdoor: false, time_of_day: 'noon', time_of_day_ch2: 'night', display_name: '格雷家', music_real: 'bgm_gray_house', music_dark: 'bgm_dark_house' },
  real, dark, objects, paths: [], triggers,
  check: { played: ['real'], variants: [{ name: '第一章', flags: [] }, { name: '第二章 B 线', flags: ['flag_ch2_start', 'flag_ch1_keep_secret'] }, { name: '第三章', flags: ['flag_ch2_start', 'flag_ch1_keep_secret', 'flag_ch2_dads_called', 'flag_ch2_complete', 'flag_ch3_start'] }], starts: { real: ['spawn_from_main_street'] }, spawnCheck: { real: ['spawn_gray_window_listen', 'spawn_gray_porch', 'spawn_ch3_porch_team', 'spawn_ch3_porch_ruth', 'spawn_ch3_porch_theo', 'spawn_ch3_porch_june', 'spawn_ch3_porch_felix', 'spawn_ch3_porch_wren'] } },
};
