import { describe, expect, it } from 'vitest';
import { autoOffDue, echoArmed, garageEnlarger, garageTray, lampPull, photoHighlighted, pickHintObjective, roomDarkAlpha } from '../game/puzzles';
import { mainFirst } from '../game/guide_runtime';
import { DATA, validateData } from '../data';

const st = (o: Partial<{ whiteOn: boolean; redOn: boolean; hasPaper: boolean; developed: boolean }>) => ({ whiteOn: false, redOn: false, hasPaper: false, developed: false, ...o });

describe('P2 车库暗房', () => {
  it('放大机：白灯开着取相纸就毁（可以无限重来）；关着就取到', () => {
    expect(garageEnlarger(st({ whiteOn: true }))).toBe('ruined');
    expect(garageEnlarger(st({ whiteOn: true }))).toBe('ruined'); // 再来一次仍然可以
    expect(garageEnlarger(st({}))).toBe('take');
    expect(garageEnlarger(st({ redOn: true }))).toBe('take');
    expect(garageEnlarger(st({ hasPaper: true }))).toBe('have_paper');
    expect(garageEnlarger(st({ developed: true }))).toBe('done');
  });
  it('显影盘：只有红光才显影；太亮毁纸、太黑留纸；没纸只是普通调查', () => {
    expect(garageTray(st({}))).toBe('no_paper');
    expect(garageTray(st({ hasPaper: true }))).toBe('too_dark');
    expect(garageTray(st({ hasPaper: true, whiteOn: true }))).toBe('too_bright');
    expect(garageTray(st({ hasPaper: true, whiteOn: true, redOn: true }))).toBe('too_bright');
    expect(garageTray(st({ hasPaper: true, redOn: true }))).toBe('develop');
    expect(garageTray(st({ developed: true, hasPaper: true }))).toBe('done');
  });
  it('每种错误顺序走下去都能回到可解状态（不卡死）', () => {
    // 毁纸后放大机永远还能再取一张；只要最后关白灯、开红灯就能显影
    let s = st({ whiteOn: true });
    expect(garageEnlarger(s)).toBe('ruined');
    s = { ...s, whiteOn: false }; expect(garageEnlarger(s)).toBe('take');
    s = { ...s, hasPaper: true, whiteOn: true }; expect(garageTray(s)).toBe('too_bright');
    s = { ...s, hasPaper: false, whiteOn: false }; expect(garageEnlarger(s)).toBe('take');
    s = { ...s, hasPaper: true, redOn: true }; expect(garageTray(s)).toBe('develop');
  });
  it('安全灯 requires_item：没红纸只回反馈；有就装上（不消耗）；装好后拉绳开关', () => {
    expect(lampPull('item_red_cellophane', false, false)).toBe('need_item');
    expect(lampPull('item_red_cellophane', false, true)).toBe('fit');
    expect(lampPull('item_red_cellophane', true, false)).toBe('toggle');
    expect(lampPull(undefined, false, false)).toBe('toggle');
  });
  it('局部暗房：在区里且电路没灯亮 → 至少 0.85；白天以外的更暗环境不被调亮', () => {
    expect(roomDarkAlpha(0, true, false)).toBe(0.85);
    expect(roomDarkAlpha(0, true, true)).toBe(0);
    expect(roomDarkAlpha(0, false, false)).toBe(0);
    expect(roomDarkAlpha(0.9, true, false)).toBe(0.9);
  });
});

describe('P3 第四个灰斑', () => {
  it('requires_tune 的回声点只在调频标亮期间触发；普通回声点照旧', () => {
    expect(echoArmed(true, 0, 10)).toBe(false);
    expect(echoArmed(true, 20, 10)).toBe(true);
    expect(echoArmed(false, 0, 10)).toBe(true);
  });
  it('拍照点：没推出来时不高亮，但有效性只看 requires_flag', () => {
    const has = (f: string) => f === 'x';
    expect(photoHighlighted(true, 'flag_knows_soda_spot', has)).toBe(false);
    expect(photoHighlighted(true, 'x', has)).toBe(true);
    expect(photoHighlighted(true, undefined, has)).toBe(true);
    expect(photoHighlighted(false, 'x', has)).toBe(false);
  });
  it('推论数据：灰斑照片 + 以斯拉的最后一张 → flag_knows_soda_spot', () => {
    const d = DATA.deductions.deduce_fourth_gray_spot;
    expect(d.inputs).toEqual(['clue_gray_spot_photos', 'clue_ezra_contact_sheet']);
    expect(d.effects).toContainEqual({ type: 'set_flag', flag: 'flag_knows_soda_spot' });
    expect(DATA.objectives.obj_find_fourth_spot.complete_when?.flag).toBe('flag_knows_soda_spot');
    expect(DATA.objectives.obj_photo_soda.complete_when?.flag).toBe('flag_photo_soda_sign');
  });
});

describe('P5 探照灯电闸', () => {
  it('auto_off_s：到期才跳闸，关着的不跳', () => {
    expect(autoOffDue(true, 20, 19.9)).toBe(false);
    expect(autoOffDue(true, 20, 20)).toBe(true);
    expect(autoOffDue(false, 20, 30)).toBe(false);
    expect(autoOffDue(true, undefined, 30)).toBe(false);
  });
});

describe('附属目标 optional', () => {
  it('主目标在前、附属目标在后', () => {
    expect(mainFirst(['obj_garage_darkroom', 'obj_visit_gray_house', 'obj_photo_soda'])).toEqual(['obj_visit_gray_house', 'obj_garage_darkroom', 'obj_photo_soda']);
  });
  it('求提示：主目标提示没用完给主目标；用完了才轮到附属目标', () => {
    const opt = (id: string) => id.startsWith('opt');
    expect(pickHintObjective(['main', 'opt1'], opt, () => false)).toBe('main');
    expect(pickHintObjective(['main', 'opt1'], opt, (id) => id === 'main')).toBe('opt1');
    expect(pickHintObjective(['opt1'], opt, () => false)).toBe('opt1');
    expect(pickHintObjective(['main'], opt, () => true)).toBe('main');
    expect(pickHintObjective([], opt, () => false)).toBe(null);
  });
  it('三个附属目标都标了 optional；数据校验没有新警告', () => {
    for (const id of ['obj_garage_darkroom', 'obj_photo_soda', 'obj_floodlight']) expect(DATA.objectives[id].optional, id).toBe(true);
    expect(validateData(DATA).filter((w) => /fourth|contact_sheet|garage|floodlight|soda|exposed_paper|breaker/.test(w))).toEqual([]);
  });
});
