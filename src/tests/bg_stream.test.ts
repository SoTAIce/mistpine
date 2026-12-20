// 2026-12-19 加载优化：整图背景转 WebP、按地图加载，开机不再下载全部背景。
import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/assets/manifest.json';
import { bootQueued, parseManifest } from '../assets/manifest';
import { BgStreamer, bgEntriesFor, isStreamedAsset, neighborMaps } from '../assets/bg_stream';
import { DATA } from '../data';

const names = (g: Record<string, unknown>, ext: string) => new Set(Object.keys(g).map((p) => p.split('/').pop()!.replace(new RegExp(`\\.${ext}$`), '')));
const png = names(import.meta.glob('../../public/assets/backgrounds/*.png'), 'png');
const webp = names(import.meta.glob('../../public/assets/backgrounds/*.webp'), 'webp');
const m = parseManifest(manifestJson);

describe('整图背景 WebP', () => {
  it('每张背景 PNG 都有同名 WebP（没有就跑 python src/tools/backgrounds_webp.py）', () => {
    expect([...png].filter((n) => !webp.has(n))).toEqual([]);
  });
  it('manifest 里背景条目都指向存在的 .webp', () => {
    const bg = m.entries.filter((e) => e.file.startsWith('backgrounds/'));
    expect(bg.length).toBeGreaterThan(0);
    for (const e of bg) {
      expect(e.file, e.key).toMatch(/\.webp$/);
      expect(webp.has(e.file.replace(/^backgrounds\//, '').replace(/\.webp$/, '')), e.file).toBe(true);
    }
  });
});

describe('背景按地图加载', () => {
  it('背景不进开机队列，其他美术照常', () => {
    expect(isStreamedAsset('backgrounds/map_school_dark.webp')).toBe(true);
    expect(bootQueued('backgrounds/map_school_dark.webp')).toBe(false);
    expect(bootQueued('sprites/spr_theo.png')).toBe(true);
    expect(bootQueued('closeups/cu_missing_poster.webp')).toBe(false);
  });
  it('每张有背景的地图都能按 map id 找到 real / dark 条目', () => {
    expect(bgEntriesFor(m, 'map_school').map((e) => e.key).sort()).toEqual(expect.arrayContaining([expect.stringMatching(/real$/), expect.stringMatching(/dark$/)]));
    expect(bgEntriesFor(m, 'map_police_station')).toHaveLength(1);
    expect(bgEntriesFor(m, 'map_test_town')).toHaveLength(0);
    // 背景条目都能对上一张游戏地图（否则永远不会被加载）
    const all = new Set(Object.keys(DATA.maps).flatMap((id) => bgEntriesFor(m, id).map((e) => e.key)));
    for (const e of m.entries.filter((x) => isStreamedAsset(x.file))) expect(all.has(e.key), e.key).toBe(true);
  });
  it('相邻地图取出口的 to_map，去重、不含自己', () => {
    expect(neighborMaps('a', [
      { type: 'exit', props: { to_map: 'b' } }, { type: 'exit', props: { to_map: 'b' } },
      { type: 'exit', props: { to_map: 'a' } }, { type: 'spawn', props: {} }, { type: 'exit', props: { to_map: 'c' } },
    ])).toEqual(['b', 'c']);
  });
  it('release 只留指定地图的背景贴图', () => {
    const have = new Set<string>();
    const tex = { exists: (k: string) => have.has(k), remove: (k: string) => { have.delete(k); } } as never;
    const s = new BgStreamer(tex, m, () => {});
    const keys = (id: string) => bgEntriesFor(m, id).map((e) => e.key);
    for (const id of ['map_school', 'map_backroom', 'map_main_street']) keys(id).forEach((k) => have.add(k));
    expect(s.ready('map_school')).toBe(true);
    expect(s.ready('map_forest_edge')).toBe(false);
    expect(s.ready('map_test_town')).toBe(true); // 没有背景的图不用等
    const removed = s.release(['map_school', 'map_backroom']);
    expect(removed.sort()).toEqual(keys('map_main_street').sort());
    expect(s.loadedKeys().sort()).toEqual([...keys('map_school'), ...keys('map_backroom')].sort());
  });
});
