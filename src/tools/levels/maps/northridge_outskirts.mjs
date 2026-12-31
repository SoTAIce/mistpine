// map_northridge_outskirts · 北岭观测站外围（第一章第 6.3 段，只在暗面进入；第三章第 4 段 + 第 9 段出口，只在现实层）。40×22。
// 第三章状态（flag_ch3_start）：东门、集装箱墙、货车厢、两名巡逻看守、探照灯、软时钟、躲藏点、检查点、泵房门；设计见 docs/levels/ch3_levels.md §4.1。全部带 requires_flag，第一、二章行为不变。
// 现实层（第二章才进）：岗亭、铁丝网、装卸区、水泵房、旧水塔（四根支腿）。
// 暗面：铁丝网和水塔支腿都不存在；水塔是一口倒挂在空中的显影池，池子正下方 (20,9) 是目标。
//   两只叠影在池下十字交叉巡逻（A 东西向、B 南北向）。西南角接触不良的路灯 + 灌木：菲利克斯打闪路灯，两只叠影都在 96 px 引诱范围内。
import { Grid, gid } from '../lib.mjs';

const NR = 'tiles_northridge';
const chain = (g, x, y, solid) => g.put(x, y, gid('tiles_fence', x % 6 === 0 ? 'chain_fence_post' : 'chain_fence'), solid);

const W = 40, H = 22;
const real = new Grid(W, H, ' ');
real.rect(0, 0, 39, 21, 'Y');
real.rect(1, 1, 38, 17, '=');                  // 外围硬地
real.rect(17, 7, 23, 11, 'a');                 // 水塔底下的深色地面
real.rect(22, 17, 24, 21, ':');                // 南来的土路
real.rect(10, 17, 30, 20, '.');                // 铁丝网外的草地
real.rect(10, 18, 30, 18, '.'); real.rect(22, 18, 24, 18, ':');
for (let x = 10; x <= 30; x++) chain(real, x, 18, true);   // 铁丝网 + 栏杆（现实）
real.piece(25, 19, 'tiles_forest_edge', 'guard_booth', 2, 3); // 外岗亭
for (let y = 1; y <= 5; y++) for (let x = 3; x <= 11; x++) real.put(x, y, gid(NR, 'dock_edge'), true); // 卡车装卸区（整图背景里画在 y≈1.3–5.5，碰撞上移一行对齐）
real.put(7, 5, gid(NR, 'dock_door'), true);
real.rect(29, 1, 35, 5, 'B');                  // 水泵房（整图背景里画在 y≈1.2–5.9，碰撞上移一行对齐）
real.piece(30, 4, NR, 'pump_house', 2, 2);
real.set(32, 5, 'Q');
for (const [x, y] of [[18, 8], [22, 8], [18, 11], [22, 11]]) { real.put(x, y, gid(NR, 'water_tower_leg_1_0'), true); real.put(x, y - 1, gid(NR, 'water_tower_leg_0_0')); } // 水塔支腿
real.rect(11, 15, 12, 16, 'y');                // 路灯旁的灌木丛
real.put(15, 12, gid(NR, 'broken_lamp_off_0_0')).put(15, 13, gid(NR, 'broken_lamp_off_1_0')); // 坏路灯（闪烁由程序换帧）
real.piece(35, 13, NR, 'white_van', 2, 3);     // 白色厢式货车
for (let x = 34; x <= 37; x++) real.block(x, 12); real.block(34, 13).block(34, 14); // 整图背景里货车画在 x≈34.2–37.7、y≈12.3–14.6：补车头和车顶碰撞

const dark = real.clone();
for (let x = 10; x <= 30; x++) chain(dark, x, 18, false); // 铁丝网不存在：只剩残影
for (const [x, y] of [[18, 8], [22, 8], [18, 11], [22, 11]]) { dark.set(x, y, 'a'); dark.unput(x, y - 1); } // 支腿消失
for (let y = 19; y <= 20; y++) for (let x = 25; x <= 27; x++) dark.unput(x, y); // 外岗亭在暗面里不存在（避免和松林的倒墙烧印点混淆）
dark.piece(17, 5, NR, 'inverted_pool', 5, 7, []); // 倒挂的显影池（7×5，只有暗面有图），池底正对 (20,9)

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_forest', x: 23, y: 20 },
  { type: 'spawn', spawn_id: 'spawn_outskirts_theo_wait', layer: 'dark', x: 28, y: 17, note: '6.3 分头：西奥待命点（两条巡逻线之外）' },
  { type: 'spawn', spawn_id: 'spawn_outskirts_felix_bush', layer: 'dark', x: 13, y: 16 },
  { type: 'spawn', spawn_id: 'spawn_ezra_trapped', layer: 'dark', x: 20, y: 8, note: '以斯拉悬在池中的位置（spr_ezra_trapped，画在池子里）' },
  { type: 'spawn', spawn_id: 'spawn_guardian_silhouette', layer: 'dark', x: 20, y: 1, note: '池子上方雾里的巨大轮廓（演出）' },
  { type: 'spawn', spawn_id: 'spawn_cp_outskirts_escape', layer: 'dark', x: 21, y: 10, note: '演出结束、追逐开始的检查点位置（cp_outskirts_escape，由事件设置）' },
  { type: 'lamp_faulty', id: 'lamp_outskirts_faulty', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', sync: 'layer_only', state: 'faulty', radius: 32, x: 15, y: 13,
    note: '弹弓打闪 10 s：离 A 线最近 64 px、B 线最近 80 px，两只都在 96 px 引诱范围内' },
  { type: 'hide_spot', id: 'hide_outskirts_bush', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', sync: 'layer_only', capacity: 1, x: 13, y: 15, note: '菲利克斯打完灯躲这里（离灯 45 px）' },
  { type: 'pebble_pile', id: 'pebbles_outskirts_bush', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', x: 13, y: 17 },
  { type: 'pickup', id: 'pickup_outskirts_dark_battery', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', item: 'item_battery', count: 1, x: 26, y: 17 },
  { type: 'inspect', id: 'inspect_outskirts_dark_pool', tier: 'key', layer: 'dark', text: '头顶倒挂着一口巨大的池子，池底朝下，像一滴悬着的水。', x: 20, y: 7 },
  { type: 'inspect', id: 'inspect_outskirts_pump_house', tier: 'optional', text: '水泵房的门锁着。', skip_if_flag: 'flag_ch3_start', x: 32, y: 5, optional_reach: true },
  { type: 'monster', id: 'afterimage_outskirts_a', monster: 'monster_afterimage', patrol_path: 'path_outskirts_dark_a', start_state: 'PATROL', skip_if_flag: 'flag_ch2_prologue_active', x: 10, y: 9 },
  { type: 'monster', id: 'afterimage_outskirts_b', monster: 'monster_afterimage', patrol_path: 'path_outskirts_dark_b', start_state: 'PATROL', skip_if_flag: 'flag_ch2_prologue_active', x: 20, y: 2 },
];

// ───── 第二章序章状态（flag_ch2_prologue_active ✎；设计 ch2_levels.md §5.2）：同一张图叠加横墙、实心铁丝网、电子门、红色应急灯，关掉叠影，不另存地图 ─────
const PRO = { requires_flag: 'flag_ch2_prologue_active' };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_wren_prologue_start', layer: 'dark', x: 32, y: 6, note: '序章：雷恩从水泵房（(32,5)）门里走出来' },
  { type: 'door_locked', id: 'door_ecard_prologue', layer: 'dark', sync: 'layer_only', open: false, event_open: true, ...PRO, x: 22, y: 14,
    emp: { class: 'large', effect: 'unlock', to_state: 'open', consent: null, ignore_lock: false, strain_override: 55, invalid_bark: '' },
    text: '电子门禁，读卡器亮着红灯。', note: '序章第一次干扰（+55，过 50 才看得见雪花、听得见哨音），永久解锁。位置在池子正南 5 格' },
  ...[[22, 3], [26, 6], [18, 12], [24, 12], [18, 16], [26, 16]].map(([x, y], i) => ({ type: 'lamp', id: `lamp_prologue_alarm_${i + 1}`, layer: 'dark', sync: 'layer_only', state: 'blink', color: 'red', ambient: true, radius: 0, ...PRO, x, y, note: '红色闪烁应急灯，纯氛围：不是安全区也不是引诱源（序章没有叠影）' })),
);
// ───── 第三章状态（flag_ch3_start；设计 ch3_levels.md §4.1，裁决 2026-12-23）：现实层，东门进 → 南通道 → 西缺口 → 北场地 → 泵房门 ─────
// 全部只在现实层（layer: real, sync: layer_only）；暗面本章不进。进泵房（flag_ch3_gate_entered）后碰撞和看守撤掉，之后本图只剩第 9 段从南墙外出口出来。
const C3 = { requires_flag: 'flag_ch3_start' };
const C3Y = { requires_flag: 'flag_ch3_start', skip_if_flag: 'flag_ch3_gate_entered' };
const R = { layer: 'real', sync: 'layer_only' };
// 挡视线（看守、探照灯、西奥的标记）：只有标了 blocks_sight 的 blocker / 物件才挡，缺省看得穿。集装箱、货车厢、箱堆、壁龛里的木箱都比人高，标上；
// col_ch3_east_seal 不标：那一格画面上没有东西，只是不让走，而且看守和探照灯都照不到那里。铁丝网是瓦片层的实心格，不归这个标记管。
const SIGHT = { blocks_sight: true };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_ch3_east_gate', layer: 'real', x: 37, y: 16, note: '第 4 段入口：东门里侧。不是大纲写的 (38,13)（那是货车东侧 1 格缝，已封）。莉迪亚 (38,15)、司机 (38,17) 站两侧，跟随者排在队长西侧 (36→33,16)' },
  { type: 'spawn', spawn_id: 'spawn_ch3_pump_door', layer: 'real', x: 32, y: 6, note: '水泵房门前（从隧道折回的出生点，本章用不到，调试跳段用）' },
  { type: 'spawn', spawn_id: 'spawn_drain_exit', layer: 'real', x: 13, y: 19, note: '第 9 段：排水口爬出来，在铁丝网南侧草地（(13,18) 铁丝网缺口）' },
  { type: 'spawn', spawn_id: 'spawn_ch3_lydia_wire', layer: 'real', x: 28, y: 19, note: '第 9 段后莉迪亚站铁丝网外（外岗亭东侧的小角落，玩家走不到，只演出），向队伍点头后走进黑暗' },
  { type: 'prop', id: 'prop_ch3_drain_open', ...R, ...C3, span: '13,18,13,18', x: 13, y: 18, note: '铁丝网 (13,18) 的排水口：铁栅向外掀开，后面一个黑洞。第 9 段才露出；碰撞不变（走进去由过场处理）' },
  // 东门
  { type: 'prop', id: 'gate_ch3_east', ...R, ...C3Y, states: 'open,closed', state: 'open', span: '39,15,39,17', x: 39, y: 16, art_key: 'st_gate_ch3_east', note: '东墙 3 格宽的链网推拉门 + 岗亭；第 4 段开着（货车刚进来）。x39 本来就是密林实心，不需要碰撞' },
  { type: 'npc', id: 'npc_lydia_chen', npc: 'npc_lydia_chen', dialogue: 'dlg_ch3_lydia_gate', body: 'adult', ...C3Y, ...R, x: 38, y: 15, note: '实验服、交接单。"二十一点到二十一点十分。我只能放一次。" 对话结束 → flag_ch3_gate_open_card（软时钟开始）' },
  { type: 'npc', id: 'npc_ch3_van_driver', npc: 'npc_ch3_van_driver', body: 'adult', ...C3Y, ...R, x: 38, y: 17, note: '司机，靠着车站着笑，不动，不是看守' },
  // 南通道（东门 → 西缺口，3 格宽 25 格长）
  { type: 'npc', id: 'npc_guard_ch3_lane', npc: 'npc_guard_security', body: 'adult', watcher: true, fov_deg: 60, facing: 'left', patrol: '17,16;30,16', patrol_mode: 'pingpong', patrol_pause_s: 3, speed: 40, ...C3Y, ...R, x: 30, y: 16,
    note: '南通道看守 Gd2：在 3 格宽通道中线，起点 (30,16) 朝西。单程 13 格 5.2 s，一圈约 22 s（含两端停 3 s）；视野盖满全宽，躲法：跟在他背后进壁龛，等他折回再冲缺口' },
  { type: 'noise_target', id: 'noise_ch3_bucket_lane', radio_ok: true, radio_label: '通道的铁桶', noise_radius: 80, ...C3Y, ...R, x: 34, y: 17, note: '放在通道南缘（不占中线）：该列只剩 y15–16 两格宽，1 格长，在东门内侧、Gd2 巡逻区（x17–30）之外。菲利克斯在东壁龛 (29,13) 打（距 6.4 格 ≤ 8），Gd2 往东走去看 10 s，队伍趁机向西冲缺口' },
  { type: 'echo_spot', id: 'radio_ch3_guard_chat', requires_tune: true, radio: 'radio_ch3_guard_chat', once: true, ...C3Y, ...R, x: 36, y: 15, note: '琼【调频】偷听："换岗 21:04"。窗口提示，不是必须' },
  ...[['a1', 23], ['a2', 25]].map(([k, x]) => ({ type: 'hide_spot', id: `hide_ch3_lane_${k}`, capacity: 1, ...C3Y, ...R, ...SIGHT, x, y: 13, note: '南通道北壁龛 x23–25（深 2）；离巡逻线 y16 = 3 格' })),
  ...[['b1', 29], ['b2', 31]].map(([k, x]) => ({ type: 'hide_spot', id: `hide_ch3_lane_${k}`, capacity: 1, ...C3Y, ...R, ...SIGHT, x, y: 13, note: '南通道北壁龛 x29–31（深 2）' })),
  // 北场地
  { type: 'hide_spot', id: 'hide_ch3_crate_1', capacity: 2, ...C3Y, ...R, ...SIGHT, x: 14, y: 9, note: '西缺口出口北侧箱堆（(14,9)(15,9)），容 2' },
  { type: 'hide_spot', id: 'hide_ch3_crate_2', capacity: 2, ...C3Y, ...R, ...SIGHT, x: 28, y: 11, note: '货车厢西南箱堆（(28,11)(29,11)），容 2；离 Gd1 巡逻线 x26 2 格' },
  { type: 'hide_spot', id: 'hide_ch3_truck_back', capacity: 2, ...C3Y, ...R, ...SIGHT, x: 29, y: 9, note: '货车厢西侧，容 2；离 Gd1 线 x26 3 格' },
  { type: 'hide_spot', id: 'hide_ch3_crate_3', capacity: 2, ...C3Y, ...R, ...SIGHT, x: 24, y: 3, note: '北侧箱堆（(24,3)(25,3)），容 2，供绕北路线' },
  { type: 'npc', id: 'npc_guard_ch3_field', npc: 'npc_guard_grey', body: 'adult', watcher: true, fov_deg: 60, facing: 'down', patrol: '26,3;26,11', patrol_mode: 'pingpong', patrol_pause_s: 3, speed: 40, ...C3Y, ...R, x: 26, y: 3,
    note: '北场地看守 Gd1：沿 x26 南北巡逻，起点 (26,3) 朝南。单程 8 格 3.2 s，一圈约 12.4 s。横穿西缺口到泵房门的路线' },
  { type: 'noise_target', id: 'noise_ch3_bucket_field', radio_ok: true, radio_label: '场地的铁桶', noise_radius: 80, ...C3Y, ...R, x: 20, y: 6, note: '引 Gd1 往西北（离泵房门 12 格）；菲利克斯从 hide_ch3_crate_1 (14,9) 打（距 6.7 格 ≤ 8）' },
  { type: 'searchlight', id: 'searchlight_ch3_yard', pivot: '30,4', sweep: '30,150', sweep_period_s: 6, range_tiles: 6, half_angle_deg: 14, los_from_solid_origin: true,
    emp: { class: 'small', effect: 'off', duration_s: 20, channel_s: 1.0, range_tiles: 8, consent: null, ignore_lock: false, invalid_bark: '' }, ...C3Y, ...R, unreachable_ok: true, x: 30, y: 4,
    note: '水泵房房顶（实心格）上的探照灯：0=右、90=下，30°→150° 来回，单程 6 s（20°/s）。pivot 在实心格上，LOS 要从 pivot 出发时忽略 pivot 所在的实心区（los_from_solid_origin）。半径 6 格：x24–36、y4–10。南通道在射程外。雷恩小型干扰关 20 s，单独放宽到 8 格（其他电器 5 格），站在光照不到的南通道就够得着' },
  { type: 'door_pry', id: 'device_pry_pump_house', variant: 'door', pry_s: 2, noise_radius: 64, open: false, tier: 'key', ...C3Y, ...R,
    on_pry: [{ type: 'set_flag', flag: 'flag_ch3_pump_door_open' }], text: '水泵房的铁门，门闩被焊过。', x: 32, y: 5,
    note: '站 (32,6)。玛琳【撬棍】2 s，声波 64 px（4 格内的看守被引来：先把 Gd1 引远）。撬开后由程序切入隧道 spawn_tunnel_a（第二批做那张图，这里先不放 exit）' },
  { type: 'prop', id: 'prop_ch3_pump_door_open', ...R, ...C3, states: 'closed,open', state: 'closed', span: '32,5,32,5', x: 32, y: 5, art_key: 'st_prop_ch3_pump_door' },
  { type: 'prop', id: 'prop_ch3_truck_box', ...R, ...C3Y, span: '30,9,32,10', x: 31, y: 10, art_key: 'st_prop_ch3_truck_box', note: '静态货车厢（后门开着、装货斜板、两块托盘）。倒车用莉迪亚对话演出带过，不做移动碰撞' },
  { type: 'prop', id: 'prop_ch3_container_west', ...R, ...C3Y, span: '1,12,14,14', x: 8, y: 13, art_key: 'st_prop_ch3_container_row', note: '集装箱（锈红/褪蓝/灰），3×2 模块拼成；碰撞见 col_ch3_container_west' },
  { type: 'prop', id: 'prop_ch3_container_east', ...R, ...C3Y, span: '20,12,33,14', x: 27, y: 13, art_key: 'st_prop_ch3_container_row', note: '南通道北墙：x20–33，中间留两个壁龛 x23–25、x29–31（深 2，里面托盘和木箱）' },
  { type: 'prop', id: 'prop_ch3_crates', ...R, ...C3Y, span: '14,9,15,9', x: 14, y: 9, art_key: 'st_prop_ch3_crates' },
  { type: 'prop', id: 'prop_ch3_crates_n', ...R, ...C3Y, span: '24,3,25,3', x: 24, y: 3, art_key: 'st_prop_ch3_crates' },
  { type: 'prop', id: 'prop_ch3_crates_s', ...R, ...C3Y, span: '28,11,29,11', x: 28, y: 11, art_key: 'st_prop_ch3_crates' },
  // 第 9 段过场：排水口出来 → 回头 → 南路上的莉迪亚（A 线还有警长的巡逻灯）。全部只演出
  ...[['theo', 17, '西奥'], ['june', 16, '琼'], ['marlene', 15, '玛琳（背以斯拉）'], ['felix', 12, '菲利克斯（扶雷恩）']]
    .map(([k, x, who]) => ({ type: 'spawn', spawn_id: `spawn_ch3_drain_${k}`, layer: 'real', x, y: 19, note: `第 9 段站位：${who}（雷恩用 spawn_drain_exit，回头面朝北）` })),
  { type: 'camera_point', id: 'cam_ch3_drain_out', requires_flag: 'flag_ch3_ezra_freed', ...R, unreachable_ok: true, x: 17, y: 16, note: '第 9 段镜头 1：排水口和队伍' },
  { type: 'camera_point', id: 'cam_ch3_drain_wire', requires_flag: 'flag_ch3_ezra_freed', ...R, unreachable_ok: true, x: 24, y: 16, note: '第 9 段镜头 2：南路，铁丝网外的莉迪亚' },
  { type: 'npc', id: 'npc_lydia_chen_wire', npc: 'npc_lydia_chen', body: 'adult', requires_flag: 'flag_ch3_ezra_freed', skip_if_flag: 'flag_ch3_complete', ...R, unreachable_ok: true, x: 28, y: 19, note: '铁丝网外点头、转身走进黑暗（A / B 都有）。走不过去、不可对话' },
  // 只记位置（这类对象不画图）：巡逻灯没有现成的图，灯光效果由程序做在这一格
  { type: 'camera_point', id: 'marker_ch3_sheriff_light', requires_flag: 'flag_ch3_ezra_freed', skip_if_flag: 'flag_ch1_keep_secret', ...R, unreachable_ok: true, x: 23, y: 21, note: '只有 A 线：南路上警长的巡逻灯（红蓝交替，远）' },

);
const paths = [
  { id: 'path_outskirts_dark_a', pts: [[10, 9], [30, 9]], note: '东西向往返，单程 20 格 = 10 s，穿过池下 (20,9)' },
  { id: 'path_outskirts_dark_b', pts: [[20, 2], [20, 16]], note: '南北向往返，单程 14 格 = 7 s，穿过池下 (20,9)' },
  { id: 'path_outskirts_ref_chase', loop: false, pts: [[20, 9], [23, 12], [23, 21]], note: '参考：6.3 追逐，外围段约 13 格，接松林北缘 → 小屋约 18 格' },
];

const triggers = [
  { type: 'blocker', id: 'wall_outskirts_prologue_w', layer: 'dark', ...PRO, x: 1, y: 14, w: 21, h: 1, note: '序章横墙（西段）：混凝土挡墙横穿外围，只有 (22,14) 一个口：电子门禁' },
  { type: 'blocker', id: 'wall_outskirts_prologue_e', layer: 'dark', ...PRO, x: 23, y: 14, w: 16, h: 1, note: '序章横墙（东段）' },
  { type: 'blocker', id: 'fence_outskirts_prologue_w', layer: 'dark', ...PRO, x: 10, y: 18, w: 3, h: 1, note: '序章铁丝网（实心）西段；暗面里原本只是残影' },
  { type: 'blocker', id: 'fence_outskirts_prologue_e', layer: 'dark', ...PRO, x: 14, y: 18, w: 17, h: 1, note: '序章铁丝网东段；(13,18) 是排水口缺口' },
  { type: 'trigger', id: 'exit_outskirts_prologue_drain', layer: 'dark', ...PRO, x: 13, y: 18, w: 1, h: 1, note: '排水口：爬出去 → 标题卡 → 序章结束（设 flag_ch2_prologue_done）。不是换图，所以用 trigger' },
  { type: 'trigger', id: 'trg_outskirts_prologue_pool', layer: 'dark', ...PRO, x: 19, y: 8, w: 3, h: 3, note: '演出"以斯拉在薄膜里说口型"，雷恩停步（复用第一章池下位置）' },
  { type: 'exit', id: 'exit_outskirts_to_forest', skip_if_flag: 'flag_ch2_prologue_active', to_map: 'map_forest_edge', to_spawn: 'spawn_from_outskirts', x: 22, y: 21, w: 3, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_outskirts_tower', id: 'cp_outskirts_tower', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', x: 21, y: 19, w: 5, h: 2 },
  { type: 'trigger', id: 'trg_outskirts_under_pool', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', x: 19, y: 8, w: 3, h: 3, note: '到达池子正下方 → 以斯拉演出 → 强制追逐' },
  { type: 'trigger', id: 'trg_outskirts_split', skip_if_flag: 'flag_ch2_prologue_active', layer: 'dark', x: 21, y: 17, w: 5, h: 2, note: '菲利克斯："这次我去。" 分头行动提示' },
];

// 第三章碰撞（blocker）：集装箱墙把外围分成南通道和北场地，只在西缺口 x15–19 通；东侧货车缝封死；货车厢、箱堆。进泵房后撤销。
triggers.push(
  { type: 'blocker', id: 'col_ch3_container_west', layer: 'real', ...C3Y, ...SIGHT, x: 1, y: 12, w: 14, h: 3, note: '西段集装箱 x1–14,y12–14' },
  { type: 'blocker', id: 'col_ch3_container_row', layer: 'real', ...C3Y, ...SIGHT, x: 20, y: 12, w: 14, h: 1, note: '南通道北墙 x20–33,y12（整行，含壁龛的北壁）' },
  { type: 'blocker', id: 'col_ch3_container_row_a', layer: 'real', ...C3Y, ...SIGHT, x: 20, y: 13, w: 3, h: 2, note: '集装箱 x20–22,y13–14（壁龛 a 西侧）' },
  { type: 'blocker', id: 'col_ch3_container_row_b', layer: 'real', ...C3Y, ...SIGHT, x: 26, y: 13, w: 3, h: 2, note: '集装箱 x26–28,y13–14（两壁龛之间）' },
  { type: 'blocker', id: 'col_ch3_container_row_c', layer: 'real', ...C3Y, ...SIGHT, x: 32, y: 13, w: 2, h: 2, note: '集装箱 x32–33,y13–14（壁龛 b 东侧）' },
  { type: 'blocker', id: 'col_ch3_east_seal', layer: 'real', ...C3Y, x: 38, y: 12, w: 1, h: 3, note: '封死货车东侧 1 格缝 (38,12–14)，不然东门到泵房有近路' },
  { type: 'blocker', id: 'col_ch3_truck_box', layer: 'real', ...C3Y, ...SIGHT, x: 30, y: 9, w: 3, h: 2, note: '静态货车厢 x30–32,y9–10' },
  { type: 'blocker', id: 'col_ch3_crate_1', layer: 'real', ...C3Y, ...SIGHT, x: 15, y: 9, w: 1, h: 1, note: '箱堆右半（左半是 hide_ch3_crate_1）' },
  { type: 'blocker', id: 'col_ch3_crate_3', layer: 'real', ...C3Y, ...SIGHT, x: 25, y: 3, w: 1, h: 1 },
  { type: 'blocker', id: 'col_ch3_crate_2', layer: 'real', ...C3Y, ...SIGHT, x: 29, y: 11, w: 1, h: 1 },
  { type: 'soft_clock', id: 'trg_gate_clock', clock_id: 'clock_gate', window_s: 180, start_when: 'flag_ch3_gate_open_card', stop_flag: 'flag_ch3_gate_entered', label: '交接窗口 21:00–21:10', warn_at_s: '60,20', ...C3Y, layer: 'real', x: 33, y: 15, w: 6, h: 3, note: '软时钟：莉迪亚对话结束后开始，过隧道铁门（flag_ch3_gate_entered）时停；超时不失败，设 flag_ch3_gate_late；时钟回到检查点快照值（机制 §6）。被发现后回检查点，不扣倒计时' },
  { type: 'checkpoint', cp_id: 'cp_ch3_gate', id: 'cp_ch3_gate', layer: 'real', ...C3Y, x: 33, y: 15, w: 6, h: 3, note: '东门；被发现后的第一个落点' },
  { type: 'checkpoint', cp_id: 'cp_ch3_gate_mid', id: 'cp_ch3_gate_mid', layer: 'real', ...C3Y, x: 15, y: 10, w: 5, h: 5, note: '西缺口（南通道走完）：x15–19,y10–14' },
  { type: 'checkpoint', cp_id: 'cp_ch3_yard_3', id: 'cp_ch3_yard_3', layer: 'real', ...C3Y, x: 16, y: 6, w: 7, h: 4, note: '北场地西段 x16–22,y6–9' },
  { type: 'exit', id: 'exit_outskirts_pump_to_tunnel', layer: 'real', requires_flag: 'flag_ch3_pump_door_open', skip_if_flag: 'flag_ch3_gate_entered', to_map: 'map_station_tunnel', to_spawn: 'spawn_tunnel_a', x: 32, y: 5, w: 1, h: 1, note: '撬开的水泵房门 → 隧道（第三章第 5 段）。过了隧道钥匙门就不再回来' },
);

export default {
  id: 'map_northridge_outskirts', w: W, h: H,
  props: { outdoor: true, time_of_day: 'night', time_of_day_prologue: 'night', display_name: '北岭观测站外围', music_real: 'bgm_northridge', music_dark: 'bgm_dark_tower' },
  real, dark, objects, paths, triggers,
  check: {
    played: ['dark'],
    starts: { dark: ['spawn_from_forest'] },
    gateStarts: false,
    spawnCheck: { dark: ['spawn_outskirts_theo_wait', 'spawn_outskirts_felix_bush', 'spawn_cp_outskirts_escape'] },
    variants: [
      { name: '第一章', flags: [] },
      { name: '第三章（东门→泵房）', flags: ['flag_ch3_start'], played: ['real'], starts: { real: ['spawn_ch3_east_gate', 'spawn_drain_exit', 'spawn_ch3_lydia_wire'] }, gateStarts: false, spawnCheck: { real: ['spawn_ch3_pump_door', 'spawn_ch3_lydia_wire', 'spawn_drain_exit'] } },
      { name: '第 9 段过场', flags: ['flag_ch3_start', 'flag_ch3_gate_entered', 'flag_ch3_ezra_freed'], played: ['real'], starts: { real: ['spawn_drain_exit'] }, gateStarts: false, exitLayers: { exit_outskirts_pump_to_tunnel: [] }, spawnCheck: { real: ['spawn_ch3_drain_theo', 'spawn_ch3_drain_june', 'spawn_ch3_drain_marlene', 'spawn_ch3_drain_felix'] } },
      { name: '序章状态', flags: ['flag_ch2_prologue_active'], starts: { dark: ['spawn_wren_prologue_start'] }, spawnCheck: { dark: ['spawn_outskirts_theo_wait'] } },
    ],
  },
};
