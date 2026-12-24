// map_tower_pool · 水塔根部的池厅（第三章第 7、8 段）。48×34，现实 + 暗面。
// 设计：docs/levels/ch3_levels.md §3、§6。两层碰撞和窗口座第二批定稿（背景按它画的，第三批不改碰撞）。
// 第三批（第 8、9 段）的对象在文件下半部分；给程序的属性说明见 docs/levels/ch3_b3_objects.md，自检 check_ch3_b3.mjs。
// 现实：切角圆厅；北面高处操作廊 x14–33,y2–4；半环 9 把窗口座；中央显影液池盆（实心）x15–32,y12–20。
// 暗面：倒挂的池子——环形池沿（宽 3）+ 四个 3×3 壁龛 + 可走的池底 x16–31,y12–19（盆唇一圈实心，东侧 3 格坡道缺口）。
import { Grid } from '../lib.mjs';

const W = 48, H = 34;
const real = new Grid(W, H, '#');
// 大厅每行的左右边界（切角矩形 x4–43,y2–31）
const ROWS = { 2: [10, 37], 3: [9, 38], 4: [8, 39], 5: [7, 40], 6: [6, 41], 7: [5, 42], 26: [5, 42], 27: [6, 41], 28: [7, 40], 29: [8, 39], 30: [9, 38], 31: [10, 37] };
for (let y = 2; y <= 31; y++) { const [a, b] = ROWS[y] ?? [4, 43]; real.rect(a, y, b, y, 'o'); }
real.rect(3, 15, 3, 17, 'U');                 // 西门（回档案室）
real.rect(44, 15, 44, 17, 'U');               // 东侧检修门（第 9 段）
real.rect(14, 2, 33, 4, '#');                 // 操作廊平台（实心）
// 显影液池盆（实心，切角 2 格）
const BASIN = { 12: [17, 30], 13: [16, 31], 19: [16, 31], 20: [17, 30] };
for (let y = 12; y <= 20; y++) { const [a, b] = BASIN[y] ?? [15, 32]; real.rect(a, y, b, y, '~'); }
export const CHAIRS = [[34, 13], [32, 10], [30, 9], [28, 8], [24, 8], [20, 8], [18, 9], [16, 10], [14, 13]];
for (const [x, y] of CHAIRS) real.block(x, y);
real.block(12, 22);                            // 红灯立柱

const dark = new Grid(W, H, '#');
const open = (x0, y0, x1, y1) => dark.rect(x0, y0, x1, y1, 'o');
open(12, 8, 35, 10); open(12, 21, 35, 23);     // 池沿 北 / 南
open(12, 11, 14, 20); open(33, 11, 35, 20);    // 池沿 西 / 东
open(23, 5, 25, 7); open(23, 24, 25, 26);      // 北 / 南壁龛
open(9, 14, 11, 16); open(36, 14, 38, 16);     // 西 / 东壁龛
open(16, 12, 31, 19);                          // 池底（外面一圈 x15/x32、y11/y20 是盆唇）
open(32, 12, 32, 14);                          // 坡道缺口
export const PILLARS = [[17, 12], [23, 12], [16, 15], [16, 18], [19, 19], [23, 19], [24, 16]];
for (const [x, y] of PILLARS) dark.block(x, y);                       // 七条带子
for (let y = 12; y <= 13; y++) for (let x = 19; x <= 21; x++) dark.block(x, y); // 薄膜
dark.block(20, 15);                            // 阀轮
dark.block(22, 18);                            // 水泵电机
dark.block(12, 22);                            // 红灯立柱

const C3 = { requires_flag: 'flag_ch3_start' };
const R = { layer: 'real', sync: 'layer_only' };
const D = { layer: 'dark', sync: 'layer_only' };
const npc = (id, who, x, y, more = {}) => ({ type: 'npc', id, npc: who, body: 'adult', ...C3, ...R, x, y, unreachable_ok: true, ...more });
const spawn = (id, x, y, layer = 'real', note) => ({ type: 'spawn', spawn_id: id, layer, x, y, ...(note ? { note } : {}) });

const objects = [
  spawn('spawn_pool_real_party', 7, 16, 'real', '从档案室进来；跟随者排在西面 (6,16)(5,16)(4,16)，不压门格 (3,15–17)'),
  // 第 7 段谈话站位（脚本摆放）
  spawn('spawn_pool_real_theo', 24, 10, 'real', '西奥：主座正南 2 格。分队后留在这里，不可走动、不可切换'),
  spawn('spawn_pool_talk_2', 22, 11, 'real', '琼'),
  spawn('spawn_pool_talk_3', 28, 10, 'real', '菲利克斯'),
  spawn('spawn_pool_talk_4', 20, 10, 'real', '玛琳'),
  spawn('spawn_pool_talk_5', 26, 10, 'real', '雷恩：被口令拉向主座前 (24,9)；西奥在她 2 格内可牵住'),
  // 投票围圈（西南，费恩看不清）
  ...[[13, 20], [15, 20], [16, 22], [14, 24], [13, 22]].map(([x, y], i) => spawn(`spawn_pool_vote_${i + 1}`, x, y)),
  // 暗面落点（红灯 24 px 白洞里）
  ...[[12, 21], [13, 21], [13, 23], [12, 23]].map(([x, y], i) => spawn(`spawn_pool_dark_${i + 1}`, x, y, 'dark')),
  spawn('spawn_pool_return', 15, 23, 'real', '第 8 段休会后全员出现处（第三批）'),

  npc('npc_dr_fenn_pool', 'npc_dr_fenn', 24, 3, { dialogue: 'dlg_ch3_fenn_pool', facing: 'down', note: '操作廊上，距西奥 7 格' }),
  npc('npc_fenn_tech_a', 'npc_fenn_tech', 19, 3, { facing: 'down' }),
  npc('npc_fenn_tech_b', 'npc_fenn_tech', 29, 3, { facing: 'down' }),
  ...CHAIRS.map(([x, y], i) => ({ type: 'prop', id: `chair_window_seat_${x === 24 && y === 8 ? 'main' : i + 1}`, ...C3, ...R, span: `${x},${y},${x},${y}`, art_key: 'st_prop_ch3_window_seat', x, y })),
  { type: 'seat_goal', id: 'seat_goal_pool', goal_kind: 'chair', ...C3, layer: 'real', x: 24, y: 9, note: '主座 (24,8) 正前方一格（主座是实心格，拉到它面前停）' },
  { type: 'exposure_lamp', id: 'exposure_lamp_pool', states: 'covered,armed,fired', state: 'covered', radius: 128, ...C3, unreachable_ok: true, x: 24, y: 16, note: '池盆正上方的白色曝光灯，盖着快门罩' },
  { type: 'gate', id: 'lamp_red_gate_pool', variant: 'red_lamp', state: 'on', charges: 1, sync: 'shared', ...C3, x: 12, y: 22, note: '西南角常亮红灯。站 (13,22)。第 7 段末 4 人穿过（西奥禁入），免干扰' },
  { type: 'camera_point', id: 'cam_pool_real_wide', layer: 'real', unreachable_ok: true, x: 24, y: 13, note: '进厅旁白时镜头先扫到这里：池子、窗口座、白灯都在画面里' },
  { type: 'camera_point', id: 'cam_pool_real_talk', layer: 'real', x: 24, y: 6, note: '谈话和对质面板期间钉镜头：费恩 (24,3) 整个人（头顶约 y=18 px）和西奥 (24,10) 同屏' },
  { type: 'door_locked', id: 'door_pool_service', open: false, skip_if_flag: 'flag_ch3_ezra_freed', ...R, x: 44, y: 16, text: '检修门。从里面闩着。', note: '3 格门 (44,15–17)；以斯拉获救（休会）后开。出口本身第三批放' },
  { type: 'lamp', id: 'lamp_pool_gallery', state: 'on', radius: 64, ...R, x: 24, y: 6 },
  // 可看的小物件（对白由程序按剧情挂接顺序接上；这里只放占位文字）
  { type: 'inspect', id: 'inspect_pool_basin', tier: 'optional', ...C3, ...R, text: '显影液池盆。液面一点波纹也没有。', x: 19, y: 12, note: '站 (19,11)。dlg_ch3_pool_basin' },
  { type: 'inspect', id: 'inspect_pool_chairs', tier: 'optional', ...C3, ...R, text: '一圈靠背椅，都朝着池子。', x: 16, y: 10, note: '椅子本身。dlg_ch3_pool_chairs' },
  { type: 'inspect', id: 'inspect_pool_lamp', tier: 'optional', ...C3, ...R, text: '天花板上吊着一盏大灯，盖着快门罩。', x: 24, y: 20, note: '池盆南沿，站 (24,21) 抬头看。dlg_ch3_pool_lamp' },
  { type: 'door_locked', id: 'door_pool_west', open: false, requires_flag: 'flag_ch3_fenn_met', ...R, x: 3, y: 16, text: '门在身后锁上了。', note: '谈话开始后西门。dlg_ch3_pool_door_locked' },

  // ═════════ 第三批：第 8 段（暗面）═════════
  // 壁龛躲藏点（各容 2，一个壁龛合计 4 人）。只在暗面：同一格在现实层是大厅地面
  ...[['w', 9, 14, 9, 16], ['e', 38, 14, 38, 16], ['n', 23, 5, 25, 5], ['s', 23, 26, 25, 26]].flatMap(([n, ax, ay, bx, by]) => [
    { type: 'hide_spot', id: `hide_pool_${n}_a`, capacity: 2, ...D, x: ax, y: ay },
    { type: 'hide_spot', id: `hide_pool_${n}_b`, capacity: 2, ...D, x: bx, y: by },
  ]),
  // 粉笔圈（白洞：叠影进不来，圈里不被抓）。位置和背景上画的三个圈一致
  { type: 'safe_zone', id: 'safe_pool_chalk_0', radius: 20, ...D, ...C3, unreachable_ok: true, x: 30.5, y: 13, note: '坡道口的圈 CH0（画的是 2×3 的椭圆，圆心在 x30/x31 交界）。第 2 轮对质在这里弹' },
  { type: 'safe_zone', id: 'safe_pool_chalk_1', radius: 24, ...D, ...C3, x: 27, y: 17, note: '南边的圈 CH1（26–28, 16–18）' },
  { type: 'safe_zone', id: 'safe_pool_chalk_2', radius: 24, ...D, ...C3, x: 27, y: 13, note: '中间的圈 CH2（26–28, 12–14）。和 CH0 之间只隔 x29 一列' },
  // 阀门四个子对象 + 总对象 + 补给
  { type: 'device', id: 'valve_pool', device_type: 'valve', steps: 4, flags: 'flag_ch3_valve_echo,flag_ch3_valve_hook,flag_ch3_valve_wheel,flag_ch3_valve_motor',
    on_done: [{ type: 'set_flag', flag: 'flag_ch3_pool_stopped' }], ...D, ...C3, x: 20, y: 15, note: '阀门总对象：只显示进度，不能互动' },
  { type: 'tune_spot', id: 'valve_echo_point', requires_tune: 'char_june', channel_s: 2, radius_tiles: 4, on_done: [{ type: 'set_flag', flag: 'flag_ch3_valve_echo' }], ...D, ...C3, x: 18, y: 16, note: '琼【调频】读条 2 s，4 格内' },
  { type: 'noise_target', id: 'valve_hook', art_key: 'st_prop_ch3_valve_hook', once: true, hit_radius_px: 14, noise_radius: 48, on_hit: [{ type: 'set_flag', flag: 'flag_ch3_valve_hook' }], ...D, ...C3, x: 22, y: 14, note: '菲利克斯【弹弓】；站圈里任意处（≥ 2 格）' },
  { type: 'door_pry', id: 'valve_wheel', variant: 'wheel', pry_s: 2, noise_radius: 64, open: false, on_pry: [{ type: 'set_flag', flag: 'flag_ch3_valve_wheel' }], ...D, ...C3, x: 20, y: 15, text: '卡死的阀轮。轮面上粉笔画着一只手，旁边写着 D.G.。', note: '玛琳【撬棍】按住 2 s；站 (20,16)。和 valve_pool 同一格（总对象不能互动）' },
  { type: 'device', id: 'valve_motor', device_type: 'pump_motor', consent: 'dlg_ch3_wren_consent_valve', consent_decline: true, ignore_lock: true,
    emp: { class: 'large', effect: 'power_on', to_state: 'calm', channel_s: 2.0, consent: 'dlg_ch3_wren_consent_valve', consent_decline: true, ignore_lock: true, collapse_mode: 'quiet' },
    state: 'spinning', on_done: [{ type: 'set_flag', flag: 'flag_ch3_valve_motor' }], ...D, ...C3, x: 22, y: 18, note: '雷恩【干扰】+35；站 ≤ 5 格' },
  { type: 'pebble_pile', id: 'pickup_pebbles_valve', ...D, ...C3, x: 18, y: 14, note: '石子堆（可反复补满）：弹弓兜底' },
  // 薄膜里的以斯拉 + 七条胶片带
  { type: 'membrane', id: 'membrane_pool', states: 'thick,thin,open', state: 'thick', span: '19,12,21,13', symbol_slots: '19,12;20,12;21,12', ...D, ...C3, x: 20, y: 13 },
  ...[['nora', 17, 12, 'char_wren'], ['mark', 23, 12, 'char_marlene'], ['roy', 16, 15, 'char_june'], ['bella', 16, 18, 'char_june'], ['toby', 19, 19, 'char_june'], ['ada', 23, 19, 'char_june'], ['karl', 24, 16, 'char_june']]
    .map(([n, x, y, who]) => ({ type: 'ribbon', id: `ribbon_${n}`, ribbon_id: `ribbon_${n}`, npc: `npc_${{ nora: 'nora_winters', mark: 'mark_hess', roy: 'roy_tucker', bella: 'bella_rosen', toby: 'toby_clay', ada: 'ada_mason', karl: 'karl_walsh' }[n]}`, answer_by: who, states: 'tied,lifting,released', state: 'tied', ...D, ...C3, x, y })),
  // 点名站位和镜头
  spawn('spawn_pool_roll_1', 19, 17, 'dark', '点名：雷恩'),
  spawn('spawn_pool_roll_2', 21, 17, 'dark', '点名：玛琳'),
  spawn('spawn_pool_roll_3', 17, 17, 'dark', '点名：琼'),
  spawn('spawn_pool_roll_4', 23, 17, 'dark', '点名：菲利克斯'),
  { type: 'camera_point', id: 'cam_pool_roll', ...D, x: 20, y: 15, note: '点名期间钉镜头，不滚动' },
  // 叠影：都在 flag 设上的那一刻一起生成，一起缩在各自的壁龛里、一起出来走一趟（同步节拍）。见 paths
  { type: 'monster', id: 'afterimage_pool_1a', monster: 'monster_afterimage', patrol_path: 'path_pool_1a', start_state: 'PATROL', requires_flag: 'flag_ch3_round_1_done', ...D, x: 38, y: 15 },
  { type: 'monster', id: 'afterimage_pool_1b', monster: 'monster_afterimage', patrol_path: 'path_pool_1b', start_state: 'PATROL', requires_flag: 'flag_ch3_round_1_b', ...D, x: 24, y: 5 },
  { type: 'monster', id: 'afterimage_pool_1x', monster: 'monster_afterimage', patrol_path: 'path_pool_1x', start_state: 'PATROL', requires_flag: 'flag_ch3_round_1_x', ...D, x: 24, y: 26 },
  { type: 'monster', id: 'afterimage_pool_2a', monster: 'monster_afterimage', patrol_path: 'path_pool_2a', start_state: 'PATROL', requires_flag: 'flag_ch3_round_2_done', ...D, x: 29, y: 19 },
  { type: 'monster', id: 'afterimage_pool_2b', monster: 'monster_afterimage', patrol_path: 'path_pool_2b', start_state: 'PATROL', requires_flag: 'flag_ch3_round_2_b', ...D, x: 31, y: 19 },
  { type: 'monster', id: 'afterimage_pool_2x', monster: 'monster_afterimage', patrol_path: 'path_pool_2x', start_state: 'PATROL', requires_flag: 'flag_ch3_round_2_x', ...D, x: 27, y: 15 },

  // ═════════ 第三批：休会和第 9 段（现实层）═════════
  spawn('spawn_pool_return_2', 14, 22, 'real', '休会后：琼'),
  spawn('spawn_pool_return_3', 14, 20, 'real', '休会后：菲利克斯'),
  spawn('spawn_pool_return_4', 12, 23, 'real', '休会后：雷恩（费恩念口令时她在红灯旁听）'),
  spawn('spawn_pool_return_5', 17, 23, 'real', '休会后：西奥（从 (24,10) 脚本走过来）'),
];

const triggers = [
  { type: 'blocker', id: 'col_pool_west_door', layer: 'real', requires_flag: 'flag_ch3_fenn_met', x: 3, y: 15, w: 1, h: 3, note: '"门在身后锁上了"' },
  { type: 'blocker', id: 'col_pool_service_door', layer: 'real', skip_if_flag: 'flag_ch3_ezra_freed', x: 44, y: 15, w: 1, h: 3 },
  { type: 'exit', id: 'exit_pool_to_archive', layer: 'real', skip_if_flag: 'flag_ch3_fenn_met', to_map: 'map_station_archive', to_spawn: 'spawn_archive_from_pool', x: 3, y: 15, w: 1, h: 3 },
  { type: 'trigger', id: 'trg_pool_fenn_talk', layer: 'real', ...C3, x: 19, y: 5, w: 11, h: 7, note: '全队走进来触发第 7 段谈话。往北到 y5：照箭头走北边过道、停在费恩正下方 (24,5) 也要能开始' },
  { type: 'confront_node', id: 'trg_pool_talk_demo', confront_id: 'confront_demo', auto: false, layer: 'real', requires_flag: 'flag_ch3_fenn_met', x: 19, y: 9, w: 11, h: 3, note: '第 7 段示范出示；对话末尾的 effect 打开，不自动弹' },
  { type: 'checkpoint', cp_id: 'cp_pool_real', id: 'cp_pool_real', layer: 'real', x: 4, y: 8, w: 40, h: 18, note: '进图即在里面' },

  // ───── 第三批：对质点 / 检查点 / 安全区 / 广播 / 点名 ─────
  { type: 'checkpoint', cp_id: 'cp_pool_dark_0', id: 'cp_pool_dark_0', layer: 'dark', requires_flag: 'flag_ch3_split', x: 12, y: 21, w: 2, h: 3, note: '暗面落地即存（第 1 轮之前的兜底，免得被抓回分队之前）' },
  { type: 'confront_node', id: 'trg_pool_talk_1', confront_id: 'confront_1', auto: true, layer: 'dark', requires_flag: 'flag_ch3_split', skip_if_flag: 'flag_ch3_round_1_done', x: 12, y: 21, w: 2, h: 3, note: '第 1 轮对质（红灯白洞里）' },
  { type: 'checkpoint', cp_id: 'cp_pool_dark_1', id: 'cp_pool_dark_1', layer: 'dark', requires_flag: 'flag_ch3_round_1_done', x: 12, y: 21, w: 2, h: 3, note: '第 1 轮面板一关、flag 一设就存' },
  { type: 'confront_node', id: 'trg_pool_talk_2', confront_id: 'confront_2', auto: true, layer: 'dark', requires_flag: 'flag_ch3_round_1_done', skip_if_flag: 'flag_ch3_round_2_done', x: 30, y: 12, w: 2, h: 3, note: '第 2 轮对质（CH0 圈里）。从坡道下池底必经' },
  { type: 'checkpoint', cp_id: 'cp_pool_dark_2', id: 'cp_pool_dark_2', layer: 'dark', requires_flag: 'flag_ch3_round_2_done', x: 30, y: 12, w: 2, h: 3 },
  { type: 'safe_zone', id: 'safe_zone_valve', layer: 'dark', ...C3, x: 16, y: 12, w: 10, h: 8, note: '阀门区整块是粉笔安全区（矩形）：叠影进不来、圈里不被抓、广播听不清' },
  { type: 'trigger', id: 'trg_pool_valve_area', layer: 'dark', requires_flag: 'flag_ch3_round_2_done', x: 16, y: 12, w: 10, h: 8, note: '进圈：ensure_item item_pebble ≥ 3、item_soda ≥ 1' },
  { type: 'checkpoint', cp_id: 'cp_pool_valve', id: 'cp_pool_valve', layer: 'dark', requires_flag: 'flag_ch3_round_2_done', skip_if_flag: 'flag_ch3_pool_stopped', x: 16, y: 12, w: 10, h: 8 },
  { type: 'slow_zone', id: 'slow_pool_floor', layer: 'dark', speed_mul: 0.7, ...C3, x: 16, y: 12, w: 16, h: 8, note: '池底的显影液：人和叠影都 ×0.7' },
  { type: 'call_zone', id: 'trg_pool_no_reply_zone', layer: 'dark', phase: 'before_stop', requires_flag: 'flag_ch3_round_1_done', skip_if_flag: 'flag_ch3_pool_stopped',
    x: 9, y: 5, w: 30, h: 22, exclude: '16,12,25,19', first_at_s: 8, interval_s: 14, window_s: 4, warn_s: 3, codes: 4, radios: 'radio_ch3_pool_call_1,radio_ch3_pool_call_2,radio_ch3_pool_call_3,radio_ch3_pool_call_4', response_strain: 20, response_chase_s: 10,
    counts_as_response: ['dialogue', 'interact', 'radio_reply', 'radio_command'], note: '停池前广播叫代号，答了就算应答。阀门区（exclude）里不生效' },
  { type: 'roll_call_node', id: 'trg_pool_roll_call', roll_id: 'roll_pool', layer: 'dark', requires_flag: 'flag_ch3_pool_stopped', skip_if_flag: 'flag_ch3_ezra_adjourned', x: 16, y: 12, w: 10, h: 8, note: '停池后人就在阀门区里，flag 一设就弹' },

  // 第 9 段：检修门 → 隧道过场
  { type: 'checkpoint', cp_id: 'cp_ch3_drain', id: 'cp_ch3_drain', layer: 'real', requires_flag: 'flag_ch3_ezra_freed', x: 4, y: 8, w: 40, h: 18, note: '休会后回到现实层即存' },
  { type: 'exit', id: 'exit_pool_to_tunnel', layer: 'real', requires_flag: 'flag_ch3_ezra_freed', to_map: 'map_station_tunnel', to_spawn: 'spawn_ch3_flee1_theo', x: 44, y: 15, w: 1, h: 3, note: '检修门。走进去 = 第 9 段过场开始' },
];

// 同步节拍：停在原处很久（同一点连写 n 次 = 停 n 回 2 s），出来走一趟两头再回去。三只路线一样长、停的次数一样多 → 周期一样，
// 同一帧生成（flag 一起设）、退回检查点时一起重置，所以节拍不会自己错开。n / k = 出发前 / 回来后停几回，用来错开三只出来的时刻。
const lurk = (home, a, b, n, k = 0) => [...Array.from({ length: n }, () => home), a, b, ...Array.from({ length: k }, () => home)];
const paths = [
  // 第 1 段：各自缩在一个壁龛里
  { id: 'path_pool_1a', pts: lurk([38, 15], [34, 10], [34, 20], 9), routed: true, note: '东壁龛 → 东池沿北段 → 南段' },
  { id: 'path_pool_1b', pts: lurk([24, 5], [18, 9], [30, 9], 8), routed: true, note: '北壁龛 → 北池沿西段 → 东段' },
  { id: 'path_pool_1x', pts: lurk([24, 26], [18, 22], [30, 22], 8), routed: true, note: '南壁龛 → 南池沿西段 → 东段（1b 的镜像）' },
  // 第 2 段：都要到 CH0 和 CH2 之间那一列（全程唯一没有圈护着的地方）走一趟，先后错开
  { id: 'path_pool_2a', pts: lurk([29, 19], [29, 13], [30, 16], 1, 6), routed: true },
  { id: 'path_pool_2b', pts: lurk([31, 19], [29, 14], [31, 15], 3, 4), routed: true },
  { id: 'path_pool_2x', pts: lurk([27, 15], [29, 13], [31, 16], 5, 2), routed: true },
];

export default {
  id: 'map_tower_pool', w: W, h: H,
  props: { outdoor: false, time_of_day: 'evening', display_name: '水塔池厅', music_real: 'bgm_northridge', music_dark: 'bgm_dark_tower', chapter: 3, dark_forbid: 'char_theo' },
  real, dark, objects, paths, triggers,
  check: {
    gateStarts: false,
    variants: [
      { name: '进厅', flags: ['flag_ch3_start'], played: ['real', 'dark'], exitLayers: { exit_pool_to_tunnel: [] }, starts: { real: ['spawn_pool_real_party'], dark: ['spawn_pool_dark_1'] }, spawnCheck: { real: ['spawn_pool_real_theo', 'spawn_pool_talk_2', 'spawn_pool_talk_3', 'spawn_pool_talk_4', 'spawn_pool_talk_5', 'spawn_pool_vote_1', 'spawn_pool_vote_2', 'spawn_pool_vote_3', 'spawn_pool_vote_4', 'spawn_pool_vote_5'], dark: ['spawn_pool_dark_2', 'spawn_pool_dark_3', 'spawn_pool_dark_4'] } },
      { name: '谈话开始（西门关）', flags: ['flag_ch3_start', 'flag_ch3_fenn_met'], played: ['real'], starts: { real: ['spawn_pool_real_party'] }, exitLayers: { exit_pool_to_archive: [], exit_pool_to_tunnel: [] } },
      { name: '第 8 段（两轮都错两次）', flags: ['flag_ch3_start', 'flag_ch3_fenn_met', 'flag_ch3_split', 'flag_ch3_round_1_done', 'flag_ch3_round_1_b', 'flag_ch3_round_1_x', 'flag_ch3_round_2_done', 'flag_ch3_round_2_b', 'flag_ch3_round_2_x'], played: ['dark'], starts: { dark: ['spawn_pool_dark_1'] }, spawnCheck: { dark: ['spawn_pool_roll_1', 'spawn_pool_roll_2', 'spawn_pool_roll_3', 'spawn_pool_roll_4'] } },
      { name: '休会后（检修门开）', flags: ['flag_ch3_start', 'flag_ch3_fenn_met', 'flag_ch3_split', 'flag_ch3_pool_stopped', 'flag_ch3_ezra_adjourned', 'flag_ch3_ezra_freed'], played: ['real'], starts: { real: ['spawn_pool_return'] }, spawnCheck: { real: ['spawn_pool_return_2', 'spawn_pool_return_3', 'spawn_pool_return_4', 'spawn_pool_return_5'] }, exitLayers: { exit_pool_to_archive: [], exit_pool_to_tunnel: [] } },
    ],
  },
};
