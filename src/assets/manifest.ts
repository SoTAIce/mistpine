// 美术资源加载层：public/assets/manifest.json 存在就读取并替换同名占位图，不存在就全部用占位图。
// 格式见 art/style_guide.md §6（format_version 1）：
//   { base_path, assets: [{ key, type: 'spritesheet'|'image', file, layer, frame_width, frame_height,
//     columns, frame_count, animations: [{ key, name, frames, frame_rate, repeat }], frame_names?, dark_of? }], named_frames }
// 也兼容旧的写法（以对象为键的表、id/path 字段），以防格式还在变。
import Phaser from 'phaser';
import { px } from '../core/units';
import { isStreamedAsset } from './bg_stream';

export interface ManifestAnim { key?: string; name: string; frames: number[]; frame_rate?: number; repeat?: number }
export interface ManifestEntry {
  key: string;
  type: 'spritesheet' | 'image';
  file: string;
  layer?: string;
  frame_width?: number;
  frame_height?: number;
  animations: ManifestAnim[];
  frame_names?: Record<string, number>;
  dark_of?: string;
  origin?: [number, number];
  /** 建议碰撞盒（相对帧左上角） */
  body?: { x: number; y: number; w: number; h: number };
  /** 世界里的显示尺寸（世界单位，单帧）。有它就是新美术：按它缩放并用平滑过滤（GDD §11 #55） */
  display?: { w: number; h: number };
  /** 整张图的像素尺寸（image 类型用来算 display 倍数） */
  width?: number;
  height?: number;
  /** 锚点落在背景图的哪个像素（每格 64） */
  bg_px?: [number, number];
  /** 薄膜上三个粉笔符号的中心（图内像素） */
  symbol_px?: [number, number][];
}

export interface Manifest {
  base: string;
  entries: ManifestEntry[];
  byKey: Map<string, ManifestEntry>;
  named_frames: Record<string, { sheet: string; frame: number }>;
  raw: unknown;
}

const DEFAULT_BASE = 'assets/';

function normEntry(idHint: string, v: Record<string, unknown>): ManifestEntry | null {
  const file = (v.file ?? v.path ?? v.src) as string | undefined;
  if (!file || typeof file !== 'string' || !/\.(png|jpe?g|webp|gif)$/i.test(file)) return null;
  const num = (...ks: string[]) => { for (const k of ks) if (typeof v[k] === 'number') return v[k] as number; return undefined; };
  const fw = num('frame_width', 'frame_w', 'frameWidth');
  const fh = num('frame_height', 'frame_h', 'frameHeight');
  const key = String(v.key ?? v.id ?? idHint);
  let anims: ManifestAnim[] = [];
  if (Array.isArray(v.animations)) anims = v.animations as ManifestAnim[];
  else if (v.animations && typeof v.animations === 'object') {
    anims = Object.entries(v.animations as Record<string, Record<string, unknown>>).map(([name, a]) => ({
      name, frames: (a.frames as number[]) ?? [], frame_rate: (a.frame_rate ?? a.fps) as number | undefined, repeat: a.repeat as number | undefined,
    }));
  }
  return {
    key, file,
    type: fw && fh && v.type !== 'image' ? 'spritesheet' : 'image',
    layer: v.layer as string | undefined,
    frame_width: fw, frame_height: fh,
    animations: anims,
    frame_names: v.frame_names as Record<string, number> | undefined,
    dark_of: v.dark_of as string | undefined,
    origin: v.origin as [number, number] | undefined,
    body: v.body as ManifestEntry['body'],
    display: v.display as ManifestEntry['display'],
    width: num('width'), height: num('height'),
    bg_px: v.bg_px as [number, number] | undefined, symbol_px: v.symbol_px as [number, number][] | undefined,
  };
}

export function parseManifest(raw: unknown): Manifest {
  const entries: ManifestEntry[] = [];
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  let base = typeof r.base_path === 'string' ? r.base_path : typeof r.base === 'string' ? r.base : DEFAULT_BASE;
  if (!base.endsWith('/')) base += '/';
  const visit = (node: unknown, idHint = '') => {
    if (Array.isArray(node)) { node.forEach((n) => visit(n, idHint)); return; }
    if (!node || typeof node !== 'object') return;
    const e = normEntry(idHint, node as Record<string, unknown>);
    if (e) { entries.push(e); return; }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) if (k !== 'named_frames' && typeof v === 'object') visit(v, k);
  };
  visit(Array.isArray(raw) ? raw : (r.assets ?? r));
  return {
    base, entries, byKey: new Map(entries.map((e) => [e.key, e])),
    named_frames: (r.named_frames as Manifest['named_frames']) ?? {}, raw,
  };
}

/** 在 Phaser 启动前用 fetch 读 manifest（Vite 开发服务器对缺失文件会回退 index.html，这里能识别出来）。 */
export async function fetchManifest(): Promise<Manifest | null> {
  try {
    const res = await fetch(`${DEFAULT_BASE}manifest.json`, { cache: 'no-cache' });
    if (!res.ok) return null;
    const text = await res.text();
    if (!/^\s*[[{]/.test(text)) return null;
    const m = parseManifest(JSON.parse(text));
    console.info(`[assets] manifest.json：${m.entries.length} 个资源`);
    return m;
  } catch (e) {
    console.info('[assets] 没有 manifest.json，使用占位图', e);
    return null;
  }
}

/** 特写、过场插图、线索卡配图只在 DOM 里用 <img> 按需加载（src/ui/closeup.ts），开机不进 Phaser 的加载队列 */
/** 街机、拨号盘、纪念章、触屏图标（GDD #64）也只在 DOM 弹窗里用 */
const DOM_ONLY = ['closeups/', 'ui/ui_arcade_', 'ui/ui_payphone_', 'icons/icon_arcade_', 'icons/icon_touch_interact_', 'sprites/spr_arcade_'];
export function isDomOnlyAsset(file: string): boolean { return DOM_ONLY.some((p) => file.startsWith(p)); }

/** 开机队列：DOM 专用的不加载；整图背景按地图加载（src/assets/bg_stream.ts） */
export function bootQueued(file: string): boolean { return !isDomOnlyAsset(file) && !isStreamedAsset(file); }

export function queueManifest(scene: Phaser.Scene, m: Manifest): void {
  for (const e of m.entries) {
    if (!bootQueued(e.file)) continue;
    const url = /^(https?:)?\//.test(e.file) ? e.file : m.base + e.file;
    if (e.type === 'spritesheet' && e.frame_width && e.frame_height) scene.load.spritesheet(e.key, url, { frameWidth: e.frame_width, frameHeight: e.frame_height });
    else scene.load.image(e.key, url);
  }
}

export function createManifestAnims(scene: Phaser.Scene, m: Manifest): void {
  for (const e of m.entries) {
    if (!scene.textures.exists(e.key)) continue;
    for (const a of e.animations) {
      const key = a.key ?? `${e.key}_${a.name}`;
      if (scene.anims.exists(key) || !a.frames?.length) continue;
      scene.anims.create({ key, frames: a.frames.map((f) => ({ key: e.key, frame: f })), frameRate: a.frame_rate ?? 8, repeat: a.repeat ?? -1 });
    }
  }
}

/** 按帧名取帧号（frame_names），没有返回 null */
export function frameIndex(m: Manifest | null, sheet: string, name: string): number | null {
  const f = m?.byKey.get(sheet)?.frame_names?.[name];
  return typeof f === 'number' ? f : null;
}

/**
 * 脚部碰撞盒：只取脚下一小块。有 manifest 的 body 就按它（V3 网格 24：宽度封顶 18 px，保证能过 1 格宽的门和走廊），
 * 没有就用默认 18×9。bottom_gap = 碰撞盒底边到帧底边的距离（精灵锚点在帧底部中央）。
 * scale = 精灵的显示倍数（旧精灵放大 1.5 倍时 body 也跟着放大）。所有结果都是世界像素。
 */
export interface FootBox { hw: number; hh: number; bottom_gap: number }
export const DEFAULT_FOOT: FootBox = { hw: px(6), hh: px(3), bottom_gap: px(1) };
export function footBox(m: Manifest | null, key: string, scale = 1): FootBox {
  const e = m?.byKey.get(key);
  const b = e?.body;
  if (!b || !e?.frame_height) return DEFAULT_FOOT;
  return {
    hw: Math.max(px(3), Math.min(px(6), (b.w * scale) / 2)),
    hh: Math.max(px(2), Math.min(px(4), (b.h * scale) / 2)),
    bottom_gap: Math.max(0, (e.frame_height - (b.y + b.h)) * scale),
  };
}
