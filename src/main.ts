import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { fetchManifest } from './assets/manifest';
import { DATA, validateData } from './data';

import { VIEW_H, VIEW_W } from './core/units';
export { VIEW_W, VIEW_H };

/** 整数倍缩放：canvas 保持 480×270（V3，GDD §11 #53），CSS 放大 n 倍；DOM UI 用 --z 同步缩放（1 游戏像素 = --z 屏幕像素）。 */
function applyZoom(game: Phaser.Game): void {
  const z = Math.max(1, Math.floor(Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H)));
  game.scale.setZoom(z);
  const stage = document.getElementById('stage')!;
  stage.style.setProperty('--z', String(z));
  stage.style.width = `${VIEW_W * z}px`;
  stage.style.height = `${VIEW_H * z}px`;
}

async function start(): Promise<void> {
  const warnings = validateData(DATA);
  warnings.forEach((w) => console.warn('[data]', w));
  // ?noart：跳过美术资源，只用占位图（调试用）
  const manifest = new URLSearchParams(location.search).has('noart') ? null : await fetchManifest();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#000000',
    scale: { mode: Phaser.Scale.NONE, zoom: 1 },
    input: { gamepad: true },
    fps: { target: 60 },
    scene: [BootScene, GameScene],
    callbacks: {
      preBoot: (g) => g.registry.set('manifest', manifest),
    },
  });
  (window as unknown as { game: Phaser.Game }).game = game;
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('testkit')) void import('./dev/testkit').then((m) => m.installTestkit(game));
  applyZoom(game);
  window.addEventListener('resize', () => applyZoom(game));
}

void start();
