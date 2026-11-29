// 穿越过场（src/game/layer_fx.ts）的参数曲线。纯函数，不依赖 Phaser，可单测。

export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * 过场参数随进度 p（0..1）的变化。
 * 前半程：原来那一层慢慢反相成底片、起颗粒，最后整屏"曝光"盖住（burn = 1）。
 * 中点在整屏盖住时换层；后半程：新的一层从曝光色里显影出来，不再反相（反相的突变藏在 burn = 1 底下）。
 */
export function filmCurve(p: number): { invert: number; grain: number; burn: number; slip: number } {
  if (p < 0.5) {
    const q = p / 0.5;
    return { invert: smooth(0, 0.7, q), grain: 0.32 * q, burn: smooth(0.6, 1, q), slip: q > 0.72 && q < 0.8 ? 0.02 : 0 };
  }
  const q = (p - 0.5) / 0.5;
  return { invert: 0, grain: 0.32 * (1 - q), burn: 1 - smooth(0, 0.6, q), slip: q > 0.2 && q < 0.26 ? -0.015 : 0 };
}

