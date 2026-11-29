// 第一章关卡生成工具库（关卡会话）。输出 Tiled JSON（orthogonal、CSV 数组、tileset 内嵌），
// 图层与对象约定严格按 docs/mechanics/data_schema.md §10。
// 瓦片只用 public/assets/manifest.json 里已有的图集；帧号按 manifest 的 frame_names 查（不硬编码）。
// tileset 的 name = manifest key，程序会话的 WorldMap 在暗面层会自动换成 `<name>_dark` 图集（帧号一致）。
import { readFileSync } from 'node:fs';

const MANIFEST = JSON.parse(readFileSync(new URL('../../../public/assets/manifest.json', import.meta.url), 'utf8'));
const ASSET = Object.fromEntries(MANIFEST.assets.map((a) => [a.key, a]));

// ───────────────────────── tileset ─────────────────────────
const SET_KEYS = [
  'tiles_common_ground', 'tiles_common_house', 'tiles_common_interior', 'tiles_dark_photomoss', 'tiles_dark_chalk_symbols',
  'tiles_common_wall', 'tiles_forest', 'tiles_school', 'tiles_noise_floor', 'tiles_furniture', 'tiles_fence',
  'tiles_backroom', 'tiles_main_street', 'tiles_forest_edge', 'tiles_northridge',
  'tiles_ground_trans', // 2026-11-29 追加：地面转角过渡。只能加在末尾，否则前面所有图集的 firstgid 都会变
];
export const TILESETS = [];
{
  let gid = 1;
  for (const key of SET_KEYS) {
    const a = ASSET[key];
    if (!a) throw new Error(`manifest 里没有 ${key}`);
    if (a.frame_width !== 16 || a.frame_height !== 16) throw new Error(`${key} 不是 16×16 瓦片`);
    const cols = a.columns, count = a.frame_count;
    TILESETS.push({ name: key, firstgid: gid, count, cols, w: cols * 16, h: Math.ceil(count / cols) * 16, frames: a.frame_names ?? {} });
    gid += count;
  }
}
const TS = Object.fromEntries(TILESETS.map((t) => [t.name, t]));
/** 图集 + 帧名（或帧号）→ gid */
export function gid(set, frame) {
  const t = TS[set];
  if (!t) throw new Error(`未知图集 ${set}`);
  const f = typeof frame === 'number' ? frame : t.frames[frame];
  if (f === undefined || f >= t.count) throw new Error(`${set} 没有帧 ${frame}`);
  return t.firstgid + f;
}
const G = (n) => gid('tiles_common_ground', n);
const H = (n) => gid('tiles_common_house', n);
const I = (n) => gid('tiles_common_interior', n);
export const MOSS_GID = gid('tiles_dark_photomoss', 'ground_0');
export const chalkGid = (sym) => gid('tiles_dark_chalk_symbols', sym);

// ───────────────────────── 字符图例 ─────────────────────────
// gid: 地面层瓦片；solid: 写进 *_collision；noisy: 写进 noisy；moss: 写进 dark_moss（只在暗面图里有意义）；
// wall: 室内墙，按邻格自动选 tiles_common_wall 的 wall_top_* / wall_face*。
// 家具、树、招牌等"透明底叠在地面上"的瓦片不进图例，用 Grid.put / Grid.piece 放进 *_deco 层（见下）。
export const LEGEND = {
  ' ': { gid: 0, solid: true, name: '虚空（地图外/墙体内部，不渲染）' },
  '.': { gid: G('grass_a') }, ',': { gid: G('grass_b') }, "'": { gid: G('grass_c') }, ';': { gid: G('grass_leaves_a') },
  ':': { gid: G('dirt_a') }, 'd': { gid: G('dirt_b') },
  '_': { gid: G('sidewalk_a') }, 'x': { gid: G('sidewalk_crack') }, 'c': { gid: G('curb_top') },
  '=': { gid: G('asphalt_a') }, 'a': { gid: G('asphalt_b') }, '-': { gid: G('asphalt_line_h') }, 'i': { gid: G('asphalt_line_v') },
  'o': { gid: I('floor_a') }, 'O': { gid: I('floor_b') }, 'r': { gid: I('rug_center') }, 'R': { gid: I('rug_edge') },
  'E': { gid: I('doorframe_open_bottom'), name: '门洞（可走）' },
  'U': { gid: I('doorframe_closed_bottom'), name: '门对象所在格（门开着才可走）' },
  'Q': { gid: H('door_bottom'), name: '建筑入口/场景出口（可走）' },
  // 室内墙（自动铺 wall_top / wall_face）
  '#': { wall: true, solid: true }, '%': { wall: true, solid: true }, 'b': { wall: true, solid: true },
  'e': { gid: I('doorframe_open_top'), solid: true }, 'u': { gid: I('doorframe_closed_top'), solid: true },
  // 建筑外立面
  'S': { gid: H('siding_cream'), solid: true }, 'D': { gid: H('siding_red'), solid: true }, 'T': { gid: H('siding_teal'), solid: true },
  'B': { gid: H('brick'), solid: true }, 'W': { gid: H('window'), solid: true }, 'L': { gid: H('window_lit'), solid: true },
  'P': { gid: H('door_top'), solid: true }, '^': { gid: H('roof'), solid: true }, 'v': { gid: H('roof_eave'), solid: true },
  'A': { gid: H('roof_ridge'), solid: true },
  'F': { gid: H('foundation'), solid: true, name: '地基（仍是占位：没有专门瓦片的实心物）' },
  // 树林：草地 + forest_fill（deco）
  'Y': { gid: G('grass_a'), solid: true, deco: gid('tiles_forest', 'forest_fill'), name: '密林' },
  'y': { gid: G('grass_a'), solid: true, deco: gid('tiles_forest', 'bush'), name: '灌木丛' },
  '~': { gid: G('asphalt_b'), solid: true, name: '占位：水/深坑' },
  // 吵地面（tiles_noise_floor，自带底色）
  'g': { gid: gid('tiles_noise_floor', 'floor_glass'), noisy: true, name: '碎玻璃（木地板底）' },
  'G': { gid: gid('tiles_noise_floor', 'floor_glass_tile'), noisy: true, name: '碎玻璃（瓷砖底）' },
  'n': { gid: gid('tiles_noise_floor', 'ground_twigs'), noisy: true, name: '枯枝（草地底）' },
  'N': { gid: gid('tiles_noise_floor', 'ground_twigs_dirt'), noisy: true, name: '枯枝（土路底）' },
  // 感光苔（暗面）：地面 + dark_moss
  'm': { gid: I('floor_a'), moss: true }, 'M': { gid: G('grass_a'), moss: true },
};

// ───────────────────────── 地面过渡（style_guide 7.2） ─────────────────────────
// 参与过渡的字符 → 材质。c（路缘石）、- i（路面标线）、吵地面、苔、密林等不参与（返回 undefined）。
export const GROUND_MAT = {
  '.': 'grass', ',': 'grass', "'": 'grass', ';': 'grass',
  ':': 'dirt', 'd': 'dirt',
  '_': 'sidewalk', 'x': 'sidewalk',
  '=': 'asphalt', 'a': 'asphalt',
};
const MAT_PRI = { grass: 4, dirt: 3, sidewalk: 2, asphalt: 1 };
const ORTH = [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]];
const DIAG = [['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]];
/**
 * 照 art/scripts/gen_polish.py 的 pick_trans 翻译。mat(x,y) 返回材质或 undefined。
 * 返回 tiles_ground_trans 的帧名，或 null（用普通瓦片）。
 */
export function pickTrans(mat, x, y) {
  const b = mat(x, y);
  if (!MAT_PRI[b]) return null;
  const higher = (m) => MAT_PRI[m] > MAT_PRI[b];
  const best = (dirs) => dirs.map(([, dx, dy]) => mat(x + dx, y + dy)).filter(higher).sort((p, q) => MAT_PRI[q] - MAT_PRI[p])[0];
  let a = best(ORTH);
  if (a) {
    const sides = ORTH.filter(([, dx, dy]) => mat(x + dx, y + dy) === a).map(([k]) => k).join('');
    if (sides.length === 1) return `${a}_${b}_edge_${sides}`;
    if (['nw', 'ne', 'sw', 'se'].includes(sides)) return `${a}_${b}_out_${sides}`;
    return `${a}_${b}_edge_${sides[0]}`; // 对边 / 三边：一格宽，退化成第一条边
  }
  a = best(DIAG);
  if (a) return `${a}_${b}_in_${DIAG.find(([, dx, dy]) => mat(x + dx, y + dy) === a)[0]}`;
  return null;
}
/**
 * 过渡的问题格（自检用）：
 *  - mixed：一格的 8 邻里有两种不同的高材质（只能画一种，另一种是硬边）
 *  - narrow：对边或三边都是同一种高材质（一格宽的低材质，退化成单边）
 */
export function transIssues(grid) {
  const mat = (x, y) => GROUND_MAT[grid.get(x, y)];
  const out = { mixed: [], narrow: [] };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const b = mat(x, y);
    if (!MAT_PRI[b]) continue;
    const hs = new Set([...ORTH, ...DIAG].map(([, dx, dy]) => mat(x + dx, y + dy)).filter((m) => MAT_PRI[m] > MAT_PRI[b]));
    if (hs.size > 1) out.mixed.push([x, y, [...hs].join('/')]);
    const f = pickTrans(mat, x, y);
    if (f && f.includes('_edge_')) {
      const a = f.split('_')[0];
      const n = ORTH.filter(([, dx, dy]) => mat(x + dx, y + dy) === a).length;
      if (n > 1) out.narrow.push([x, y, f]);
    }
  }
  return out;
}

const WALL_TOP = { '': 'wall_top', n: 'wall_top_n', s: 'wall_top_s', w: 'wall_top_w', e: 'wall_top_e', nw: 'wall_top_nw', ne: 'wall_top_ne', sw: 'wall_top_sw', se: 'wall_top_se', ns: 'wall_top_ns', we: 'wall_top_we' };

// ───────────────────────── 网格 ─────────────────────────
export class Grid {
  constructor(w, h, fill = ' ') {
    this.w = w; this.h = h;
    this.a = new Array(w * h).fill(fill);
    this.deco = new Array(w * h).fill(0);   // *_deco 层 gid
    this.blk = new Array(w * h).fill(false); // 额外实心（家具等，地面仍按字符渲染）
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c) { if (this.in(x, y)) { const i = y * this.w + x; this.a[i] = c; this.deco[i] = 0; this.blk[i] = false; } return this; }
  get(x, y) { return this.in(x, y) ? this.a[y * this.w + x] : ' '; }
  /** 矩形填充（含端点：x0..x1, y0..y1） */
  rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c); return this; }
  /** 房间：墙 + 地板（含端点，外框是墙） */
  room(x0, y0, x1, y1, wall, floor) { this.rect(x0, y0, x1, y1, wall); this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor); return this; }
  /** 在 deco 层放一块瓦片（不改地面）；solid=true 时这格不可走 */
  /** solid 不传 = 不改这格原来的实心状态；true/false = 设为实心/可走 */
  put(x, y, g, solid) { if (this.in(x, y)) { const i = y * this.w + x; this.deco[i] = g; if (solid !== undefined) this.blk[i] = !!solid; } return this; }
  unput(x, y) { if (this.in(x, y)) { const i = y * this.w + x; this.deco[i] = 0; this.blk[i] = false; } return this; }
  block(x, y, v = true) { if (this.in(x, y)) this.blk[y * this.w + x] = v; return this; }
  /**
   * 多格物件：帧名 `<prefix>_<行>_<列>`，从 (x,y) 起 rows×cols。
   * solidRows：哪些行实心（默认全部；比如 16×32 的物件只有下半行挡路，传 [rows-1]）。
   */
  piece(x, y, set, prefix, rows, cols, solidRows = null) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      this.put(x + c, y + r, gid(set, `${prefix}_${r}_${c}`), solidRows ? (solidRows.includes(r) ? true : undefined) : true);
    }
    return this;
  }
  /** 一棵松树：树干 (x,y) 实心，树冠在上一格（不挡路） */
  pine(x, y) { this.put(x, y, gid('tiles_forest', 'pine_trunk'), true); if (y > 0) this.put(x, y - 1, gid('tiles_forest', 'pine_top')); return this; }
  clone() { const g = new Grid(this.w, this.h); g.a = this.a.slice(); g.deco = this.deco.slice(); g.blk = this.blk.slice(); return g; }
  rows() {
    const out = [];
    for (let y = 0; y < this.h; y++) {
      let s = '';
      for (let x = 0; x < this.w; x++) { const i = y * this.w + x; s += this.blk[i] ? (this.deco[i] ? '█' : 'F') : this.a[i]; }
      out.push(s);
    }
    return out;
  }
  /** 室内墙自动铺：南邻可走 → 墙面；否则按北/西/东哪边挨着可走格选墙顶 */
  wallGid(x, y, face) {
    const open = (xx, yy) => { if (!this.in(xx, yy)) return false; const L = LEGEND[this.get(xx, yy)]; return !L.solid; };
    if (open(x, y + 1)) return gid('tiles_common_wall', face);
    const k = (open(x, y - 1) ? 'n' : '') + (open(x - 1, y) ? 'w' : '') + (open(x + 1, y) ? 'e' : '');
    return gid('tiles_common_wall', WALL_TOP[k] ?? (k.includes('n') ? 'wall_top_n' : 'wall_top_we'));
  }
}

// ───────────────────────── 对象默认值 ─────────────────────────
const SHARED_TYPES = new Set(['door', 'door_locked', 'hide_spot', 'gate', 'switch', 'switch_target', 'device', 'pushable', 'noise_target']);
const DEFAULT_LAYER = { npc: 'real', pickup: 'real', inspect: 'real', photo_spot: 'real', echo_spot: 'real', monster: 'dark', burn_spot: 'dark', spawn: 'both', pebble_pile: 'both' };

function prop(name, value) {
  const type = typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? (Number.isInteger(value) ? 'int' : 'float') : 'string';
  return { name, type, value: typeof value === 'object' ? JSON.stringify(value) : value };
}

/**
 * 地图定义：
 *  { id, w, h, props, wallFace?, real: Grid, dark: Grid, objects: [], paths: [], triggers: [] }
 *  对象：{ type, id, x, y, ...属性 }（x,y 为格坐标，生成点对象在格中心）
 *  触发区：{ type, id, x, y, w, h, ...属性 }（格坐标矩形）
 *  路径：{ id, pts: [[x,y],...], loop }
 */
export function buildMap(def) {
  const { id, w, h, real, dark } = def;
  const face = def.wallFace ?? 'wall_face';
  for (const g of [real, dark]) if (g.w !== w || g.h !== h) throw new Error(`${id}: 网格尺寸不符`);
  const L = (c) => { const x = LEGEND[c]; if (!x) throw new Error(`${id}: 未知字符 '${c}'`); return x; };
  const ground = (g) => {
    const mat = (x, y) => GROUND_MAT[g.get(x, y)];
    return g.a.map((c, i) => {
      if (L(c).wall) return g.wallGid(i % w, Math.floor(i / w), face);
      const t = def.noTrans ? null : pickTrans(mat, i % w, Math.floor(i / w));
      return t ? gid('tiles_ground_trans', t) : L(c).gid;
    });
  };
  const solidG = gid('tiles_common_house', 'foundation');
  const collision = (g) => g.a.map((c, i) => (L(c).solid || g.blk[i] ? solidG : 0));
  const deco = (g) => g.a.map((c, i) => g.deco[i] || L(c).deco || 0);
  let layerId = 1;
  const tl = (name, data) => ({ id: layerId++, name, type: 'tilelayer', width: w, height: h, x: 0, y: 0, opacity: 1, visible: true, data });
  const layers = [
    tl('real_ground', ground(real)),
    tl('real_deco', deco(real)),
    tl('real_collision', collision(real)),
    tl('dark_ground', ground(dark)),
    tl('dark_deco', deco(dark)),
    tl('dark_collision', collision(dark)),
    tl('dark_moss', dark.a.map((c) => (L(c).moss ? MOSS_GID : 0))),
    // noisy 两层共用（现实层没有叠影，现实里踩到无影响）
    tl('noisy', real.a.map((c, i) => (L(c).noisy || L(dark.a[i]).noisy ? L('g').gid : 0))),
  ];

  let objId = 1;
  const seen = new Set();
  const mkObj = (o, rect) => {
    const { type, x, y, w: ow, h: oh, ...rest } = o;
    const oid = rest.id ?? rest.cp_id ?? rest.spawn_id;
    if (!oid) throw new Error(`${id}: 对象缺 id（${type} @${x},${y}）`);
    if (seen.has(oid) && type !== 'checkpoint') throw new Error(`${id}: 对象 ID 重复 ${oid}`);
    seen.add(oid);
    const p = { ...rest };
    if (type !== 'checkpoint' && type !== 'spawn' && p.id === undefined) p.id = oid;
    if (!rect) {
      if (p.layer === undefined) p.layer = DEFAULT_LAYER[type] ?? 'both';
      if (p.sync === undefined && type !== 'spawn') p.sync = SHARED_TYPES.has(type) ? 'shared' : type === 'lamp' && p.layer === 'real' ? 'real_to_dark' : 'layer_only';
    }
    const base = {
      id: objId++, name: String(oid), type, rotation: 0, visible: true,
      x: rect ? x * 16 : x * 16 + 8, y: rect ? y * 16 : y * 16 + 8,
      width: rect ? (ow ?? 1) * 16 : 0, height: rect ? (oh ?? 1) * 16 : 0,
      properties: Object.entries(p).map(([k, v]) => prop(k, v)),
    };
    if (!rect) base.point = true;
    return base;
  };
  const objects = def.objects.map((o) => mkObj(o, false));
  const triggers = def.triggers.map((t) => mkObj(t, true));
  layers.push({ id: layerId++, name: 'objects', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects });
  layers.push({ id: layerId++, name: 'paths', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0,
    objects: def.paths.map((p) => ({
      id: objId++, name: p.id, type: 'path', rotation: 0, visible: true,
      x: p.pts[0][0] * 16 + 8, y: p.pts[0][1] * 16 + 8, width: 0, height: 0,
      polyline: p.pts.map(([px, py]) => ({ x: (px - p.pts[0][0]) * 16, y: (py - p.pts[0][1]) * 16 })),
      properties: [prop('loop', p.loop ?? true), ...(p.note ? [prop('note', p.note)] : [])],
    })) });
  layers.push({ id: layerId++, name: 'triggers', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects: triggers });

  return {
    compressionlevel: -1, type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, width: w, height: h, tilewidth: 16, tileheight: 16, nextlayerid: layerId, nextobjectid: objId,
    properties: Object.entries({ id, ...def.props }).map(([k, v]) => prop(k, v)),
    tilesets: TILESETS.map((t) => ({
      firstgid: t.firstgid, name: t.name, tilewidth: 16, tileheight: 16, tilecount: t.count, columns: t.cols,
      image: `../../../../public/assets/tiles/${t.name}.png`, imagewidth: t.w, imageheight: t.h, margin: 0, spacing: 0,
    })),
    layers,
  };
}
