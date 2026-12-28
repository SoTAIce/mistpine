// 小修（2026-12-27）：弹弓石子不再飞过集装箱
import { describe, expect, it } from 'vitest';
import { pebbleBlocked, type Flight } from '../game/pebble';
import { TILE } from '../core/units';

const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE });
const flight = (a: [number, number], b: [number, number]): Flight => { const from = at(...a), to = at(...b); return { from, to, total: Math.hypot(to.x - from.x, to.y - from.y) }; };
const row = (y: number) => (_: number, ty: number) => ty === y;
/** 按帧长一帧一帧飞，返回停在第几格远；飞到头返回 null */
const fly = (f: Flight, blocked: (x: number, y: number) => boolean, step = 4) => { for (let d = 0; d < f.total; d += step) if (pebbleBlocked(f, d, Math.min(f.total, d + step), blocked)) return d / TILE; return null; };

describe('石子碰到挡视线的东西就停', () => {
  it('隔着一排箱子打不过去；没有挡着就飞到头', () => {
    expect(fly(flight([24.3, 13.1], [20.5, 6.5]), row(12))).toBeLessThan(2);
    expect(fly(flight([24.3, 13.1], [20.5, 6.5]), () => false)).toBeNull();
  });
  it('一帧很长也不会穿过去', () => { expect(fly(flight([10.5, 10.5], [10.5, 3.5]), row(7), 90)).not.toBeNull(); });
  it('贴着箱子南边往旁边打、打箱子边上的目标，都不会一出手就碰壁', () => {
    expect(fly(flight([20.5, 15.1], [15.5, 15.4]), row(14))).toBeNull();
    expect(fly(flight([20.5, 10.5], [20.5, 6.5]), row(6))).toBeNull();
  });
});
