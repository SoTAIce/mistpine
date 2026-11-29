// 生成测试地图（Tiled JSON 格式，orthogonal / CSV 数组）。
// 运行：npm run maps  → 写入 src/data/maps/*.json
// 目的：用和 Tiled 导出完全一致的结构测试加载层；正式地图由关卡用 Tiled 制作后替换。
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'maps');
mkdirSync(OUT, { recursive: true });

// 瓦片索引（两套 tileset 用同样的编号：real firstgid=1，dark firstgid=17）
const T = { grass: 0, road: 1, floor: 2, wall: 3, tree: 4, glass: 5, moss: 6, water: 7, dirt: 8 };
const SOLID = new Set([T.wall, T.tree, T.water]);
const TILESET_COLS = 16;

class Grid {
  constructor(w, h, fill) { this.w = w; this.h = h; this.a = new Array(w * h).fill(fill); }
  set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = v; }
  get(x, y) { return this.a[y * this.w + x]; }
  fill(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v); }
  box(x, y, w, h, wall, floor) {
    this.fill(x, y, w, h, wall);
    if (floor !== undefined) this.fill(x + 1, y + 1, w - 2, h - 2, floor);
  }
  clone() { const g = new Grid(this.w, this.h, 0); g.a = this.a.slice(); return g; }
}

function prop(name, value) {
  const type = typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? (Number.isInteger(value) ? 'int' : 'float') : 'string';
  return { name, type, value: typeof value === 'object' ? JSON.stringify(value) : value };
}

function buildMap({ id, w, h, props, real, dark, darkMoss, noisy, objects, paths, triggers }) {
  let nextId = 1;
  const tileLayer = (name, grid, firstgid, filter) => ({
    id: nextId++, name, type: 'tilelayer', width: w, height: h, x: 0, y: 0, opacity: 1, visible: true,
    data: grid.a.map((v) => (v < 0 || (filter && !filter(v)) ? 0 : v + firstgid)),
  });
  const layers = [
    tileLayer('real_ground', real, 1),
    tileLayer('real_collision', real, 1, (v) => SOLID.has(v)),
    tileLayer('dark_ground', dark, 17),
    tileLayer('dark_collision', dark, 17, (v) => SOLID.has(v)),
    tileLayer('dark_moss', darkMoss, 17),
    tileLayer('noisy', noisy, 17),
  ];
  let objId = 1;
  const mkObj = (o) => {
    const { name, type, x, y, w: ow, h: oh, point, ...rest } = o;
    const base = {
      id: objId++, name: name ?? rest.id ?? '', type, rotation: 0, visible: true,
      x: x * 16 + (point ? 8 : 0), y: y * 16 + (point ? 8 : 0),
      width: point ? 0 : (ow ?? 1) * 16, height: point ? 0 : (oh ?? 1) * 16,
      properties: Object.entries(rest).map(([k, v]) => prop(k, v)),
    };
    if (point) base.point = true;
    return base;
  };
  layers.push({ id: nextId++, name: 'objects', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0,
    objects: objects.map(mkObj) });
  layers.push({ id: nextId++, name: 'paths', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0,
    objects: paths.map((p) => ({
      id: objId++, name: p.id, type: 'path', rotation: 0, visible: true, x: p.pts[0][0] * 16 + 8, y: p.pts[0][1] * 16 + 8, width: 0, height: 0,
      polyline: p.pts.map(([px, py]) => ({ x: (px - p.pts[0][0]) * 16, y: (py - p.pts[0][1]) * 16 })),
      properties: [prop('loop', p.loop ?? true)],
    })) });
  layers.push({ id: nextId++, name: 'triggers', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0,
    objects: triggers.map(mkObj) });

  const tileset = (name, firstgid) => ({
    firstgid, name, tilewidth: 16, tileheight: 16, tilecount: TILESET_COLS, columns: TILESET_COLS,
    image: `${name}.png`, imagewidth: 16 * TILESET_COLS, imageheight: 16, margin: 0, spacing: 0,
  });
  return {
    compressionlevel: -1, type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, width: w, height: h, tilewidth: 16, tileheight: 16, nextlayerid: nextId, nextobjectid: objId,
    properties: Object.entries({ id, ...props }).map(([k, v]) => prop(k, v)),
    tilesets: [tileset('tiles_real', 1), tileset('tiles_dark', 17)],
    layers,
  };
}

// ───────────────────────── map_test_town（户外，40×24） ─────────────────────────
{
  const W = 40, H = 24;
  const real = new Grid(W, H, T.grass);
  real.box(0, 0, W, H, T.wall, T.grass);
  real.fill(1, 8, W - 1, 2, T.road);          // 东西向大路，东端开口通往测试房间
  real.set(W - 1, 8, T.road); real.set(W - 1, 9, T.road);
  real.set(3, 2, T.tree); real.set(4, 2, T.tree); real.set(35, 2, T.tree); real.set(36, 3, T.tree);
  // 房子 A（门在下方）
  real.box(6, 2, 8, 5, T.wall, T.floor);
  real.set(9, 6, T.floor);
  // 南边的"学校"：长走廊 + 两间教室
  real.box(5, 12, 30, 10, T.wall, T.floor);
  real.set(20, 12, T.floor);                   // 北面入口
  real.fill(6, 16, 28, 1, T.wall);             // 走廊与教室之间的墙
  real.set(10, 16, T.floor); real.set(28, 16, T.floor);
  real.fill(18, 17, 1, 4, T.wall);             // 两间教室之间的墙
  real.fill(23, 10, 3, 1, T.dirt);

  const dark = real.clone();
  // 暗面：房子 A 的东墙只剩门框（door_frame_dark 的效果：现实是墙，暗面能走）
  dark.set(13, 4, T.floor);
  // 暗面：碎玻璃（noisy），走廊中段
  dark.fill(23, 13, 3, 3, T.glass);
  const darkMoss = new Grid(W, H, -1);
  darkMoss.fill(12, 13, 1, 3, T.moss);
  darkMoss.fill(16, 13, 1, 3, T.moss);
  const noisy = new Grid(W, H, -1);
  noisy.fill(23, 13, 3, 3, T.glass);

  const objects = [
    { type: 'spawn', spawn_id: 'spawn_start', x: 3, y: 9, point: true },
    { type: 'spawn', spawn_id: 'spawn_from_room', x: 37, y: 9, point: true },
    { type: 'spawn', spawn_id: 'spawn_hall', x: 7, y: 14, point: true },
    { type: 'npc', id: 'npc_test_guide', npc: 'npc_test_guide', dialogue: 'dlg_test_guide', layer: 'real', sync: 'layer_only', x: 4, y: 11, point: true },
    { type: 'npc', id: 'npc_sheriff_caldwell', npc: 'npc_sheriff_caldwell', dialogue: 'dlg_ch1_sheriff_check', locked_text: '考德威尔警长正在打电话，没空理你们。（先去问问测试向导）', layer: 'real', sync: 'layer_only', x: 18, y: 6, point: true },
    { type: 'inspect', id: 'obj_sheriff_folder', layer: 'real', sync: 'layer_only', mark_bonus: true, text: '警长攥着一个牛皮纸文件夹。（西奥可以按 R 标记它）', x: 19, y: 6, point: true },
    { type: 'door', id: 'door_house_a', layer: 'both', sync: 'shared', open: false, x: 9, y: 6 },
    { type: 'hide_spot', id: 'hide_house_wardrobe', layer: 'both', sync: 'shared', capacity: 1, x: 7, y: 3, point: true },
    { type: 'pickup', id: 'pickup_battery_house', item: 'item_battery', count: 1, layer: 'real', sync: 'layer_only', x: 12, y: 3, point: true },
    { type: 'inspect', id: 'inspect_board', layer: 'real', sync: 'layer_only', dialogue: 'dlg_test_board', x: 22, y: 7, point: true },
    // 学校走廊
    { type: 'gate', id: 'gate_test_hall', layer: 'both', sync: 'shared', state: 'broken', repaired_state: 'open', x: 8, y: 14, point: true },
    { type: 'lamp', id: 'lamp_hall_real', layer: 'real', sync: 'real_to_dark', state: 'off', radius: 40, circuit: 'circuit_hall', x: 20, y: 14, point: true },
    { type: 'switch', id: 'switch_hall', layer: 'both', sync: 'shared', circuit: 'circuit_hall', on: false, x: 21, y: 13, point: true },
    { type: 'lamp_faulty', id: 'lamp_hall_faulty', layer: 'dark', sync: 'layer_only', state: 'faulty', radius: 32, x: 27, y: 15, point: true },
    { type: 'noise_target', id: 'lockers_hall_end', layer: 'both', sync: 'shared', radius: 80, x: 33, y: 13, point: true },
    { type: 'pebble_pile', id: 'pebbles_hall', layer: 'both', sync: 'layer_only', x: 6, y: 13, point: true },
    { type: 'pickup', id: 'pickup_battery_dark_hall', item: 'item_battery', count: 1, layer: 'dark', sync: 'layer_only', x: 14, y: 15, point: true },
    // 教室 1：三个相邻储物柜 + 暗面霓虹（安全区）
    { type: 'hide_spot', id: 'hide_locker_1', layer: 'both', sync: 'shared', capacity: 1, x: 14, y: 17, point: true },
    { type: 'hide_spot', id: 'hide_locker_2', layer: 'both', sync: 'shared', capacity: 1, x: 15, y: 17, point: true },
    { type: 'hide_spot', id: 'hide_locker_3', layer: 'both', sync: 'shared', capacity: 1, x: 16, y: 17, point: true },
    { type: 'lamp', id: 'lamp_dark_neon', layer: 'dark', sync: 'layer_only', state: 'on', radius: 32, x: 8, y: 19, point: true },
    { type: 'inspect', id: 'inspect_blackboard', layer: 'dark', sync: 'layer_only', text: '黑板上有一个粉笔画的符号：一座塔。', on_interact: [{ type: 'give_clue', clue: 'clue_symbol_tower' }], x: 12, y: 20, point: true },
    // 教室 2：第二个红光点（开着），方便来回切换
    { type: 'gate', id: 'gate_test_room2', layer: 'both', sync: 'shared', state: 'open', x: 30, y: 19, point: true },
    { type: 'inspect', id: 'inspect_hidden_tile', layer: 'real', sync: 'layer_only', hidden: true, text: '这块地砖颜色不对……下面压着一卷胶卷的盒子。', on_interact: [{ type: 'set_flag', flag: 'flag_test_hidden_found' }], x: 25, y: 19, point: true },
    { type: 'monster', id: 'afterimage_test_01', monster: 'monster_afterimage', patrol_path: 'path_hall', start_state: 'PATROL', layer: 'dark', x: 30, y: 14, point: true },
  ];
  const paths = [
    { id: 'path_hall', pts: [[31, 14], [19, 14], [28, 15], [28, 18], [24, 19], [32, 19], [28, 17]] },
  ];
  const triggers = [
    { type: 'checkpoint', cp_id: 'cp_test_start', x: 1, y: 8, w: 4, h: 2 },
    { type: 'checkpoint', cp_id: 'cp_test_hall', x: 19, y: 12, w: 3, h: 1 },
    { type: 'exit', id: 'exit_to_room', to_map: 'map_test_room', to_spawn: 'spawn_from_town', x: 39, y: 8, w: 1, h: 2 },
  ];
  const map = buildMap({ id: 'map_test_town', w: W, h: H, props: { outdoor: true, time_of_day: 'noon', display_name: '测试小镇' }, real, dark, darkMoss, noisy, objects, paths, triggers });
  writeFileSync(join(OUT, 'map_test_town.json'), JSON.stringify(map));
}

// ───────────────────────── map_test_room（室内，20×12） ─────────────────────────
{
  const W = 20, H = 12;
  const real = new Grid(W, H, T.floor);
  real.box(0, 0, W, H, T.wall, T.floor);
  real.set(0, 5, T.floor); real.set(0, 6, T.floor);
  real.fill(8, 6, 1, 5, T.wall);
  const dark = real.clone();
  dark.set(8, 8, T.floor); // 暗面墙上有个缺口
  const darkMoss = new Grid(W, H, -1);
  const noisy = new Grid(W, H, -1);
  noisy.fill(12, 4, 2, 2, T.glass);
  dark.fill(12, 4, 2, 2, T.glass);
  const objects = [
    { type: 'spawn', spawn_id: 'spawn_from_town', x: 1, y: 5, point: true },
    { type: 'gate', id: 'gate_room', layer: 'both', sync: 'shared', state: 'open', x: 4, y: 3, point: true },
    { type: 'lamp', id: 'lamp_room_desk', layer: 'real', sync: 'real_to_dark', state: 'on', radius: 32, circuit: 'circuit_room', x: 16, y: 9, point: true },
    { type: 'switch', id: 'switch_room', layer: 'both', sync: 'shared', circuit: 'circuit_room', on: true, x: 17, y: 10, point: true },
    { type: 'hide_spot', id: 'hide_room_bed', layer: 'both', sync: 'shared', capacity: 2, x: 6, y: 9, point: true },
    { type: 'inspect', id: 'inspect_room_poster', layer: 'real', sync: 'layer_only', text: '墙上贴着《灰塔编年史》的海报。', x: 10, y: 1, point: true },
    { type: 'monster', id: 'afterimage_room_01', monster: 'monster_afterimage', patrol_path: 'path_room', start_state: 'PATROL', layer: 'dark', x: 14, y: 3, point: true },
  ];
  const paths = [{ id: 'path_room', pts: [[14, 3], [17, 3], [17, 7], [11, 9], [11, 3]] }];
  const triggers = [
    { type: 'checkpoint', cp_id: 'cp_test_room', x: 1, y: 4, w: 2, h: 4 },
    { type: 'exit', id: 'exit_to_town', to_map: 'map_test_town', to_spawn: 'spawn_from_room', x: 0, y: 5, w: 1, h: 2 },
  ];
  const map = buildMap({ id: 'map_test_room', w: W, h: H, props: { outdoor: false, time_of_day: 'night', display_name: '测试房间' }, real, dark, darkMoss, noisy, objects, paths, triggers });
  writeFileSync(join(OUT, 'map_test_room.json'), JSON.stringify(map));
}

console.log('test maps written to', OUT);
