// map_forest_edge · 松林边缘（第 6.1 现实、6.2 暗面）。48×36，可骑车（土路）。
// 现实：南边土路进来 → 伐木小屋（红光门：琼挂手电）/ 岗亭旁的莉迪亚 → 铁丝网（y12）过不去。
// 暗面：铁丝网不存在。小屋（红雾）→ 土路北上，一只叠影在北边空地横着兜圈（矩形环线）；
//       岗亭倒在东边空地里，倒下的墙 = 烧印点 burn_tower_wall（离环线 ≥ 7 格）；烧印成功后才能从北缘走到北岭外围。
import { Grid, gid } from '../lib.mjs';

const FE = 'tiles_forest_edge';
const chain = (g, x, y, solid) => g.put(x, y, gid('tiles_fence', x % 6 === 0 ? 'chain_fence_post' : 'chain_fence'), solid);

const W = 48, H = 36;
const real = new Grid(W, H, ' ');
real.rect(0, 0, 47, 35, '.');
// 黑松林（占位树）：先铺满，再挖出空地和路
real.rect(0, 0, 47, 35, 'Y');
real.rect(10, 1, 40, 11, '.');                 // 北边空地（铁丝网另一侧）
real.rect(6, 13, 38, 26, '.');                 // 小屋前空地
real.rect(22, 0, 24, 35, ':');                 // 林间土路（南北贯通）
real.rect(25, 27, 39, 29, ':');                // 去黑色轿车的岔路
real.rect(36, 26, 41, 30, '.');
real.rect(26, 20, 28, 24, ';');
real.rect(15, 8, 18, 10, ';');
// 松树碰撞（树干那一格）按整图背景里实际的树对齐（2026-12-03，现实/暗面背景树位一致）。放在铺地面之后，否则 rect 会把树干格冲掉：
// 北边空地 (11,7) (18,8) (30,7) (37,9) (38,4)；小屋南边 (11,22) (8,25) (17,26)；岗亭南边 (34,19) (30,23) (36,25)
for (const [x, y] of [[11, 7], [18, 8], [30, 7], [37, 9], [38, 4], [11, 22], [8, 25], [17, 26], [34, 19], [30, 23], [36, 25]]) real.pine(x, y);
// 铁丝网 + 大门（现实）：两侧是密林，空地和土路那段用铁丝网瓦片
real.rect(10, 12, 40, 12, '.');
real.rect(22, 12, 24, 12, ':');
for (let x = 10; x <= 40; x++) chain(real, x, 12, true);
real.put(25, 12, gid('tiles_fence', 'chain_fence_sign'), true); // "禁止入内"牌
// 岗亭（现实，铁丝网南侧，路东）3×2
real.piece(26, 13, FE, 'guard_booth', 2, 3);
// 伐木小屋 x15..21 y13..19（墙），内部 x16..20 y14..18，东墙门洞 (21,16) 正对土路
real.room(15, 13, 21, 19, '.', 'O');
for (let y = 13; y <= 19; y++) for (let x = 15; x <= 21; x++) if (x === 15 || x === 21 || y === 13 || y === 19) real.put(x, y, gid(FE, 'cabin_wall'), true);
real.set(21, 16, 'E');
real.piece(16, 14, 'tiles_furniture', 'table', 1, 2);          // 工作台
real.put(16, 18, gid('tiles_furniture', 'crate'), true);       // 破木箱
real.put(18, 19, gid(FE, 'cabin_window_broken'), true);         // 破窗（南墙）
real.put(18, 13, gid(FE, 'cabin_hook'), true);                  // 房梁上的吊钩
// 黑色轿车（远处，演出）
real.piece(38, 28, FE, 'black_sedan', 1, 3);

// ───── 暗面 ─────
const dark = real.clone();
for (let x = 10; x <= 40; x++) real.block(x, 11); // 整图背景里现实铁丝网约 1.8 格高（y≈10.3–12.9）：网面上沿补一行碰撞（只在现实层）
for (let x = 10; x <= 40; x++) chain(dark, x, 12, false); // 铁丝网在暗面里不存在：只剩淡淡残影，不挡路
dark.unput(25, 12); chain(dark, 25, 12, false);
for (let y = 13; y <= 14; y++) for (let x = 26; x <= 28; x++) dark.unput(x, y); // 岗亭倒了……
dark.piece(32, 4, FE, 'guard_booth', 2, 3, [1]);  // ……倒在东边空地上（暗面图集里岗亭 = 倒下的墙，烧印点）
dark.rect(22, 5, 23, 6, 'N');                  // 枯枝（土路上，x24 留一条安静的边）
dark.rect(29, 8, 31, 9, 'n');                  // 枯枝（去墙的路上）

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 23, y: 33 },
  { type: 'spawn', spawn_id: 'spawn_from_outskirts', x: 23, y: 1 },
  { type: 'spawn', spawn_id: 'spawn_forest_cabin', x: 19, y: 16, note: '小屋里（两层同坐标）' },
  { type: 'spawn', spawn_id: 'spawn_forest_june_guard', layer: 'real', x: 18, y: 15, note: '琼守门的位置（待命 + 守门）' },
  { type: 'spawn', spawn_id: 'spawn_cp_forest_road', layer: 'real', x: 23, y: 33, note: '进图检查点 cp_forest_road 的复活位置（= 从主街进来的位置）' },
  { type: 'spawn', spawn_id: 'spawn_cp_dark_forest_wall', layer: 'dark', x: 33, y: 7, note: '烧印成功后的检查点位置（cp_dark_forest_wall，由事件设置）' },
  // 6.1 现实
  { type: 'npc', id: 'npc_lydia_chen', npc: 'npc_lydia_chen', dialogue: 'dlg_ch1_lydia', body: 'adult', x: 29, y: 14 },
  { type: 'inspect', id: 'inspect_forest_no_entry_sign', tier: 'key', layer: 'real', text: '铁丝网上挂着牌子："联邦设施 禁止入内"。', x: 25, y: 12 },
  { type: 'inspect', id: 'inspect_forest_fence', tier: 'optional', layer: 'real', text: '铁丝网很高，顶上还有一圈刺。刺上挂着一只小孩的毛线手套，颜色褪得发灰。', x: 23, y: 12 },
  { type: 'inspect', id: 'inspect_forest_black_sedan', tier: 'optional', layer: 'real', text: '远处停着一辆黑色轿车。车里的人影一动不动。后视镜上挂着一片崭新的松树味空气清新剂——在松林里。', x: 38, y: 28 },
  { type: 'photo_secret', id: 'photo_secret_forest_figure', photo_id: 'photo_secret_forest_figure', requires_flag: 'flag_has_camera', x: 38, y: 22, note: 'D4 林间树干间的人影轮廓；离土路 x22–24 很远' },
  { type: 'switch', id: 'switch_forest_cabin_breaker', layer: 'real', sync: 'layer_only', state: 'broken', repaired_state: 'off', circuit: 'circuit_forest_floodlight',
    auto_off_s: 20, on_auto_off_radio: 'radio_june_breaker_tripped', x: 16, y: 16, note: 'P5：小屋西墙边的旧电闸。到琼守门位 spawn_forest_june_guard ≤ 40 px（自检）。背景没画电闸' },
  { type: 'lamp', id: 'lamp_forest_floodlight', layer: 'real', sync: 'real_to_dark', state: 'off', radius: 48, circuit: 'circuit_forest_floodlight', x: 33, y: 7, unreachable_ok: true,
    note: 'P5：铁丝网北侧的探照灯杆，现实够不着；暗面白洞罩住烧印站位 (33,6)。整图背景里没有灯杆，待美术在 (33,5)–(33,7) 补画' },
  { type: 'inspect', id: 'inspect_forest_floodlight_wire', tier: 'key', bang_when: 'obj_floodlight', layer: 'real', text: '一根旧电线从房梁拉出去，通到铁丝网那边的探照灯杆。墙边的电闸锈住了，扳不动。', x: 19, y: 13,
    note: 'P5 可选调查。清单写 (17,13)，但 (17,14) 是工作台，站不到旁边；挪到 (19,13)，从 (19,14) 朝上交互，不和吊钩 (18,13) 抢' },
  { type: 'inspect', id: 'obj_cabin_hook', tier: 'key', bang_until: 'flag_made_red_gate', text: '房梁上有一只铁吊钩，正好能挂一支手电。', x: 18, y: 13, note: 'item_red_cellophane.use_on；只有琼能挂（GDD §11 #21）' },
  { type: 'gate', id: 'gate_forest_cabin', state: 'covered', repaired_state: 'open', powered_by: 'char_june_flashlight', x: 18, y: 14 },
  { type: 'pickup', id: 'pickup_forest_cabin_battery', layer: 'real', item: 'item_battery', count: 1, x: 20, y: 14 },
  { type: 'pebble_pile', id: 'pebbles_forest_cabin', layer: 'real', x: 17, y: 18 },
  // 6.2 暗面
  { type: 'burn_spot', id: 'burn_tower_wall', layer: 'dark', sync: 'real_to_dark', correct_symbol: 'sym_key',
    on_correct: [{ type: 'set_flag', flag: 'flag_reply_key_sent' }], on_wrong: [{ type: 'say', text: '他好像没看懂。' }], x: 33, y: 5,
    note: '站在 (33,6) 面朝北聚光 3 s。环线最近处离墙 7 格' },
  { type: 'inspect', id: 'inspect_forest_dark_booth_wall', tier: 'optional', layer: 'dark', text: '岗亭的一面墙倒在这里，墙面平整，像一块黑板。', x: 32, y: 5 },
  { type: 'monster', id: 'afterimage_forest', monster: 'monster_afterimage', patrol_path: 'path_forest_dark_loop', start_state: 'PATROL', x: 12, y: 2 },
];

// ───── 第二章第 9 段：莉迪亚站位（requires_flag: flag_ch2_start；设计 ch2_levels.md §5.7）。工作证在对话中激活，不放地图对象 ─────
objects.push(
  { type: 'spawn', spawn_id: 'spawn_forest_lydia_smoke', layer: 'real', x: 28, y: 16, note: '莉迪亚从 (29,14) 走到岗亭南侧抽烟' },
  { type: 'spawn', spawn_id: 'spawn_forest_ch2_team', layer: 'real', x: 24, y: 18, note: '队伍站这里等她' },
  { type: 'inspect', id: 'inspect_forest_ch2_ashtray', tier: 'secret', layer: 'real', requires_flag: 'flag_ch2_start', text: '岗亭旁的铁罐烟灰缸。烟蒂不是莉迪亚的牌子。', x: 28, y: 17, note: '文案归剧情；不给线索' },
);
const paths = [
  { id: 'path_forest_dark_loop', pts: [[12, 2], [26, 2], [26, 9], [12, 9]],
    note: '北边空地矩形环线：周长 42 格 ≈ 21 s + 四角各停 2 s ≈ 29 s 一圈。土路 x22..24 在 y2、y9 两处横穿；离烧印墙最近 7 格' },
];

const triggers = [
  { type: 'trigger', id: 'trg_forest_lydia_talk', layer: 'real', requires_flag: 'flag_ch2_start', x: 26, y: 16, w: 5, h: 3, note: '第 9 段：进入后对话；flag_lydia_badge_shown 决定她是软还是硬' },
  { type: 'exit', id: 'exit_forest_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_forest', x: 22, y: 35, w: 3, h: 1 },
  { type: 'exit', id: 'exit_forest_to_outskirts', to_map: 'map_northridge_outskirts', to_spawn: 'spawn_from_forest', requires_flag: 'flag_reply_key_sent', x: 22, y: 0, w: 3, h: 1,
    note: '现实层被铁丝网挡住；暗面里烧印成功后才放行（未成功时提示"现在还不能去那里"）' },
  { type: 'checkpoint', cp_id: 'cp_forest_cabin', id: 'cp_forest_cabin', layer: 'real', x: 16, y: 14, w: 5, h: 5 },
  { type: 'checkpoint', cp_id: 'cp_dark_forest_entry', id: 'cp_dark_forest_entry', layer: 'dark', x: 16, y: 14, w: 5, h: 5 },
  { type: 'trigger', id: 'trg_forest_arrive', layer: 'real', x: 21, y: 28, w: 5, h: 3, note: '6.1 骑到土路尽头：黑色轿车演出' },
  { type: 'trigger', id: 'trg_forest_fence', layer: 'real', x: 19, y: 13, w: 9, h: 2, note: '走到铁丝网前："过不去，去小屋看看"' },
  { type: 'trigger', id: 'trg_forest_dark_clearing', layer: 'dark', x: 22, y: 10, w: 3, h: 2, note: '6.2 第一次走出小屋到路口：琼对讲机提示叠影方向' },
];

export default {
  id: 'map_forest_edge', w: W, h: H,
  props: { outdoor: true, time_of_day: 'night', display_name: '松林边缘', music_real: 'bgm_forest', music_dark: 'bgm_dark_forest' },
  real, dark, objects, paths, triggers,
  check: {
    starts: { real: ['spawn_from_main_street'], dark: ['spawn_forest_cabin'] },
    exitLayers: { exit_forest_to_main_street: ['real', 'dark'], exit_forest_to_outskirts: ['dark'] },
    skip: { dark: ['npc_lydia_chen'] },
    variants: [{ name: '第一章', flags: [] }, { name: '第二章', flags: ['flag_ch2_start'] }],
    spawnCheck: { real: ['spawn_forest_june_guard', 'spawn_forest_cabin'], dark: ['spawn_from_outskirts', 'spawn_cp_dark_forest_wall'] },
  },
};
