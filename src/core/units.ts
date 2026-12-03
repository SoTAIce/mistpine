// GDD §11 #55：逻辑和显示分离。纯常量，不依赖 Phaser。
// 游戏逻辑（碰撞、数值、地图）仍用 16 个世界单位一格，视野约 20×11 格（VIEW_W×VIEW_H 个世界单位）。
// 画布按高清渲染（CANVAS_W×CANVAS_H），镜头放大 ZOOM 倍；素材按"每格 64 像素"制作，
// 在世界里按 manifest 的 display 尺寸贴进去，所以清晰度由素材决定。

/** 视野：逻辑上能看到多少世界单位 */
export const VIEW_W = 320;
export const VIEW_H = 180;
/**
 * 画布规格（纯函数，方便单测）：默认 1920×1080（镜头放大 6 倍）；低配 1280×720（放大 4 倍）。
 * 视野恒为 VIEW_W×VIEW_H 世界单位，ZOOM 必须整除，屏幕空间偏移 = 画布中心 × (1 - 1/ZOOM)。
 */
export function canvasSpec(lowres: boolean): { w: number; h: number; zoom: number; screenOx: number; screenOy: number } {
  const w = lowres ? 1280 : 1920;
  const h = lowres ? 720 : 1080;
  const zoom = w / VIEW_W;
  return { w, h, zoom, screenOx: (w / 2) * (1 - 1 / zoom), screenOy: (h / 2) * (1 - 1 / zoom) };
}

/**
 * 低配模式：网址 ?lowres（或 ?lowres=1）开启并记住；?lowres=0 关闭并清除记忆。
 * 没带参数时读 localStorage 里的记忆。启动时决定一次，换档需要刷新页面。
 */
export function lowResForced(
  search: string = typeof location !== 'undefined' ? location.search : '',
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = safeStorage(),
): boolean {
  const q = new URLSearchParams(search);
  if (q.has('lowres')) {
    const on = q.get('lowres') !== '0';
    try { if (on) storage?.setItem(LOWRES_KEY, '1'); else storage?.removeItem(LOWRES_KEY); } catch { /* 隐私模式等 */ }
    return on;
  }
  try { return storage?.getItem(LOWRES_KEY) === '1'; } catch { return false; }
}
const LOWRES_KEY = 'mistpine_lowres';
function safeStorage(): Storage | null { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }

/** 当前是否低配（1280×720、放大 4 倍） */
export const LOWRES = lowResForced();
const SPEC = canvasSpec(LOWRES);
/** 画布的内部分辨率（CSS 再缩放到窗口） */
export const CANVAS_W = SPEC.w;
export const CANVAS_H = SPEC.h;
/** 镜头放大倍数：画布像素 / 世界单位 */
export const ZOOM = SPEC.zoom;
/**
 * 屏幕空间对象（scrollFactor 0，如 HUD 图形、光照遮罩）的原点偏移。
 * 镜头放大时 scrollFactor 0 的对象也会被放大（绕画布中心），所以要把它们摆在 (SCREEN_OX, SCREEN_OY)：
 * 这样对象局部坐标 (0,0)–(VIEW_W,VIEW_H) 正好铺满画布，1 个局部单位 = 1 个世界单位。
 */
export const SCREEN_OX = SPEC.screenOx;
export const SCREEN_OY = SPEC.screenOy;
/** 运行时的网格尺寸（世界坐标里一格多少像素） */
export const TILE = 16;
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

/** 新美术的贴图（整图背景、_c 精灵）：平滑缩放；旧像素贴图用最近邻 */
export function isV3Texture(key: string): boolean {
  return key.startsWith('bg_') || /_c(_dark)?$/.test(key);
}

/** manifest 里带 display 的贴图：key → 世界里的显示尺寸（单帧）。启动时由 registerDisplays 填 */
const displays = new Map<string, { w: number; h: number; fw: number; fh: number }>();

export function registerDisplay(key: string, display: { w: number; h: number }, frameW: number, frameH: number): void {
  displays.set(key, { w: display.w, h: display.h, fw: frameW, fh: frameH });
}
export function clearDisplays(): void { displays.clear(); }
export function displaySize(key: string): { w: number; h: number } | null {
  const d = displays.get(key);
  return d ? { w: d.w, h: d.h } : null;
}
/** 该贴图是否按 display 显示（= 新美术，用平滑缩放） */
export function hasDisplay(key: string): boolean { return displays.has(key); }

/** 贴图显示倍数：有 display 的按 display 尺寸 / 帧尺寸（素材 96×144 → 24×36 是 0.25），没有的旧贴图 1 倍（PX） */
export function texScale(key: string): number {
  const d = displays.get(key);
  return d ? d.w / d.fw : PX;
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

/** 把世界坐标吸附到画布像素（1/ZOOM 个世界单位），避免高清画布上精灵按整数世界单位一格一格跳 */
export const snap = (v: number): number => Math.round(v * ZOOM) / ZOOM;
