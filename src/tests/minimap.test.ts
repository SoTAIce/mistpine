import { describe, expect, it } from 'vitest';
import { edgePoint, minimapView } from '../ui/minimap';

describe('悬浮小地图（GDD #56）', () => {
  it('视野以玩家为中心，贴住地图边', () => {
    expect(minimapView(64, 20, 32, 10)).toEqual({ x: 22, y: 3 });
    expect(minimapView(64, 20, 2, 1)).toEqual({ x: 0, y: 0 });
    expect(minimapView(64, 20, 63, 19)).toEqual({ x: 44, y: 6 });
  });
  it('地图比视野小时居中', () => {
    expect(minimapView(20, 12, 5, 5)).toEqual({ x: 0, y: -1 });
  });
  it('边框箭头落在边上', () => {
    const p = edgePoint(120, 84, 1000, 84, 240, 168, 0);
    expect(p.x).toBeCloseTo(240);
    expect(p.y).toBeCloseTo(84);
    const q = edgePoint(120, 84, 120, -500, 240, 168, 10);
    expect(q.y).toBeCloseTo(10);
  });
});
