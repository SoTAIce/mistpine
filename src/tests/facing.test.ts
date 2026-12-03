import { describe, expect, it } from 'vitest';
import { bikeFrame, dirToFacing, facingRow, npcPose, propFacing, sheetFrame } from '../game/facing';

describe('朝向角度 → 四方向', () => {
  it('看守的四个正方向', () => {
    expect(dirToFacing(0)).toBe('right');
    expect(dirToFacing(Math.PI / 2)).toBe('down');
    expect(dirToFacing(Math.PI)).toBe('left');
    expect(dirToFacing(-Math.PI / 2)).toBe('up');
  });
  it('斜向取较大的分量；正好 45° 归上下；超过 2π 也对', () => {
    expect(dirToFacing(0.3)).toBe('right');
    expect(dirToFacing(Math.PI - 0.3)).toBe('left');
    expect(dirToFacing(Math.PI / 4)).toBe('down');
    expect(dirToFacing(-Math.PI / 4)).toBe('up');
    expect(dirToFacing(Math.PI / 2 + 4 * Math.PI)).toBe('down');
    // 奥蒂斯四处张望时 dir 会一直 +π/2 累加
    expect(dirToFacing(Math.PI / 2 + Math.PI / 2 * 3)).toBe('right');
  });
});

describe('帧号', () => {
  it('行顺序 down/left/right/up，5 列表里第 0 列是站立帧', () => {
    expect([facingRow('down'), facingRow('left'), facingRow('right'), facingRow('up')]).toEqual([0, 1, 2, 3]);
    expect(sheetFrame('down', 5)).toBe(0);
    expect(sheetFrame('left', 5)).toBe(5);
    expect(sheetFrame('right', 5)).toBe(10);
    expect(sheetFrame('up', 5, 2)).toBe(17);
  });
  it('地图属性的初始朝向：facing > facing_seq 第一个 > 朝下', () => {
    expect(propFacing({ facing: 'left' })).toBe('left');
    expect(propFacing({ facing_seq: 'right,down' })).toBe('right');
    expect(propFacing({ facing_seq: ' up , left' })).toBe('up');
    expect(propFacing({})).toBe('down');
    expect(propFacing({ facing: 'sideways' })).toBe('down');
  });
});

describe('NPC 动画回退', () => {
  const anims = (...ks: string[]) => (k: string) => ks.includes(k);
  it('走动播 walk，停下播 idle', () => {
    const has = anims('n_walk_left', 'n_idle_left');
    expect(npcPose('n', 'left', true, has, 20, 5)).toEqual({ kind: 'anim', key: 'n_walk_left' });
    expect(npcPose('n', 'left', false, has, 20, 5)).toEqual({ kind: 'anim', key: 'n_idle_left' });
  });
  it('没有 walk 动画时走动也播 idle', () => {
    expect(npcPose('n', 'up', true, anims('n_idle_up'), 20, 5)).toEqual({ kind: 'anim', key: 'n_idle_up' });
  });
  it('没有动画的 5×4 精灵表：取该朝向那一行第 0 帧', () => {
    expect(npcPose('n', 'right', true, anims(), 20, 5)).toEqual({ kind: 'frame', frame: 10 });
    expect(npcPose('n', 'down', false, anims(), 20, 5)).toEqual({ kind: 'frame', frame: 0 });
  });
  it('单帧图（现在的 spr_npc_*_c）和帧数不够 4 行的图保持原样', () => {
    expect(npcPose('n', 'left', true, anims(), 1, 1)).toEqual({ kind: 'none' });
    expect(npcPose('n', 'left', false, anims(), 5, 5)).toEqual({ kind: 'none' });
  });
});

describe('自行车帧', () => {
  it('obj_bike_c 4 帧一行，按朝向取帧，不翻转', () => {
    expect(bikeFrame('down', 4)).toEqual({ frame: 0, flipX: false });
    expect(bikeFrame('left', 4)).toEqual({ frame: 1, flipX: false });
    expect(bikeFrame('right', 4)).toEqual({ frame: 2, flipX: false });
    expect(bikeFrame('up', 4)).toEqual({ frame: 3, flipX: false });
  });
  it('旧占位图只有一帧侧面：朝左翻转，其余不翻', () => {
    expect(bikeFrame('left', 1)).toEqual({ frame: 0, flipX: true });
    expect(bikeFrame('right', 1)).toEqual({ frame: 0, flipX: false });
    expect(bikeFrame('up', 1)).toEqual({ frame: 0, flipX: false });
  });
});
