// map_northridge_outskirts · 北岭观测站外围（第 6.3 段，只在暗面进入）。40×22。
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
  { type: 'inspect', id: 'inspect_outskirts_pump_house', tier: 'optional', text: '水泵房的门锁着。', x: 32, y: 5, optional_reach: true },
  { type: 'monster', id: 'afterimage_outskirts_a', monster: 'monster_afterimage', patrol_path: 'path_outskirts_dark_a', start_state: 'PATROL', skip_if_flag: 'flag_ch2_prologue_active', x: 10, y: 9 },
  { type: 'monster', id: 'afterimage_outskirts_b', monster: 'monster_afterimage', patrol_path: 'path_outskirts_dark_b', start_state: 'PATROL', skip_if_flag: 'flag_ch2_prologue_active', x: 20, y: 2 },
];

// ───── 第二章序章状态（flag_ch2_prologue_active ✎；设计 ch2_levels.md §5.2）：同一张图叠加横墙、实心铁丝网、电子门、红色应急灯，关掉叠影，不另存地图 ─────
const PRO = { requires_flag: 'flag_ch2_prologue_active' };
objects.push(
  { type: 'spawn', spawn_id: 'spawn_wren_prologue_start', layer: 'dark', x: 32, y: 6, note: '序章：雷恩从水泵房（(32,5)）门里走出来' },
  { type: 'door_locked', id: 'door_ecard_prologue', layer: 'dark', sync: 'layer_only', open: false, event_open: true, ...PRO, x: 22, y: 14,
    emp: { class: 'large', effect: 'unlock', to_state: 'open', consent: null, ignore_lock: false, strain_override: 35, invalid_bark: '' },
    text: '电子门禁，读卡器亮着红灯。', note: '序章第一次干扰（+35，教学头痛），永久解锁。位置在池子正南 5 格' },
  ...[[22, 3], [26, 6], [18, 12], [22, 12], [18, 16], [26, 16]].map(([x, y], i) => ({ type: 'lamp', id: `lamp_prologue_alarm_${i + 1}`, layer: 'dark', sync: 'layer_only', state: 'blink', color: 'red', ambient: true, radius: 0, ...PRO, x, y, note: '红色闪烁应急灯，纯氛围：不是安全区也不是引诱源（序章没有叠影）' })),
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
      { name: '序章状态', flags: ['flag_ch2_prologue_active'], starts: { dark: ['spawn_wren_prologue_start'] }, spawnCheck: { dark: ['spawn_outskirts_theo_wait'] } },
    ],
  },
};
