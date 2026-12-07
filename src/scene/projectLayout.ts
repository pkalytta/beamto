/**
 * Bebauungsplan der Projekte (GDD 4.3, 4.3a): Serverplatz mit Racks und „PILOT“-Schildern, Keller mit den
 * Altsystemen und ab Rang 2 Baustellen. Rein (kein Phaser), damit es testbar bleibt.
 *
 * Rang 1: IT-Fläche vor dem Vorplatz. Ab Rang 2: IT-Fläche und Baustellen vorne links vor dem Haus und rechts
 * neben dem Außengelände, ohne das Bildrechteck des Hauses zu vergrößern. Die Flächen kommen als zusätzliche Außenflächen in `layout.grounds`, damit
 * Boden, Bordstein und Kameragrenzen ohne Sonderfall stimmen.
 */
import { IT_PHASES, PHASE_PILOT, PROJECT_BALANCE, PROJECT_BY_ID } from '../content/projects';
import type { GameState } from '../core/state';
import { ROOM_PITCH, type BuildingLayout, type TileRect } from './layout';

/** Was die Szene von den Projekten wissen muss. */
export interface SiteSummary {
  readonly it: readonly {
    readonly uid: number;
    readonly sign: string;
    readonly pilot: boolean;
    readonly halted: boolean;
  }[];
  /** Altsysteme in der Reihenfolge des Einzugs (true = ohne Support). */
  readonly legacy: readonly {
    readonly uid: number;
    readonly orphaned: boolean;
    readonly halted: boolean;
  }[];
  readonly bau: readonly {
    readonly uid: number;
    readonly short: string;
    readonly progress: number;
    readonly section: number;
    readonly halted: boolean;
  }[];
}

/** Höchstens so viele Racks, Baustellen und gestapelte Altsysteme werden gezeigt. */
export const MAX_RACKS = 6;
export const MAX_SITES = 4;
export const STACK_COLUMNS = 6;
export const STACK_ROWS = 3;
export const STACK_LEVELS = 3;
export const MAX_STACK = STACK_COLUMNS * STACK_ROWS * STACK_LEVELS;
/** Höhe eines Altsystems im Stapel (Pixel). */
export const STACK_HEIGHT = 10;

export function siteSummary(state: GameState): SiteSummary {
  const pr = state.projects;
  const halted = (uid: number): boolean => pr.incident?.target === uid;
  const it: SiteSummary['it'][number][] = [];
  const bau: SiteSummary['bau'][number][] = [];
  for (const p of pr.active) {
    if (p.type === 'it') {
      const pilot = p.phase === PHASE_PILOT;
      const sign = halted(p.uid)
        ? 'STÖRUNG'
        : pilot
          ? 'PILOT'
          : (IT_PHASES[p.phase]?.short ?? '').toUpperCase();
      it.push({ uid: p.uid, sign, pilot, halted: halted(p.uid) });
    } else {
      bau.push({
        uid: p.uid,
        short: PROJECT_BY_ID[p.def].short,
        progress: p.progress,
        section: Math.min(
          Math.floor(p.progress * PROJECT_BALANCE.sections),
          PROJECT_BALANCE.sections - 1,
        ),
        halted: halted(p.uid),
      });
    }
  }
  return {
    it,
    legacy: pr.legacy.map((l) => ({ uid: l.uid, orphaned: l.orphaned, halted: halted(l.uid) })),
    bau,
  };
}

export interface RackSpot {
  readonly uid: number;
  readonly x: number;
  readonly y: number;
}

export interface StackSpot {
  readonly uid: number;
  readonly x: number;
  readonly y: number;
  /** Höhe über dem Kellerboden in Pixeln. */
  readonly z: number;
}

export interface BauSpot {
  readonly uid: number;
  readonly rect: TileRect;
}

export interface ProjectSiteLayout {
  /** Serverplatz und Keller (null, solange es kein IT-Projekt und kein Altsystem gibt). */
  readonly itArea: TileRect | null;
  readonly keller: TileRect | null;
  readonly racks: readonly RackSpot[];
  readonly stack: readonly StackSpot[];
  readonly bau: readonly BauSpot[];
  /** Alle Flächen, die als Außenfläche in den Bebauungsplan gehen. */
  readonly rects: readonly TileRect[];
}

type Slot = readonly [gx: number, gy: number];

/**
 * Ab Rang 2 liegen die Flächen auf Rasterplätzen, die noch im Bildrechteck des Hauses liegen (vorne links
 * vor dem Haus und rechts neben dem Außengelände): So bleibt die Kamera bei Zoom ½, wie beim Grundriss.
 */
const RANK2_IT: Slot = [3, 5];
const RANK2_BAU: readonly Slot[] = [
  [2, 5],
  [1, 5],
  [2, 6],
  // Zuletzt rechts neben dem Außengelände: Dort steht schon das Behördenschild.
  [6, 2],
];

/** Ab Rang 3 (ganze Etage): vorne vor den Referatsfluren und rechts neben dem Außengelände. */
const RANK3_IT: Slot = [4, 8];
const RANK3_BAU: readonly Slot[] = [
  [3, 8],
  [2, 8],
  [2, 9],
  [8, 2],
];

const slotRect = ([gx, gy]: Slot): TileRect => ({
  x: gx * ROOM_PITCH,
  y: gy * ROOM_PITCH,
  w: ROOM_PITCH,
  d: ROOM_PITCH,
});

/** IT-Fläche: Rang 1 vor dem Vorplatz (eine Kachel Abstand), ab Rang 2 auf festem Rasterplatz. */
export function itAreaRect(layout: BuildingLayout): TileRect {
  if (layout.rank >= 3) return slotRect(RANK3_IT);
  if (layout.rank >= 2) return slotRect(RANK2_IT);
  const { plaza } = layout;
  return { x: plaza.x, y: plaza.y + plaza.d + 1, w: ROOM_PITCH, d: ROOM_PITCH };
}

/** Fläche der i-ten Baustelle (Bauprojekte gibt es erst ab Rang 2). */
export function bauRect(layout: BuildingLayout, i: number): TileRect {
  const slot = layout.rank >= 3 ? RANK3_BAU[i] : layout.rank >= 2 ? RANK2_BAU[i] : undefined;
  if (slot) return slotRect(slot);
  const it = itAreaRect(layout);
  return { ...it, x: it.x + ROOM_PITCH * (i + 1) };
}

/** Schlüssel für den Bebauungsplan: ändert sich nur, wenn Flächen dazukommen oder wegfallen. */
export function siteKey(summary: SiteSummary): string {
  const it = summary.it.length > 0 || summary.legacy.length > 0 ? 1 : 0;
  return `${it}:${Math.min(summary.bau.length, MAX_SITES)}`;
}

export function projectSiteLayout(layout: BuildingLayout, summary: SiteSummary): ProjectSiteLayout {
  const o = itAreaRect(layout);
  const rects: TileRect[] = [];
  let itArea: TileRect | null = null;
  let keller: TileRect | null = null;
  const racks: RackSpot[] = [];
  const stack: StackSpot[] = [];

  if (summary.it.length > 0 || summary.legacy.length > 0) {
    itArea = o;
    rects.push(itArea);
    summary.it.slice(0, MAX_RACKS).forEach((p, i) => {
      // Von rechts nach links, weg von der Baustelle daneben.
      racks.push({ uid: p.uid, x: o.x + 7.25 - i * 1.3, y: o.y + 6.5 });
    });
    // Hinten der Keller, vorne die Racks: So stehen die Schilder nicht vor dem Behördenschild.
    keller = { x: o.x + 1, y: o.y + 1, w: 7, d: 4 };
    summary.legacy.slice(0, MAX_STACK).forEach((l, k) => {
      const col = k % STACK_COLUMNS;
      const row = Math.floor(k / STACK_COLUMNS) % STACK_ROWS;
      const level = Math.floor(k / (STACK_COLUMNS * STACK_ROWS));
      stack.push({
        uid: l.uid,
        x: (keller as TileRect).x + 0.15 + col * 1.1,
        y: (keller as TileRect).y + 0.2 + row * 1.25,
        z: level * STACK_HEIGHT,
      });
    });
  }

  const bau: BauSpot[] = summary.bau.slice(0, MAX_SITES).map((b, i) => {
    const rect = bauRect(layout, i);
    rects.push(rect);
    return { uid: b.uid, rect };
  });

  return { itArea, keller, racks, stack, bau, rects };
}

/** Bebauungsplan mit den Projektflächen als zusätzliche Außenflächen. */
export function withProjectGrounds(
  layout: BuildingLayout,
  site: ProjectSiteLayout,
): BuildingLayout {
  if (site.rects.length === 0) return layout;
  return { ...layout, grounds: [...layout.grounds, ...site.rects] };
}
