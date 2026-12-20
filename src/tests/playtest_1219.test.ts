// 实机测试 2026-12-19（分支 claude/playtest-1219-3e29c7，生产构建）：修掉的 bug 的单测
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import { bonusLabel } from '../core/d20';
import { displayName } from '../game/guide_runtime';
import gameSceneSrc from '../scenes/GameScene.ts?raw';

// GameScene 依赖 Phaser，单测里起不来，按源码检查（实机复现步骤见 docs/handover/playtest_2026-12-19/README.md）
const resetBody = (() => {
  const i = gameSceneSrc.indexOf('  resetState(): void {');
  return gameSceneSrc.slice(i, gameSceneSrc.indexOf('\n  }\n', i));
})();

describe('P-27 上一局停在暗面，回到标题 → 选择章节 → 第 5 段：队员站位不沿用上一局', () => {
  it('resetState 把所有队员的层、跨图、支援点、头痛清掉', () => {
    for (const s of ["m.layer = 'layer_real'", 'm.map = null', 'm.pendingSpawn = null', 'm.supportAt = null', 'm.strain = 0', 'm.collapse = 0']) {
      expect(resetBody).toContain(s);
    }
  });
  it('loadMap 的支援点判定看的是"上一张图的当前角色的层"——所以 reset 后必须全员同层', () => {
    // 这条依赖关系一变（比如 loadMap 改看别的），上面的清理就要重新评估
    expect(gameSceneSrc).toContain('m.layer !== prevActiveLayer');
  });
});

describe('P-28 检定面板：flag 说明末尾的开发括注不显示', () => {
  const desc = (id: string) => DATA.flags[id]?.desc;
  it('古斯挡在门口（check_fenn +1）→ 古斯挡在门口', () => {
    expect(DATA.flags.flag_ch2_gus_blocks_door?.desc).toContain('check_fenn');
    expect(bonusLabel('flag_ch2_gus_blocks_door', desc)).toBe('古斯挡在门口');
  });
  it('中文括注保留；只有括注时原样；没有说明时用 ID', () => {
    const d = (id: string) => ({ a: '琼在场（她会修）', b: '（x_y）', c: '西奥（note_id）' } as Record<string, string>)[id];
    expect(bonusLabel('a', d)).toBe('琼在场（她会修）');
    expect(bonusLabel('b', d)).toBe('（x_y）');
    expect(bonusLabel('c', d)).toBe('西奥');
    expect(bonusLabel('flag_none', d)).toBe('flag_none');
  });
});

describe('P-29 存档槽显示地图中文名，不显示 map_ ID', () => {
  it('标题和暂停菜单的读档项都走 displayName', () => {
    expect(gameSceneSrc).not.toMatch(/right: s \? `\$\{s\.map\}/);
    expect(gameSceneSrc).toContain('${displayName(s.map)} · ');
    expect(gameSceneSrc).toContain("right: s ? displayName(s.map) : '空'");
  });
  it('常见存档地图都有中文名', () => {
    for (const m of ['map_backroom', 'map_main_street', 'map_northridge_outskirts', 'map_library', 'map_river_bridge']) {
      expect(displayName(m)).not.toMatch(/^map_/);
    }
  });
});
