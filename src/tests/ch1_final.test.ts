// GDD §11 #63：调查变体、第一章结尾回顾
import { describe, expect, it } from 'vitest';
import { DATA, validateData } from '../data';
import { inspectCountVar, inspectVariantSpeaker, pickInspectText } from '../story/inspect_variants';
import { recapHold, recapSteps, RECAP_HOLD_MIN } from '../ui/recap';
import artList from '../../docs/story/closeup_art_list.md?raw';

// 只取文件名，不加载
const closeupFiles = new Set(Object.keys(import.meta.glob('../../public/assets/closeups/*.png')).map((k) => k.split('/').pop()!.replace(/\.png$/, '')));

describe('调查变体', () => {
  const v = { by_char: { char_june: '琼的吐槽' }, repeat: ['第二次', '第三次及以后'] };
  it('第 1 次总是原文，by_char 也不生效', () => {
    expect(pickInspectText('原文', v, 0, 'char_june')).toBe('原文');
    expect(pickInspectText('原文', v, 0, 'char_theo')).toBe('原文');
  });
  it('第 2 次起：by_char > repeat > 原文；repeat 用完停在最后一条', () => {
    expect(pickInspectText('原文', v, 1, 'char_june')).toBe('琼的吐槽');
    expect(pickInspectText('原文', v, 5, 'char_june')).toBe('琼的吐槽');
    expect(pickInspectText('原文', v, 1, 'char_theo')).toBe('第二次');
    expect(pickInspectText('原文', v, 2, 'char_theo')).toBe('第三次及以后');
    expect(pickInspectText('原文', v, 9, 'char_theo')).toBe('第三次及以后');
    expect(pickInspectText('原文', { by_char: { char_june: 'x' } }, 3, 'char_felix')).toBe('原文');
    expect(pickInspectText('原文', undefined, 3, 'char_felix')).toBe('原文');
  });
  it('专属台词由该角色说，其他情况是旁白', () => {
    expect(inspectVariantSpeaker(v, 1, 'char_june')).toBe('char_june');
    expect(inspectVariantSpeaker(v, 0, 'char_june')).toBeNull();
    expect(inspectVariantSpeaker(v, 1, 'char_theo')).toBeNull();
  });
  it('次数存在 vars 里（随存档保存），键名固定', () => {
    expect(inspectCountVar('inspect_backroom_arcade')).toBe('insp_inspect_backroom_arcade');
  });
  it('数据通过校验：ID 是地图上的 inspect，角色合法', () => {
    expect(Object.keys(DATA.inspect_variants).length).toBeGreaterThan(0);
    expect(validateData().filter((w) => w.includes('调查变体'))).toEqual([]);
  });
  it('校验能抓出不存在的物件和角色', () => {
    const bad = { ...DATA, inspect_variants: { inspect_nowhere: { repeat: ['a'] }, inspect_backroom_arcade: { by_char: { char_nobody: 'x' } } } };
    const w = validateData(bad as typeof DATA).filter((x) => x.includes('调查变体'));
    expect(w.some((x) => x.includes('inspect_nowhere'))).toBe(true);
    expect(w.some((x) => x.includes('char_nobody'))).toBe(true);
  });
});

describe('第一章结尾回顾', () => {
  const def = {
    title: '标题',
    slides: [
      { image: 'cg_a', text: '一' },
      { image: null, text: '二', requires_flag: 'flag_x' },
      { image: 'cu_b', text: '三', requires_flag: 'flag_y' },
    ],
    outro: '尾',
  };
  it('按 requires_flag 过滤，前接标题、后接结尾', () => {
    const st = recapSteps(def, (f) => f === 'flag_y');
    expect(st.map((s) => s.text)).toEqual(['标题', '一', '三', '尾']);
    expect(st.map((s) => s.kind)).toEqual(['title', 'slide', 'slide', 'outro']);
    expect(st[1].image).toBe('cg_a');
  });
  it('一张幻灯片都不剩 / 没有数据 → 不播', () => {
    expect(recapSteps({ title: 't', slides: [{ text: 'a', requires_flag: 'f' }] }, () => false)).toEqual([]);
    expect(recapSteps(undefined, () => true)).toEqual([]);
  });
  it('停留时间随字数加长，有下限', () => {
    expect(recapHold('短')).toBe(RECAP_HOLD_MIN);
    expect(recapHold('字'.repeat(60))).toBeGreaterThan(RECAP_HOLD_MIN);
  });
  it('ch1 数据存在、通过校验，引用的图要么有文件、要么在出图清单里待画（缺图时只显示文字）', () => {
    const r = DATA.recap.ch1;
    expect(r?.slides.length).toBeGreaterThan(0);
    expect(validateData().filter((w) => w.includes('回顾'))).toEqual([]);
    for (const s of r.slides) if (s.image) expect(closeupFiles.has(s.image) || (artList as string).includes(s.image), `${s.image} 既没有文件也不在 closeup_art_list.md`).toBe(true);
  });
});
