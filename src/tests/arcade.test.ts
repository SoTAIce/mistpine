// GDD #64 D1 街机《火箭回收》：推进、计分、榜单（E2）、秘籍（E1）、最快纪录（E4）、纪念章（E3）
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { ARC, BASE_BOARD, EZRA_TOP, badgesFor, boardRows, cleanInitials, isCheat, makesBoard, multiplier, newGame, stepGame } from '../game/arcade';

describe('一局', () => {
  it('同一道接到零件加分、连击倍数；撞陨石掉命断连击', () => {
    const s = newGame();
    s.objs = [{ lane: 1, y: ARC.rocketY - 1, kind: 'part' }];
    stepGame(s, 0.01, 0, () => 0.99);
    expect(s.score).toBe(10); expect(s.combo).toBe(1); expect(s.ev).toContain('catch');
    s.objs = [{ lane: 1, y: ARC.rocketY, kind: 'meteor' }];
    stepGame(s, 0.01, 0, () => 0.99);
    expect(s.lives).toBe(2); expect(s.combo).toBe(0);
    expect(multiplier(0)).toBe(1); expect(multiplier(5)).toBe(2); expect(multiplier(99)).toBe(ARC.comboMax);
  });
  it('换道不出界；不同道不碰撞', () => {
    const s = newGame();
    stepGame(s, 0.01, -1); stepGame(s, 0.01, -1);
    expect(s.lane).toBe(0);
    s.objs = [{ lane: 2, y: ARC.rocketY, kind: 'meteor' }];
    stepGame(s, 0.01, 0, () => 0.99);
    expect(s.lives).toBe(ARC.lives);
  });
  it('60 秒或三条命掉光结束；接满 20 个记下用时', () => {
    const s = newGame();
    for (let i = 0; i < 20; i++) { s.objs = [{ lane: s.lane, y: ARC.rocketY, kind: 'part' }]; stepGame(s, 0.05, 0, () => 0.99); }
    expect(s.caught).toBe(20); expect(s.clearT).toBeCloseTo(1);
    let n = 0; while (!s.over && n++ < 10000) stepGame(s, 0.1, 0, () => 0.99);
    expect(s.over).toBe(true); expect(s.t).toBeGreaterThanOrEqual(ARC.duration - 0.2);
  });
});

describe('榜单', () => {
  it('第 1 名以斯拉 2400、2–9 名全是 F.R.、第 10 名永远是 ZZZ', () => {
    const r = boardRows([]);
    expect(r).toHaveLength(10);
    expect(r[0]).toMatchObject({ who: 'ezra', score: EZRA_TOP });
    expect(r.slice(1, 9).every((x) => x.name === 'F.R')).toBe(true);
    expect(r[9].name).toBe('ZZZ');
  });
  it('玩家进榜挤掉最后一个 F.R.，ZZZ 还在；超过以斯拉排第一', () => {
    expect(makesBoard([], 700)).toBe(false);
    expect(makesBoard([], 900)).toBe(true);
    const r = boardRows([{ name: 'ABC', score: 900 }]);
    expect(r[8]).toMatchObject({ name: 'ABC', who: 'player' });
    expect(r[9].name).toBe('ZZZ');
    expect(boardRows([{ name: 'TOP', score: 2500 }])[0].name).toBe('TOP');
    expect(BASE_BOARD).toHaveLength(9);
  });
  it('缩写只留三个字母数字；E Z R 是秘籍', () => {
    expect(cleanInitials('ab')).toBe('ABA');
    expect(cleanInitials('o.w.o!')).toBe('OWO');
    expect(isCheat('ezr')).toBe(true);
    expect(isCheat('EZA')).toBe(false);
  });
});

describe('纪念章', () => {
  it('吃灰（连续三局零分）、满载（20 个）、空手（0 个）；拿过的不再给', () => {
    expect(badgesFor({ score: 0, caught: 0 }, 3, new Set())).toEqual(['dust', 'empty']);
    expect(badgesFor({ score: 500, caught: 20 }, 0, new Set())).toEqual(['full']);
    expect(badgesFor({ score: 0, caught: 0 }, 1, new Set(['empty']))).toEqual([]);
  });
  it('街机相关对白都在', () => {
    for (const id of ['dlg_extra_arcade_boot', 'dlg_extra_arcade_top', 'dlg_extra_arcade_top_alt', 'dlg_extra_arcade_cheat_ezr', 'dlg_extra_arcade_badge_dust', 'dlg_extra_arcade_badge_full', 'dlg_extra_arcade_badge_empty', 'dlg_extra_booth_call']) expect(DATA.dialogues[id], id).toBeTruthy();
  });
});
