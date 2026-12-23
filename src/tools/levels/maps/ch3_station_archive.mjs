// map_station_archive · 档案室 + 总控电话间（第三章第 6 段）。26×14，只有现实层（暗面是克隆，dark_unplayable）。
// 设计：docs/levels/ch3_levels.md §2。房间比设计草图小一圈：两扇门收到 x=3 和 x=22，互动点都在离图边 ≥ 3 格的范围里。
// 西 = 档案大厅 x4–13,y3–10；隔墙 x14（门洞 (14,6–8)）；东 = 电话间 x15–21,y3–10。没有任何危险。
import { Grid } from '../lib.mjs';

const W = 26, H = 14;
const real = new Grid(W, H, '#');
real.rect(4, 3, 13, 10, 'o');
real.rect(15, 3, 21, 10, 'o');
real.rect(14, 6, 14, 8, 'o');          // 隔墙门洞
real.rect(3, 6, 3, 8, 'U');            // 回隧道的门
real.rect(22, 6, 22, 8, 'U');          // 去池厅的门（blocker）
// 家具（实心）
for (const [x, y] of [[6, 3], [11, 3]]) real.block(x, y);             // 褪色指数表、调动单柜
for (const x of [8, 9]) real.block(x, 6);                             // 长桌（试验记录）
for (const x of [5, 6]) real.block(x, 10);                            // 磁带架
for (const x of [11, 12]) real.block(x, 10);                          // 开盘机推车
for (const x of [17, 18, 19]) real.block(x, 3);                       // 电话桌
const dark = real.clone();

const C3 = { requires_flag: 'flag_ch3_start' };
const R = { layer: 'real', sync: 'layer_only' };
const inspect = (id, x, y, clueId, text, note) => ({ type: 'inspect', id, tier: 'key', ...C3, ...R, text, ...(clueId ? { on_interact: [{ type: 'give_clue', clue: clueId }] } : {}), x, y, note });

const objects = [
  { type: 'spawn', spawn_id: 'spawn_archive_in', x: 5, y: 7, note: '从隧道刷卡进来' },
  { type: 'spawn', spawn_id: 'spawn_archive_from_pool', x: 20, y: 7, note: '从池厅折回（第 7 段谈话开始后回不来）' },
  inspect('inspect_archive_trial_record', 8, 6, 'clue_trial_record_open', '1982 年的试验记录。"开始点名：在席 7 人。"结束点名那一栏是空的。', '长桌上。站 (8,7) 或 (8,5)'),
  inspect('inspect_archive_fade_index', 6, 3, 'clue_fade_index', '墙上的褪色指数表。一行一行的横条，第一行涂成了红色。', '站 (6,4)'),
  inspect('inspect_archive_transfer_forms', 11, 3, 'clue_transfer_forms', '一叠人事调动单，页脚签着同一个名字。', '站 (11,4)'),
  { ...inspect('inspect_archive_tape_rack', 5, 10, null, '一整排开盘录音带，七个标签。', '站 (5,9)。设 flag_ch3_archive_tapes_seen'), on_interact: [{ type: 'set_flag', flag: 'flag_ch3_archive_tapes_seen' }] },
  { type: 'device', id: 'device_archive_reel_deck', device_type: 'reel_deck', tier: 'key', ...C3, ...R, x: 11, y: 10, requires_flag_use: 'flag_ch3_archive_tapes_seen', note: '站 (11,9)。琼【调频】放第三盘；条件 flag_ch3_archive_tapes_seen（程序判断）' },
  { type: 'device', id: 'device_archive_red_phone', device_type: 'red_phone', tier: 'key', ...C3, ...R, x: 18, y: 3, note: '雷恩站 (18,4)。条件：诺拉磁带听过；接通要琼【调频】+ 雷恩【干扰】小型 +20' },
  { type: 'echo_spot', id: 'echo_archive_line_zero', requires_tune: true, once: true, ...C3, ...R, x: 20, y: 9, note: '0 号线噪声点。琼站 (20,10) 或 (19,9)，雷恩在电话桌旁 (18,4)，两人相距 ≥ 4 格' },
  { type: 'door_locked', id: 'door_archive_to_pool', open: false, skip_if_flag: 'flag_ch3_archive_done', ...R, x: 22, y: 7, text: '门锁着。', note: '3 格门 (22,6–8)；flag_ch3_archive_done（线索板推论）后消失' },
  { type: 'lamp', id: 'lamp_archive_ceiling_a', state: 'on', radius: 64, ...R, x: 6, y: 6 },
  { type: 'lamp', id: 'lamp_archive_ceiling_b', state: 'on', radius: 64, ...R, x: 11, y: 6 },
  { type: 'lamp', id: 'lamp_archive_ceiling_c', state: 'on', radius: 64, ...R, x: 18, y: 7, note: '通话时闪（程序）' },
];

const triggers = [
  { type: 'blocker', id: 'col_archive_pool_door', layer: 'real', skip_if_flag: 'flag_ch3_archive_done', x: 22, y: 6, w: 1, h: 3 },
  { type: 'exit', id: 'exit_archive_to_tunnel', layer: 'real', to_map: 'map_station_tunnel', to_spawn: 'spawn_tunnel_from_archive', x: 3, y: 6, w: 1, h: 3 },
  { type: 'exit', id: 'exit_archive_to_pool', layer: 'real', requires_flag: 'flag_ch3_archive_done', to_map: 'map_tower_pool', to_spawn: 'spawn_pool_real_party', x: 22, y: 6, w: 1, h: 3 },
  { type: 'checkpoint', cp_id: 'cp_archive', id: 'cp_archive', layer: 'real', x: 4, y: 3, w: 18, h: 8 },
];

export default {
  id: 'map_station_archive', w: W, h: H,
  props: { outdoor: false, time_of_day: 'evening', display_name: '观测站档案室', music_real: 'bgm_northridge', dark_unplayable: true, chapter: 3 },
  real, dark, objects, paths: [], triggers,
  check: {
    played: ['real'],
    gateStarts: false,
    variants: [
      { name: '进门', flags: ['flag_ch3_start'], starts: { real: ['spawn_archive_in'] }, exitLayers: { exit_archive_to_pool: [] } },
      { name: '池门打开', flags: ['flag_ch3_start', 'flag_ch3_archive_done'], starts: { real: ['spawn_archive_in'] }, spawnCheck: { real: ['spawn_archive_from_pool'] } },
    ],
  },
};
