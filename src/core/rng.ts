/**
 * Seedbarer Zufall (Mulberry32). Der Zustand steckt im Spielstand,
 * damit Tests und Balancing-Simulationen reproduzierbar sind.
 */
export interface RngHolder {
  rng: number;
}

/** Zufallszahl in [0, 1). Verändert den Zustand. */
export function random(holder: RngHolder): number {
  const a = (holder.rng + 0x6d2b79f5) | 0;
  holder.rng = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Zufälliges Element einer nicht leeren Liste. */
export function pick<T>(holder: RngHolder, items: readonly T[]): T {
  const item = items[Math.floor(random(holder) * items.length)];
  if (item === undefined) throw new Error('pick() auf leerer Liste');
  return item;
}

/** Würfelt ein Ereignis mit `chancePerSecond` über `dt` Sekunden. */
export function chance(holder: RngHolder, chancePerSecond: number, dt: number): boolean {
  return random(holder) < 1 - Math.exp(-chancePerSecond * dt);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32) | 0;
}
