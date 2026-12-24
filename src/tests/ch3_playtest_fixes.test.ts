// 第三章实机测试（2026-12-23）修的问题：找不到路的四处、东门探照灯射程、几处文字
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { parseTiledMap } from '../world/tiled';
import { TILE } from '../core/units';
import { GameState } from '../core/state';
import { activeObjective, currentStepIndex, guidePoint, stepKeyDone } from '../game/guide_runtime';
import { empConfigOf, empRange, empTargets, WALKIE_TARGET } from '../game/ch2/emp';
import { rectsHit } from '../ui/hud';
import { CH3_TEXT as X } from '../story/ch3_text';
import dirSrc from '../story/ch3_director.ts?raw';
import gsrc from '../scenes/GameScene.ts?raw';

const newState = () => new GameState({ items: DATA.items, clues: DATA.clues, objectives: DATA.objectives });
const cur = (st: GameState) => activeObjective(['obj_ch3_prepare'], (k) => stepKeyDone(st, k))!;

describe('#1 池厅：照箭头走一定能开始谈话', () => {
  const m = parseTiledMap(DATA.maps.map_tower_pool, 'map_tower_pool');
  const t = m.triggers.find((x) => x.id === 'trg_pool_fenn_talk')!;
  const inside = (tx: number, ty: number) => { const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE; return x >= t.left && x < t.left + t.w && y >= t.top && y < t.top + t.h; };
  it('费恩正下方 (24,5) 和原来的椅子前 (24,9) 都在触发区里', () => { for (const [x, y] of [[24, 5], [19, 5], [29, 6], [24, 9], [24, 11]]) expect(inside(x, y), `${x},${y}`).toBe(true); });
  it('箭头指的人，正下方三格内就有触发区', () => {
    const p = guidePoint('map_tower_pool', DATA.objectives.obj_ch3_pool_talk.target!, () => false)!;
    expect(inside(Math.floor(p.x / TILE), Math.floor(p.y / TILE) + 2)).toBe(true);
  });
  it('西门口不在触发区里，进厅不会马上开始', () => expect(inside(5, 16)).toBe(false));
});

describe('#3 #4 做到一半，目标往下指', () => {
  it('暗房：铁盒 → 冲洗盘 → 五金店', () => {
    const st = newState();
    expect(cur(st).target?.object).toBe('inspect_photo_cabinet');
    st.giveItem('item_daniel_last_roll', 1);
    expect(cur(st).target?.object).toBe('inspect_darkroom_trays');
    st.removeItem('item_daniel_last_roll'); st.setFlag('flag_ch3_roll_developed'); // 冲完胶卷就没了，不能又指回铁盒
    expect(cur(st).target?.object).toBe('npc_marlene');
  });
  it('五金店：玛琳 → 工具箱 → 格雷家', () => {
    const st = newState(); st.setFlag('flag_ch3_roll_developed');
    st.d.clues.push('clue_hess_ledger');
    expect(cur(st).target?.object).toBe('inspect_hess_toolbox');
    st.setFlag('flag_ch3_marlene_father_known');
    expect(cur(st).target?.object).toBe('inspect_ezra_desk');
  });
  it('旧存档：只有道具 / 线索、没有新标记，读进来也指对', () => {
    const st = newState(); st.giveItem('item_daniel_last_roll', 1);
    const back = newState();
    back.d = JSON.parse(JSON.stringify(st.d));
    expect(cur(back).target?.object).toBe('inspect_darkroom_trays');
  });
  it('两步的对象在地图上都有，提示和步数一样多', () => {
    const o = DATA.objectives.obj_ch3_prepare;
    expect(o.hints!.length).toBe(o.steps!.length);
    for (const s of o.steps!) expect(guidePoint(s.map!, { map: s.map!, object: s.object! }, () => false), s.object).toBeTruthy();
    expect(currentStepIndex(o.steps!, (k) => k === 'flag_ch3_roll_developed')).toBe(2);
  });
  it('第一、二章的分步条件没有 item_ / clue_ 开头的，算法不变', () => {
    for (const [id, o] of Object.entries(DATA.objectives)) if (!id.startsWith('obj_ch3')) for (const s of o.steps ?? []) for (const k of [s.until, s.skip_if ?? '']) expect(/^(item|clue)_/.test(k), `${id} ${k}`).toBe(false);
  });
});

describe('#2 #5 #7 #13 接线', () => {
  it('墙上的线索板：有能连的才打开，写在第三章导演里（前两章走不到）', () => expect(dirSrc).toMatch(/inspect_backroom_clue_board' && [^\n]*readyDeductions\(\)\.length\) \{ this\.s\.openClueBoard\(\)/));
  it('照片先由对白给，没给到才补', () => expect(dirSrc.indexOf('DLG.darkroom_result)')).toBeLessThan(dirSrc.indexOf("this.item('item_daniel_last_prints')")));
  it('连完线重写标题', () => expect(gsrc).toContain('menu.setTitle(title())'));
  it('转阀门有自己的词，其他长按仍是"修理中"', () => { expect(gsrc).toContain("this.hold.verb ?? '修理中'"); expect(gsrc.match(/verb: /g)!.length).toBeGreaterThan(0); expect(gsrc).toContain("=== 'wheel' ? '转阀门中' : undefined"); });
});

describe('B 东门探照灯：雷恩站在光外就够得着', () => {
  const m = parseTiledMap(DATA.maps.map_northridge_outskirts, 'map_northridge_outskirts');
  const o = m.objects.find((x) => x.id === 'searchlight_ch3_yard')!, cfg = empConfigOf(o.type, o.props)!, R = DATA.abilities.ability_emp.range;
  const cand = [{ id: o.id, x: o.x, y: o.y, cfg, valid: true }];
  const at = (tx: number, ty: number) => empTargets({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }, cand, R)[0].id;
  it('8 格内能选中，灯只照 6 格；读条 1 秒、关 20 秒', () => {
    expect(empRange(cfg, R)).toBe(8 * TILE); expect(Number(o.props.range_tiles)).toBe(6);
    expect(cfg.channel_s).toBe(1); expect(cfg.duration_s).toBe(20);
    expect(at(30, 11)).toBe(o.id); expect(at(33, 11)).toBe(o.id); expect(at(30, 13)).toBe(WALKIE_TARGET);
  });
  it('其他电器都没有单独射程，还是 5 格', () => {
    expect(R).toBe(5 * TILE);
    for (const [id, raw] of Object.entries(DATA.maps)) for (const x of parseTiledMap(raw, id).objects) { const c = empConfigOf(x.type, x.props); if (c && x.id !== o.id) expect(c.range_tiles, `${id} ${x.id}`).toBeUndefined(); }
    expect(empTargets({ x: 0, y: 0 }, [{ id: 'lamp', x: 5 * TILE + 1, y: 0, cfg: { class: 'small', effect: 'toggle' }, valid: true }], R)[0].id).toBe(WALKIE_TARGET);
  });
});

describe('触屏文字和重叠', () => {
  it('触屏版说明里没有键盘按键', () => { for (const t of [X.confront_foot_touch, X.split_foot_touch, X.valve_echo_touch, X.valve_hook_touch, X.valve_motor_touch]) expect(t).not.toMatch(/↑|↓|Esc|\b[ER]\b/); });
  it('rectsHit：叠住才算，挨着不算', () => {
    const r = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
    expect(rectsHit(r(0, 0, 10, 10), r(5, 5, 10, 10))).toBe(true);
    expect(rectsHit(r(0, 0, 10, 10), r(10, 0, 10, 10))).toBe(false);
  });
});
