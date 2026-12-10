// 手机页面缩放保护：双击判定、放大判定、画布适配比例
import { describe, expect, it } from 'vitest';
import { fitScale, isDoubleTap, viewportZoomed } from '../ui/no_zoom';
import { CANVAS_H, CANVAS_W } from '../core/units';

describe('手机页面缩放保护', () => {
  it('双击：间隔 < 350 ms 且相距 < 40 px；第一下、慢点、远点都不算', () => {
    expect(isDoubleTap(null, { t: 0, x: 0, y: 0 })).toBe(false);
    expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 200, x: 110, y: 105 })).toBe(true);
    expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 400, x: 100, y: 100 })).toBe(false);
    expect(isDoubleTap({ t: 0, x: 100, y: 100 }, { t: 100, x: 200, y: 100 })).toBe(false);
  });
  it('页面放大判定：scale > 1.01；没有 visualViewport 当没放大', () => {
    expect(viewportZoomed(1)).toBe(false);
    expect(viewportZoomed(1.005)).toBe(false);
    expect(viewportZoomed(1.5)).toBe(true);
    expect(viewportZoomed(undefined)).toBe(false);
  });
  it('画布适配：横屏按高、竖屏按宽，拍照前后同一窗口算出同一个比例', () => {
    const land = fitScale(812, 375, CANVAS_W, CANVAS_H), port = fitScale(375, 812, CANVAS_W, CANVAS_H);
    expect(land).toBeCloseTo(375 / CANVAS_H);
    expect(port).toBeCloseTo(375 / CANVAS_W);
    expect(fitScale(812, 375, CANVAS_W, CANVAS_H)).toBe(land);
  });
});
