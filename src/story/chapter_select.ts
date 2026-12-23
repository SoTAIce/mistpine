// 标题菜单"选择章节"（用户要分章节测试）：两章开头 + "按段开始（测试用）"的段落列表。
// 段落直接复用调试面板的预设（第一章 segments.ts、第二章 ch2_segments.ts）。纯数据 + 开关读写，界面在 GameScene.openChapterSelect。
import { SEGMENT_KEYS } from './segments';
import { CH2_PRESETS } from './ch2_segments';
import { CH3_PRESETS } from './ch3_segments';

export interface ChapterEntry { kind: 'chapter' | 'segment'; chapter: 1 | 2 | 3; key: string; label: string }

export const CHAPTERS: ChapterEntry[] = [
  { kind: 'chapter', chapter: 1, key: 'ch1', label: '第一章：没有主持人的周六' },
  { kind: 'chapter', chapter: 2, key: 'ch2', label: '第二章：不在名单上的玩家' },
  { kind: 'chapter', chapter: 3, key: 'ch3', label: '第三章：点名（第二批：到池厅分队）' },
];
/** 章节说明（菜单右侧小字） */
export const CHAPTER_DESC: Record<1 | 2 | 3, string> = {
  1: '从序章开始。',
  2: '从第 1 段（后屋）开始；接着选第一章的结局（相信大人 / 保守秘密）。',
  3: '从序章开始；接着选第一章的结局（相信大人 / 保守秘密）。目前做到第 7 段：池厅分队。',
};
export const CH3_START_SEGMENT = 'ch3_prologue';

/** 第二章"从头开始"用的段落（序章还没有导演串联，从第 1 段后屋开始；ch2_init 按无存档规则补默认、路线默认 A） */
export const CH2_START_SEGMENT = 'ch2_seg1';

/** 段落列表：第一章（序章 + 各段预设）、第二章（调试跳段预设） */
export function segmentEntries(): ChapterEntry[] {
  return [
    ...SEGMENT_KEYS.map((s) => ({ kind: 'segment' as const, chapter: 1 as const, key: s.key, label: s.label })),
    ...Object.entries(CH2_PRESETS).map(([key, p]) => ({ kind: 'segment' as const, chapter: 2 as const, key, label: p.label })),
    ...Object.entries(CH3_PRESETS).map(([key, p]) => ({ kind: 'segment' as const, chapter: 3 as const, key, label: p.label })),
  ];
}

/** "按段开始（测试用）"开关，默认显示；记在 localStorage（读不到就当开） */
export const SEGMENT_TOGGLE_KEY = 'mistpine_chapter_segments';
export function readSegmentToggle(storage: Pick<Storage, 'getItem'> | null = safeStorage()): boolean {
  try { return storage?.getItem(SEGMENT_TOGGLE_KEY) !== '0'; } catch { return true; }
}
export function writeSegmentToggle(on: boolean, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try { storage?.setItem(SEGMENT_TOGGLE_KEY, on ? '1' : '0'); } catch { /* 无痕模式等：只在本次生效 */ }
}
function safeStorage(): Storage | null { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }
