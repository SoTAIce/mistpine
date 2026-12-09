// 对白框头像：有说话人、没写 portrait 的台词按 characters.json / speakers 补上（用户试玩反馈 2026-12-05）
import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/assets/manifest.json';
import { DATA } from '../data';
import { portraitKey, portraitSmooth } from '../ui/portrait';

const m = manifestJson as unknown as { key: string }[] | { assets?: { key: string }[]; entries?: { key: string }[] };
const keys = new Set((Array.isArray(m) ? m : m.assets ?? m.entries ?? []).map((e) => e.key));
const has = (k: string) => keys.has(k);
/** 本来就没有头像图的说话人（旁白、电台、电话里的声音、测试 NPC） */
const DIALOGUE_SPEAKERS_WITHOUT_ART = ['narrator', 'system', 'radio_police', 'arcade_screen', 'phone_voice', 'phone_sheriff', 'npc_test_guide',
  // 第二章：对讲机里的合唱、电话里的两位父亲、只露面一次的琼的母亲（speakers 里 portrait: null，对白框不画头像）
  'radio_chorus', 'voice_theo_father', 'voice_okafor_father', 'npc_june_mother',
  // 确认对白的占位说话人，运行时换成最近的队员（ch2/emp.ts consentAsker），头像跟着换
  'asker'];

describe('对白头像', () => {
  it('以斯拉的调查变体台词（没写 portrait）用 portrait_ezra', () => {
    expect(portraitKey('char_ezra', undefined, has)).toBe('portrait_ezra');
    expect(portraitKey('char_ezra', null, has)).toBe('portrait_ezra');
  });
  it('NPC 也补：古斯、露丝、莉迪亚', () => {
    expect(portraitKey('npc_gus_albright', undefined, has)).toBe('portrait_gus');
    expect(portraitKey('npc_ruth_gray', undefined, has)).toBe('portrait_ruth');
    expect(portraitKey('npc_lydia_chen', undefined, has)).toBe('portrait_lydia');
  });
  it('节点写了存在的 portrait 优先；写了不存在的图退回说话人的', () => {
    expect(portraitKey('char_ezra', 'portrait_theo', has)).toBe('portrait_theo');
    expect(portraitKey('char_ezra', 'portrait_nope', has)).toBe('portrait_ezra');
    expect(portraitKey('narrator', undefined, has)).toBeNull();
  });
  it('所有对白、调查变体、自言自语里出现的说话人，除了本来就没有图的，都找得到头像', () => {
    const sps = new Set<string>();
    for (const d of Object.values(DATA.dialogues)) for (const n of Object.values(d.nodes)) if ((n as { speaker?: string }).speaker) sps.add((n as { speaker: string }).speaker);
    for (const v of Object.values(DATA.inspect_variants)) JSON.stringify(v).replace(/"(?:speaker|char)":\s*"([a-z_]+)"/g, (_, s) => { sps.add(s); return ''; });
    const missing = [...sps].filter((s) => !portraitKey(s, undefined, has) && !DIALOGUE_SPEAKERS_WITHOUT_ART.includes(s));
    expect(missing).toEqual([]);
  });
  it('新画风 128 帧平滑缩放，旧 48 帧最近邻；manifest 头像都是 128×128', () => {
    expect(portraitSmooth(128)).toBe(true);
    expect(portraitSmooth(48)).toBe(false);
    const list = (Array.isArray(m) ? m : m.assets ?? m.entries ?? []) as { key: string; frame_width?: number; frame_height?: number }[];
    const ps = list.filter((e) => e.key.startsWith('portrait_'));
    expect(ps.length).toBe(13);
    for (const e of ps) expect([e.key, e.frame_width, e.frame_height]).toEqual([e.key, 128, 128]);
  });
});
