/**
 * Umgebung der Iso-Szene (GDD 14, TODO „Hintergrund-Isometrie“): Innenhof, Straße, Nachbarblock.
 *
 * Reine Berechnung ohne Phaser, damit sie testbar bleibt. Die Welt ist ein Straßenraster aus Blöcken
 * (`BLOCK` Kacheln, davon `STREET` Kacheln Straßenkorridor: Gehweg, Fahrbahn, Gehweg). Weit draußen füllt
 * ein periodisches Muster aus vier Blocktypen (Amt, Park, Parkplatz mit Nebenstelle, Altbau) den Bildschirm
 * (`fillerCell`). Rund um das BAMA liegt die „Liegenschaft“ (`planSurroundings`), die mit dem Rang wächst:
 *
 * - Rang 1: Innenhof eines Altbaus. Z 4 steht in der hinteren Ecke, ringsum Flügel mit Fenstern.
 * - Ab Rang 2: Liegenschaft mit Zaun, Pförtnerhaus, Schranke, Fahnenmasten (ohne Hoheitszeichen),
 *   Fahrradständern und vorne die Straße mit Bushaltestelle, Laternen und parkenden Autos.
 * - Ab Rang 3: größere Liegenschaft, die Ämter im Nachbarblock bekommen Schilder.
 *
 * Die Liegenschaft liegt auf dem Raster des Füllmusters: Sie ersetzt ganze Blöcke und endet hinten am Anfang
 * eines Straßenkorridors, vorne am Ende des vorderen Korridors. So gehen Straßen nahtlos ins Muster über.
 *
 * Zeichenreihenfolge zwischen den Ebenen: Füllmuster unten, Liegenschaft darüber, Gebäude obenauf. Ein hohes
 * Objekt überdeckt im Bild die Kacheln hinter sich (je 16 px Höhe eine Kachel in x und y). Damit nichts
 * abgeschnitten wird, gilt:
 * - Im Füllmuster halten hohe Objekte Abstand zur Hinterkante jedes Blocks (`fillerSetbackOk`).
 * - In der Liegenschaft entfällt jedes Objekt, das vor einer Gebäudefläche steht und in sie hineinragt
 *   (`blocksView`), oder das auf ihr steht.
 */
import { monthIndex } from '../core/calendar';
import { isoToScreen, TILE_H, TILE_W } from './iso';
import { ROOM_PITCH, type BuildingLayout, type TileRect } from './layout';

/* ------------------------------------------------------------------ Jahreszeit */

export type Season = 'winter' | 'fruehling' | 'sommer' | 'herbst' | 'dezember';
export const SEASONS: readonly Season[] = ['winter', 'fruehling', 'sommer', 'herbst', 'dezember'];

/**
 * Jahreszeit aus dem Spielkalender: Januar und Februar Winter (kahl), März bis Mai Frühling, Juni bis August
 * Sommer, September bis November Herbst (Laub), Dezember mit Schnee und Lichterketten (Dezemberfieber).
 */
export function seasonOf(elapsedInYear: number): Season {
  const m = monthIndex(elapsedInYear);
  if (m === 11) return 'dezember';
  if (m <= 1) return 'winter';
  if (m <= 4) return 'fruehling';
  if (m <= 7) return 'sommer';
  return 'herbst';
}

/* ------------------------------------------------------------------ Raster */

/** Blockraster in Kacheln (Block samt Straßenkorridor). */
export const BLOCK = 32;
/** Straßenkorridor: 1 Gehweg, 4 Fahrbahn, 1 Gehweg. */
export const STREET = 6;
/** Periode des Füllmusters: 2 × 2 Blöcke. */
export const PATTERN = 2 * BLOCK;
/** Größe der Füllmuster-Textur in Pixeln (ein Rechteck, das sich nahtlos wiederholt). */
export const PATTERN_PX = { width: PATTERN * TILE_W, height: PATTERN * TILE_H } as const;

export type GroundKind =
  | 'lawn'
  | 'cobble'
  | 'paving'
  | 'sidewalk'
  | 'road'
  | 'marking'
  | 'curb'
  | 'gravel'
  | 'water'
  | 'asphalt'
  | 'bay'
  | 'bed';

/** Bodenfläche (flach), in Reihenfolge gemalt. */
export interface GroundPatch {
  readonly kind: GroundKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
}

export type ItemKind =
  | 'tree'
  | 'conifer'
  | 'xmastree'
  | 'hedge'
  | 'lantern'
  | 'bench'
  | 'bikerack'
  | 'fence'
  | 'barrier'
  | 'gatehouse'
  | 'flagpole'
  | 'busstop'
  | 'car'
  | 'wing'
  | 'office'
  | 'bins'
  | 'snowman';

/** Höhe über dem Boden in Pixeln (bestimmt, wie weit ein Objekt im Bild nach hinten ragt). */
export const ITEM_HEIGHT: Readonly<Record<ItemKind, number>> = {
  tree: 42,
  conifer: 44,
  xmastree: 58,
  hedge: 8,
  lantern: 40,
  bench: 8,
  bikerack: 12,
  fence: 12,
  barrier: 10,
  gatehouse: 30,
  flagpole: 62,
  busstop: 36,
  car: 18,
  wing: 76,
  office: 80,
  bins: 10,
  snowman: 16,
};

export interface SurroundItem {
  readonly kind: ItemKind;
  /** Hintere Ecke und Grundfläche in Kacheln. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
  /** Höhe in Pixeln. */
  readonly h: number;
  /** Optische Variante (Farbe, Größe, Bauart). */
  readonly variant: number;
  /** Lichterkette (nur im Dezember gesetzt). */
  readonly lights: boolean;
  /** Durchfahrt im Altbauflügel (Tor zur Straße). */
  readonly arch: boolean;
}

/** Beschriftung in der Welt (Nachbarämter, Haltestelle, Pforte). */
export interface SignSpot {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  /** Höhe der Unterkante über dem Boden in Pixeln. */
  readonly z: number;
  readonly style: 'amt' | 'haltestelle' | 'pforte';
}

/** Fahrspur für das vorbeifahrende Auto (entlang y). */
export interface Lane {
  readonly x: number;
  readonly y0: number;
  readonly y1: number;
  /** +1: nach vorne links (Scheinwerfer sichtbar), -1: nach hinten rechts (Rücklichter). */
  readonly dir: 1 | -1;
}

export interface Point3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SurroundingsPlan {
  readonly rank: number;
  readonly season: Season;
  /** Ursprung des Rasters: Beginn eines Straßenkorridors in x und y (Füllmuster-Kachel 0, 0). */
  readonly origin: { readonly x: number; readonly y: number };
  /** Fläche, die die Liegenschaft deckend malt (Kacheln). */
  readonly region: TileRect;
  /** Innenfläche der Liegenschaft (ohne Straßenkorridore). */
  readonly interior: TileRect;
  readonly ground: readonly GroundPatch[];
  /** In Malreihenfolge (hinten zuerst). */
  readonly items: readonly SurroundItem[];
  readonly signs: readonly SignSpot[];
  readonly lanes: readonly Lane[];
  /** Kronenmitte der Laubbäume (für fallende Blätter). */
  readonly crowns: readonly Point3[];
  /** Futterplätze der Tauben. */
  readonly pigeons: readonly { readonly x: number; readonly y: number }[];
  /** Ändert sich, sobald neu gemalt werden muss. */
  readonly key: string;
}

/* ------------------------------------------------------------------ Hilfen */

function item(
  kind: ItemKind,
  x: number,
  y: number,
  w = 1,
  d = 1,
  variant = 0,
  extra: { h?: number; lights?: boolean; arch?: boolean } = {},
): SurroundItem {
  return {
    kind,
    x,
    y,
    w,
    d,
    h: extra.h ?? ITEM_HEIGHT[kind],
    variant,
    lights: extra.lights ?? false,
    arch: extra.arch ?? false,
  };
}

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

/** Kleiner deterministischer Hash für Varianten und Lücken (keine Zufallszahlen in der Szene). */
export function hash2(x: number, y: number, salt = 0): number {
  let h = Math.imul(Math.floor(x) + 374761, 668265263) ^ Math.imul(Math.floor(y) + 9157, 374761393);
  h = Math.imul(h ^ (h >>> 13), 1274126177) ^ Math.imul(salt + 1, 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

function intersects(a: TileRect, b: TileRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
}

/** Ragt `it` im Bild in die Fläche `r` hinein, obwohl es davor steht (oder steht es darauf)? */
export function blocksView(it: SurroundItem, r: TileRect, margin = 0.2): boolean {
  const foot: TileRect = {
    x: it.x - margin,
    y: it.y - margin,
    w: it.w + 2 * margin,
    d: it.d + 2 * margin,
  };
  if (intersects(foot, r)) return true;
  const behind = it.x + it.w <= r.x || it.y + it.d <= r.y;
  if (behind) return false;
  // Ein Objekt der Höhe h überdeckt im Bild die Kacheln bis h/16 hinter sich (in x und in y).
  const s = it.h / TILE_H / 2 + margin;
  const shadow: TileRect = { x: it.x - s, y: it.y - s, w: it.w + s, d: it.d + s };
  return intersects(shadow, r);
}

/**
 * Hält ein Objekt im Füllmuster genug Abstand zur Hinterkante seines Blocks? Dort beginnt die Liegenschaft
 * (oder ein Block, den sie ersetzt), die über das Muster gemalt wird.
 */
export function fillerSetbackOk(it: SurroundItem): boolean {
  const need = it.h / TILE_H / 2 + 0.25;
  const ok = (v: number): boolean => {
    const m = mod(v, BLOCK);
    return m < STREET || m >= STREET + need;
  };
  return ok(it.x) && ok(it.y);
}

/* ------------------------------------------------------------------ Malreihenfolge */

interface Box2 {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function screenBox(it: SurroundItem): Box2 {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  return {
    minX: (it.x - (it.y + it.d)) * hw,
    maxX: (it.x + it.w - it.y) * hw,
    minY: (it.x + it.y) * hh - it.h,
    maxY: (it.x + it.w + it.y + it.d) * hh,
  };
}

/** Steht a im Bild hinter b (a zuerst malen)? */
function behindOf(a: SurroundItem, b: SurroundItem): boolean {
  return a.x + a.w <= b.x + 1e-6 || a.y + a.d <= b.y + 1e-6;
}

function centerDepth(it: SurroundItem): number {
  return it.x + it.w / 2 + it.y + it.d / 2;
}

/**
 * Sortiert Objekte für den Maler: Was hinten steht, kommt zuerst. Große Kästen (Flügel, Ämter) brauchen
 * eine echte Reihenfolge statt einer Tiefenzahl, daher ein topologisches Sortieren über alle Paare,
 * die sich im Bild überschneiden.
 */
export function sortForPainting<T extends SurroundItem>(items: readonly T[]): T[] {
  const n = items.length;
  const boxes = items.map(screenBox);
  const order = items.map((_, i) => i).sort((a, b) => boxes[a]!.minX - boxes[b]!.minX);
  const before: number[][] = items.map(() => []);
  for (let oi = 0; oi < n; oi++) {
    const i = order[oi]!;
    const bi = boxes[i]!;
    for (let oj = oi + 1; oj < n; oj++) {
      const j = order[oj]!;
      const bj = boxes[j]!;
      if (bj.minX >= bi.maxX) break;
      if (bj.minY >= bi.maxY || bi.minY >= bj.maxY) continue;
      const a = items[i]!;
      const b = items[j]!;
      if (behindOf(a, b)) before[j]!.push(i);
      else if (behindOf(b, a)) before[i]!.push(j);
      else if (centerDepth(a) <= centerDepth(b)) before[j]!.push(i);
      else before[i]!.push(j);
    }
  }
  const byDepth = items
    .map((_, i) => i)
    .sort((a, b) => {
      const d = centerDepth(items[a]!) - centerDepth(items[b]!);
      return d !== 0 ? d : a - b;
    });
  const state = new Uint8Array(n);
  const out: T[] = [];
  // Tiefensuche ohne Rekursion: erst alle Vorgänger, dann das Objekt selbst.
  for (const start of byDepth) {
    if (state[start]) continue;
    const stack: [number, number][] = [[start, 0]];
    state[start] = 1;
    while (stack.length > 0) {
      const top = stack[stack.length - 1]!;
      const [node, k] = top;
      const preds = before[node]!;
      if (k < preds.length) {
        top[1] = k + 1;
        const p = preds[k]!;
        if (!state[p]) {
          state[p] = 1;
          stack.push([p, 0]);
        }
      } else {
        stack.pop();
        state[node] = 2;
        out.push(items[node]!);
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ Straßen */

/** Straßenkorridore auf den Rasterlinien `xs` (entlang y) und `ys` (entlang x) innerhalb von `area`. */
function streets(
  area: TileRect,
  xs: readonly number[],
  ys: readonly number[],
  ground: GroundPatch[],
  org: { readonly x: number; readonly y: number },
): void {
  const along = (cx: number): void => {
    ground.push({ kind: 'sidewalk', x: cx, y: area.y, w: STREET, d: area.d });
  };
  const across = (cy: number): void => {
    ground.push({ kind: 'sidewalk', x: area.x, y: cy, w: area.w, d: STREET });
  };
  xs.forEach(along);
  ys.forEach(across);
  for (const cx of xs) ground.push({ kind: 'road', x: cx + 1, y: area.y, w: 4, d: area.d });
  for (const cy of ys) ground.push({ kind: 'road', x: area.x, y: cy + 1, w: area.w, d: 4 });
  // Bordsteine entlang der Fahrbahn, unterbrochen an Kreuzungen
  const crossY = (y: number): boolean => ys.some((cy) => y >= cy && y < cy + STREET);
  const crossX = (x: number): boolean => xs.some((cx) => x >= cx && x < cx + STREET);
  for (const cx of xs) {
    for (let y = area.y; y < area.y + area.d; y++) {
      if (crossY(y)) continue;
      ground.push({ kind: 'curb', x: cx + 0.88, y, w: 0.12, d: 1 });
      ground.push({ kind: 'curb', x: cx + 5, y, w: 0.12, d: 1 });
      if (mod(y - org.y, 2) === 0)
        ground.push({ kind: 'marking', x: cx + 2.96, y: y + 0.2, w: 0.08, d: 1.2 });
    }
  }
  for (const cy of ys) {
    for (let x = area.x; x < area.x + area.w; x++) {
      if (crossX(x)) continue;
      ground.push({ kind: 'curb', x, y: cy + 0.88, w: 1, d: 0.12 });
      ground.push({ kind: 'curb', x, y: cy + 5, w: 1, d: 0.12 });
      if (mod(x - org.x, 2) === 0)
        ground.push({ kind: 'marking', x: x + 0.2, y: cy + 2.96, w: 1.2, d: 0.08 });
    }
  }
}

/* ------------------------------------------------------------------ Füllmuster */

/** Bauplatz eines Amts im Füllmuster: Dort hängt ab Rang 3 das Schild des Nachbaramts. */
export interface OfficeSpot {
  /** Block im Muster (0 oder 1 je Achse). */
  readonly bi: number;
  readonly bj: number;
  /** Ankerpunkt des Schilds in Musterkoordinaten. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface FillerCell {
  readonly ground: readonly GroundPatch[];
  readonly items: readonly SurroundItem[];
  readonly offices: readonly OfficeSpot[];
  readonly crowns: readonly Point3[];
}

let fillerCache: FillerCell | null = null;

/**
 * Ein Musterfeld (PATTERN × PATTERN Kacheln, vier Blöcke) des Stadtviertels ringsum:
 * (0, 0) Amt mit Vorplatz und Fahnenmasten, (1, 0) Park mit Teich, (0, 1) Parkplatz mit Nebenstelle,
 * (1, 1) Altbau-Blockrand mit Innenhof. Unabhängig von der Jahreszeit (die ändert nur die Farben).
 */
export function fillerCell(): FillerCell {
  if (fillerCache) return fillerCache;
  const ground: GroundPatch[] = [];
  const items: SurroundItem[] = [];
  const offices: OfficeSpot[] = [];
  const area: TileRect = { x: 0, y: 0, w: PATTERN, d: PATTERN };
  for (const bx of [0, BLOCK]) {
    for (const by of [0, BLOCK]) {
      ground.push({
        kind: bx === BLOCK && by === BLOCK ? 'cobble' : 'lawn',
        x: bx + STREET,
        y: by + STREET,
        w: BLOCK - STREET,
        d: BLOCK - STREET,
      });
    }
  }
  streets(area, [0, BLOCK], [0, BLOCK], ground, { x: 0, y: 0 });

  // Gehweg-Laternen (nur auf den Rasterstücken, die im Muster bleiben)
  for (const c of [0, BLOCK]) {
    for (const t of [12, 22, 44, 54]) {
      items.push(item('lantern', c + 0.35, t, 0.3, 0.3));
      items.push(item('lantern', t, c + 0.35, 0.3, 0.3));
    }
  }

  // (0, 0) Amt: Riegel mit Vorplatz, Fahnenmasten und Bäumen
  items.push(item('office', 13, 12, 13, 15, 0, { h: 80 }));
  ground.push({ kind: 'paving', x: 26, y: 16, w: 6, d: 7 });
  for (const y of [13.4, 14.8, 16.2]) items.push(item('flagpole', 29.4, y - 1, 0.2, 0.2, 1));
  for (const [x, y] of [
    [9, 9],
    [9, 16],
    [9, 23],
    [9, 29.5],
    [16, 9],
    [23, 9],
    [29.6, 9],
    [16, 29.5],
    [23, 29.5],
    [29.6, 28],
  ] as const) {
    items.push(item('tree', x, y, 1, 1, Math.floor(hash2(x, y, 1) * 3)));
  }
  items.push(item('hedge', 31, 7, 0.7, 8));
  items.push(item('hedge', 31, 24, 0.7, 7.5));
  offices.push({ bi: 0, bj: 0, x: 26, y: 19.5, z: 84 });

  // (1, 0) Park mit Teich, Wegen, Bänken
  ground.push({ kind: 'gravel', x: BLOCK + STREET, y: 18, w: BLOCK - STREET, d: 2 });
  ground.push({ kind: 'gravel', x: 50, y: STREET, w: 2, d: BLOCK - STREET });
  ground.push({ kind: 'water', x: 41, y: 9, w: 6, d: 6 });
  for (const [x, y, k] of [
    [43, 23, 0],
    [46, 27.5, 1],
    [55, 10, 0],
    [59, 14, 2],
    [56, 24.5, 1],
    [61, 29, 0],
    [54.5, 29.5, 2],
    [41.5, 29, 1],
    [61.5, 9.5, 1],
    [48.5, 9.5, 0],
  ] as const) {
    items.push(item(k === 2 ? 'conifer' : 'tree', x, y, 1, 1, Math.floor(hash2(x, y, 2) * 3)));
  }
  items.push(item('bench', 45, 20.3, 1.2, 0.5, 0));
  items.push(item('bench', 57, 20.3, 1.2, 0.5, 0));
  items.push(item('bench', 52.3, 12, 0.5, 1.2, 1));
  items.push(item('lantern', 49.4, 17.4, 0.3, 0.3));
  items.push(item('lantern', 52.3, 26, 0.3, 0.3));

  // (0, 1) Parkplatz mit Nebenstelle
  ground.push({ kind: 'asphalt', x: 8, y: 40, w: 22, d: 10 });
  for (let x = 8; x < 30; x += 2) {
    ground.push({ kind: 'bay', x, y: 40, w: 0.08, d: 3.2 });
    ground.push({ kind: 'bay', x, y: 46.8, w: 0.08, d: 3.2 });
  }
  for (let x = 8; x < 29; x += 2) {
    if (hash2(x, 40, 3) < 0.7)
      items.push(item('car', x + 0.5, 40.4, 1, 2, Math.floor(hash2(x, 1, 4) * 6)));
    if (hash2(x, 47, 3) < 0.6)
      items.push(item('car', x + 0.5, 47.4, 1, 2, Math.floor(hash2(x, 2, 4) * 6)));
  }
  items.push(item('office', 12, 53, 14, 9, 1, { h: 56 }));
  for (const [x, y] of [
    [9, 54],
    [9, 60],
    [28.5, 54],
    [28.5, 60],
    [18, 51],
  ] as const) {
    items.push(item('tree', x, y, 1, 1, Math.floor(hash2(x, y, 5) * 3)));
  }
  items.push(item('hedge', 8, 62.8, 22, 0.7));
  offices.push({ bi: 0, bj: 1, x: 26, y: 57.5, z: 60 });

  // (1, 1) Altbau-Blockrand mit Innenhof
  items.push(item('wing', 43, 43, 19, 4, 0, { h: 72 }));
  items.push(item('wing', 43, 47, 4, 11, 0, { h: 72 }));
  items.push(item('wing', 58, 47, 4, 11, 1, { h: 72, arch: true }));
  items.push(item('wing', 43, 58, 19, 4, 1, { h: 72 }));
  ground.push({ kind: 'lawn', x: 48, y: 48, w: 9, d: 9 });
  items.push(item('tree', 50, 50, 1, 1, 2));
  items.push(item('tree', 54, 53, 1, 1, 0));
  for (const x of [45, 51, 57])
    items.push(item('tree', x, 62.7, 1, 1, Math.floor(hash2(x, 9, 6) * 3)));
  for (const y of [45, 51, 57])
    items.push(item('tree', 62.7, y, 1, 1, Math.floor(hash2(9, y, 6) * 3)));
  offices.push({ bi: 1, bj: 1, x: 62, y: 52.5, z: 78 });

  const crowns = items
    .filter((it) => it.kind === 'tree')
    .map((it) => ({ x: it.x + 0.5, y: it.y + 0.5, z: 30 }));
  fillerCache = { ground, items: sortForPainting(items), offices, crowns };
  return fillerCache;
}

/* ------------------------------------------------------------------ Liegenschaft */

/**
 * Was die Gebäudeflächen je Rang höchstens belegen (Räume, Außengelände, Vorplatz, IT-Fläche, Baustellen).
 * Die Liegenschaft richtet sich danach, damit Straße und Zaun nicht springen, wenn ein Projekt dazukommt.
 */
const RESERVE: Readonly<Record<number, { x: number; y: number }>> = {
  1: { x: 4 * ROOM_PITCH + 10, y: 4 * ROOM_PITCH },
  2: { x: 7 * ROOM_PITCH, y: 7 * ROOM_PITCH },
  3: { x: 9 * ROOM_PITCH, y: 10 * ROOM_PITCH },
};

/** Flächen, die das Gebäude-Bild deckend malt (Räume, Leerstand, Vorplatz, Außenflächen). */
export function occupiedRects(layout: BuildingLayout): TileRect[] {
  // Obergeschosse (ab Rang 4) schweben über dem Haus und decken keinen Boden.
  const rooms = [...layout.rooms, ...layout.vacant]
    .filter((r) => r.level === 0)
    .map((r) => ({
      x: r.x,
      y: r.y,
      w: ROOM_PITCH,
      d: ROOM_PITCH,
    }));
  return [...rooms, layout.plaza, ...layout.grounds];
}

function extentOf(rects: readonly TileRect[]): { x: number; y: number } {
  return {
    x: Math.max(0, ...rects.map((r) => r.x + r.w)),
    y: Math.max(0, ...rects.map((r) => r.y + r.d)),
  };
}

/** Größte Ausdehnung des Gebäudes im Rang (mindestens das, was gerade steht). */
export function reserveFor(layout: BuildingLayout): { x: number; y: number } {
  const now = extentOf(occupiedRects(layout));
  const r = RESERVE[Math.min(layout.rank, 3)] ?? RESERVE[3]!;
  return { x: Math.max(r.x, Math.ceil(now.x)), y: Math.max(r.y, Math.ceil(now.y)) };
}

/** Schlüssel der Eingaben: Rang, Jahreszeit und belegte Flächen. */
export function surroundingsKey(layout: BuildingLayout, season: Season): string {
  const rects = occupiedRects(layout)
    .map((r) => `${r.x},${r.y},${r.w},${r.d}`)
    .sort()
    .join(';');
  return `${layout.rank}|${season}|${rects}`;
}

interface Axis {
  /** Beginn des hinteren Straßenkorridors (Rasterursprung). */
  readonly o: number;
  /** Blöcke in der Liegenschaft. */
  readonly n: number;
  /** Innenfläche von i0 bis i1, danach der vordere Korridor. */
  readonly i0: number;
  readonly i1: number;
}

function axis(min: number, max: number, slackFront: boolean): Axis {
  const n = Math.max(1, Math.ceil((max - min + STREET) / BLOCK));
  const len = n * BLOCK - STREET;
  const i0 = slackFront ? min : max - len;
  return { o: i0 - STREET, n, i0, i1: i0 + len };
}

/** Fiktive Bundesämter im Nachbarblock (frei erfunden). */
export const NEIGHBOUR_NAMES: readonly string[] = [
  'Bundesamt für\nVorläufigkeit',
  'Bundesamt für\nZuständigkeitsklärung',
  'Bundesstelle für\nWiedervorlage',
  'Bundesamt für\nFormularwesen',
  'Bundesamt für\nFristverlängerung',
  'Bundesamt für\nUmlaufverfahren',
];

/** Name der Bushaltestelle vor dem Haus. */
export const BUS_STOP_NAME = 'Haltestelle\nAmtsweg';

/** Wing-Tiefe im Innenhof (Rang 1), Abstand des Altbaus zu Z 4 und Rückstand vor dem Gebäude. */
const WING = 5;
const WING_GAP = 1;
const FRONT_SETBACK = 5;
/** Ab Rang 2: Rasen hinter dem Haus (mindestens) und Vorgarten zwischen Gebäude und Gehweg. */
const BACK = 4;
const FRONT = 6;

/**
 * Plant die Liegenschaft um das Gebäude: Boden, Objekte, Schilder, Fahrspur, Bäume und Tauben.
 * Objekte, die das Gebäude verdecken würden, entfallen (sie „weichen dem Neubau“).
 */
export function planSurroundings(layout: BuildingLayout, season: Season): SurroundingsPlan {
  const rank = layout.rank;
  const reserve = reserveFor(layout);
  const courtyard = rank < 2;
  const ax = courtyard
    ? axis(-WING - WING_GAP, reserve.x + FRONT_SETBACK + WING, true)
    : axis(-BACK, reserve.x + FRONT, false);
  const ay = courtyard
    ? axis(-WING - WING_GAP, reserve.y + FRONT_SETBACK + WING, true)
    : axis(-BACK, reserve.y + FRONT, false);
  const region: TileRect = {
    x: ax.o,
    y: ay.o,
    w: ax.n * BLOCK + STREET,
    d: ay.n * BLOCK + STREET,
  };
  const interior: TileRect = { x: ax.i0, y: ay.i0, w: ax.i1 - ax.i0, d: ay.i1 - ay.i0 };
  const december = season === 'dezember';

  const ground: GroundPatch[] = [];
  const items: SurroundItem[] = [];
  const signs: SignSpot[] = [];
  const pigeons: { x: number; y: number }[] = [];

  ground.push({ kind: courtyard ? 'cobble' : 'lawn', ...interior });
  streets(region, [ax.o, ax.i1], [ay.o, ay.i1], ground, { x: ax.o, y: ay.o });

  // Straßenmöbel auf dem Gehweg an der Liegenschaft: Laternen und parkende Autos
  const sideX = ax.i1; // Gehweg vor der Liegenschaft (entlang y)
  const sideY = ay.i1; // Gehweg vor der Liegenschaft (entlang x)
  const busY0 = courtyard ? Infinity : layout.plaza.y + layout.plaza.d + 2;
  const gate = courtyard
    ? null
    : { y0: layout.plaza.y + 2, y1: layout.plaza.y + layout.plaza.d - 2 };
  for (let y = ay.i0 + 3; y < ay.i1 - 1; y += 8) {
    if (y >= busY0 - 1 && y <= busY0 + 4) continue;
    items.push(item('lantern', sideX + 0.35, y, 0.3, 0.3, 0, { lights: december }));
  }
  for (let x = ax.i0 + 3; x < ax.i1 - 1; x += 8) {
    items.push(item('lantern', x, sideY + 0.35, 0.3, 0.3, 0, { lights: december }));
  }
  for (let y = ay.i0 + 2; y < ay.i1 - 2; y += 2.6) {
    if (y + 2 > busY0 - 1 && y < busY0 + 4) continue;
    if (gate && y + 2 > gate.y0 - 1 && y < gate.y1 + 1) continue;
    if (hash2(sideX, y * 10, 7) < 0.4) continue;
    items.push(item('car', sideX + 1.1, y, 1, 2, Math.floor(hash2(y * 10, 3, 8) * 6)));
  }
  for (let x = ax.i0 + 2; x < ax.i1 - 2; x += 2.6) {
    if (hash2(x * 10, sideY, 9) < 0.45) continue;
    items.push(item('car', x, sideY + 1.1, 2, 1, Math.floor(hash2(x * 10, 5, 8) * 6)));
  }

  if (courtyard) {
    // Rang 1: Innenhof eines Altbaus, Z 4 in der hinteren Ecke
    const { i0: x0, i1: x1 } = ax;
    const { i0: y0, i1: y1 } = ay;
    items.push(item('wing', x0, y0, x1 - x0, WING, 0, { h: 76 }));
    items.push(item('wing', x0, y0 + WING, WING, y1 - y0 - 2 * WING, 1, { h: 76 }));
    items.push(
      item('wing', x1 - WING, y0 + WING, WING, y1 - y0 - 2 * WING, 1, { h: 76, arch: true }),
    );
    items.push(item('wing', x0, y1 - WING, x1 - x0, WING, 0, { h: 76 }));
    const cx0 = x0 + WING;
    const cx1 = x1 - WING;
    const cy0 = y0 + WING;
    const cy1 = y1 - WING;
    // Baumbeete im Raster der künftigen Räume: Sie weichen, sobald dort angebaut wird.
    for (let gx = 0; gx < 5; gx++) {
      for (let gy = 0; gy < 5; gy++) {
        if (gx + gy === 0) continue;
        const bx = gx * ROOM_PITCH + 4;
        const by = gy * ROOM_PITCH + 4;
        if (bx > reserve.x + 2 || by > cy1 - 4) continue;
        if (hash2(gx, gy, 10) < 0.25) continue;
        ground.push({ kind: 'bed', x: bx - 1, y: by - 1, w: 3, d: 3 });
        items.push(item('tree', bx, by, 1, 1, Math.floor(hash2(bx, by, 11) * 3)));
      }
    }
    // Hofparkplatz für Dienstwagen im hinteren Teil des Hofs
    const px0 = reserve.x + FRONT_SETBACK + 2;
    const px1 = cx1 - 2;
    ground.push({ kind: 'asphalt', x: px0, y: cy0 + 2, w: px1 - px0, d: cy1 - cy0 - 5 });
    for (let row = cy0 + 3; row + 2 < cy1 - 3; row += 7) {
      for (let x = px0 + 1; x + 1 < px1; x += 2) {
        ground.push({ kind: 'bay', x, y: row, w: 0.08, d: 2.4 });
        if (hash2(x, row, 16) < 0.55) {
          items.push(item('car', x + 0.5, row + 0.2, 1, 2, Math.floor(hash2(x, row, 17) * 6)));
        }
      }
      ground.push({ kind: 'bed', x: px0 + 1, y: row + 3.2, w: px1 - px0 - 2, d: 1.2 });
      for (let x = px0 + 3; x + 1 < px1; x += 6) {
        items.push(item('tree', x, row + 3.3, 1, 1, Math.floor(hash2(x, row, 18) * 3)));
      }
    }
    items.push(item('bikerack', 20, cy0 + 0.1, 2.2, 0.8, 0));
    items.push(item('bikerack', 23, cy0 + 0.1, 2.2, 0.8, 1));
    items.push(item('bikerack', px0 - 3, cy1 - 1.2, 2.2, 0.8, 2));
    items.push(item('bins', cx0 + 0.1, 22, 0.8, 2.4, 0));
    items.push(item('bins', cx0 + 0.1, 26, 0.8, 2.4, 1));
    items.push(item('bench', 12, cy1 - 1, 1.4, 0.5, 0));
    items.push(item('bench', 30, cy1 - 1, 1.4, 0.5, 0));
    items.push(item('lantern', 21, cy1 - 1, 0.3, 0.3, 0, { lights: december }));
    items.push(item('lantern', px0 - 1.5, cy0 + 12, 0.3, 0.3, 0, { lights: december }));
    items.push(item('lantern', px0 - 1.5, cy1 - 12, 0.3, 0.3, 0, { lights: december }));
    if (december) {
      items.push(item('xmastree', px0 - 3, cy0 + 20, 1.4, 1.4, 0, { lights: true }));
      items.push(item('snowman', 16, cy1 - 3, 0.8, 0.8));
    }
    for (const [px, py] of [
      [11, 7],
      [12.5, 7.8],
      [10.6, 8.4],
      [px0 - 3.5, cy0 + 8],
      [px0 - 4.6, cy0 + 8.8],
      [24, cy1 - 2.2],
    ] as const) {
      pigeons.push({ x: px, y: py });
    }
  } else {
    // Ab Rang 2: Liegenschaft mit Zaun, Pforte, Vorplatz zur Straße und Fahnenmasten
    const { plaza } = layout;
    const fx = ax.i1 - 0.7; // Zaun vorne (entlang y)
    const fy = ay.i1 - 0.7; // Zaun vorne (entlang x)
    const g = gate!;
    const plazaFront = plaza.x + plaza.w;
    const forecourt: TileRect = { x: plazaFront, y: plaza.y, w: ax.i1 - plazaFront, d: plaza.d };
    ground.push({ kind: 'paving', ...forecourt });

    const near = (y: number): boolean => Math.abs(y - (g.y0 + g.y1) / 2) < 9;
    for (let y = ay.i0 + 0.4; y < ay.i1 - 0.8; y += 2) {
      const len = Math.min(2, ay.i1 - 0.7 - y);
      if (y + len > g.y0 && y < g.y1) continue;
      items.push(item('fence', fx, y, 0.12, len, 0, { lights: december && near(y) }));
    }
    for (let x = ax.i0 + 0.4; x < ax.i1 - 0.8; x += 2) {
      const len = Math.min(2, ax.i1 - 0.7 - x);
      items.push(item('fence', x, fy, len, 0.12, 0));
    }
    for (let y = ay.i0 + 0.4; y < ay.i1 - 0.8; y += 2) {
      items.push(item('fence', ax.i0 + 0.3, y, 0.12, Math.min(2, ay.i1 - 0.7 - y), 1));
    }
    for (let x = ax.i0 + 0.4; x < ax.i1 - 0.8; x += 2) {
      items.push(item('fence', x, ay.i0 + 0.3, Math.min(2, ax.i1 - 0.7 - x), 0.12, 1));
    }
    items.push(item('barrier', fx, g.y0, 0.12, g.y1 - g.y0, 0, { lights: december }));
    items.push(item('gatehouse', ax.i1 - 3.4, g.y0 - 3, 2, 2, 0, { lights: december }));
    signs.push({ text: 'Pforte', x: ax.i1 - 1.4, y: g.y0 - 2, z: 34, style: 'pforte' });

    // Hecken und Baumreihe im Vorgarten
    for (let y = ay.i0 + 1; y < ay.i1 - 2; y += 3) {
      if (y + 3 > plaza.y - 4 && y < plaza.y + plaza.d + 1) continue;
      items.push(item('hedge', ax.i1 - 1.8, y, 0.8, 2.6));
    }
    for (let x = ax.i0 + 1; x < ax.i1 - 2; x += 3) {
      items.push(item('hedge', x, ay.i1 - 1.8, 2.6, 0.8));
    }
    for (let y = ay.i0 + 2; y < ay.i1 - 2; y += 5) {
      if (y + 1 > plaza.y - 6 && y < plaza.y + plaza.d + 1) continue;
      items.push(item('tree', ax.i1 - 3.6, y, 1, 1, Math.floor(hash2(3, y, 12) * 3)));
    }
    for (let x = ax.i0 + 2; x < ax.i1 - 4; x += 5) {
      items.push(item('tree', x, ay.i1 - 3.6, 1, 1, Math.floor(hash2(x, 3, 12) * 3)));
    }
    // Fahnenmasten neben dem Vorplatz: Banner im Amtsdesign, keine Hoheitszeichen
    const flags = rank >= 3 ? 5 : 3;
    for (let k = 0; k < flags; k++) {
      items.push(
        item('flagpole', plazaFront + 4.5 + k * 1.6, plaza.y + plaza.d + 0.8, 0.2, 0.2, k % 3),
      );
    }
    items.push(item('bikerack', plazaFront + 2, plaza.y + plaza.d - 1, 2.2, 0.8, 0));
    items.push(item('bikerack', plazaFront + 5, plaza.y + plaza.d - 1, 2.2, 0.8, 1));
    items.push(item('bench', plazaFront + 8, plaza.y + plaza.d - 0.7, 1.4, 0.5, 0));
    if (december) {
      items.push(
        item('xmastree', plazaFront + 7, plaza.y + plaza.d / 2 - 0.7, 1.4, 1.4, 0, {
          lights: true,
        }),
      );
      items.push(item('snowman', ax.i1 - 6, plaza.y + plaza.d + 3, 0.8, 0.8));
    }

    // Bushaltestelle auf dem Gehweg, Schild mit der Pixelschrift
    items.push(item('busstop', sideX + 0.1, busY0, 0.8, 3, 0, { lights: december }));
    signs.push({
      text: BUS_STOP_NAME,
      x: sideX + 0.5,
      y: busY0 + 3.2,
      z: 38,
      style: 'haltestelle',
    });
    for (const [px, py] of [
      [ax.i1 - 4.5, plaza.y + 3],
      [ax.i1 - 5.6, plaza.y + 3.8],
      [ax.i1 - 4.2, plaza.y + 4.6],
      [sideX + 0.4, busY0 - 1.5],
    ] as const) {
      pigeons.push({ x: px, y: py });
    }

    // Garten hinter und neben dem Haus: lockere Baumgruppen, wo (noch) nichts steht
    for (let x = ax.i0 + 3; x < ax.i1 - 6; x += 4) {
      for (let y = ay.i0 + 3; y < ay.i1 - 6; y += 4) {
        const r = hash2(x, y, 13);
        if (r < 0.45) continue;
        const jx = x + Math.floor(hash2(x, y, 14) * 3) * 0.5;
        const jy = y + Math.floor(hash2(x, y, 15) * 3) * 0.5;
        const spot: TileRect = { x: jx - 1, y: jy - 1, w: 3, d: 3 };
        if (intersects(spot, forecourt)) continue;
        if (items.some((it) => intersects(spot, it))) continue;
        items.push(item(r > 0.9 ? 'conifer' : 'tree', jx, jy, 1, 1, Math.floor(r * 30) % 3));
      }
    }

    // Ab Rang 3: Schilder an den Ämtern im Nachbarblock
    if (rank >= 3) signs.push(...neighbourSigns(ax, ay));
  }

  // Nichts darf das Gebäude verdecken oder darauf stehen.
  const occupied = occupiedRects(layout);
  const kept = items.filter((it) => !occupied.some((r) => blocksView(it, r)));
  const solid = kept.filter((it) => it.kind !== 'lantern' && it.kind !== 'flagpole');
  const pigeonsKept = pigeons.filter((p) => {
    const spot: TileRect = { x: p.x - 0.3, y: p.y - 0.3, w: 0.6, d: 0.6 };
    return (
      !occupied.some((r) => intersects(spot, r)) &&
      !solid.some((it) => intersects(spot, { x: it.x, y: it.y, w: it.w, d: it.d }))
    );
  });
  const lanes: Lane[] = [
    { x: sideX + 3.05, y0: region.y - BLOCK, y1: region.y + region.d + BLOCK, dir: 1 },
    { x: sideX + 2.05, y0: region.y - BLOCK, y1: region.y + region.d + BLOCK, dir: -1 },
  ];
  const crowns = kept
    .filter((it) => it.kind === 'tree')
    .map((it) => ({ x: it.x + 0.5, y: it.y + 0.5, z: 30 }));

  return {
    rank,
    season,
    origin: { x: ax.o, y: ay.o },
    region,
    interior,
    ground,
    items: sortForPainting(kept),
    signs,
    lanes,
    crowns,
    pigeons: pigeonsKept,
    key: surroundingsKey(layout, season),
  };
}

/** Schilder an den Ämtern der Blöcke jenseits der vorderen Straßen. */
function neighbourSigns(ax: Axis, ay: Axis): SignSpot[] {
  const cell = fillerCell();
  const spots: { x: number; y: number; z: number; dist: number }[] = [];
  const blocks: [number, number][] = [];
  for (let ky = -1; ky <= ay.n; ky++) blocks.push([ax.n, ky]);
  for (let kx = -1; kx < ax.n; kx++) blocks.push([kx, ay.n]);
  for (const [kx, ky] of blocks) {
    const bi = mod(kx, 2);
    const bj = mod(ky, 2);
    for (const o of cell.offices) {
      if (o.bi !== bi || o.bj !== bj) continue;
      const x = ax.o + kx * BLOCK + (o.x - bi * BLOCK);
      const y = ay.o + ky * BLOCK + (o.y - bj * BLOCK);
      spots.push({ x, y, z: o.z, dist: Math.abs(x - ax.i1) + Math.abs(y - ay.i1) });
    }
  }
  return spots
    .sort((a, b) => a.dist - b.dist)
    .slice(0, NEIGHBOUR_NAMES.length)
    .map((s, i) => ({ text: NEIGHBOUR_NAMES[i]!, x: s.x, y: s.y, z: s.z, style: 'amt' as const }));
}

/* ------------------------------------------------------------------ Bildflächen */

/** Bildrechteck (Weltpixel) einer Kachelfläche samt Höhe darüber. */
export function regionScreenRect(
  r: TileRect,
  above: number,
): { x: number; y: number; width: number; height: number } {
  const left = isoToScreen(r.x, r.y + r.d).x;
  const right = isoToScreen(r.x + r.w, r.y).x;
  const top = isoToScreen(r.x, r.y).y - above;
  const bottom = isoToScreen(r.x + r.w, r.y + r.d).y;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Liegt der Weltpunkt (Pixel) in der Kachelfläche `r` (mit Rand `inset`)? */
export function screenPointInRect(px: number, py: number, r: TileRect, inset = 0): boolean {
  const a = px / (TILE_W / 2);
  const b = py / (TILE_H / 2);
  const x = (a + b) / 2;
  const y = (b - a) / 2;
  return x >= r.x + inset && x <= r.x + r.w - inset && y >= r.y + inset && y <= r.y + r.d - inset;
}

/** Ist das Bildrechteck vollständig von der (deckend gemalten) Kachelfläche `r` überdeckt? */
export function screenRectInside(
  x: number,
  y: number,
  w: number,
  h: number,
  r: TileRect,
  inset = 0.05,
): boolean {
  return (
    screenPointInRect(x, y, r, inset) &&
    screenPointInRect(x + w, y, r, inset) &&
    screenPointInRect(x, y + h, r, inset) &&
    screenPointInRect(x + w, y + h, r, inset)
  );
}

/**
 * Berührt das Bildrechteck die Kachelfläche `r` samt allem, was bis `above` Pixel darüber hinausragt?
 * (Separating-Axis-Test zwischen Rechteck und der nach oben gestreckten Raute.)
 */
export function screenRectTouches(
  x: number,
  y: number,
  w: number,
  h: number,
  r: TileRect,
  above: number,
): boolean {
  // Raute nach oben verschoben bis `above`: Das Rechteck berührt die gestreckte Fläche, wenn es selbst
  // oder seine um bis zu `above` nach unten verschobene Kopie die Raute schneidet.
  const corners = [
    isoToScreen(r.x, r.y),
    isoToScreen(r.x + r.w, r.y),
    isoToScreen(r.x + r.w, r.y + r.d),
    isoToScreen(r.x, r.y + r.d),
  ];
  const rect = { x0: x, y0: y, x1: x + w, y1: y + h + above };
  const minX = Math.min(...corners.map((c) => c.x));
  const maxX = Math.max(...corners.map((c) => c.x));
  const minY = Math.min(...corners.map((c) => c.y));
  const maxY = Math.max(...corners.map((c) => c.y));
  if (rect.x1 <= minX || rect.x0 >= maxX || rect.y1 <= minY || rect.y0 >= maxY) return false;
  // Achsen der Rautenkanten: u = x/16 + y/8 (Kachel x + y) und v = y/8 - x/16 (Kachel y - x) … in Kacheln:
  const proj = (fx: number, fy: number): [number, number] => {
    const vals = [
      [rect.x0, rect.y0],
      [rect.x1, rect.y0],
      [rect.x0, rect.y1],
      [rect.x1, rect.y1],
    ].map(([px, py]) => px! * fx + py! * fy);
    return [Math.min(...vals), Math.max(...vals)];
  };
  // Kachel-x = (px/16 + py/8)/2, Kachel-y = (py/8 - px/16)/2. Die verschobene Kopie ist schon durch
  // die Verlängerung des Rechtecks nach unten erfasst.
  const [ax0, ax1] = proj(1 / TILE_W, 1 / TILE_H);
  const [ay0, ay1] = proj(-1 / TILE_W, 1 / TILE_H);
  if (ax1 <= r.x || ax0 >= r.x + r.w) return false;
  if (ay1 <= r.y || ay0 >= r.y + r.d) return false;
  return true;
}
