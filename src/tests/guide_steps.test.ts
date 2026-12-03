import { describe, expect, it } from 'vitest';
import { activeObjective } from '../game/guide_runtime';
import { WRONG_LINK_QUIPS, IDLE_QUIPS, pick, quipSpeaker, wrongLinkQuip } from '../story/quips';
import { DATA } from '../data';

describe('目标文字和箭头同源、分步指引（GDD #61）', () => {
  it('序章按步骤：放大机 → 显影盘 → 门', () => {
    const done = new Set<string>();
    const cur = () => activeObjective(['obj_prologue'], (k) => done.has(k))!;
    expect(cur().target?.object).toBe('inspect_darkroom_enlarger');
    done.add('ev_prologue_enlarger');
    expect(cur().target?.object).toBe('inspect_darkroom_trays');
    expect(cur().text).toContain('显影盘');
    done.add('ev_prologue_trays');
    expect(cur().target?.object).toBe('door_school_darkroom');
    expect(cur().text).toContain('出门');
  });
  it('两个目标同时进行时，文字和箭头都取先加入的那个', () => {
    const a = activeObjective(['obj_photo_ezra_room', 'obj_enter_school'], () => false)!;
    expect(a.obj).toBe('obj_photo_ezra_room');
    expect(a.target?.object).toBe(DATA.objectives.obj_photo_ezra_room.target!.object);
  });
  it('俏皮台词池不为空，没有原著名字', () => {
    expect(pick(WRONG_LINK_QUIPS, () => 0)).toBe(WRONG_LINK_QUIPS[0]);
    const all = [...WRONG_LINK_QUIPS, ...Object.values(IDLE_QUIPS).flat()].join('');
    for (const bad of ['霍金斯', '颠倒', 'Hawkins', 'Upside', '十一', '魔神']) expect(all).not.toContain(bad);
  });
  it('连错线的吐槽不由当前操作的角色说；优先在场队友，过滤空了退回全部', () => {
    const seq = (n: number) => Array.from({ length: n }, (_, i) => (i + 0.5) / n);
    for (const r of seq(40)) {
      const l = wrongLinkQuip('琼', ['西奥', '菲利克斯'], () => r);
      expect(quipSpeaker(l)).not.toBe('琼');
      expect(['西奥', '菲利克斯']).toContain(quipSpeaker(l));
      expect(quipSpeaker(wrongLinkQuip('西奥', ['菲利克斯'], () => r))).toBe('菲利克斯');
      expect(quipSpeaker(wrongLinkQuip('西奥', [], () => r))).not.toBe('西奥');
    }
    expect(wrongLinkQuip('琼', ['西奥'], () => 0, ['琼：只有我。'])).toBe('琼：只有我。');
  });
  it('发呆台词按角色分组，名字前缀和角色一致', () => {
    const names: Record<string, string> = { char_theo: '西奥', char_june: '琼', char_felix: '菲利克斯' };
    for (const [id, lines] of Object.entries(IDLE_QUIPS)) for (const l of lines) expect(quipSpeaker(l), l).toBe(names[id]);
  });
  it('学校出门的奥蒂斯台词都在', () => {
    for (const id of ['dlg_ch1_otis_taunt_sneak', 'dlg_ch1_otis_taunt_let_in', 'dlg_ch1_otis_spotted_2', 'dlg_ch1_otis_spotted_3']) expect(DATA.dialogues[id]).toBeTruthy();
  });
});
