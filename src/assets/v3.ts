// V3 美术（GDD §11 #53 #54）的贴图选择：有 _c 版就用 _c（36×54 原生尺寸），没有就用旧精灵放大 1.5 倍。
// ?oldart 强制用旧美术。
import Phaser from 'phaser';
import { oldArtForced, texScale } from '../core/units';

const OLD = oldArtForced();

/** 角色 / 叠影 / 物件贴图：优先 <key>_c */
export function pickTex(scene: Phaser.Scene, key: string): string {
  if (!OLD && scene.textures.exists(`${key}_c`)) return `${key}_c`;
  return key;
}

/** 暗面变体：<key>_dark，_c 精灵也接受 <名字>_dark_c */
export function darkTex(scene: Phaser.Scene, key: string): string | null {
  const cands = [`${key}_dark`];
  if (/_c$/.test(key)) cands.push(key.replace(/_c$/, '_dark_c'));
  return cands.find((k) => scene.textures.exists(k)) ?? null;
}

/** 设定贴图并按它的规格缩放（旧贴图 ×1.5） */
export function applyTexScale(obj: Phaser.GameObjects.Components.Transform, key: string, mul = 1): void {
  obj.setScale(texScale(key) * mul);
}

export { OLD as OLD_ART };

/** 贴图的帧数和列数（精灵表按帧 '0' 的宽度算列数；普通图片是 1 帧 1 列） */
export function sheetInfo(scene: Phaser.Scene, key: string): { frames: number; columns: number } {
  if (!scene.textures.exists(key)) return { frames: 1, columns: 1 };
  const tex = scene.textures.get(key);
  if (!tex.has('0')) return { frames: 1, columns: 1 };
  const f0 = tex.get('0');
  const w = tex.source[0]?.width ?? f0.width;
  return { frames: Math.max(1, tex.frameTotal - 1), columns: Math.max(1, Math.round(w / f0.width)) };
}
