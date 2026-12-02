// "瓦片集 → 地面材质"对照表（GDD §11 #45：由音效会话维护）。纯逻辑。
// 地图只有 noisy 图层，没有标普通地面材质（audio.md §10 第 2 条），所以这里按"地面层瓦片所属的瓦片集 + 帧号"推断，
// 室内地板（floor_a / floor_b 是同一种画法）按地图决定是木地板还是瓷砖。
import { TILE } from '../core/units';

export type Surface = 'wood' | 'tile' | 'asphalt' | 'dirt' | 'grass' | 'rug' | 'glass' | 'can' | 'puddle' | 'twigs';
export type NoisyKind = 'glass' | 'can' | 'puddle' | 'twigs';
export const NOISY_KINDS: readonly Surface[] = ['glass', 'can', 'puddle', 'twigs'];

/** 'map' = 用地图的默认地面（MAP_FLOOR） */
type FrameRule = Surface | 'map';

/** 瓦片集 → 帧号 → 材质。没列的帧取 `default`。帧号对照 public/assets/manifest.json 的 frame_names。 */
export const TILESET_SURFACE: Record<string, { default: FrameRule; frames?: Record<number, FrameRule> }> = {
  // grass_a/b/c 0–2，grass_leaves 3–4，leaf_pile 5，dirt 6–11，sidewalk 12–13，asphalt 14–17，curb 18
  tiles_common_ground: {
    default: 'grass',
    frames: { 6: 'dirt', 7: 'dirt', 8: 'dirt', 9: 'dirt', 10: 'dirt', 11: 'dirt', 12: 'asphalt', 13: 'asphalt', 14: 'asphalt', 15: 'asphalt', 16: 'asphalt', 17: 'asphalt', 18: 'asphalt' },
  },
  // floor_a/b 0–1，rug 2–3，其余是墙纸、门框
  tiles_common_interior: { default: 'map', frames: { 2: 'rug', 3: 'rug' } },
  tiles_common_wall: { default: 'map' },
  tiles_common_house: { default: 'map' },
  // floor_glass 0（木地板底）、floor_glass_tile 1（瓷砖底）、ground_twigs 2、ground_twigs_dirt 3
  tiles_noise_floor: { default: 'glass', frames: { 2: 'twigs', 3: 'twigs' } },
  // 测试地图
  tiles_real: { default: 'map' },
  tiles_dark: { default: 'map' },
};

/** 地图默认地面（室内地板、墙下、未知瓦片） */
export const MAP_FLOOR: Record<string, Surface> = {
  map_backroom: 'wood',
  map_gray_house: 'wood',
  map_school: 'tile',
  map_photo_shop: 'tile',
  map_hardware_store: 'tile',
  map_main_street: 'asphalt',
  map_forest_edge: 'dirt',
  map_northridge_outskirts: 'dirt',
  map_test_room: 'wood',
  map_test_town: 'asphalt',
};

/** noisy 图层上不是 tiles_noise_floor 的瓦片（测试地图），按地图给吵地面的种类 */
export const MAP_NOISY: Record<string, NoisyKind> = {
  map_school: 'glass',
  map_forest_edge: 'twigs',
  map_northridge_outskirts: 'twigs',
};

export function mapFloor(mapId: string, outdoor: boolean): Surface {
  return MAP_FLOOR[mapId] ?? (outdoor ? 'asphalt' : 'wood');
}

export function surfaceForTile(tileset: string, frame: number, mapId: string, outdoor: boolean): Surface {
  const base = tileset.replace(/_dark$/, '');
  const rule = TILESET_SURFACE[base];
  const r: FrameRule = rule ? rule.frames?.[frame] ?? rule.default : 'map';
  return r === 'map' ? mapFloor(mapId, outdoor) : r;
}

export const isNoisy = (s: Surface): boolean => NOISY_KINDS.includes(s);

interface RawLayer { name: string; type: string; data?: number[]; layers?: RawLayer[] }
interface RawMap { width: number; height: number; layers: RawLayer[]; tilesets: { firstgid: number; name?: string; source?: string }[] }

/** 一张地图的材质网格（两层 + 吵地面） */
export class SurfaceGrid {
  readonly real: Surface[];
  readonly dark: Surface[];
  readonly noisy: (NoisyKind | null)[];
  constructor(readonly w: number, readonly h: number, readonly fallback: Surface, real: Surface[], dark: Surface[], noisy: (NoisyKind | null)[]) {
    this.real = real; this.dark = dark; this.noisy = noisy;
  }

  /** 世界坐标（px）处的地面。noisy 图层优先。 */
  at(x: number, y: number, layer: 'layer_real' | 'layer_dark'): Surface {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return this.fallback;
    const i = ty * this.w + tx;
    // noisy 图层只对暗面生效（和 WorldMap.noisyAt 一样，只在暗面脚步里查）
    const n = layer === 'layer_dark' ? this.noisy[i] : null;
    if (n) return n;
    return (layer === 'layer_dark' ? this.dark : this.real)[i] ?? this.fallback;
  }
}

/** 从 Tiled JSON 建材质网格。纯函数，可单测。 */
export function buildSurfaceGrid(raw: unknown, mapId: string, outdoor: boolean): SurfaceGrid {
  const m = raw as RawMap;
  const fallback = mapFloor(mapId, outdoor);
  const tilesets = [...m.tilesets].map((t) => ({ name: t.name ?? t.source ?? '', firstgid: t.firstgid })).sort((a, b) => a.firstgid - b.firstgid);
  const resolve = (gid: number): { ts: string; frame: number } | null => {
    const g = gid & 0x1fffffff;
    if (g === 0 || !tilesets.length) return null;
    let ts = tilesets[0];
    for (const t of tilesets) if (t.firstgid <= g) ts = t;
    return { ts: ts.name, frame: g - ts.firstgid };
  };
  const flat = (ls: RawLayer[]): RawLayer[] => ls.flatMap((l) => (l.type === 'group' && l.layers ? flat(l.layers) : [l]));
  const layers = new Map(flat(m.layers).filter((l) => l.type === 'tilelayer' && l.data).map((l) => [l.name, l.data!]));
  const n = m.width * m.height;
  const ground = (name: string): Surface[] => {
    const data = layers.get(name);
    const out: Surface[] = new Array(n).fill(fallback);
    if (!data) return out;
    for (let i = 0; i < n; i++) { const r = resolve(data[i] ?? 0); if (r) out[i] = surfaceForTile(r.ts, r.frame, mapId, outdoor); }
    return out;
  };
  const dark = ground('dark_ground');
  // noisy 图层只是"这里吵"的标记（关卡统一用 tiles_noise_floor 第 0 帧），种类优先看暗面地面层画的是什么
  // （例如暗面松林地面画的是枯枝），地面层不是吵地面瓦片时才看 noisy 瓦片本身，再不行用地图默认。
  const noisyData = layers.get('noisy');
  const noisy: (NoisyKind | null)[] = new Array(n).fill(null);
  if (noisyData) {
    for (let i = 0; i < n; i++) {
      const r = resolve(noisyData[i] ?? 0);
      if (!r) continue;
      if (isNoisy(dark[i])) { noisy[i] = dark[i] as NoisyKind; continue; }
      const s = r.ts.replace(/_dark$/, '') === 'tiles_noise_floor' ? surfaceForTile(r.ts, r.frame, mapId, outdoor) : MAP_NOISY[mapId] ?? 'can';
      noisy[i] = (isNoisy(s) ? s : MAP_NOISY[mapId] ?? 'can') as NoisyKind;
    }
  }
  return new SurfaceGrid(m.width, m.height, fallback, ground('real_ground'), dark, noisy);
}
