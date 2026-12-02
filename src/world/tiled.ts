// Tiled JSON → 运行时地图数据。图层、对象属性约定见 data_schema.md §10。纯逻辑。
// V3（GDD §11 #53）：运行时网格是 24。地图文件还是 16 像素格时，物件、触发区、路径的像素坐标和
// 按像素写的属性（radius）在这里按 24/16 换算；格子坐标（瓦片数据、宽高格数）不变。
import { TILE } from '../core/units';

export type ObjLayer = 'real' | 'dark' | 'both';

export interface MapObject {
  id: string;
  type: string;
  /** 中心点（px） */
  x: number;
  y: number;
  /** 矩形（点对象为 0） */
  left: number;
  top: number;
  w: number;
  h: number;
  layer: ObjLayer;
  sync: string;
  props: Record<string, unknown>;
}

export interface ParsedMap {
  id: string;
  width: number;
  height: number;
  /** 运行时格子尺寸（换算后，= TILE） */
  tile: number;
  /** 地图文件里的格子尺寸（16 = 旧地图，显示瓦片时要放大 tile / src_tile 倍） */
  src_tile: number;
  props: Record<string, unknown>;
  /** 图层名 → 本地瓦片索引（0 起；-1 = 空） */
  tiles: Record<string, number[]>;
  objects: MapObject[];
  triggers: MapObject[];
  paths: Record<string, { pts: { x: number; y: number }[]; loop: boolean }>;
  tilesets: { name: string; firstgid: number }[];
  raw: unknown;
}

interface TiledProp { name: string; type?: string; value: unknown }
interface TiledObject {
  id: number; name?: string; type?: string; class?: string; x: number; y: number; width?: number; height?: number;
  point?: boolean; polyline?: { x: number; y: number }[]; polygon?: { x: number; y: number }[]; properties?: TiledProp[];
}
interface TiledLayer { name: string; type: string; data?: number[]; objects?: TiledObject[]; layers?: TiledLayer[] }
interface TiledMap {
  width: number; height: number; tilewidth: number; properties?: TiledProp[];
  layers: TiledLayer[]; tilesets: { firstgid: number; name?: string; source?: string }[];
}

function props(list: TiledProp[] | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of list ?? []) {
    let v = p.value;
    if (typeof v === 'string' && /^\s*[[{]/.test(v)) {
      try { v = JSON.parse(v); } catch { /* 保留字符串 */ }
    }
    out[p.name] = v;
  }
  return out;
}

function flatten(layers: TiledLayer[]): TiledLayer[] {
  return layers.flatMap((l) => (l.type === 'group' && l.layers ? flatten(l.layers) : [l]));
}

/** 对象属性里按像素写的数值（随格子尺寸换算） */
const PIXEL_PROPS = ['radius'];

export function parseTiledMap(raw: unknown, fallbackId: string, tile = TILE): ParsedMap {
  const m = raw as TiledMap;
  const k = tile / (m.tilewidth || tile);
  const mp = props(m.properties);
  const tilesets = m.tilesets.map((t) => ({ name: t.name ?? t.source ?? '', firstgid: t.firstgid })).sort((a, b) => a.firstgid - b.firstgid);
  const toLocal = (gid: number): number => {
    const g = gid & 0x1fffffff; // 去掉翻转位
    if (g === 0) return -1;
    let ts = tilesets[0];
    for (const t of tilesets) if (t.firstgid <= g) ts = t;
    return g - ts.firstgid;
  };
  const tiles: Record<string, number[]> = {};
  const objects: MapObject[] = [];
  const triggers: MapObject[] = [];
  const paths: ParsedMap['paths'] = {};

  const toObj = (o: TiledObject): MapObject => {
    const p = props(o.properties);
    for (const key of PIXEL_PROPS) if (typeof p[key] === 'number') p[key] = (p[key] as number) * k;
    const w = (o.point ? 0 : o.width ?? 0) * k;
    const h = (o.point ? 0 : o.height ?? 0) * k;
    const ox = o.x * k, oy = o.y * k;
    const type = String(o.type || o.class || p.type || '');
    const id = String(p.id ?? p.cp_id ?? p.spawn_id ?? (o.name || `${type}_${o.id}`));
    return {
      id, type,
      x: ox + w / 2, y: oy + h / 2, left: ox, top: oy, w, h,
      layer: (p.layer as ObjLayer) ?? 'both',
      sync: String(p.sync ?? 'layer_only'),
      props: p,
    };
  };

  for (const l of flatten(m.layers)) {
    if (l.type === 'tilelayer' && l.data) tiles[l.name] = l.data.map(toLocal);
    else if (l.type === 'objectgroup') {
      for (const o of l.objects ?? []) {
        if (l.name === 'paths' || o.polyline || o.polygon) {
          const pts = (o.polyline ?? o.polygon ?? []).map((q) => ({ x: (o.x + q.x) * k, y: (o.y + q.y) * k }));
          const pp = props(o.properties);
          paths[o.name || `path_${o.id}`] = { pts, loop: o.polygon ? true : pp.loop !== false };
        } else if (l.name === 'triggers') triggers.push(toObj(o));
        else objects.push(toObj(o));
      }
    }
  }
  return {
    id: String(mp.id ?? fallbackId), width: m.width, height: m.height, tile, src_tile: m.tilewidth || tile,
    props: mp, tiles, objects, triggers, paths, tilesets, raw,
  };
}
