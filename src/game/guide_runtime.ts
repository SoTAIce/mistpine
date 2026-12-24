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

/** 第三章才能去的图（地图属性 chapter: 3）：不画进小镇总览，第一、二章指路也不经过它们 */
export const isCh3Map = (id: string): boolean => Number(allParsed().get(id)?.props.chapter ?? 0) === 3;

export function displayName(mapId: string): string {
  const m = allParsed().get(mapId);
  return String(m?.props.display_name ?? mapId);
}

export interface ActiveObjective { obj: string; text: string; target: { map: string; object: string } | null }

/**
 * 当前目标（GDD §11 #61）：HUD 文字和箭头/地图标记**用同一个**，免得字说一件事、箭头指另一件。
 * 取最早加入、还没完成的目标（同时有两个时先做先加的，比如先拍卧室照片再去学校），有分步就取第一个没完成的步骤。
 * done(key)：flag 已设或变量非 0。
 */
/**
 * 分步目标的当前步：第一个没完成的步。步骤可以写 skip_if（flag 或 ev_ 变量）：满足时这一步算跳过——
 * 给"只是指路"的步用，比如"先出学校"在胶卷已经交给哈维后就不该再出现（2026-12-10 用户反馈：冲洗好了还让重新去冲洗；
 * 以前只靠院子里的触发区设 ev_left_school_after_dark，读档在院子里、从别的路走都会漏）。
 * 注意不能简单取"最后完成步的下一步"：格雷家车库的相纸（第 3 步）可以在找露丝（第 2 步）之前做。全做完返回 -1。
 */
/** 分步条件的键：item_ 开头 = 身上有这件道具，clue_ 开头 = 有这条线索，其余是 flag 或变量。从现有状态直接算，旧存档不用补 */
export function stepKeyDone(st: { hasFlag(k: string): boolean; getVar(k: string): unknown; itemCount(k: string): number; hasClue(k: string): boolean }, k: string): boolean {
  if (k.startsWith('item_')) return st.itemCount(k) > 0;
  if (k.startsWith('clue_')) return st.hasClue(k);
  return st.hasFlag(k) || !!st.getVar(k);
}
export function currentStepIndex(steps: { until: string; skip_if?: string }[], done: (key: string) => boolean): number {
  return steps.findIndex((s) => !done(s.until) && !(s.skip_if && done(s.skip_if)));
}

export function activeObjective(active: string[], done: (key: string) => boolean): ActiveObjective | null {
  // 附属目标（optional，GDD #60）排在所有主目标之后：主目标做完了才轮到它指路
  for (const id of mainFirst(active)) {
    const d = DATA.objectives[id];
    if (!d) continue;
    const si = d.steps ? currentStepIndex(d.steps, done) : -1;
    const step = si >= 0 ? d.steps![si] : undefined;
    // 步骤没写 map / object（例如桥上合唱"不要出声"）：这一步不指路，不能退回目标的默认对象（会指回别的地图）
    const noAim = !!step && !step.map && !step.object;
    const map = step?.map ?? d.target?.map;
    const t = !noAim && d.target && map && allParsed().has(map) ? { map, object: step?.object ?? d.target.object } : null;
    return { obj: id, text: step?.text ?? d.text, target: t };
  }
  return null;
}

/** 主目标在前、附属目标在后（各自保持加入顺序） */
export function mainFirst(active: string[]): string[] {
  const opt = (id: string) => !!DATA.objectives[id]?.optional;
  return [...active.filter((id) => !opt(id)), ...active.filter(opt)];
}

/** 任务栏里灰色小字显示的附属目标（当前在指路的那个除外） */
export function sideObjectives(active: string[], done: (key: string) => boolean): string[] {
  const cur = activeObjective(active, done)?.obj;
  return active.filter((id) => DATA.objectives[id]?.optional && id !== cur).map((id) => {
    const d = DATA.objectives[id];
    const si = d.steps ? currentStepIndex(d.steps, done) : -1;
    return (si >= 0 ? d.steps![si].text : undefined) ?? d.text;
  });
}

/** 当前要指的目标（兼容旧调用） */
export function currentTarget(active: string[], done: (key: string) => boolean): { obj: string; map: string; object: string } | null {
  const a = activeObjective(active, done);
  return a?.target ? { obj: a.obj, ...a.target } : null;
}

export interface GuidePoint { x: number; y: number; kind: 'target' | 'exit'; exit?: ExitEdge; label: string }

/** 两头都不是第三章的图时，第三章的出口不参加寻路 */
function routeEdges(from: string, to: string): ExitEdge[] {
  return isCh3Map(from) || isCh3Map(to) ? allEdges() : allEdges().filter((e) => !isCh3Map(e.from) && !isCh3Map(e.to));
}

/** 在当前地图上该往哪指：目标就在这张图上 → 目标本身；否则 → 通往目标地图的出口 */
export function guidePoint(curMap: string, target: { map: string; object: string } | null, hasFlag: (f: string) => boolean): GuidePoint | null {
  if (!target) return null;
  if (target.map === curMap) {
    const m = allParsed().get(curMap);
    const p = m && findObject(m, target.object);
    return p ? { x: p.x, y: p.y, kind: 'target', label: '' } : null;
  }
  const e = nextExitToward(routeEdges(curMap, target.map), curMap, target.map, hasFlag);
  return e ? { x: e.x, y: e.y, kind: 'exit', exit: e, label: displayName(e.to) } : null;
}

/** 小镇总览布局：以主街为中心（当前地图不在主街那一片时以当前地图为中心） */
export function overviewLayout(curMap: string): Map<string, MapRect> {
  const ch3 = isCh3Map(curMap);
  const parsed = [...allParsed().values()].filter((m) => isCh3Map(m.id) === ch3);
  const edges = allEdges().filter((e) => isCh3Map(e.from) === ch3 && isCh3Map(e.to) === ch3);
  let root = ch3 ? curMap : 'map_main_street';
  if (!allParsed().has(root)) root = curMap;
  let lay = layoutCache.get(root);
  if (!lay) { lay = layoutOverview(parsed, edges, root); layoutCache.set(root, lay); }
  if (!lay.has(curMap)) {
    lay = layoutCache.get(curMap) ?? layoutOverview(parsed, edges, curMap);
    layoutCache.set(curMap, lay);
  }
  return lay;
}
