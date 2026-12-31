// 序章新图（2026-12-29）：墙的分段、以斯拉的姿势、检定面板放不放得下
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { wallPieces } from '../scenes/ch2_prologue_live';
import { EZRA_SPEAK, ezraFrame } from '../story/ezra_film';
import { checkFits } from '../ui/modals';

describe('序章新图', () => {
  it('横墙从 x=1 铺到 x=39，只在门柱处断开，接缝处没有空隙', () => {
    const p = wallPieces().map((w) => [w.x + w.a, w.x + w.b]).sort((a, b) => a[0] - b[0]);
    expect(p[0][0]).toBe(1); expect(p[p.length - 1][1]).toBe(39);
    const gaps = p.slice(1).map((s, i) => [p[i][1], s[0]]).filter(([a, b]) => a !== b);
    expect(gaps).toEqual([[21.75, 23.25]]);
    for (const w of wallPieces()) { expect(w.a).toBeGreaterThanOrEqual(0); expect(w.b).toBeLessThanOrEqual(12); }
  });
  it('以斯拉只在写明的几句抬手，节点都存在', () => {
    for (const [d, ns] of Object.entries(EZRA_SPEAK)) for (const n of ns) expect(DATA.dialogues[d]?.nodes[n], `${d} ${n}`).toBeTruthy();
    expect(ezraFrame('dlg_ch2_prologue_pool', 'n4')).toBe(1); expect(ezraFrame('dlg_ch2_prologue_pool', 'n5')).toBe(0); expect(ezraFrame('dlg_ch1_under_pool', null)).toBe(0);
  });
  it('检定面板：底边留够 4 个世界像素才算放得下', () => {
    expect(checkFits(699, 720, 720)).toBe(true); expect(checkFits(732, 720, 720)).toBe(false); expect(checkFits(710, 720, 720)).toBe(false);
  });
});
