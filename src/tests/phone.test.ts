// GDD #64 D2 电话亭拨号、D8 来电、E11
import { describe, expect, it } from 'vitest';
import { DATA, validateData } from '../data';
import { boothCallActive, dialComplete, fmtNumber, parsePhoneBook, resolveCall } from '../game/phone';

const book = parsePhoneBook({
  5550142: { radio: 'r_photo' }, 5550188: { radio: 'r_crossed', once: true }, 911: { radio: 'r_911' },
  _fallback: ['r_unassigned', 'r_busy', 'r_fax'], _incoming: { requires_flag: 'f', radio: 'r_in' }, _note: 'x',
});

describe('拨号', () => {
  it('七位或 911 自动拨出；显示加横杠', () => {
    expect(dialComplete('555014')).toBe(false);
    expect(dialComplete('5550142')).toBe(true);
    expect(dialComplete('911')).toBe(true);
    expect(fmtNumber('5550142')).toBe('555-0142');
  });
  it('登记的号码接到对应录音；once 第二次起占线；未知号码轮流', () => {
    expect(resolveCall(book, '5550142', 5, 0).radio).toBe('r_photo');
    expect(resolveCall(book, '5550188', 0, 0).radio).toBe('r_crossed');
    expect(resolveCall(book, '5550188', 1, 0).radio).toBe('r_busy');
    expect([0, 1, 2, 3].map((i) => resolveCall(book, '5551234', 0, i).radio)).toEqual(['r_unassigned', 'r_busy', 'r_fax', 'r_unassigned']);
    expect(book.incoming?.radio).toBe('r_in');
    const arr = parsePhoneBook({ 5550100: { radio: ['t1', 't2', 't3'] } });
    expect([0, 1, 2, 3].map((c) => resolveCall(arr, '5550100', c, 0).radio)).toEqual(['t1', 't2', 't3', 't1']);
  });
  it('D8 来电：决定去北岭后、进松林前、没接过', () => {
    const on = (fs: string[]) => boothCallActive((f) => fs.includes(f));
    expect(on([])).toBe(false);
    expect(on(['flag_deduced_tower'])).toBe(true);
    expect(on(['flag_deduced_tower', 'flag_forest_arrived'])).toBe(false);
    expect(on(['flag_deduced_tower', 'flag_booth_call_done'])).toBe(false);
  });
  it('正式数据：号码都是数字、录音都在、通过校验；E11 的 555-0404 在', () => {
    expect(Object.keys(DATA.phone.numbers).every((k) => /^\d+$/.test(k))).toBe(true);
    expect(DATA.phone.numbers['5550404']).toBeTruthy();
    expect(validateData().filter((w) => w.includes('电话'))).toEqual([]);
  });
});
