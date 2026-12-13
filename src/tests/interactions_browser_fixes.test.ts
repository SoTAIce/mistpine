// 2026-12-04 云端浏览器实测第一批互动时修的问题（GDD #64）
import { describe, expect, it } from 'vitest';
import { inspectMarks } from '../game/inspect_hint';
import { radioDeferred } from '../game/phone';
import { DIAL_DISPLAY, DIAL_KEYS, PAD, dialKey } from '../ui/dial';

describe('有状态图的调查点也能画"!"（D8 来电电话亭）', () => {
  it('响铃：状态图 + 上方另画"!"', () => {
    expect(inspectMarks(true, true, true)).toEqual({ sprite: true, bang: true });
  });
  it('不响 / 极简：只显示状态图', () => {
    expect(inspectMarks(true, true, false)).toEqual({ sprite: true, bang: false });
  });
  it('没状态图：物件本身就是"!"，不另画', () => {
    expect(inspectMarks(true, false, true)).toEqual({ sprite: true, bang: false });
    expect(inspectMarks(true, false, false)).toEqual({ sprite: false, bang: false });
  });
  it('不在当前视图 / 未揭示：什么都不画', () => {
    expect(inspectMarks(false, true, true)).toEqual({ sprite: false, bang: false });
  });
});

describe('拨号盘', () => {
  it('Esc 有号码时、回铃中都能挂断', () => {
    expect(dialKey('Escape', false)).toBe('hangup');
    expect(dialKey('Escape', true)).toBe('hangup');
  });
  it('数字 / 退格；回铃中不再收数字', () => {
    expect(dialKey('5', false)).toBe('digit');
    expect(dialKey('#', false)).toBe('digit');
    expect(dialKey('Backspace', false)).toBe('back');
    expect(dialKey('5', true)).toBe(null);
    expect(dialKey('a', false)).toBe(null);
  });
  it('号码显示在面板右上角的显示窗里：不出面板、在所有按键上方、不压左边的投币口（x < 437）', () => {
    const [x, y, w, h] = DIAL_DISPLAY;
    expect(x >= 0 && y >= 0 && x + w <= PAD.w && y + h <= PAD.h).toBe(true);
    expect(Math.min(...DIAL_KEYS.map((k) => k[1]))).toBeGreaterThan(y + h);
    expect(x).toBeGreaterThanOrEqual(437);
  });
});

describe('电话录音不受对讲机静音影响', () => {
  it('静音时：对讲机消息排队，电话录音和回声照播', () => {
    expect(radioDeferred(true, 'normal', false)).toBe(true);
    expect(radioDeferred(true, 'normal', true)).toBe(false);
    expect(radioDeferred(true, 'echo', false)).toBe(false);
    expect(radioDeferred(false, 'normal', false)).toBe(false);
  });
});

// 特写叠字左对齐（.cu-overlay text-align: left）是 CSS，vitest 不加载样式，靠浏览器截图核对

describe('特写放大查看（用户裁决 2026-12-04）', () => {
  it('按原比例铺到接近全屏：宽受限 / 高受限都不出区域', async () => {
    const { zoomSize } = await import('../ui/closeup');
    const a = zoomSize(844, 390, 1.5); // iPhone 13 横屏，3:2 特写：高受限
    expect(a.h).toBeLessThanOrEqual(390 * 0.92 + 0.01);
    expect(a.w / a.h).toBeCloseTo(1.5);
    expect(a.w).toBeGreaterThan(500);
    const b = zoomSize(400, 1000, 1.5); // 竖屏：宽受限
    expect(b.w).toBeCloseTo(400 * 0.92);
    expect(b.h).toBeLessThanOrEqual(1000);
  });
});

describe('敲暗号：门关着，或门开着敲门框（A-16）', () => {
  it('骑车 / 太远不算敲门；门开着时手边有别的对象也不算', async () => {
    const { canKnock } = await import('../game/minigames');
    expect(canKnock(false, false, 10)).toBe(true);
    expect(canKnock(true, false, 10)).toBe(true); // A-16：门开着敲门框也算
    expect(canKnock(true, false, 10, 22, true)).toBe(false); // 门开着、手边是别的对象：照常互动
    expect(canKnock(false, false, 10, 22, true)).toBe(true);
    expect(canKnock(false, true, 10)).toBe(false);
    expect(canKnock(false, false, 30)).toBe(false);
  });
});

describe('有叠字的特写：放大时对准叠字', () => {
  it('格雷家号码清单（叠字约占图宽 14%）在手机横屏上放大到叠字块约占可视区 60%，图不露边', async () => {
    const { zoomFocus, zoomSize } = await import('../ui/closeup');
    const VW = 693, VH = 366; // iPhone 13 横屏里的 UI 区
    const base = zoomSize(VW, VH, 1.5, 0.02);
    const ov: [number, number, number, number] = [0.664, 0.255, 0.14, 0.18];
    const f = zoomFocus(VW, VH, base, ov);
    expect(f.w / base.w).toBeGreaterThan(2.5); // 明显放大
    expect(f.w / base.w).toBeLessThanOrEqual(4);
    expect(f.x).toBeLessThanOrEqual(0); expect(f.x + f.w).toBeGreaterThanOrEqual(VW);
    expect(f.y).toBeLessThanOrEqual(0); expect(f.y + f.h).toBeGreaterThanOrEqual(VH);
    // 叠字块在可视区内
    const ox = f.x + ov[0] * f.w, oy = f.y + ov[1] * f.h;
    expect(ox).toBeGreaterThanOrEqual(0); expect(ox + ov[2] * f.w).toBeLessThanOrEqual(VW);
    expect(oy).toBeGreaterThanOrEqual(0); expect(oy + ov[3] * f.h).toBeLessThanOrEqual(VH);
  });
  it('叠字已经够大时不缩小（至少 1 倍，居中）', async () => {
    const { zoomFocus } = await import('../ui/closeup');
    const f = zoomFocus(800, 600, { w: 600, h: 400 }, [0, 0, 1, 1]);
    expect(f.w).toBe(600); expect(f.x).toBe(100); expect(f.y).toBe(100);
  });
});

describe('暗面布景：现实层电话亭在暗面也画出 _dark 图', () => {
  it('只在物件不属于当前视图、视图是暗面、且有 _dark 图时', async () => {
    const { darkScenery } = await import('../game/inspect_hint');
    expect(darkScenery(false, 'layer_dark', true)).toBe(true);
    expect(darkScenery(false, 'layer_dark', false)).toBe(false); // 没有暗面图的现实物件照旧不画
    expect(darkScenery(true, 'layer_dark', true)).toBe(false); // 本来就在暗面：走正常逻辑
    expect(darkScenery(false, 'layer_real', true)).toBe(false);
  });
});

describe('来电响铃时暗面电话亭静音、不晃（用户裁决）', () => {
  it('暗面布景一律 idle；现实层照常跟状态', async () => {
    const { inspectStateName } = await import('../game/inspect_hint');
    expect(inspectStateName('ring_a', true)).toBe('idle');
    expect(inspectStateName('ring_a', false)).toBe('ring_a');
    expect(inspectStateName(undefined, false)).toBe('idle');
  });
  it('铃声只在现实层 200 内', async () => {
    const { boothRingAudible } = await import('../game/phone');
    expect(boothRingAudible('layer_real', 50)).toBe(true);
    expect(boothRingAudible('layer_dark', 50)).toBe(false);
    expect(boothRingAudible('layer_real', 250)).toBe(false);
  });
});
