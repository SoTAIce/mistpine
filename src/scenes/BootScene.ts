import Phaser from 'phaser';
import { createManifestAnims, queueManifest, type Manifest } from '../assets/manifest';
import { createPlaceholders } from '../assets/placeholders';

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
      queueManifest(this, m);
    }
  }

  create(): void {
    const m = this.registry.get('manifest') as Manifest | null;
    for (const k of this.failed) if (this.textures.exists(k)) this.textures.remove(k);
    if (m) createManifestAnims(this, m);
    createPlaceholders(this, m);
    this.registry.set('asset_source', m ? `manifest（${m.entries.length - this.failed.length}/${m.entries.length}）` : '占位图');
    this.scene.start('game');
  }
}
