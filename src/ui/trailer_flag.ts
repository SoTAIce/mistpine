// 预告片模式开关（docs/marketing/trailer_design.md §11.4）：只读网址参数，不依赖 Phaser，正常游戏里只多这几行。
// ?trailer=main（横版 1920×1080）/ ?trailer=vertical（竖版 1080×1920）。真正的预告片代码在 src/dev/trailer/，按需懒加载。

export type TrailerMode = 'main' | 'vertical' | 'demo';

/** 随机数种子：预告片模式下 Math.random 和 Phaser RND 都换成按它初始化的，保证每次输出逐像素一致 */
export const TRAILER_SEED = 1984;

export function trailerRequested(search: string = typeof location !== 'undefined' ? location.search : ''): TrailerMode | null {
  const v = new URLSearchParams(search).get('trailer');
  if (v === null) return null;
  return v === 'vertical' ? 'vertical' : v === 'demo' ? 'demo' : 'main';
}

/** 预告片模式是否开着（GameScene 用它关自动存档等；运行时由 startTrailer 设置） */
export const trailerState = { on: false };
