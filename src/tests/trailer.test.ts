// 预告片模式（docs/marketing/trailer_design.md §11.4）：入口参数和时间轴工具函数
import { describe, expect, it } from 'vitest';
import { trailerRequested } from '../ui/trailer_flag';
import { recRequested } from '../ui/rec_mode';
import { beat } from '../dev/trailer/types';
import { timeline, vertical } from '../dev/trailer/timeline_demo';

describe('预告片入口', () => {
  it('只在带 ?trailer 时开启', () => {
    expect(trailerRequested('')).toBeNull();
    expect(trailerRequested('?rec')).toBeNull();
    expect(trailerRequested('?trailer=main')).toBe('main');
    expect(trailerRequested('?trailer')).toBe('main');
    expect(trailerRequested('?trailer=vertical&capture=1')).toBe('vertical');
  });
  it('?trailer 自动带录制模式', () => {
    expect(recRequested('?trailer=main')).toBe(true);
    expect(recRequested('?debug')).toBe(false);
  });
});

describe('时间轴', () => {
  it('节拍换算：BPM 110', () => {
    expect(beat(1, 1)).toBe(0);
    expect(beat(2, 1)).toBeCloseTo(2.182, 3);
    expect(beat(12, 1)).toBeCloseTo(24.0, 1);
    expect(beat(26, 3)).toBeCloseTo(55.636, 2);
  });
  it('演示时间轴：镜头按时间排、事件都在镜头和总长之内', () => {
    for (const tl of [timeline, vertical]) {
      const ats = tl.shots.map((s) => s.at);
      expect([...ats].sort((a, b) => a - b)).toEqual(ats);
      for (const s of tl.shots) for (const e of s.events) expect(s.at + e.t).toBeLessThanOrEqual(tl.duration);
    }
  });
});
