// 弹弓石子和挡视线的东西（集装箱、货车厢、箱堆）。纯逻辑，不依赖 Phaser。
import { TILE } from '../core/units';

/** 石子从手里飞出去，但挡不挡按脚下到目标的直线算（和西奥的标记、看守的视线同一条线） */
export interface Flight { from: { x: number; y: number }; to: { x: number; y: number }; /** 手到目标的距离 */ total: number }

/** 这一帧从 d0 飞到 d1，中间有没有撞上挡视线的格子。起点格和目标自己那一格不算（贴着箱子站、打贴着箱子的铁桶都行） */
export function pebbleBlocked(f: Flight, d0: number, d1: number, blocked: (tx: number, ty: number) => boolean): boolean {
  const cell = (x: number, y: number) => [Math.floor(x / TILE), Math.floor(y / TILE)] as const;
  const [ax, ay] = cell(f.from.x, f.from.y), [bx, by] = cell(f.to.x, f.to.y);
  const n = Math.max(1, Math.ceil((d1 - d0) / 2));
  for (let i = 1; i <= n; i++) {
    const t = (d0 + ((d1 - d0) * i) / n) / f.total;
    const [tx, ty] = cell(f.from.x + (f.to.x - f.from.x) * t, f.from.y + (f.to.y - f.from.y) * t);
    if ((tx === ax && ty === ay) || (tx === bx && ty === by)) continue;
    if (blocked(tx, ty)) return true;
  }
  return false;
}
