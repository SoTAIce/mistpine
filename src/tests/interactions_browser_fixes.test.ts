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
