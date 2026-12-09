// map_library · 雾松镇图书馆（第二章第 6 段）。20×12，一个房间。没有任何危险。
// 缩微胶片阅读器（K，12 帧 MicrofilmModal）、挂历（K）、管理员奥卡福太太。
// 暗面层是现实的克隆，只为满足"每张图两层"；map 属性 dark_unplayable: true。
// 设计：docs/levels/ch2_levels.md §3。
import { Grid, gid } from '../lib.mjs';

const FU = 'tiles_furniture';
const W = 20, H = 12;
const real = new Grid(W, H, ' ');
real.room(0, 0, 19, 11, '#', 'O');
real.rect(1, 1, 18, 1, '%');
// 北墙书架 x8–13,y2；东墙阅读器 x16–17,y2（阅读器本体 (16,2)）；胶片柜 x18,y2–4
for (let x = 8; x <= 13; x++) real.put(x, 2, gid(FU, 'shelf_0_0'), true);
real.put(16, 2, gid(FU, 'crate'), true).put(17, 2, gid(FU, 'crate'), true);
for (let y = 2; y <= 4; y++) real.put(18, y, gid(FU, 'shelf_0_0'), true);
// 服务台 x2–5,y3（装饰，不挡主线）
real.piece(2, 3, FU, 'counter', 1, 3).put(5, 3, gid(FU, 'crate'), true);
// 西侧两排书架 x3–6,y6 / y8
for (let x = 3; x <= 6; x++) { real.put(x, 6, gid(FU, 'shelf_0_0'), true); real.put(x, 8, gid(FU, 'shelf_0_0'), true); }
// 阅览桌 x9–12,y6–7
real.piece(9, 6, FU, 'table', 1, 2).piece(11, 6, FU, 'table', 1, 2).piece(9, 7, FU, 'table', 1, 2).piece(11, 7, FU, 'table', 1, 2);
// 卡片目录 (12,9)、儿童角低架 x17–18,y8、儿童角地毯
real.put(12, 9, gid(FU, 'crate'), true);
real.put(17, 8, gid(FU, 'shelf_0_0'), true).put(18, 8, gid(FU, 'shelf_0_0'), true);
real.rect(15, 9, 18, 10, 'R');
real.set(9, 11, 'Q');                         // 出口门格
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 9, y: 10 },
  { type: 'npc', id: 'npc_june_mother', npc: 'npc_june_mother', dialogue: 'dlg_ch2_library_mother', body: 'adult', x: 14, y: 3,
    note: '奥卡福太太（对白暂名）。ensure_clue：读缩微胶片时补 clue_lydia_warning' },
  { type: 'inspect', id: 'inspect_library_microfilm', tier: 'play', tier_if: 'obj_ch2_read_microfilm', present: 'play:microfilm', text: '缩微胶片阅读器。屏幕上是模糊的旧报纸。', x: 16, y: 2,
    note: '站 (16,3)。MicrofilmModal 12 帧 reel_1982：目标帧 f04 → clue_microfilm_seven_staff；f09 → clue_microfilm_wednesday_tests；obj_ch2_read_microfilm 激活时升 K，两条线索都拿到后降为 play' },
  { type: 'inspect', id: 'inspect_library_calendar', tier: 'key', text: '北墙的挂历，10 月 31 日被人用红笔圈过。', x: 6, y: 1,
    on_interact: [{ type: 'give_clue', clue: 'clue_halloween_calendar' }, { type: 'set_flag', flag: 'flag_library_calendar_seen' }],
    note: '站 (6,2)。deduce_wednesday_full_develop 的输入之一' },
  { type: 'inspect', id: 'inspect_library_film_cabinet', tier: 'optional', text: '胶片柜。抽屉按年份贴标签，1982 那一格是空的，管理员已经拿出来了。', x: 18, y: 3, note: '站 (17,3)' },
  { type: 'inspect', id: 'inspect_library_catalog', tier: 'optional', action: 'flip', pages: 3, text: '卡片目录。某张卡的"借阅人"栏被划成了一道线。', x: 12, y: 9, note: '站 (12,10)；翻页 3 张' },
  { type: 'inspect', id: 'inspect_library_kids_corner', tier: 'secret', text: '儿童角地毯上一张小朋友的铅笔画：一排小人。落款是去年。', x: 17, y: 9, note: '站 (16,9)；氛围，不给线索' },
  { type: 'lamp', id: 'lamp_library_pendant', state: 'on', radius: 64, layer: 'real', sync: 'layer_only', x: 10, y: 5 },
];

const triggers = [
  { type: 'exit', id: 'exit_library_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_library', x: 9, y: 11, w: 1, h: 1 },
  { type: 'checkpoint', cp_id: 'cp_library', id: 'cp_library', x: 1, y: 2, w: 18, h: 9 },
  { type: 'trigger', id: 'trg_library_deduce', x: 1, y: 2, w: 18, h: 9,
    note: '三条线索（clue_microfilm_seven_staff、clue_microfilm_wednesday_tests、clue_halloween_calendar）都拿到后提示"可以用 C 整理线索板了"，不强制回后屋' },
];

export default {
  id: 'map_library', w: W, h: H,
  props: { outdoor: false, time_of_day: 'afternoon', display_name: '雾松镇图书馆', music_real: 'bgm_main_street', dark_unplayable: true, chapter: 2 },
  real, dark, objects, paths: [], triggers,
  check: { played: ['real'], starts: { real: ['spawn_from_main_street'] }, gateStarts: false, flags: ['flag_ch2_start'] },
};
