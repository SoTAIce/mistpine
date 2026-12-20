import Phaser from 'phaser';
import { createManifestAnims, queueManifest, type Manifest } from '../assets/manifest';
import { createPlaceholders } from '../assets/placeholders';
import { clearDisplays, registerDisplay } from '../core/units';
import { hideLoading, setLoadProgress } from '../ui/loading';

/** 读 manifest 里的美术资源（有就用），缺的全部生成占位图。 */
export class BootScene extends Phaser.Scene {
  failed: string[] = [];
  constructor() { super('boot'); }

  preload(): void {
    const m = this.registry.get('manifest') as Manifest | null;
    if (m) {
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (f: Phaser.Loader.File) => {
        this.failed.push(f.key);
        console.warn(`[assets] 加载失败，改用占位图：${f.key}（${f.src}）`);
      });
      this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => setLoadProgress(p));
      queueManifest(this, m);
    }
  }

  create(): void {
    const m = this.registry.get('manifest') as Manifest | null;
    for (const k of this.failed) if (this.textures.exists(k)) this.textures.remove(k);
    if (m) createManifestAnims(this, m);
    createPlaceholders(this, m);
    this.setupFilters(m);
    this.registry.set('asset_source', m ? `manifest（${m.entries.length - this.failed.length}/${m.entries.length}）` : '占位图');
    setLoadProgress(1, '准备开机……');
    this.scene.start('game');
    // 等游戏场景画出第一帧再淡出
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => hideLoading());
  }

  /**
   * 过滤方式（GDD §11 #55）：画布是高清的，不再全局 pixelArt。
   * manifest 里带 display 的贴图是新美术：登记显示尺寸，用平滑缩放；其余（旧像素美术、占位图）用最近邻放大。
   */
  private setupFilters(m: Manifest | null): void {
    clearDisplays();
    for (const key of this.textures.getTextureKeys()) if (!key.startsWith('__')) setupTextureFilter(this.textures, key, m);
  }
}

/** 单张贴图的过滤方式和显示尺寸登记（开机时逐张调用；按地图加载的背景建好贴图时也调用） */
export function setupTextureFilter(textures: Phaser.Textures.TextureManager, key: string, m: Manifest | null): void {
  const tex = textures.get(key);
  const e = m?.byKey.get(key);
  if (e?.display && tex.source[0]) {
    const src = tex.source[0];
    const fw = e.frame_width ?? src.width, fh = e.frame_height ?? src.height;
    registerDisplay(key, e.display, fw, fh);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  } else tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
