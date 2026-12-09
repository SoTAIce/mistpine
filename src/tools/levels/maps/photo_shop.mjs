// map_photo_shop · 派克照相馆（第 2.2 段拿灰斑照片、第 5.1 段交胶卷冲洗）。20×12。
// 前店：柜台、橱窗相框、照片样品墙；柜台后是哈维的暗房门（玩家不进，冲洗是"换场景即完成"）。
import { Grid, gid } from '../lib.mjs';

const W = 20, H = 12;
const real = new Grid(W, H, ' ');
real.room(0, 0, 19, 11, '#', 'O');
real.rect(1, 1, 18, 1, '%');
// 柜台 3×1 ×4（哈维站在 x9 的柜台缺口处，玩家在柜台前对话）
for (const x0 of [3, 6, 10, 13]) real.piece(x0, 4, 'tiles_furniture', 'counter', 1, 3);
real.piece(1, 2, 'tiles_furniture', 'shelf', 2, 1);  // 相框展示柜
real.piece(18, 5, 'tiles_furniture', 'shelf', 2, 1); // 照片样品架（整图背景里画在 y≈5.3–9.3，上移一行对齐）
real.piece(18, 7, 'tiles_furniture', 'shelf', 2, 1);
real.rect(6, 7, 13, 9, 'R');           // 门口地垫
real.set(12, 0, 'u').set(12, 1, 'U');  // 暗房门（北墙）
real.set(9, 11, 'U');                  // 前门
const dark = real.clone();

const objects = [
  { type: 'spawn', spawn_id: 'spawn_from_main_street', x: 9, y: 9 },
  { type: 'npc', id: 'npc_harvey_pike', npc: 'npc_harvey_pike', dialogue: 'dlg_ch1_pike', body: 'adult', x: 9, y: 4 },
  { type: 'door_locked', id: 'door_photo_shop_darkroom', layer: 'real', sync: 'layer_only', open: false, skip_if_flag: 'flag_ch2_start', text: '"暗房，请勿开门"。下面用另一支笔补了一行："说的就是你，菲利克斯。"', x: 12, y: 1, unreachable_ok: true },
  { type: 'inspect', id: 'inspect_photo_shop_counter', tier: 'optional', text: '柜台上放着一沓待取的照片袋。最上面那袋写着"赫斯"，日期是上个月。', x: 5, y: 4, note: '第 5.1 段交胶卷也可以对柜台交互' },
  { type: 'inspect', id: 'inspect_photo_shop_frames', tier: 'optional', text: '橱窗里摆着旧相框。最旧的一张是镇子 1950 年的大雾。', x: 1, y: 3 },
  { type: 'inspect', id: 'inspect_photo_shop_samples', tier: 'optional', action: 'flip', pages: 3, text: '样品墙。其中一张照片右下角有块莫名的灰斑。', x: 18, y: 6 },
  { type: 'device', id: 'device_photo_shop_radio', device_type: 'radio', state: 'on', x: 16, y: 3, note: 'D3 收音机：后墙东侧地面，从 (16,2) 交互；不挡柜台后的路' },
  { type: 'lamp', id: 'lamp_photo_shop', state: 'on', radius: 64, x: 9, y: 6 },
];
// ───── 第二章（requires_flag: flag_ch2_start）：暗房变成可进入的门 → map_photo_darkroom（docs/levels/ch2_levels.md §5.4）─────
objects.push(
  { type: 'door', id: 'door_photo_shop_darkroom_ch2', layer: 'real', sync: 'layer_only', open: true, requires_flag: 'flag_ch2_start', x: 12, y: 1, note: '第 1 段起可进入；第 3、8 段保持开。第一章里仍是锁着的 door_photo_shop_darkroom' },
  { type: 'spawn', spawn_id: 'spawn_from_photo_darkroom', x: 12, y: 3, note: '从暗房出来站在门前' },
);
const triggers = [
  { type: 'exit', id: 'exit_photo_shop_to_main_street', to_map: 'map_main_street', to_spawn: 'spawn_from_photo_shop', x: 9, y: 11, w: 1, h: 1 },
  { type: 'exit', id: 'exit_photo_shop_to_darkroom', to_map: 'map_photo_darkroom', to_spawn: 'spawn_from_photo_shop', requires_flag: 'flag_ch2_start', x: 12, y: 1, w: 1, h: 1 },
];

export default {
  id: 'map_photo_shop', w: W, h: H,
  props: { outdoor: false, time_of_day: 'morning', display_name: '派克照相馆', music_real: 'bgm_main_street' },
  real, dark, objects, paths: [], triggers,
  check: { played: ['real'], starts: { real: ['spawn_from_main_street'] }, spawnCheck: { real: ['spawn_from_photo_darkroom'] }, variants: [{ name: '第一章', flags: [] }, { name: '第二章', flags: ['flag_ch2_start'] }] },
};
