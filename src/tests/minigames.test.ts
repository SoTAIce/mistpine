// GDD #64：D5 / D6 / D7 / E12 / E13 的纯逻辑
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { classifyKnock, inspectAction, rollDice } from '../game/minigames';

describe('D7 敲暗号', () => {
  it('单按 / 1.5 s 内三下 / 两下停一拍两下', () => {
    expect(classifyKnock([0])).toBe('single');
    expect(classifyKnock([0, 0.3, 0.6])).toBe('three');
    expect(classifyKnock([0, 0.8, 1.5])).toBe('three');
    expect(classifyKnock([0, 0.9, 1.8])).toBe('none');
    expect(classifyKnock([0, 0.25, 1.0, 1.25])).toBe('two_two');
    expect(classifyKnock([0, 0.25, 0.4, 0.65])).toBe('none'); // 中间没停
    expect(classifyKnock([0, 0.25, 2.0, 2.25])).toBe('none'); // 停太久
    expect(classifyKnock([0, 0.3])).toBe('none');
  });
});

describe('D6 掷骰', () => {
  it('单次 20 / 1 给台词；连续三次给彩蛋并重新计数', () => {
    let st = { n20: 0, n1: 0 };
    let r = rollDice(st, 20); expect(r.ev).toBe('nat20'); st = r.st;
    r = rollDice(st, 20); expect(r.ev).toBe('nat20'); st = r.st;
    r = rollDice(st, 20); expect(r.ev).toBe('triple20'); expect(r.st).toEqual({ n20: 0, n1: 0 });
    expect(rollDice({ n20: 2, n1: 0 }, 7)).toEqual({ st: { n20: 0, n1: 0 }, ev: null });
    expect(rollDice({ n20: 0, n1: 2 }, 1).ev).toBe('triple1');
    expect(rollDice({ n20: 0, n1: 0 }, 1).ev).toBe('nat1');
  });
  it('彩蛋对白都有（剧情版 seg_extras.json），暗号对白给代币', () => {
    for (const id of ['dlg_extra_dice_nat20', 'dlg_extra_dice_nat1', 'dlg_extra_dice_three20', 'dlg_extra_dice_three1', 'dlg_extra_knock_early', 'dlg_extra_knock_late', 'dlg_extra_knock_secret']) expect(DATA.dialogues[id], id).toBeTruthy();
    expect(DATA.items.item_arcade_token).toBeTruthy();
    expect(Object.values(DATA.dialogues.dlg_extra_knock_secret.nodes).some((n) => n.give?.includes('item_arcade_token'))).toBe(true);
  });
});

describe('D5 长按 / 翻页 / 开合', () => {
  it('只认 hold / flip / open', () => {
    expect(inspectAction({ action: 'hold' })).toBe('hold');
    expect(inspectAction({ action: 'flip' })).toBe('flip');
    expect(inspectAction({ action: 'nope' })).toBeNull();
    expect(inspectAction({})).toBeNull();
  });
});
