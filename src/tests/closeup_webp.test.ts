// GDD #64：特写图用 WebP（PNG 原图留作后备）。美术出新图后要跑 python src/tools/closeups_webp.py
import { describe, expect, it } from 'vitest';
import { DATA } from '../data';
import manifestRaw from '../../public/assets/manifest.json';
import { parseManifest, isDomOnlyAsset } from '../assets/manifest';

const names = (glob: Record<string, unknown>, ext: string) => new Set(Object.keys(glob).map((k) => k.split('/').pop()!.replace(new RegExp(`\.${ext}$`), '')));
const png = names(import.meta.glob('../../public/assets/closeups/*.png'), 'png');
const webp = names(import.meta.glob('../../public/assets/closeups/*.webp'), 'webp');

describe('特写图 WebP', () => {
  it('每张 PNG 都有同名 WebP（没有就跑 src/tools/closeups_webp.py）', () => {
    expect([...png].filter((n) => !webp.has(n))).toEqual([]);
  });
  it('closeups.json 引用的图都有 WebP 或者还没画（没画的不该有孤零零的 PNG）', () => {
    for (const c of Object.values(DATA.closeups)) if (c.image && png.has(c.image)) expect(webp.has(c.image), c.image).toBe(true);
  });
  it('manifest 里特写条目指向 .webp，且仍是"只在 DOM 用、开机不加载"', () => {
    const m = parseManifest(manifestRaw);
    const cu = m.entries.filter((e) => e.file.startsWith('closeups/'));
    expect(cu.length).toBeGreaterThan(0);
    for (const e of cu) { expect(e.file, e.key).toMatch(/\.webp$/); expect(isDomOnlyAsset(e.file)).toBe(true); }
  });
});
