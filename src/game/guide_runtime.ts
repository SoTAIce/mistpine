// 指引运行时（GDD §11 #46）：把 DATA 里的地图解析一次，给箭头和手绘地图共用。
import { DATA } from '../data';
import { parseTiledMap, type ParsedMap } from '../world/tiled';
import { exitEdges, findObject, layoutOverview, nextExitToward, type ExitEdge, type MapRect } from '../world/guide';

let parsedCache: Map<string, ParsedMap> | null = null;
let edgeCache: ExitEdge[] | null = null;
const layoutCache = new Map<string, Map<string, MapRect>>();

export function allParsed(): Map<string, ParsedMap> {
  if (!parsedCache) {
    parsedCache = new Map();
    for (const [id, raw] of Object.entries(DATA.maps)) {
      try { parsedCache.set(id, parseTiledMap(raw, id)); } catch (e) { console.warn('[guide] 地图解析失败', id, e); }
    }
  }
  return parsedCache;
}

export function allEdges(): ExitEdge[] {
  if (!edgeCache) edgeCache = exitEdges([...allParsed().values()]);
  return edgeCache;
}

export function displayName(mapId: string): string {
  const m = allParsed().get(mapId);
  return String(m?.props.display_name ?? mapId);
}

/** 当前要指的目标：第一个带 target 的进行中目标 */
export function currentTarget(activeObjectives: string[]): { obj: string; map: string; object: string } | null {
  for (const id of activeObjectives) {
    const t = DATA.objectives[id]?.target;
    if (t && allParsed().has(t.map)) return { obj: id, map: t.map, object: t.object };
  }
  return null;
}

export interface GuidePoint { x: number; y: number; kind: 'target' | 'exit'; exit?: ExitEdge; label: string }

/** 在当前地图上该往哪指：目标就在这张图上 → 目标本身；否则 → 通往目标地图的出口 */
export function guidePoint(curMap: string, target: { map: string; object: string } | null, hasFlag: (f: string) => boolean): GuidePoint | null {
  if (!target) return null;
  if (target.map === curMap) {
    const m = allParsed().get(curMap);
    const p = m && findObject(m, target.object);
    return p ? { x: p.x, y: p.y, kind: 'target', label: '' } : null;
  }
  const e = nextExitToward(allEdges(), curMap, target.map, hasFlag);
  return e ? { x: e.x, y: e.y, kind: 'exit', exit: e, label: displayName(e.to) } : null;
}

/** 小镇总览布局：以主街为中心（当前地图不在主街那一片时以当前地图为中心） */
export function overviewLayout(curMap: string): Map<string, MapRect> {
  const parsed = [...allParsed().values()];
  const edges = allEdges();
  let root = 'map_main_street';
  if (!allParsed().has(root)) root = curMap;
  let lay = layoutCache.get(root);
  if (!lay) { lay = layoutOverview(parsed, edges, root); layoutCache.set(root, lay); }
  if (!lay.has(curMap)) {
    lay = layoutCache.get(curMap) ?? layoutOverview(parsed, edges, curMap);
    layoutCache.set(curMap, lay);
  }
  return lay;
}
