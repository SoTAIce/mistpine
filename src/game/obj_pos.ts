// 对象当前位置与互动距离（纯逻辑，方便单测）。云端测试 2026-12-12 P-2：
// 会走动的对象（奥蒂斯让开、看守巡逻、费恩随行）有 pos；以前互动判定只看地图坐标 def.x/def.y。
interface Positioned { def: { x: number; y: number }; pos?: { x: number; y: number } }

/** 对象当前所在位置：有 pos 按 pos，否则按地图坐标 */
export function objPos(o: Positioned): { x: number; y: number } {
  return o.pos ? { x: o.pos.x, y: o.pos.y } : { x: o.def.x, y: o.def.y };
}

/** 互动距离：到对象当前位置、或到角色面前一点（fx, fy）的较近者 */
export function interactDist(o: Positioned, ax: number, ay: number, fx: number, fy: number): number {
  const p = objPos(o);
  return Math.min(Math.hypot(p.x - ax, p.y - ay), Math.hypot(p.x - fx, p.y - fy));
}
