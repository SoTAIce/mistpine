export type Rng = () => number;

/** mulberry32：给调试用的可复现随机数（URL ?seed=123）。 */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFromUrl(): Rng {
  if (typeof location !== 'undefined') {
    const s = new URLSearchParams(location.search).get('seed');
    if (s !== null && s !== '' && !Number.isNaN(Number(s))) return seededRng(Number(s));
  }
  return Math.random;
}

export const rollD20 = (rng: Rng): number => 1 + Math.floor(rng() * 20);
