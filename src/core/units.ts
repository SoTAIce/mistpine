// V3 规格（GDD §11 #53 #54）：画面 480×270，网格 24。纯常量，不依赖 Phaser。
// 旧地图和旧美术是 16 像素格：加载地图时物件坐标 ×(24/16)，旧精灵和瓦片显示时放大 1.5 倍。

/** 原生分辨率 */
export const VIEW_W = 480;
export const VIEW_H = 270;
/** 运行时的网格尺寸（世界坐标里一格多少像素） */
export const TILE = 24;
export const HALF_TILE = TILE / 2;
/** 旧规格的格子尺寸（现有 Tiled 地图、旧美术） */
export const LEGACY_TILE = 16;
/** 旧像素 → 新像素的倍数 */
export const PX = TILE / LEGACY_TILE;
/** 把按旧规格（16 像素格）写的像素数换算成新规格 */
export const px = (n: number): number => n * PX;

/** 世界像素 → 格坐标 */
export const toTile = (v: number): number => Math.floor(v / TILE);
/** 格坐标 → 格中心的世界像素 */
export const tileCenter = (t: number): number => t * TILE + HALF_TILE;

/** ?oldart：强制用旧美术（不用整图背景和 _c 精灵），方便对比 */
export function oldArtForced(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  return new URLSearchParams(search).has('oldart');
}

/** V3 原生尺寸的贴图（整图背景、_c 精灵），不需要再放大 */
export function isV3Texture(key: string): boolean {
  return key.startsWith('bg_') || /_c(_dark)?$/.test(key);
}

/** 贴图显示倍数：V3 原生贴图 1，旧贴图 1.5 */
export function texScale(key: string): number {
  return isV3Texture(key) ? 1 : PX;
}

/** ?bgtest：没有背景图的地图用代码生成一张测试背景（渐变 + 网格 + 碰撞格），只用来调试整图背景 */
export function bgTestForced(search: string = typeof location !== 'undefined' ? location.search : ''): boolean {
  return new URLSearchParams(search).has('bgtest');
}

/** 背景图的 manifest key 候选：bg_<map_id>_<real|dark>，map_id 带不带 map_ 前缀都认 */
export function bgKeys(mapId: string, layer: 'real' | 'dark'): string[] {
  const short = mapId.replace(/^map_/, '');
  return [...new Set([`bg_${mapId}_${layer}`, `bg_${short}_${layer}`, `bg_map_${short}_${layer}`])];
}
