// map_photo_darkroom · 派克照相馆暗房（第二章第 1、2、3、8 段）。12×8 小图。
// 红色安全灯常亮；雷恩的休息点（行军床，红灯下恢复 ×1.5）；汽水冰箱；放大机（第 8 段曝光谜题）；铁盒柜。
// 暗面层是现实的克隆，只为满足"每张图两层"；map 属性 dark_unplayable: true（雷恩窥视时显示滤镜后的现实图）。
// 设计：docs/levels/ch2_levels.md §4。
import { Grid, gid } from '../lib.mjs';

const FU = 'tiles_furniture';
const W = 12, H = 8;
const real = new Grid(W, H, ' ');
real.room(0, 0, 11, 7, '#', 'O');
real.rect(1, 1, 10, 1, '%');
// 工作台/显影盘 x1–5,y2；放大机 (8,2)；铁盒柜 (10,2)
real.piece(1, 2, FU, 'counter', 1, 3).put(4, 2, gid(FU, 'crate'), true).put(5, 2, gid(FU, 'crate'), true);
real.put(8, 2, gid('tiles_school', 'darkroom_enlarger'), true);
real.put(10, 2, gid(FU, 'shelf_1_0'), true);
// 行军床 (3,5)，西南柜 x1–2,y5–6，冰箱 (10,5)
real.put(3, 5, gid(FU, 'bed_1_0'), true);
for (const [x, y] of [[1, 5], [2, 5], [1, 6], [2, 6]]) real.put(x, y, gid(FU, 'shelf_0_0'), true);
real.put(10, 5, gid(FU, 'crate'), true);
real.set(6, 7, 'U');                          // 出口（门格，开着）
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_photo_shop', x: 6, y: 6 },
  { type: 'lamp', id: 'lamp_photo_safe_red', layer: 'real', sync: 'layer_only', state: 'on', radius: 40, color: 'red', x: 6, y: 2, note: '红色安全灯，常亮；不用于叠影（本图无暗面）' },
  { type: 'rest_spot', id: 'rest_spot_darkroom', layer: 'real', sync: 'layer_only', rate_mul: 1.5, x: 3, y: 5, note: '站 (3,4)。机制 §1.4：红灯下 ×1.5；anim_wren_rest_red 可选' },
  { type: 'pickup', id: 'pickup_photo_soda_fridge', tier: 'key', item: 'item_soda', count: 3, refill_to: 3, text: '小冰箱，里面码着几瓶汽水。', x: 10, y: 5, note: '站 (9,5)。每次进图补满到 3 瓶（机制 §1.5）；第 1 段给雷恩汽水' },
  { type: 'device', id: 'device_enlarger', device_type: 'enlarger', state: 'lamp_broken', loaded: false, dose: 0, tier: 'key', requires_flag: 'flag_ch2_follower_seen',
    emp: { class: 'large', effect: 'power_on', to_state: 'overbright', requires_state: 'lamp_weak', consent: 'dlg_ch2_wren_consent_enlarger', consent_decline: true, ignore_lock: false },
    text: '一台放大机，灯座裂了。', x: 8, y: 2,
    note: '站 (8,3)。第 8 段：琼修 3 s → lamp_weak；装 item_negative_registered；雷恩大型干扰 → overbright 6 s；曝光 ≥ 4 s 完成。错序不惩罚，目标不画圈' },
  { type: 'inspect', id: 'inspect_photo_trays', tier: 'optional', skip_if_flag: 'flag_ch3_start', text: '显影盘，药水早已倒空。', x: 3, y: 2, note: '站 (3,3)' },
  { type: 'inspect', id: 'inspect_photo_print_line', tier: 'optional', hide_if_flag: 'flag_ch3_start', text: '晾着的相纸：全是雾，只有最左边一张有一个人形。', x: 5, y: 2, note: '站 (5,3)' },
  { type: 'inspect', id: 'inspect_photo_cabinet', tier: 'key', requires_flag: 'flag_negative_burned', skip_if_flag: 'flag_ch3_start', text: '一只旧铁盒，哈维说他没打开过。',
    on_interact: [{ type: 'give_item', item: 'item_daniel_plates' }, { type: 'set_flag', flag: 'flag_has_daniel_plates' }], x: 10, y: 2, note: '站 (10,3)。第 8 段曝光成功后才可用' },
  { type: 'peek_ghost', id: 'peek_ghost_follower', layer: 'real', sync: 'layer_only', skip_if_flag: 'flag_ch2_complete', follow: 'char_theo', seen_flag: 'flag_ch2_follower_seen', gone_flag: 'flag_afterimage_follower_gone', x: 6, y: 5,
    note: '程序整合加（目标 obj_ch2_see_follower 的 target）。运行时画在西奥身后，只在雷恩窥视时可见；坐标只是目标箭头的落点' },
];

const triggers = [
  { type: 'exit', id: 'exit_photo_darkroom_to_shop', to_map: 'map_photo_shop', to_spawn: 'spawn_from_photo_darkroom', x: 6, y: 7, w: 1, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_photo_darkroom', id: 'cp_photo_darkroom', x: 1, y: 2, w: 10, h: 5 },
  { type: 'trigger', id: 'trg_photo_darkroom', x: 1, y: 2, w: 10, h: 5, dark_room_circuit: 'circuit_photo_dark', note: '局部暗房遮罩（systems.md §3.5）；电路关着时只有红灯圈' },
  { type: 'trigger', id: 'trg_photo_darkroom_ghost', skip_if_flag: 'flag_ch2_complete', x: 1, y: 2, w: 10, h: 5, peek_ghost_area: true, note: 'peek_ghost_follower（程序按 follow: char_theo 生成，只在雷恩窥视时画出）的可见范围；雷恩距西奥 ≤ 6 格（本图最远 ≈ 9 格，实测调）' },
];

// ───── 第三章第 2.1 段（requires_flag: flag_ch3_start；设计 ch3_levels.md §4.3）：小冲洗 + 铁盒夹层 + 哈维 ─────
// 同格叠放：第二章的 inspect_photo_trays / inspect_photo_cabinet 在第三章 skip_if_flag 退场，换成 inspect_darkroom_trays / inspect_photo_cabinet_ch3（互斥）。
const C3 = { requires_flag: 'flag_ch3_start' };
objects.push(
  { type: 'inspect', id: 'inspect_darkroom_trays', tier: 'key', present: 'play:darkroom', requires_item: 'item_daniel_last_roll', ...C3, text: '三个显影盘并排：显影、停显、定影。', x: 3, y: 2,
    note: '站 (3,3)。小冲洗（机制 §1.1 #18 / §11.1）：一个对象三步 Modal（显影→停显→定影），不是三个互动点（三个盘子背景里相邻，间隔不够 2 格）。完成：item_daniel_last_roll → item_daniel_last_prints，clue_daniel_roll_names、clue_stop_not_fix。没有胶卷时走 text' },
  { type: 'inspect', id: 'inspect_photo_cabinet_ch3', tier: 'key', ...C3, text: '哈维拆开铁盒的底板，夹层里躺着一只胶卷罐。', on_interact: [{ type: 'give_item', item: 'item_daniel_last_roll' }], x: 10, y: 2, note: '站 (10,3)。K：item_daniel_last_roll（第二章的 inspect_photo_cabinet 同格，第三章退场）' },
  { type: 'npc', id: 'npc_harvey_pike', npc: 'npc_harvey_pike', dialogue: 'dlg_ch3_harvey_darkroom', body: 'adult', ...C3, x: 6, y: 4, note: '暗房里的哈维（围裙）：离冲洗盘站位 (3,3) 3 格、离冰箱 (10,5) 4 格，不挡出口 (6,7) 的路；台词引导小冲洗' },
);

export default {
  id: 'map_photo_darkroom', w: W, h: H,
  props: { outdoor: false, time_of_day: 'noon', display_name: '派克照相馆·暗房', music_real: 'bgm_main_street', dark_unplayable: true, chapter: 2 },
  real, dark, objects, paths: [], triggers,
  check: { played: ['real'], starts: { real: ['spawn_from_photo_shop'] }, gateStarts: false, variants: [{ name: '第二章', flags: ['flag_ch2_start', 'flag_ch2_follower_seen', 'flag_negative_burned'] }, { name: '第三章', flags: ['flag_ch2_start', 'flag_ch2_follower_seen', 'flag_negative_burned', 'flag_ch2_complete', 'flag_ch3_start'] }] },
};
