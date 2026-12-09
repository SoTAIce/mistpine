// map_police_station · 雾松镇警局内部（第二章第 2 段 A 线）。28×16。
// 西翼 = 前厅（拘留室、前台柜台、长凳、无线电）；东翼上半 = 警长办公室；东翼下半 = 证物室（门由剧本打开）。
// 没有叠影、没有看守。暗面层是现实的克隆，只为满足"每张图两层"；map 属性 dark_unplayable: true（不进入暗面）。
// 设计：docs/levels/ch2_levels.md §1。布局草图的格坐标与本文件一一对应。
import { Grid, gid } from '../lib.mjs';

const FU = 'tiles_furniture';
const W = 28, H = 16;
const real = new Grid(W, H, ' ');
real.room(0, 0, 27, 15, '#', 'o');
real.rect(1, 1, 26, 1, '%');                  // 北墙（自动铺成墙面）

// 西翼：拘留室 x1–5,y2–5，栏杆 y6（门 (3,6)）；墙 x6 (y2–6)
real.rect(6, 2, 6, 6, '#');
for (const x of [1, 2, 4, 5]) real.put(x, 6, gid('tiles_fence', 'chain_fence'), true);
real.put(3, 6, gid('tiles_common_interior', 'doorframe_open_bottom'));
real.put(1, 3, gid(FU, 'bed_1_0'), true);     // 行军床（拘留室，西墙边）
// 前台柜台 x2–8,y10（3+3+1）；柜台后是空办事区
real.piece(2, 10, FU, 'counter', 1, 3).piece(5, 10, FU, 'counter', 1, 3).put(8, 10, gid(FU, 'crate'), true); // (8,10) 是前台铃，站 (9,10)
// 长凳 x1–3,y13（家具占位）
for (const x of [1, 2, 3]) real.put(x, 13, gid(FU, 'chair'), true);
// 东翼：中隔墙 x15（y2–4、y6–9）；(15,5) 办公室门洞；(15,12) 证物室门
real.rect(15, 2, 15, 4, '#').rect(15, 6, 15, 9, '#');
real.rect(15, 10, 15, 14, '#');
real.rect(16, 9, 26, 9, '#');                 // 办公室/证物室之间的墙
real.set(13, 15, 'Q');                        // 出口门格
real.set(15, 12, 'U');                        // door_police_evidence
// 警长办公室：办公桌 x19–23,y4
real.piece(19, 4, FU, 'counter', 1, 3).piece(22, 4, FU, 'counter', 1, 2);
real.rect(23, 2, 26, 2, 'o');
for (const x of [23, 24, 25, 26]) real.put(x, 2, gid(FU, 'shelf_0_0'), true); // 档案柜 x23–26,y2
// 证物室：证物架
for (const [x0, y0] of [[17, 11], [17, 13], [22, 11], [22, 13]]) for (let k = 0; k < (x0 === 17 ? 3 : 4); k++) real.put(x0 + k, y0, gid(FU, 'shelf_0_0'), true);
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 13, y: 14 },
  { type: 'spawn', spawn_id: 'spawn_police_ruth_entry', x: 13, y: 14, note: '露丝从正门进来的剧本出生点，走到 (18,7)' },
  { type: 'spawn', spawn_id: 'spawn_police_team_office', x: 21, y: 6, note: '警长对话开始时队伍站位（办公桌前），3–4 人排开' },
  { type: 'npc', id: 'npc_sheriff_caldwell', npc: 'npc_sheriff_caldwell', dialogue: 'dlg_ch2_sheriff_station', body: 'adult', x: 21, y: 3,
    note: '对话里 give clue_1982_accident，设 flag_ch2_sheriff_met、flag_ch2_bridge_lead（对白 ID 暂名，剧情定）' },
  { type: 'npc', id: 'npc_ruth_gray', npc: 'npc_ruth_gray', dialogue: 'dlg_ch2_ruth_station', body: 'adult', requires_flag: 'flag_ch2_ruth_enters', x: 18, y: 7,
    note: '警长对话进行到一半由剧本走入；把 item_daniel_badge 给西奥（对白 give）。入场前不存在' },
  { type: 'inspect', id: 'inspect_police_desk_folder', tier: 'optional', text: '办公桌上摊着一个牛皮纸文件夹。警长说：你们先坐。', x: 20, y: 4, note: '线索来自对白，不是它；对话后文本变"副本已交给你们"' },
  { type: 'door_locked', id: 'door_police_evidence', layer: 'real', sync: 'layer_only', open: false, event_open: true, text: '证物室的门锁着。', x: 15, y: 12,
    note: '警长对话"我在这里抓到她"后由剧本打开；flag_police_evidence_open ✎' },
  { type: 'inspect', id: 'inspect_police_evidence_hook', tier: 'optional', text: '证物室尽头的墙上有一只空挂钩，下面的地上有一圈水渍。', x: 26, y: 12, note: '黄雨衣挂过的地方（不写"雨衣"）。特写可选' },
  { type: 'inspect', id: 'inspect_police_evidence_tag', tier: 'secret', text: '证物架上一张标签："相机一台　已发还"。', x: 20, y: 12, note: '第 1 段相机的出处' },
  { type: 'inspect', id: 'inspect_police_bulletin', tier: 'optional', text: '布告栏。新贴了一张以斯拉的寻人启事，边角卷了。', x: 10, y: 1, note: '站 (10,2)。文案归剧情' },
  { type: 'inspect', id: 'inspect_police_cell', tier: 'optional', text: '拘留室里一张折得很整齐的毯子，和一杯没喝的热可可。', x: 3, y: 3, note: '不暗示雷恩被关过' },
  { type: 'inspect', id: 'inspect_police_desk_bell', tier: 'play', game: 'bell', text: '前台的铃。按一下，办公室里传来一声"我听见了"。', x: 8, y: 10, note: '纯彩蛋，可重复；站 (9,10)' },
  { type: 'inspect', id: 'inspect_police_radio', tier: 'secret', text: '警用无线电。沙沙声里有一句："……河湾路……两辆货车……"', x: 14, y: 7, note: '站 (13,7)；补充货车信息，不给线索' },
  { type: 'inspect', id: 'inspect_police_map', tier: 'optional', text: '墙上的镇地图。红图钉最多的是河湾路和北岭路。', x: 18, y: 1, note: '站 (18,2)' },
  { type: 'lamp', id: 'lamp_police_ceiling_a', state: 'on', radius: 64, x: 6, y: 8, layer: 'real', sync: 'layer_only', note: '日光灯，开着；不用于玩法' },
  { type: 'lamp', id: 'lamp_police_ceiling_b', state: 'on', radius: 64, x: 10, y: 8, layer: 'real', sync: 'layer_only' },
  { type: 'lamp', id: 'lamp_police_ceiling_c', state: 'on', radius: 64, x: 21, y: 7, layer: 'real', sync: 'layer_only' },
];

const triggers = [
  { type: 'exit', id: 'exit_police_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_police', x: 13, y: 15, w: 1, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_police_station', id: 'cp_police_station', x: 9, y: 11, w: 6, h: 4 },
];

export default {
  id: 'map_police_station', w: W, h: H,
  props: { outdoor: false, time_of_day: 'noon', display_name: '雾松镇警局', music_real: 'bgm_main_street', dark_unplayable: true, chapter: 2 },
  real, dark, objects, paths: [], triggers,
  check: {
    played: ['real'],
    starts: { real: ['spawn_from_main_street'] },
    gateStarts: false,
    flags: ['flag_ch2_start', 'flag_police_evidence_open', 'flag_ch2_ruth_enters'],
    spawnCheck: { real: ['spawn_police_team_office', 'spawn_police_ruth_entry'] },
    skip: { real: ['door_police_evidence'] },
  },
};
