import { describe, expect, it } from 'vitest';
import { filmCurve } from '../systems/layer_curve';

describe('穿越过场曲线（底片曝光）', () => {
  it('开头和结尾是原画面，中点整屏盖住', () => {
    expect(filmCurve(0)).toMatchObject({ invert: 0, burn: 0, grain: 0 });
    expect(filmCurve(0.4999).burn).toBeGreaterThan(0.99);
    expect(filmCurve(0.5).burn).toBe(1);
    expect(filmCurve(1)).toMatchObject({ invert: 0, burn: 0, grain: 0 });
  });
  it('参数都在 0..1；换层那一刻整屏盖住', () => {
    for (let i = 0; i <= 200; i++) {
      const c = filmCurve(i / 200);
      for (const k of ['invert', 'grain', 'burn'] as const) { expect(c[k]).toBeGreaterThanOrEqual(0); expect(c[k]).toBeLessThanOrEqual(1); }
    }
    // 前半程反相、后半程不反相：突变只能发生在整屏盖住的时候
    for (let i = 0; i < 200; i++) {
      const a = filmCurve(i / 200), b = filmCurve((i + 1) / 200);
      if (Math.abs(a.invert - b.invert) > 0.1) expect(Math.min(a.burn, b.burn)).toBeGreaterThan(0.99);
    }
  });
});
