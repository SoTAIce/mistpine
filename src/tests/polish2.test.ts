// 程序小遗留 + 按键换绑（2026-12-04，claude/code-polish-2）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { REBINDABLE, RESERVED, actionKeys, assignKey, clearKey, diffBinds, keyLabel, mergeBinds, nameForKeyCode, unbound } from '../core/keybinds';
import { DIAL_LABELS, dialMove } from '../ui/dial';
import { boardCells } from '../ui/arcade';

const defaults = DATA.bindings.keyboard;
const valid = (n: string) => /^[A-Z_0-9]+$/.test(n);

describe('拨号盘手柄选键', () => {
  it('第一下落在 5，四向移动，边上回绕', () => {
    expect(DIAL_LABELS[dialMove(-1, 'up')]).toBe('5');
    expect(DIAL_LABELS[dialMove(4, 'up')]).toBe('2');
    expect(DIAL_LABELS[dialMove(1, 'up')]).toBe('0'); // 2 往上回到最下一行
    expect(DIAL_LABELS[dialMove(10, 'down')]).toBe('2');
    expect(DIAL_LABELS[dialMove(0, 'left')]).toBe('3');
    expect(DIAL_LABELS[dialMove(11, 'right')]).toBe('*');
  });
});

describe('街机榜单分列', () => {
  it('名次、缩写、分数、留言记号各一列，睡着了和留言记号在对应列', () => {
    const c = boardCells([{ name: 'EZR', score: 9999, who: 'ezra' }, { name: 'ZZZ', score: 0, who: 'zzz' }, { name: 'AB', score: 12 }], true);
    expect(c[0]).toEqual({ rank: '1', name: 'EZR', score: '9999', mark: '✎' });
    expect(c[1].score).toBe('睡着了');
    expect(c[2]).toEqual({ rank: '3', name: 'AB', score: '12', mark: '' });
    expect(boardCells([{ name: 'EZR', score: 1, who: 'ezra' }], false)[0].mark).toBe('');
  });
});

describe('按键换绑', () => {
  it('默认绑定：每个可换绑动作都有键，没有重复键、没有保留键；放大默认 Z / 手柄 X', () => {
    for (const [a] of REBINDABLE) expect(defaults[a]?.length, a).toBeGreaterThan(0);
    const all = Object.values(defaults).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((k) => RESERVED.has(k) && k !== 'ESC')).toEqual([]);
    expect(defaults.zoom).toEqual(['Z']);
    expect(DATA.bindings.gamepad.zoom).toBe('X');
  });
  it('冲突时对调：把互动改成 F，手电拿到 E', () => {
    const r = assignKey(defaults, 'interact', 0, 'F');
    expect(r.ok).toBe(true);
    expect(r.conflict).toBe('flashlight');
    expect(r.binds.interact).toEqual(['F', 'SPACE']);
    expect(r.binds.flashlight).toEqual(['E']);
    expect(r.msg).toContain('对调');
    expect(defaults.interact).toEqual(['E', 'SPACE']); // 不改原表
  });
  it('空槽位拿别人的键：对方少一个键，只剩零个时提示并标红', () => {
    const r = assignKey(defaults, 'run', 1, 'Q');
    expect(r.binds.run).toEqual(['SHIFT', 'Q']);
    expect(r.binds.camera).toEqual([]);
    expect(r.msg).toContain('没有键');
    expect(unbound(r.binds)).toEqual(['camera']);
  });
  it('保留键和 Esc 槽位不能改；同一动作两槽对调', () => {
    expect(assignKey(defaults, 'interact', 0, 'ESC').ok).toBe(false);
    expect(assignKey(defaults, 'interact', 0, 'F1').ok).toBe(false);
    expect(assignKey(defaults, 'cancel', 0, 'K').ok).toBe(false);
    expect(assignKey(defaults, 'cancel', 1, 'K').binds.cancel).toEqual(['ESC', 'K']);
    expect(assignKey(defaults, 'interact', 0, 'SPACE').binds.interact).toEqual(['SPACE', 'E']);
  });
  it('清键至少留一个；Esc 不能清', () => {
    expect(clearKey(defaults, 'interact', 1).interact).toEqual(['E']);
    expect(clearKey({ ...defaults, interact: ['E'] }, 'interact', 0).interact).toEqual(['E']);
    expect(clearKey(defaults, 'cancel', 0).cancel).toEqual(['ESC', 'BACKSPACE']);
  });
  it('存档只存改动；读回时丢掉未知动作 / 键名 / 保留键，cancel 始终带 Esc', () => {
    const cur = assignKey(defaults, 'interact', 0, 'K').binds;
    const d = diffBinds(defaults, cur);
    expect(d).toEqual({ interact: ['K', 'SPACE'] });
    const back = mergeBinds(defaults, JSON.parse(JSON.stringify(d)), valid);
    expect(back).toEqual(cur);
    const dirty = mergeBinds(defaults, { interact: ['k?', 'CTRL', 'J'], debug: ['Q'], cancel: ['H'] }, valid);
    expect(dirty.interact).toEqual(['J']);
    expect(dirty.debug).toBeUndefined();
    expect(dirty.cancel).toEqual(['ESC', 'H']);
    expect(mergeBinds(defaults, 'garbage', valid)).toEqual(defaults);
  });
  it('键名显示和 keyCode 反查', () => {
    expect(keyLabel('SPACE')).toBe('空格');
    expect(keyLabel('ONE')).toBe('1');
    expect(keyLabel('NUMPAD_ONE')).toBe('小键盘1');
    expect(keyLabel('F5')).toBe('F5');
    expect(actionKeys(defaults, 'interact')).toBe('E / 空格');
    expect(nameForKeyCode({ A: 65, SPACE: 32 }, 32)).toBe('SPACE');
    expect(nameForKeyCode({ A: 65 }, 1)).toBeNull();
  });
});
