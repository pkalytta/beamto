import type { MinisterDef } from '../content/politics';

/** Rechteck im 16 × 20-Raster: x, y, Breite, Höhe, Farbe. */
type Px = readonly [number, number, number, number, string];

const INK = '#2B2420';
const SUIT = '#3a3a3a';
const SHIRT = '#F3EBD8';

function hair(m: MinisterDef): Px[] {
  const c = m.hair;
  switch (m.hairStyle) {
    case 'short':
      return [
        [4, 2, 8, 2, c],
        [4, 4, 1, 3, c],
        [11, 4, 1, 3, c],
      ];
    case 'long':
      return [
        [4, 2, 8, 2, c],
        [3, 3, 2, 10, c],
        [11, 3, 2, 10, c],
      ];
    case 'bun':
      return [
        [6, 0, 4, 2, c],
        [4, 2, 8, 2, c],
        [4, 4, 1, 2, c],
        [11, 4, 1, 2, c],
      ];
    case 'bald':
      return [
        [4, 5, 1, 3, c],
        [11, 5, 1, 3, c],
      ];
    case 'curly':
      return [
        [4, 1, 2, 1, c],
        [7, 1, 2, 1, c],
        [10, 1, 2, 1, c],
        [3, 2, 10, 2, c],
        [3, 4, 2, 3, c],
        [11, 4, 2, 3, c],
      ];
  }
}

/**
 * Porträt einer erfundenen Ministerfigur als Pixel-Art (kein Vorbild, keine reale Person): Kopf, Frisur, Brille,
 * dunkler Anzug, Krawatte oder Tuch in der Fantasiefarbe der Partei.
 */
export function MinisterPortrait({
  minister,
  color,
  class: className = 'h-20 w-16',
}: {
  minister: MinisterDef;
  /** Farbe der Partei (Hintergrund und Krawatte). */
  color: string;
  class?: string;
}) {
  const px: Px[] = [
    // Hintergrund in Parteifarbe mit Rahmen
    [0, 0, 16, 20, color],
    // Anzug, Hemd, Krawatte
    [2, 14, 12, 6, SUIT],
    [6, 14, 4, 3, SHIRT],
    [7, 14, 2, 6, color],
    [7, 14, 2, 1, INK],
    // Hals und Kopf
    [7, 12, 2, 2, minister.skin],
    [5, 4, 6, 8, minister.skin],
    [4, 6, 1, 3, minister.skin],
    [11, 6, 1, 3, minister.skin],
    // Augen und Mund
    [6, 7, 1, 1, INK],
    [9, 7, 1, 1, INK],
    [7, 10, 2, 1, '#8a3a2a'],
    ...hair(minister),
  ];
  if (minister.glasses) {
    px.push(
      [5, 6, 3, 1, INK],
      [8, 6, 3, 1, INK],
      [5, 8, 3, 1, INK],
      [8, 8, 3, 1, INK],
      [5, 7, 1, 1, INK],
      [10, 7, 1, 1, INK],
    );
  }
  return (
    <svg
      class={`shrink-0 border-2 border-ink ${className}`}
      viewBox="0 0 16 20"
      shape-rendering="crispEdges"
      role="img"
      aria-label={`Porträt: ${minister.name} (erfundene Figur)`}
    >
      {px.map(([x, y, w, h, fill]) => (
        <rect x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}
