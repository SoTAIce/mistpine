import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { fetchManifest } from './assets/manifest';
import { DATA, validateData } from './data';
import { debugAllowed } from './ui/debug';
import { addCreatorTips, hideLoading, setLoadLabel } from './ui/loading';
import extrasText from './data/extras_text.json';
import { fitScale, installNoZoom } from './ui/no_zoom';

import { CANVAS_H, CANVAS_W, VIEW_H, VIEW_W } from './core/units';
export { VIEW_W, VIEW_H };

/**
 * 高清画布（GDD §11 #55）：画布内部固定 1920×1080（低配 1280×720），CSS 缩放到窗口里能放下的最大 16:9（?lowres 时 1280×720）。
 * DOM UI 用 --z 同步缩放：1 个世界单位（视野 320×180）= --z 屏幕像素，可以是小数。
 */
function applyZoom(game: Phaser.Game): void {
  const k = fitScale(window.innerWidth, window.innerHeight, CANVAS_W, CANVAS_H);
  game.scale.setZoom(k);
  game.scale.refresh();
  const stage = document.getElementById('stage')!;
  stage.style.setProperty('--z', String((CANVAS_W * k) / VIEW_W));
  stage.style.width = `${CANVAS_W * k}px`;
  stage.style.height = `${CANVAS_H * k}px`;
}

async function start(): Promise<void> {
  addCreatorTips(extrasText.e16_loading_tips.tips); // E16
  const warnings = validateData(DATA);
  warnings.forEach((w) => console.warn('[data]', w));
  // ?noart：跳过美术资源，只用占位图（调试用）
  setLoadLabel('正在读素材清单……');
  const manifest = new URLSearchParams(location.search).has('noart') ? null : await fetchManifest();
  if (!manifest) hideLoading();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: CANVAS_W,
    height: CANVAS_H,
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
  });
  (window as unknown as { game: Phaser.Game }).game = game;
  // 测试工具和 F1 调试面板同一规则：只在开发模式或网址带 ?debug 时加载（正式部署默认不暴露）
  if (debugAllowed()) void import('./dev/testkit').then((m) => m.installTestkit(game));
  applyZoom(game);
  window.addEventListener('resize', () => applyZoom(game));
  // 手机：拦双击 / 捏合放大，页面万一被放大就复位；转屏后延迟再适配（用户反馈拍照时画面突然放大）
  installNoZoom(() => applyZoom(game));
}

void start();
