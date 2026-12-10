// 标题菜单"选择章节"：两章、段落列表、测试开关
import { describe, expect, it } from 'vitest';
import { CH2_START_SEGMENT, CHAPTERS, readSegmentToggle, segmentEntries, writeSegmentToggle, SEGMENT_TOGGLE_KEY } from '../story/chapter_select';
import { CH2_PRESETS } from '../story/ch2_segments';
import { SEGMENT_KEYS } from '../story/segments';

const mem = (init: Record<string, string> = {}) => { const d = { ...init }; return { getItem: (k: string) => d[k] ?? null, setItem: (k: string, v: string) => { d[k] = v; }, d }; };

describe('选择章节', () => {
  it('两章，标题和用户给的一致；第二章从第 1 段预设开始', () => {
    expect(CHAPTERS.map((c) => c.label)).toEqual(['第一章：没有主持人的周六', '第二章：不在名单上的玩家']);
    expect(CH2_PRESETS[CH2_START_SEGMENT]).toBeTruthy();
  });
  it('段落列表 = 第一章全部段落预设 + 第二章全部跳段预设，不重不漏', () => {
    const e = segmentEntries();
    expect(e.filter((x) => x.chapter === 1).map((x) => x.key)).toEqual(SEGMENT_KEYS.map((s) => s.key));
    expect(e.filter((x) => x.chapter === 2).map((x) => x.key)).toEqual(Object.keys(CH2_PRESETS));
  });
  it('"按段开始"开关默认开，关掉后记住；存储不可用时当开', () => {
    const s = mem();
    expect(readSegmentToggle(s)).toBe(true);
    writeSegmentToggle(false, s);
    expect(s.d[SEGMENT_TOGGLE_KEY]).toBe('0');
    expect(readSegmentToggle(s)).toBe(false);
    expect(readSegmentToggle(null)).toBe(true);
    expect(readSegmentToggle({ getItem: () => { throw new Error('blocked'); } })).toBe(true);
  });
});
