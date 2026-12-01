/** Seeded random numbers (mulberry32), so expected values from samples stay the same between calls. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** random_int(min, max) of PHP: both ends included. */
export const randInt = (random: () => number, min: number, max: number) => min + Math.floor(random() * (max - min + 1));
