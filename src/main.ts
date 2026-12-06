import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { fetchManifest } from './assets/manifest';
import { DATA, validateData } from './data';
import { debugAllowed } from './ui/debug';
import { hideLoading, setLoadLabel } from './ui/loading';
import { initRecMode } from './ui/rec_mode';
import { trailerRequested, TRAILER_SEED } from './ui/trailer_flag';
import { seededRng } from './core/rng';

import { CANVAS_H, CANVAS_W, VIEW_H, VIEW_W } from './core/units';
export { VIEW_W, VIEW_H };

/**
 * 高清画布（GDD §11 #55）：画布内部固定 1920×1080（低配 1280×720），CSS 缩放到窗口里能放下的最大 16:9（?lowres 时 1280×720）。
 * DOM UI 用 --z 同步缩放：1 个世界单位（视野 320×180）= --z 屏幕像素，可以是小数。
 */
function applyZoom(game: Phaser.Game): void {
  const W = game.scale.width, H = game.scale.height; // 平时 = CANVAS_W×CANVAS_H；?trailer=vertical 时 1080×1920
  const k = Math.min(window.innerWidth / W, window.innerHeight / H);
  game.scale.setZoom(k);
  const stage = document.getElementById('stage')!;
  stage.style.setProperty('--z', String((W * k) / VIEW_W));
  stage.style.width = `${W * k}px`;
  stage.style.height = `${H * k}px`;
}

async function start(): Promise<void> {
  const warnings = validateData(DATA);
  warnings.forEach((w) => console.warn('[data]', w));
  // ?noart：跳过美术资源，只用占位图（调试用）
  setLoadLabel('正在读素材清单……');
  const manifest = new URLSearchParams(location.search).has('noart') ? null : await fetchManifest();
  if (!manifest) hideLoading();
  // 预告片模式（docs/marketing/trailer_design.md §11.4）：随机数在建游戏之前就换成带种子的，竖版画布 1080×1920
  const trailer = trailerRequested();
  if (trailer) Math.random = seededRng(TRAILER_SEED);
  const vertical = trailer === 'vertical';

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: vertical ? 1080 : CANVAS_W,
    height: vertical ? 1920 : CANVAS_H,
    // 不全局 pixelArt：新素材平滑缩放，旧像素素材在 BootScene 里逐贴图设最近邻
    pixelArt: false,
    antialias: true,
    roundPixels: false,
    backgroundColor: '#000000',
    scale: { mode: Phaser.Scale.NONE, zoom: 1 },
    input: { gamepad: true },
    fps: { target: 60 },
    scene: [BootScene, GameScene],
    callbacks: {
      preBoot: (g) => g.registry.set('manifest', manifest),
    },
    // 预告片要逐帧截图：保留绘图缓冲区（只在 ?trailer 时开，不影响正常游戏性能）
    // Phaser 自己的随机数（Phaser.Math.RND）也按同一个种子
    ...(trailer ? { preserveDrawingBuffer: true, seed: [String(TRAILER_SEED)] } : {}),
  });
  (window as unknown as { game: Phaser.Game }).game = game;
  // 测试工具和 F1 调试面板同一规则：只在开发模式或网址带 ?debug 时加载（正式部署默认不暴露）
  initRecMode();
  if (debugAllowed()) void import('./dev/testkit').then((m) => m.installTestkit(game));
  // 预告片模式：只在带 ?trailer 时懒加载，正常游戏不加载这部分代码
  if (trailer) void import('./dev/trailer').then((m) => m.startTrailer(game, trailer));
  applyZoom(game);
  window.addEventListener('resize', () => applyZoom(game));
}

void start();
