// map_tower_pool · 水塔根部的池厅（第三章第 7、8 段）。48×34，现实 + 暗面。
// 设计：docs/levels/ch3_levels.md §3。两层碰撞和窗口座本批做全；对象只放第 7 段现实层用的和分队后暗面的落脚点。
// 第 8 段的阀门、叠影、对质点、胶片带、躲藏点第三批再放（位置见 docs/levels/ch3_b2_layout/README.md，碰撞已经按它们留好）。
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
  { type: 'exposure_lamp', id: 'exposure_lamp_pool', state: 'covered', radius: 128, ...C3, unreachable_ok: true, x: 24, y: 16, note: '池盆正上方的白色曝光灯，盖着快门罩' },
  { type: 'gate', id: 'lamp_red_gate_pool', variant: 'red_lamp', state: 'on', charges: 1, sync: 'shared', ...C3, x: 12, y: 22, note: '西南角常亮红灯。站 (13,22)。第 7 段末 4 人穿过（西奥禁入），免干扰' },
  { type: 'camera_point', id: 'cam_pool_real_wide', layer: 'real', unreachable_ok: true, x: 24, y: 13, note: '进厅旁白时镜头先扫到这里：池子、窗口座、白灯都在画面里' },
  { type: 'camera_point', id: 'cam_pool_real_talk', layer: 'real', x: 24, y: 6, note: '谈话和对质面板期间钉镜头：费恩 (24,3) 整个人（头顶约 y=18 px）和西奥 (24,10) 同屏' },
  { type: 'door_locked', id: 'door_pool_service', open: false, skip_if_flag: 'flag_ch3_pool_stopped', ...R, x: 44, y: 16, text: '检修门。从里面闩着。', note: '3 格门 (44,15–17)；第 8 段停池后开。出口本身第三批放' },
  { type: 'lamp', id: 'lamp_pool_gallery', state: 'on', radius: 64, ...R, x: 24, y: 6 },
  // 可看的小物件（对白由程序按剧情挂接顺序接上；这里只放占位文字）
  { type: 'inspect', id: 'inspect_pool_basin', tier: 'optional', ...C3, ...R, text: '显影液池盆。液面一点波纹也没有。', x: 19, y: 12, note: '站 (19,11)。dlg_ch3_pool_basin' },
  { type: 'inspect', id: 'inspect_pool_chairs', tier: 'optional', ...C3, ...R, text: '一圈靠背椅，都朝着池子。', x: 16, y: 10, note: '椅子本身。dlg_ch3_pool_chairs' },
  { type: 'inspect', id: 'inspect_pool_lamp', tier: 'optional', ...C3, ...R, text: '天花板上吊着一盏大灯，盖着快门罩。', x: 24, y: 20, note: '池盆南沿，站 (24,21) 抬头看。dlg_ch3_pool_lamp' },
  { type: 'door_locked', id: 'door_pool_west', open: false, requires_flag: 'flag_ch3_fenn_met', ...R, x: 3, y: 16, text: '门在身后锁上了。', note: '谈话开始后西门。dlg_ch3_pool_door_locked' },
];

const triggers = [
  { type: 'blocker', id: 'col_pool_west_door', layer: 'real', requires_flag: 'flag_ch3_fenn_met', x: 3, y: 15, w: 1, h: 3, note: '"门在身后锁上了"' },
  { type: 'blocker', id: 'col_pool_service_door', layer: 'real', skip_if_flag: 'flag_ch3_pool_stopped', x: 44, y: 15, w: 1, h: 3 },
  { type: 'exit', id: 'exit_pool_to_archive', layer: 'real', skip_if_flag: 'flag_ch3_fenn_met', to_map: 'map_station_archive', to_spawn: 'spawn_archive_from_pool', x: 3, y: 15, w: 1, h: 3 },
  { type: 'trigger', id: 'trg_pool_fenn_talk', layer: 'real', ...C3, x: 19, y: 9, w: 11, h: 3, note: '全队走进来触发第 7 段谈话' },
  { type: 'confront_node', id: 'trg_pool_talk_demo', confront_id: 'confront_demo', auto: false, layer: 'real', requires_flag: 'flag_ch3_fenn_met', x: 19, y: 9, w: 11, h: 3, note: '第 7 段示范出示；对话末尾的 effect 打开，不自动弹' },
  { type: 'checkpoint', cp_id: 'cp_pool_real', id: 'cp_pool_real', layer: 'real', x: 4, y: 8, w: 40, h: 18, note: '进图即在里面' },
];

export default {
  id: 'map_tower_pool', w: W, h: H,
  props: { outdoor: false, time_of_day: 'evening', display_name: '水塔池厅', music_real: 'bgm_northridge', music_dark: 'bgm_dark_tower', chapter: 3, dark_forbid: 'char_theo' },
  real, dark, objects, paths: [], triggers,
  check: {
    gateStarts: false,
    variants: [
      { name: '进厅', flags: ['flag_ch3_start'], played: ['real', 'dark'], starts: { real: ['spawn_pool_real_party'], dark: ['spawn_pool_dark_1'] }, spawnCheck: { real: ['spawn_pool_real_theo', 'spawn_pool_talk_2', 'spawn_pool_talk_3', 'spawn_pool_talk_4', 'spawn_pool_talk_5', 'spawn_pool_vote_1', 'spawn_pool_vote_2', 'spawn_pool_vote_3', 'spawn_pool_vote_4', 'spawn_pool_vote_5'], dark: ['spawn_pool_dark_2', 'spawn_pool_dark_3', 'spawn_pool_dark_4'] } },
      { name: '谈话开始（西门关）', flags: ['flag_ch3_start', 'flag_ch3_fenn_met'], played: ['real'], starts: { real: ['spawn_pool_real_party'] }, exitLayers: { exit_pool_to_archive: [] } },
    ],
  },
};
