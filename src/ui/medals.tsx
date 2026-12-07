import type { OrderDef, OrderTier } from '../content/achievements';

/*
 * Verdienstorden als Pixel-Art (GDD 10.1). Alle Formen sind erfunden und bewusst keinem echten
 * staatlichen Orden nachempfunden:
 * - Ehrennadel: bronzene Anstecknadel mit brennendem Geldschein
 * - Verdienstmedaille: silberne Scheibe am Band, darauf ein brennender Geldschein
 * - Verdienstkreuz am Bande: zwei gekreuzte goldene Dienststempel mit Flammen-Plakette
 *
 * Die Raster enthalten nur Füllungen; die dunkle Kontur wird automatisch ergänzt.
 */

const W = 16;
const H = 25;
const OUTLINE = '#2B2420';

/** Band (8 Zeilen): a = Außenfarbe, b = Mittelstreifen. */
const RIBBON = [
  '....aabbbbaa....',
  '....aabbbbaa....',
  '....aabbbbaa....',
  '....aabbbbaa....',
  '....aabbbbaa....',
  '.....abbbba.....',
  '......abba......',
  '.......bb.......',
];

const MEDAL = [
  '.......SS.......',
  '.....ssssss.....',
  '....shhsssss....',
  '...shhssfssss...',
  '...shssfefssS...',
  '...sssfeeefsS...',
  '...ssmmmmmmSS...',
  '...ssmnnmmmSS...',
  '....sSSSSSSS....',
  '.....SSSSSS.....',
];

const CROSS = [
  '.hhh...gg...hhh.',
  '.hhh...gg...hhh.',
  '..ggg..gg..ggg..',
  '...ggg.gg.ggg...',
  '....gGGGGGGg....',
  '....GyyyyyyG....',
  '....GyyffyyG....',
  '....GyfeefyG....',
  '....GyyyyyyG....',
  '....gGGGGGGg....',
  '...ggg....ggg...',
  '..ggg......ggg..',
  '.GGGG......GGGG.',
  '.GGGG......GGGG.',
];

const PIN = [
  '......cccc......',
  '....cchhcccc....',
  '...cchccffccC...',
  '...chccfeefcC...',
  '...cccfeeefcC...',
  '...ccmmmmmmcC...',
  '...ccmnnmmmCC...',
  '....cCCCCCCC....',
  '......CCCC.p....',
  '............p...',
  '.............p..',
];

const METAL: Readonly<Record<string, string>> = {
  // Silber
  s: '#C3C3C3',
  S: '#808080',
  h: '#FFFFFF',
  // Bronze
  c: '#B0703A',
  C: '#7A4A26',
  p: '#808080',
  // Gold
  g: '#E8B53A',
  G: '#9C7A1C',
  y: '#FFCF3F',
  // Motiv
  f: '#F07A22',
  e: '#FFCF3F',
  m: '#7FAF5A',
  n: '#2F7A44',
  k: OUTLINE,
};

/** Gold-Highlights der Stempelgriffe. */
const GOLD_HIGHLIGHT = '#FFE58A';

/** Zeichen, die keine Kontur bekommen (die Nadel). */
const NO_OUTLINE = new Set(['p']);

function place(grid: string[][], rows: readonly string[], top: number): void {
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const line = grid[top + y];
      if (ch !== '.' && line) line[x] = ch;
    });
  });
}

/** Ergänzt eine Kontur um alle gefüllten Pixel (4er-Nachbarschaft). */
function outline(grid: string[][]): void {
  const filled = (x: number, y: number): boolean => {
    const ch = grid[y]?.[x];
    return ch !== undefined && ch !== '.' && ch !== 'K' && !NO_OUTLINE.has(ch);
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const line = grid[y];
      if (!line || line[x] !== '.') continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        line[x] = 'K';
      }
    }
  }
}

function buildGrid(tier: OrderTier): string[][] {
  const grid = Array.from({ length: H }, () => Array<string>(W).fill('.'));
  if (tier === 'nadel') {
    place(grid, PIN, 9);
  } else {
    place(grid, RIBBON, 1);
    place(grid, tier === 'kreuz' ? CROSS : MEDAL, 9);
  }
  outline(grid);
  return grid;
}

const GRIDS: Readonly<Record<OrderTier, string[][]>> = {
  nadel: buildGrid('nadel'),
  medaille: buildGrid('medaille'),
  kreuz: buildGrid('kreuz'),
};

interface Run {
  x: number;
  y: number;
  w: number;
  ch: string;
}

/** Fasst gleichfarbige Pixel einer Zeile zu Rechtecken zusammen. */
function runs(grid: string[][]): Run[] {
  const result: Run[] = [];
  grid.forEach((line, y) => {
    let x = 0;
    while (x < line.length) {
      const ch = line[x] ?? '.';
      let w = 1;
      while (line[x + w] === ch) w++;
      if (ch !== '.') result.push({ x, y, w, ch });
      x += w;
    }
  });
  return result;
}

const RUNS: Readonly<Record<OrderTier, Run[]>> = {
  nadel: runs(GRIDS.nadel),
  medaille: runs(GRIDS.medaille),
  kreuz: runs(GRIDS.kreuz),
};

function colorOf(ch: string, order: OrderDef, locked: boolean): string {
  if (ch === 'K') return locked ? '#808080' : OUTLINE;
  if (locked) return ch === 'a' || ch === 'b' ? '#CDBF9F' : '#D9C49A';
  if (ch === 'a') return order.ribbon[0];
  if (ch === 'b') return order.ribbon[1];
  if (ch === 'h' && order.tier === 'kreuz') return GOLD_HIGHLIGHT;
  return METAL[ch] ?? OUTLINE;
}

/** Ein Verdienstorden als Pixel-Art. Gesperrte Orden erscheinen als blasse Silhouette. */
export function OrderMedal({
  order,
  locked = false,
  class: className,
}: {
  order: OrderDef;
  locked?: boolean;
  class?: string;
}) {
  return (
    <svg
      class={className}
      viewBox={`0 0 ${W} ${H}`}
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      {RUNS[order.tier].map((r) => (
        <rect x={r.x} y={r.y} width={r.w} height={1} fill={colorOf(r.ch, order, locked)} />
      ))}
    </svg>
  );
}

/** Bandschnalle für die Ordensspange: kleines Rechteck in den Bandfarben. */
export function RibbonBar({ order, class: className }: { order: OrderDef; class?: string }) {
  const [outer, inner] = order.ribbon;
  return (
    <svg class={className} viewBox="0 0 12 4" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="12" height="4" fill={outer} />
      <rect x="4" y="0" width="4" height="4" fill={inner} />
      {order.tier !== 'nadel' && <rect x="1" y="0" width="1" height="4" fill={inner} />}
      {order.tier !== 'nadel' && <rect x="10" y="0" width="1" height="4" fill={inner} />}
      {order.tier === 'kreuz' && <rect x="5" y="1" width="2" height="2" fill="#E8B53A" />}
    </svg>
  );
}
