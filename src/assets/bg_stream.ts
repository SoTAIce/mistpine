// 整图背景按地图加载（2026-12-19 加载优化）：开机不再下载全部背景（以前约 99 MB、解码后约 750 MB 显存）。
// - 进图前 ensure(mapId)：下载并解码该图的 real / dark 两层，做成 Phaser 贴图；加载期间 GameScene 用加载幕盖住画面。
// - prefetch(mapIds)：后台把相邻地图的文件拉进浏览器 HTTP 缓存（只下载不解码，不占显存），进图时只剩解码。
// - release(keep)：不在 keep 里的地图背景贴图删掉，控制显存（当前图 + 刚离开的图）。
import type Phaser from 'phaser';
import { bgKeys } from '../core/units';
import type { Manifest, ManifestEntry } from './manifest';

/** 按地图加载、不进开机队列的资源 */
export function isStreamedAsset(file: string): boolean { return file.startsWith('backgrounds/'); }

export function assetUrlOf(m: Manifest, e: ManifestEntry): string {
  return /^(https?:)?\//.test(e.file) ? e.file : m.base + e.file;
}

/** 某张地图在 manifest 里的背景条目（real 在前） */
export function bgEntriesFor(m: Manifest, mapId: string): ManifestEntry[] {
  const out: ManifestEntry[] = [];
  for (const lk of ['real', 'dark'] as const) {
    const e = bgKeys(mapId, lk).map((k) => m.byKey.get(k)).find((x) => x && isStreamedAsset(x.file));
    if (e) out.push(e);
  }
  return out;
}

/** 出口指向的相邻地图（去重、不含自己） */
export function neighborMaps(mapId: string, exits: { type: string; props: Record<string, unknown> }[]): string[] {
  const out = new Set<string>();
  for (const t of exits) if (t.type === 'exit' && t.props.to_map && String(t.props.to_map) !== mapId) out.add(String(t.props.to_map));
  return [...out];
}

export type AddTexture = (key: string, img: HTMLImageElement) => void;

export class BgStreamer {
  /** key → 加载中 / 已加载的 Promise（true = 贴图已建好） */
  private loading = new Map<string, Promise<boolean>>();
  private fetched = new Set<string>();
  private prefetchQ: string[] = [];
  private prefetchBusy = false;

  constructor(private textures: Phaser.Textures.TextureManager, private m: Manifest, private onAdded: AddTexture) {}

  /** 该图的背景是否都已是贴图（没有背景的图也算好了） */
  ready(mapId: string): boolean {
    return bgEntriesFor(this.m, mapId).every((e) => this.textures.exists(e.key));
  }

  /** 下载 + 解码 + 建贴图；progress 0..1。失败的层不建（World 退回瓦片），不抛错 */
  ensure(mapId: string, progress?: (p: number) => void): Promise<void> {
    const list = bgEntriesFor(this.m, mapId);
    let done = list.filter((e) => this.textures.exists(e.key)).length;
    progress?.(list.length ? done / list.length : 1);
    return Promise.all(list.map((e) => this.loadOne(e).then(() => { done++; progress?.(done / list.length); }))).then(() => undefined);
  }

  private loadOne(e: ManifestEntry): Promise<boolean> {
    if (this.textures.exists(e.key)) return Promise.resolve(true);
    let p = this.loading.get(e.key);
    if (p) return p;
    const url = assetUrlOf(this.m, e);
    p = new Promise<boolean>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        // decode() 让解码不卡主线程；不支持就直接用
        const go = () => {
          this.loading.delete(e.key);
          this.fetched.add(url);
          if (!this.textures.exists(e.key)) this.onAdded(e.key, img);
          resolve(true);
        };
        if (typeof img.decode === 'function') img.decode().then(go, go); else go();
      };
      img.onerror = () => {
        this.loading.delete(e.key);
        console.warn(`[assets] 背景加载失败，该层用瓦片：${e.key}（${url}）`);
        resolve(false);
      };
      img.src = url;
    });
    this.loading.set(e.key, p);
    return p;
  }

  /** 后台预取（只下载进 HTTP 缓存）；一个接一个，不和进图加载抢带宽 */
  prefetch(mapIds: Iterable<string>): void {
    for (const id of mapIds) {
      for (const e of bgEntriesFor(this.m, id)) {
        const url = assetUrlOf(this.m, e);
        if (this.fetched.has(url) || this.textures.exists(e.key) || this.prefetchQ.includes(url)) continue;
        this.prefetchQ.push(url);
      }
    }
    void this.pump();
  }

  private async pump(): Promise<void> {
    if (this.prefetchBusy) return;
    this.prefetchBusy = true;
    while (this.prefetchQ.length) {
      // 有进图加载在跑就先让路
      if (this.loading.size) { await new Promise((r) => setTimeout(r, 250)); continue; }
      const url = this.prefetchQ.shift()!;
      if (this.fetched.has(url)) continue;
      try { const r = await fetch(url); if (r.ok) { await r.arrayBuffer(); this.fetched.add(url); } } catch { /* 预取失败无所谓，进图时再下 */ }
    }
    this.prefetchBusy = false;
  }

  /** 释放 keep 以外地图的背景贴图（调用方保证当前世界不再引用它们） */
  release(keepMaps: Iterable<string>): string[] {
    const keep = new Set<string>();
    for (const id of keepMaps) for (const e of bgEntriesFor(this.m, id)) keep.add(e.key);
    const removed: string[] = [];
    for (const e of this.m.entries) {
      if (!isStreamedAsset(e.file) || keep.has(e.key) || this.loading.has(e.key) || !this.textures.exists(e.key)) continue;
      this.textures.remove(e.key);
      removed.push(e.key);
    }
    return removed;
  }

  /** 当前已建贴图的背景 key（调试 / 测试用） */
  loadedKeys(): string[] { return this.m.entries.filter((e) => isStreamedAsset(e.file) && this.textures.exists(e.key)).map((e) => e.key); }
}
