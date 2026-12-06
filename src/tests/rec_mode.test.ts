// 录制模式（宣传视频，docs/marketing/trailer_design.md §5.2）
import { describe, expect, it } from 'vitest';
import { REC_HIDDEN, recCss, recMode, recRequested, setRecMode } from '../ui/rec_mode';
import gameSrc from '../scenes/GameScene.ts?raw';
import mainSrc from '../main.ts?raw';

describe('录制模式', () => {
  it('只有网址带 ?rec 才开', () => {
    expect(recRequested('?rec')).toBe(true);
    expect(recRequested('?debug&rec&notouch')).toBe(true);
    expect(recRequested('')).toBe(false);
    expect(recRequested('?debug&record=1')).toBe(false);
  });

  it('没带 ?rec 时 setRecMode 不生效', () => {
    const g = globalThis as { document?: unknown };
    const had = 'document' in g;
    if (!had) g.document = { body: { classList: { toggle: () => {} } } };
    recMode.available = false;
    setRecMode(true);
    expect(recMode.on).toBe(false);
    recMode.available = true;
    setRecMode(true);
    expect(recMode.on).toBe(true);
    setRecMode(false);
    recMode.available = false;
    if (!had) delete g.document;
  });

  it('界面层都在隐藏名单里，弹窗不在', () => {
    const css = recCss();
    for (const sel of ['.hud-party', '.hud-top', '.hud-prompt', '.hud-toasts', '.hud-cluebadge', '.hud-minimap', '.mm-chip', '.hud-keyguide', '.touch-root']) {
      expect(REC_HIDDEN).toContain(sel);
      expect(css).toContain(`body.rec ${sel}`);
    }
    expect(css).not.toMatch(/\.(modal|closeup|dlg|dial|arcade)/);
  });

  it('画布上的"!"、光点、互动三角、指引箭头都看 recMode.on', () => {
    expect(gameSrc).toMatch(/inspectBang\(o: WObj\): boolean \{\n\s+if \(recMode\.on\) return false/);
    expect(gameSrc).toContain('!this.guideOn || recMode.on');
    expect(gameSrc).toContain('!this.aim && !recMode.on) for (const id of this.glowNear)');
    expect(gameSrc).toContain('!a.hidden && !recMode.on');
    expect(mainSrc).toContain('initRecMode()');
  });
});
