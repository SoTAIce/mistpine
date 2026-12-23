// map_hardware_store · 赫斯五金店（第 2.3 段，可选：玛琳、电池 ×2、clue_red_bulbs）。20×12。
import { Grid } from '../lib.mjs';

const W = 20, H = 12;
const real = new Grid(W, H, ' ');
real.room(0, 0, 19, 11, '#', 'o');
real.rect(1, 1, 18, 1, 'b');
for (const x of [3, 4, 8, 9]) { real.piece(x, 3, 'tiles_furniture', 'shelf', 2, 1); real.piece(x, 5, 'tiles_furniture', 'shelf', 2, 1); } // 两排货架
real.piece(12, 3, 'tiles_furniture', 'counter', 1, 3);  // 柜台（玛琳站在 x15 的缺口）
real.piece(16, 3, 'tiles_furniture', 'counter', 1, 2);
real.set(9, 11, 'U');                  // 前门
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 9, y: 9 },
  { type: 'npc', id: 'npc_marlene', npc: 'char_marlene', dialogue: 'dlg_ch1_marlene', body: 'adult', skip_if_flag: 'flag_marlene_joined', x: 15, y: 3, note: '玛琳第一章是 NPC（第二章可操作），npc 字段用角色 ID' },
  { type: 'inspect', id: 'inspect_hardware_counter', tier: 'optional', skip_if_flag: 'flag_ch3_start', text: '柜台上摆着一盒电池。收银机上贴着一张便签："玛琳，别在柜台上写作业。"便签背面是一道写了一半的几何题。', x: 14, y: 3, note: '对话后自动给 item_battery ×2（slice 第 2 段）' },
  { type: 'inspect', id: 'inspect_hardware_bulbs', tier: 'optional', text: '货架上一排红灯泡全空了，只剩价签。', text_ch2: '货架上一排红灯泡全空了，只剩价签。价签旁夹着一张周三取货单。', x: 9, y: 5, note: '呼应 clue_red_bulbs' },
  { type: 'inspect', id: 'inspect_hardware_shelf', tier: 'optional', text: '螺丝、铁丝、胶带。胶带那格被翻得最乱。看来镇上的东西都是靠它撑着的。', x: 4, y: 5 },
  { type: 'photo_secret', id: 'photo_secret_hardware_mirror', photo_id: 'photo_secret_hardware_mirror', requires_flag: 'flag_has_camera', x: 18, y: 8, note: 'D4 圆形防盗镜里的倒影；柜台区东侧' },
  { type: 'lamp', id: 'lamp_hardware', state: 'on', radius: 64, x: 11, y: 6 },
];
const triggers = [
  { type: 'trigger', id: 'trg_hardware_marlene_check', requires_flag: 'flag_ch2_start', skip_if_flag: 'flag_ch2_complete', x: 13, y: 4, w: 4, h: 2, note: '第 3 段：玛琳柜台前对话触发区（check_marlene；A 线 flag_ch2_sheriff_met +1）。第二章：flag_marlene_joined 后玛琳从店里消失，柜台牌子换成"午饭，马上回来"（装饰）。item_transformer 由对白 give，不放地图对象' },
  { type: 'exit', id: 'exit_hardware_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_hardware', x: 9, y: 11, w: 1, h: 1 },
];

// ───── 第三章第 2.2 段（requires_flag: flag_ch3_start；设计 ch3_levels.md §4.4）：玛琳的账本 + 赫斯工具箱（密码锁） ─────
const C3 = { requires_flag: 'flag_ch3_start' };
objects.push(
  { type: 'inspect', id: 'inspect_hess_ledger', tier: 'key', ...C3, text: '柜台后面翻出一本绿色布面的旧账本。第一行的日期被人用笔圈了又圈。', on_interact: [{ type: 'give_clue', clue: 'clue_hess_ledger' }], x: 14, y: 3,
    note: '站 (14,4)。第二章的 inspect_hardware_counter 同格，第三章退场。clue_hess_ledger：第一行日期 = 10 月 20 日（工具箱密码 1020）；需要剧情在账本里写出这个日期（机制 §17-1）' },
  { type: 'device', id: 'inspect_hess_toolbox', device_type: 'lock4', code: '1020', clue_ref: 'clue_hess_ledger', tier: 'key', ...C3,
    on_open: [{ type: 'give_item', item: 'item_hess_badge' }, { type: 'give_item', item: 'item_crowbar_marlene' }, { type: 'set_flag', flag: 'flag_ch3_toolbox_open' }], text: '一只上了四位密码锁的旧工具箱。', x: 3, y: 8,
    note: '站 (3,9)（西南角空地）。最好有（机制 §11.3）；砍掉后：玛琳直接掏出钥匙，item_hess_badge 照给。离货架 (4,5) 3 格，离防盗镜 (18,8) 远。item_crowbar_marlene 本来就有，这里是剧情点不重复给' },
  { type: 'trigger', id: 'trg_ch3_hardware_marlene', ...C3, x: 13, y: 4, w: 4, h: 2, note: '第三章：玛琳已入队、跟在队里，不再是 NPC（第二章的 npc_marlene 因 flag_marlene_joined 退场）。走近柜台触发"她今天不开店"一句（对白 dlg_ch3_hardware_marlene，由剧情接）' },
);

export default {
  id: 'map_hardware_store', w: W, h: H,
  props: { outdoor: false, time_of_day: 'morning', display_name: '赫斯五金店', music_real: 'bgm_main_street' },
  real, dark, objects, paths: [], triggers,
  check: { played: ['real'], starts: { real: ['spawn_from_main_street'] }, variants: [{ name: '第一章', flags: [] }, { name: '第二章', flags: ['flag_ch2_start'] }, { name: '玛琳已入队', flags: ['flag_ch2_start', 'flag_marlene_joined'] }, { name: '第三章', flags: ['flag_ch2_start', 'flag_marlene_joined', 'flag_ch2_complete', 'flag_ch3_start'] }] },
};
