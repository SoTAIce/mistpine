// map_river_bridge · 河湾铁路桥（第二章第 5 段，本章最大新图）。64×26，现实 + 暗面两层都要玩。
// 西岸 x0–13 = 镇这一侧（出生点、桥头广场、信号灯、铁路铃）；河 x14–49；东岸 x50–63（暗面到不了）。
// 桥面 y11–13 三格宽，x10–53；护栏/桁架 y10、y14。
// 暗面：桥面在 x29–34 断开，"桥"（monster_bridge_mass）躺在 x29–34,y9–15（整体碰撞）；桥面北侧两个检修龛 (17,9)(22,9)；
//   南侧天桥（检修步道）x19–26,y15–16，梯口 (19,14)，天桥东端是"看断口"触发区。
// 现实：桥完整，没有龛、天桥、叠影；信号灯红色，状态机和暗面同一个对象。
// 设计：docs/levels/ch2_levels.md §2。
import { Grid } from '../lib.mjs';

const W = 64, H = 26;
const real = new Grid(W, H, ' ');
real.rect(0, 0, 63, 25, '.');
real.rect(0, 0, 63, 1, 'Y');                  // 北缘树墙（河湾路从 x4–6 进入）
real.rect(0, 24, 63, 25, 'Y');
real.rect(4, 0, 6, 1, '.');
real.rect(14, 2, 49, 9, '~');                 // 河（北半）
real.rect(14, 15, 49, 23, '~');               // 河（南半）
real.rect(14, 10, 49, 10, 'F');               // 桥北侧桁架/护栏（占位：F 实心）
real.rect(14, 14, 49, 14, 'F');               // 桥南侧
real.rect(10, 11, 53, 13, '=');               // 桥面
real.rect(14, 11, 49, 13, '=');
real.rect(10, 11, 13, 13, '=');
real.rect(50, 10, 53, 10, '.'); real.rect(50, 14, 53, 14, '.'); // 东岸端头没有护栏
// 东岸隧道口（铁栅栏挂锁）：y11–13 x57–58 实心占位
for (let y = 11; y <= 13; y++) real.set(58, y, 'F');

const dark = real.clone();
// 暗面断口：x29–34 的桥面、护栏、龛位全部是"桥"（实心）y9–15
for (let y = 9; y <= 15; y++) for (let x = 29; x <= 34; x++) dark.set(x, y, 'F');
// 两个检修龛：护栏缺口 (17,10)(22,10) + 龛位 (17,9)(22,9)
for (const x of [17, 22]) { dark.set(x, 10, '='); dark.set(x, 9, '='); }
// 天桥：梯口 (19,14)，天桥 x19–26,y15–16
dark.set(19, 14, '=');
dark.rect(19, 15, 26, 16, '_');

const BR = { sync: 'shared' };
const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 8, y: 6, note: '暗面进图点（原 (5,2) 被左上队伍栏挡住，挪到 (8,6)：画面像素约 (136,104)，在 HUD 之外）；进图检查点 cp_river_bridge 设在 x2–8,y2–6。support_spawn 的现实层出生点见 spawn_river_felix_real' },
  { type: 'spawn', spawn_id: 'spawn_river_felix_real', layer: 'real', x: 8, y: 9, note: 'support_spawn：菲利克斯待命位置（现实西岸），离铁路铃 80 px、在对讲机 128 px 内；mode: wait' },
  { type: 'spawn', spawn_id: 'spawn_cp_bridge_chase', layer: 'dark', x: 24, y: 16, note: '追逐开始的检查点位置 cp_bridge_chase（由事件设置，追逐期间不换检查点）' },
  { type: 'spawn', spawn_id: 'spawn_bridge_wren_overload', layer: 'dark', x: 24, y: 16, note: '雷恩透支蹲下的站位（天桥东端，剧本）' },
  { type: 'spawn', spawn_id: 'spawn_bridge_mass', layer: 'dark', x: 31.1, y: 12, note: '"桥"（monster_bridge_mass）的位置，剧本道具（跨度 x29–34,y9–15）' },
  // 信号灯：broken → open → spent（机制 §4.6.2）。现实/暗面同一个对象
  { type: 'gate', id: 'gate_river_signal', state: 'broken', states: 'broken,open,spent', spent_after_s: 3, x: 12, y: 9,
    auto_cross: true, on_cross: [{ type: 'set_flag', flag: 'flag_ch2_bridge_revealed' }, { type: 'set_flag', flag: 'flag_gate_river_signal_open' }],
    emp: { class: 'large', effect: 'power_on', collapse_mode: 'kneel_after_cross', to_state: 'open', requires_flag: 'flag_ch2_bridge_chase', consent: 'dlg_ch2_wren_consent_signal', consent_decline: false, ignore_lock: true, channel_s: 2.0, invalid_bark: '灯是坏的，现在点不亮' },
    note: 'broken：初始，不能穿、不算红光点；open：点亮后稳定红光，24 px 安全区；spent：全队过完红光点 3 s 后烧毁，等同 closed，不再作为窥视起点。设 flag_ch2_bridge_revealed、flag_gate_river_signal_open' },
  { type: 'inspect', id: 'inspect_river_signal_box', tier: 'optional', layer: 'dark', text: '信号灯控制箱。箱门敞着，里面没有线路。', x: 13, y: 9 },
  { type: 'noise_target', id: 'noise_river_rail_bell', ...BR, radio_ok: true, radio_label: '桥头的铃', noise_radius: 80, x: 11, y: 5,
    note: '西岸北侧铁路信号杆上的铃（用户指定坐标；机制文档写的"桥栏第一榀桁架"应改为"桥头"）。现实层菲利克斯 8 格内打它，暗面同位置响 80 px，引开 afterimage_bridge_2' },
  { type: 'pickup', id: 'pickup_bridge_soda', layer: 'dark', item: 'item_soda', count: 1, x: 2, y: 6, note: '暗面散落汽水之一（另一瓶在主街暗面）' },
  // 5.4 追逐脚本坐标（§2.7 E1 / E2）：只是坐标点（spawn），不渲染、不挡路；程序用 world.spawn(id) 读
  { type: 'spawn', spawn_id: 'mk_chase_e1', layer: 'dark', x: 15, y: 12, note: 'E1：追逐开始时 1 号叠影（afterimage_bridge_1）的脚本站位，向东走来；桥面 3 格宽，居中站位，玛琳 R 推开，y11 / y13 仍可通行' },
  { type: 'spawn', spawn_id: 'device_bridge_bell', x: 11, y: 5, note: 'E2：桥头的铃的坐标点。铃本体是同一格的 noise_river_rail_bell（对讲机"打桥头的铃"命中的就是它），这里不另造一口铃' },
  // 底片
  { type: 'inspect', id: 'inspect_river_film_main', tier: 'key', layer: 'dark', action: 'flip', pages: 4, text: '天桥栏杆外晾着一串底片。',
    on_interact: [{ type: 'give_clue', clue: 'clue_1982_bridge_film' }, { type: 'set_flag', flag: 'flag_river_film_seen' }], x: 20, y: 17,
    note: '站 (20,16)。翻页 4 页：七人扛电缆上桥 / 桥身升起 / 他们没再下来 / 丹尼尔回头' },
  { type: 'inspect', id: 'inspect_river_film_b', tier: 'optional', layer: 'dark', text: '另一串底片：只有灯串和雾。', x: 22, y: 17, note: '站 (22,16)' },
  { type: 'inspect', id: 'inspect_river_film_c', tier: 'optional', layer: 'dark', text: '又一串：全是人的脚，朝同一个方向。', x: 24, y: 17, note: '站 (24,16)' },
  // 躲藏点（容量 2）
  { type: 'hide_spot', id: 'hide_river_bush_w1', layer: 'dark', sync: 'layer_only', capacity: 2, x: 3, y: 8, note: '西岸灌木，离 B 线 96 px' },
  { type: 'hide_spot', id: 'hide_river_bush_w2', layer: 'dark', sync: 'layer_only', capacity: 2, x: 6, y: 16, note: '离 B 线 48 px' },
  { type: 'hide_spot', id: 'hide_river_bush_w3', layer: 'dark', sync: 'layer_only', capacity: 2, x: 12, y: 19, note: '离 B 线 51 px' },
  { type: 'hide_spot', id: 'hide_river_niche_n1', layer: 'dark', sync: 'layer_only', capacity: 2, x: 17, y: 9, note: '桥面北侧检修龛，离巡逻线 48 px' },
  { type: 'hide_spot', id: 'hide_river_niche_n2', layer: 'dark', sync: 'layer_only', capacity: 2, x: 22, y: 9 },
  // 剧本道具与叠影
  { type: 'prop', id: 'monster_bridge_mass', layer: 'dark', sync: 'layer_only', scripted: true, defeatable: false, shovable: false, states: 'rest,turning,rest_dim', span: '29,9,34,15', x: 31.1, y: 12,
    note: '"桥"（美术实际断口 x≈28.8–34.4，贴图 448×384 中心像素 (505.6,200)，x、y 字段是格坐标，点物件 +8 px 后落在此处）。躺在断口 x29–34,y9–15，不可击败、不可推开、没有 AI，是碰撞体（碰撞已在 dark_collision 里）' },
  { type: 'monster', id: 'afterimage_bridge_1', monster: 'monster_afterimage', patrol_path: 'path_bridge_deck', start_state: 'PATROL', x: 26, y: 12 },
  { type: 'monster', id: 'afterimage_bridge_2', monster: 'monster_afterimage', patrol_path: 'path_bridge_bank', start_state: 'PATROL', x: 9, y: 18 },
  { type: 'monster', id: 'afterimage_bridge_3', monster: 'monster_afterimage', patrol_path: 'path_bridge_mass_back', start_state: 'PATROL', requires_flag: 'flag_ch2_bridge_gap_view', x: 28, y: 12,
    note: '看断口 5 s 演出后从"桥"背上下来；合唱后三只一起 SCRIPTED_CHASE' },
  // 现实层
  { type: 'inspect', id: 'inspect_river_pier_marks', tier: 'secret', layer: 'real', text: '桥栏上刻着一串缩写。最新的两个是 E.G. 和 M.H.。', x: 16, y: 10, note: '站 (16,11)；文案归剧情' },
  { type: 'inspect', id: 'inspect_river_real_rail_gap', tier: 'optional', layer: 'real', text: '东侧护栏的缺口，补过铁丝。地上有旧刹车痕。', x: 46, y: 10, note: '站 (46,11)' },
  { type: 'inspect', id: 'inspect_river_real_tracks', tier: 'optional', layer: 'real', text: '铁轨上有一圈白色的货车轮印。', x: 40, y: 12, note: '站 (40,11)' },
  { type: 'inspect', id: 'inspect_river_real_tunnel', tier: 'optional', layer: 'real', text: '东岸的隧道口，铁栅栏上挂着锁。', x: 58, y: 12 },
];

const paths = [
  { id: 'path_bridge_deck', pts: [[11, 12], [26, 12]], note: '桥面中线往来，单程 15 格 7.5 s，两端各停 2 s，一个来回约 19 s。桥面 3 格宽，擦肩必进呼吸距离，只能躲龛/天桥/岸上等' },
  { id: 'path_bridge_bank', pts: [[9, 4], [9, 18]], note: '西岸南北向，单程 14 格 7 s，两端各停 2 s；在桥头广场入口 x9 横穿' },
  { id: 'path_bridge_mass_back', pts: [[28, 12], [14, 12]], note: '从"桥"背上下来后沿桥面走，和 1 号共线、错相位；看断口时才出现' },
  { id: 'path_bridge_ref_chase', loop: false, pts: [[24, 16], [19, 15], [19, 14], [19, 12], [13, 12], [12, 10]], note: '参考：5.4 追逐路线（天桥 → 梯口 → 桥面 → 桥头 → 信号灯），约 16 格' },
];

const calls = [{ at: 5.0, name: 'char_theo' }, { at: 11.0, name: 'char_june' }, { at: 17.0, name: 'char_marlene' }, { at: 23.0, name: 'char_wren', scripted: 'evt_wren_near_answer' }];
const chase = ['afterimage_bridge_1', 'afterimage_bridge_2', 'afterimage_bridge_3'];
const triggers = [
  { type: 'exit', id: 'exit_river_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_river', x: 4, y: 0, w: 3, h: 1, note: '现实、暗面都有效（保持所在层）' },
  { type: 'checkpoint', cp_id: 'cp_river_bridge', id: 'cp_river_bridge', x: 2, y: 2, w: 7, h: 5 },
  { type: 'checkpoint', cp_id: 'cp_bridge_gap', id: 'cp_bridge_gap', layer: 'dark', x: 12, y: 2, w: 2, h: 12, note: '桥头广场 + 桥面西口（Q-2：往南延到 y13，x13→14 上桥面只有 y11–13 三格，跟着箭头走必经这里）。y11–13 在巡逻线上，读档/被抓回时 respawn.ts 把队长挪到本区域内离巡逻线最远的格（北端 x13,y2）——区域必须保留北侧这几行，不要裁成只剩桥面。在 trg_bridge_gap_view 之前' },
  { type: 'trigger', id: 'trg_river_signal_hint', layer: 'dark', x: 8, y: 8, w: 7, h: 7, note: '琼的对讲机一句"那是红光点，灯坏了"' },
  { type: 'trigger', id: 'trg_bridge_gap_view', layer: 'dark', requires_flag: 'flag_river_film_seen', x: 22, y: 15, w: 5, h: 2,
    note: '天桥东端；需 flag_river_film_seen 且玩家确认"看断口"；站这里是为了演出/合唱期间离巡逻线 ≥ 64 px。t0 起算' },
  { type: 'trigger', id: 'trg_bridge_signal_zone', layer: 'dark', x: 10, y: 8, w: 5, h: 4, note: '5.4 终点：force_active char_wren，追击叠影定住 6 s，确认对白 → 读条 2 s → 点亮 → 自动穿越' },
  {
    type: 'call_zone', id: 'call_bridge', layer: 'dark', enabled_flag: 'flag_ch2_bridge_gap_view', x: 17, y: 9, w: 11, h: 9,
    calls, window: 3.0, grace: 1.0, response_noise: 96, chorus_end_at: 30.0, radio_lock: true, response_strain: 40,
    counts_as_response: ['dialogue', 'interact', 'radio_reply', 'radio_command'],
    on_finish: [{ type: 'set_strain', char: 'char_wren', value: 100, mode: 'set' }, { type: 'set_flag', flag: 'flag_ch2_bridge_chase' }, { type: 'scripted_chase', monsters: chase, checkpoint: 'cp_bridge_chase' }],
    on_response: [{ type: 'set_strain', char: 'char_wren', value: 40, mode: 'add' }, { type: 'set_flag', flag: 'flag_ch2_bridge_responded' }, { type: 'set_flag', flag: 'flag_ch2_bridge_chase' }, { type: 'scripted_chase', monsters: chase, checkpoint: 'cp_bridge_chase' }],
    note: '【不要应答】。只允许 map_river_bridge。叫名时间采用机制 §9.3 的 5/11/17/23 s（关卡文档写 5/14/23/32，待裁决）',
  },
  { type: 'env', id: 'env_hanging_film', layer: 'dark', x: 19, y: 17, w: 8, h: 1, note: '天桥栏杆外一排晾着的底片，无碰撞' },
  { type: 'env', id: 'env_ghost_stream', layer: 'dark', x: 35, y: 12, w: 14, h: 1, note: '断口东侧远景：叠影一只只走向断口，不是威胁（无碰撞、无听觉）。路径 (48,12)→(35,12)' },
];

export default {
  id: 'map_river_bridge', w: W, h: H,
  props: { outdoor: true, time_of_day: 'dusk', display_name: '河湾铁路桥', music_real: 'bgm_main_street', music_dark: 'bgm_dark_street', support_spawn: 'spawn_river_felix_real', chapter: 2 },
  real, dark, objects, paths, triggers,
  check: {
    played: ['real', 'dark'],
    starts: { real: ['spawn_from_main_street'], dark: ['spawn_from_main_street'] },
    flags: ['flag_ch2_start', 'flag_river_film_seen', 'flag_ch2_bridge_gap_view'],
    spawnCheck: { real: ['spawn_river_felix_real'], dark: ['spawn_cp_bridge_chase', 'spawn_bridge_wren_overload', 'mk_chase_e1'] },
    exitLayers: { exit_river_to_main_street: ['real', 'dark'] },
  },
};
