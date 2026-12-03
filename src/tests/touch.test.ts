import { describe, expect, it } from 'vitest';
import { RUN_AT, stickVector, touchWanted } from '../ui/touch';
import { touchKeyText, touchPrompt } from '../ui/hud';

describe('触屏操作（GDD #57）', () => {
  it('摇杆：死区以内不动，超出半径封顶为 1', () => {
    expect(stickVector(5, 0, 50).m).toBe(0);
    const v = stickVector(0, -200, 50);
    expect(v.m).toBe(1);
    expect(v.y).toBeCloseTo(-1);
    expect(v.m >= RUN_AT).toBe(true);
    const half = stickVector(25, 0, 50);
    expect(half.x).toBeCloseTo(0.5);
    expect(half.m < RUN_AT).toBe(true);
  });
  it('网址参数强制开关', () => {
    expect(touchWanted('?touch', false)).toBe(true);
    expect(touchWanted('?notouch', true)).toBe(false);
    expect(touchWanted('', true)).toBe(true);
    expect(touchWanted('', false)).toBe(false);
  });
  it('提示里的键名换成按钮名', () => {
    expect(touchPrompt('<b>E</b> 调查')).toBe('<b>互动</b> 调查');
    expect(touchPrompt('取景中　<b>E</b> 拍照　<b>Esc</b> 放下')).toBe('取景中　<b>互动</b> 拍照　<b>返回</b> 放下');
    expect(touchPrompt('<b>F</b> 手电')).toBe('<b>F</b> 手电');
  });
  it('提示里的 [键] 和"按 X"换成按钮名（GDD #61）', () => {
    expect(touchKeyText('按 [Tab] 切到琼，再对后门按 [E]。')).toBe('按 [点头像切人] 切到琼，再对后门按 [互动]。');
    expect(touchKeyText('按住 X，能窥视另一边。按 Q 举起相机')).toBe('按住「窥视」，能窥视另一边。按「相机」举起相机');
    expect(touchKeyText('TV 和 [Zz] 不动')).toBe('TV 和 [Zz] 不动');
    expect(touchKeyText('[W][A][S][D] 移动，按 [E] 调查')).toBe('[摇杆] 移动，按 [互动] 调查');
    expect(touchKeyText('按住 [Shift] 跑步')).toBe('按住 [摇杆推到底] 跑步');
  });
});
