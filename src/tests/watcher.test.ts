import { describe, expect, it } from 'vitest';
import { Watcher } from '../game/watcher';
import type { WObj, WorldMap } from '../game/world';
import { TILE } from '../core/units';

// 最小世界：10×10 空地，没有墙
const world = {
  w: 10, h: 10,
  tileSolid: () => false,
  objectSolidExcept: () => false,
  lineClear: () => true,
} as unknown as WorldMap;

const otis = (): WObj => ({
  def: { id: 'npc_otis', type: 'npc', x: 80, y: 80, left: 80, top: 80, w: 0, h: 0, layer: 'real', sync: 'layer_only', props: { watcher: true, fov_deg: 60, facing_seq: 'down,left,down,right' } },
  s: {}, defaults: {}, flicker: 0, flickerPulse: 0, justLit: false, markedUntil: 0, occupants: [],
});

describe('watcher（奥蒂斯）', () => {
  it('视野里累计 0.8 s 才算发现', () => {
    const w = new Watcher(otis());
    const t = [{ id: 'char_theo', x: 80, y: 130 }]; // 正下方 50 px
    let hit = null;
    for (let i = 0; i < 40 && !hit; i++) hit = w.update(1 / 60, world, t, () => false);
    expect(hit).toBeNull();
    for (let i = 0; i < 20 && !hit; i++) hit = w.update(1 / 60, world, t, () => false);
    expect(hit?.id).toBe('char_theo');
  });
  it('视野外、超出 5 格、豁免的人都不会被发现', () => {
    const w = new Watcher(otis());
    const behind = [{ id: 'a', x: 80, y: 30 }];
    const far = [{ id: 'b', x: 80, y: 80 + 5 * TILE + 4 }];
    let hit = null;
    for (let i = 0; i < 120; i++) hit = hit ?? w.update(1 / 60, world, [...behind, ...far], () => false);
    expect(hit).toBeNull();
    for (let i = 0; i < 120; i++) hit = hit ?? w.update(1 / 60, world, [{ id: 'c', x: 80, y: 120 }], () => true);
    expect(hit).toBeNull();
  });
  it('每 3 s 按 facing_seq 转头；听到铃声走过去，10 s 后回原位', () => {
    const w = new Watcher(otis());
    const d0 = w.dir;
    for (let i = 0; i < 3 * 60 + 2; i++) w.update(1 / 60, world, [], () => false);
    expect(w.dir).not.toBe(d0);
    w.hear({ x: 140, y: 80 }, world);
    expect(w.mode).toBe('investigate');
    for (let i = 0; i < 25 * 60; i++) w.update(1 / 60, world, [], () => false);
    expect(w.mode).toBe('stand');
    expect(w.pos).toEqual(w.home);
  });
});
