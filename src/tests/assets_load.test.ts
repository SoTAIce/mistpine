import { describe, expect, it } from 'vitest';
import manifestJson from '../../public/assets/manifest.json';
import { isDomOnlyAsset } from '../assets/manifest';

describe('开机加载', () => {
  it('特写 / 过场插图不进 Phaser 加载队列，其余照常', () => {
    expect(isDomOnlyAsset('closeups/cu_missing_poster.png')).toBe(true);
    expect(isDomOnlyAsset('states/st_switch_gray_garage_on.png')).toBe(false);
    const files = (manifestJson as { assets: { key: string; file: string }[] }).assets;
    for (const a of files) if (/^(cu|cg)_/.test(a.key)) expect(isDomOnlyAsset(a.file), a.key).toBe(true);
  });
});
