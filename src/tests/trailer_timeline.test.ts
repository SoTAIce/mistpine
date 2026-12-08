// 正式时间轴（宣传会话写的 timeline_main / timeline_vertical）的基本检查
import { describe, expect, it } from 'vitest';
import { timeline } from '../dev/trailer/timeline_main';
import { vertical } from '../dev/trailer/timeline_vertical';

describe('正式时间轴', () => {
  for (const tl of [timeline, vertical]) {
    it(`${tl.id}：镜头按时间排、首镜从 0 开始、事件不超出总长`, () => {
      const ats = tl.shots.map((s) => s.at);
      expect(ats[0]).toBe(0);
      expect([...ats].sort((a, b) => a - b)).toEqual(ats);
      for (const s of tl.shots) for (const e of s.events) expect(s.at + e.t).toBeLessThanOrEqual(tl.duration + 1e-6);
    });
    it(`${tl.id}：每个镜头的事件不越过下一个镜头`, () => {
      tl.shots.forEach((s, i) => {
        const next = tl.shots[i + 1]?.at ?? tl.duration;
        for (const e of s.events) expect(s.at + e.t).toBeLessThanOrEqual(next + 1e-6);
      });
    });
  }
});
