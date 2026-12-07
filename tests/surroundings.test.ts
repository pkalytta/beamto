import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { CHANNEL_IDS, type ChannelId } from '../src/content/channels';
import { YEAR_SECONDS } from '../src/content/balance';
import {
  computeLayout,
  type BuildingLayout,
  type LayoutUnit,
  type OwnedCounts,
  type TileRect,
} from '../src/scene/layout';
import { PIXEL_FONT_CHARS } from '../src/scene/pixelFont';
import {
  MAX_SITES,
  projectSiteLayout,
  withProjectGrounds,
  type SiteSummary,
} from '../src/scene/projectLayout';
import {
  BLOCK,
  blocksView,
  BUS_STOP_NAME,
  fillerCell,
  fillerSetbackOk,
  NEIGHBOUR_NAMES,
  occupiedRects,
  PATTERN,
  planSurroundings,
  screenRectInside,
  screenRectTouches,
  seasonOf,
  sortForPainting,
  STREET,
  type Season,
  type SurroundItem,
  type SurroundingsPlan,
} from '../src/scene/surroundingsLayout';

function owned(n: number, only?: readonly ChannelId[]): OwnedCounts {
  return Object.fromEntries(
    CHANNEL_IDS.map((id) => [id, !only || only.includes(id) ? n : 0]),
  ) as OwnedCounts;
}

function summary(it: number, bau: number): SiteSummary {
  return {
    it: Array.from({ length: it }, (_, i) => ({
      uid: i + 1,
      sign: 'PILOT',
      pilot: true,
      halted: false,
    })),
    legacy: [],
    bau: Array.from({ length: bau }, (_, i) => ({
      uid: 200 + i,
      short: `Bau ${i}`,
      progress: 0.5,
      section: 2,
      halted: false,
    })),
  };
}

function rank3Units(): LayoutUnit[] {
  const units: LayoutUnit[] = [];
  for (let r = 0; r < 4; r++) {
    units.push({ code: `Ref. ${r}`, staffed: true, type: 'referat', id: r + 1 });
    for (let s = 0; s < 4; s++) {
      units.push({ code: `SG ${r}.${s}`, staffed: true, type: 'sachgebiet', parent: r + 1 });
    }
  }
  return units;
}

/** Größtes Gebäude eines Rangs: alle Kanäle, volles Organigramm, alle Projektflächen. */
function maxLayout(rank: number, projects = true): BuildingLayout {
  const units =
    rank >= 3
      ? rank3Units()
      : rank === 2
        ? [0, 1, 2, 3].map((i) => ({ code: `SG Z 4.${i + 1}`, staffed: true }))
        : [];
  const base = computeLayout(owned(500), { rank, units });
  if (!projects) return base;
  return withProjectGrounds(base, projectSiteLayout(base, summary(2, rank >= 2 ? MAX_SITES : 0)));
}

function inside(a: TileRect, outer: TileRect): boolean {
  return (
    a.x >= outer.x &&
    a.y >= outer.y &&
    a.x + a.w <= outer.x + outer.w &&
    a.y + a.d <= outer.y + outer.d
  );
}

function kinds(plan: SurroundingsPlan): Set<string> {
  return new Set(plan.items.map((i) => i.kind));
}

const MONTH = BALANCE.monthSeconds;

describe('Hintergrund-Isometrie: Jahreszeiten', () => {
  it('folgt dem Spielkalender', () => {
    const at = (m: number): Season => seasonOf(m * MONTH + 1);
    expect(at(0)).toBe('winter');
    expect(at(1)).toBe('winter');
    expect(at(3)).toBe('fruehling');
    expect(at(6)).toBe('sommer');
    expect(at(9)).toBe('herbst');
    expect(at(10)).toBe('herbst');
    expect(at(11)).toBe('dezember');
    expect(seasonOf(YEAR_SECONDS)).toBe('dezember');
  });
});

describe('Hintergrund-Isometrie: Füllmuster', () => {
  const cell = fillerCell();

  it('hält hohe Objekte von den Hinterkanten der Blöcke fern', () => {
    for (const it of cell.items)
      expect(fillerSetbackOk(it), `${it.kind} ${it.x},${it.y}`).toBe(true);
  });

  it('bleibt im Musterfeld und hat drei Ämter für Schilder', () => {
    for (const it of cell.items) {
      expect(it.x).toBeGreaterThanOrEqual(0);
      expect(it.y).toBeGreaterThanOrEqual(0);
      expect(it.x + it.w).toBeLessThanOrEqual(PATTERN);
      expect(it.y + it.d).toBeLessThanOrEqual(PATTERN);
    }
    expect(cell.offices).toHaveLength(3);
    expect(cell.items.some((i) => i.kind === 'flagpole')).toBe(true);
  });
});

describe('Hintergrund-Isometrie: Liegenschaft', () => {
  for (const rank of [1, 2, 3]) {
    it(`Rang ${rank}: liegt auf dem Raster und umfasst das ganze Gebäude`, () => {
      const layout = maxLayout(rank);
      const plan = planSurroundings(layout, 'sommer');
      expect(plan.region.x).toBe(plan.origin.x);
      expect(plan.region.y).toBe(plan.origin.y);
      expect((plan.region.w - STREET) % BLOCK).toBe(0);
      expect((plan.region.d - STREET) % BLOCK).toBe(0);
      for (const r of occupiedRects(layout)) expect(inside(r, plan.interior)).toBe(true);
    });

    it(`Rang ${rank}: nichts verdeckt das Gebäude oder steht darauf`, () => {
      for (const season of ['sommer', 'dezember'] as const) {
        const layout = maxLayout(rank);
        const plan = planSurroundings(layout, season);
        for (const it of plan.items) {
          for (const r of occupiedRects(layout)) expect(blocksView(it, r, 0)).toBe(false);
        }
        for (const p of plan.pigeons) {
          for (const r of occupiedRects(layout)) {
            const inR = p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.d;
            expect(inR).toBe(false);
          }
        }
      }
    });

    it(`Rang ${rank}: Straße und Zaun springen nicht, wenn Projekte dazukommen`, () => {
      const a = planSurroundings(maxLayout(rank, false), 'sommer');
      const b = planSurroundings(maxLayout(rank, true), 'sommer');
      expect(b.region).toEqual(a.region);
      expect(b.origin).toEqual(a.origin);
    });
  }

  it('Rang 1: Innenhof mit Altbauflügeln, Z 4 in der Ecke, Bäume weichen dem Anbau', () => {
    const small = computeLayout(owned(0));
    const big = maxLayout(1);
    const a = planSurroundings(small, 'sommer');
    const b = planSurroundings(big, 'sommer');
    expect(a.region).toEqual(b.region);
    expect(a.items.filter((i) => i.kind === 'wing')).toHaveLength(4);
    expect(kinds(a).has('busstop')).toBe(false);
    // Z 4 steht in der hinteren Ecke des Hofs: höchstens zwei Kacheln bis zum Flügel
    expect(a.interior.x).toBeGreaterThanOrEqual(-7);
    expect(a.interior.y).toBeGreaterThanOrEqual(-7);
    const trees = (p: SurroundingsPlan): number => p.items.filter((i) => i.kind === 'tree').length;
    expect(trees(a)).toBeGreaterThan(trees(b));
  });

  it('Rang 2: Straße mit Haltestelle, Pforte, Schranke und drei Fahnenmasten', () => {
    const plan = planSurroundings(maxLayout(2), 'sommer');
    const k = kinds(plan);
    for (const kind of ['busstop', 'gatehouse', 'barrier', 'fence', 'lantern', 'car', 'bikerack']) {
      expect(k.has(kind), kind).toBe(true);
    }
    expect(plan.items.filter((i) => i.kind === 'flagpole')).toHaveLength(3);
    expect(plan.signs.map((s) => s.text)).toContain(BUS_STOP_NAME);
    expect(plan.signs.some((s) => s.style === 'amt')).toBe(false);
  });

  it('Rang 3: Nachbarblock mit erfundenen Ämtern jenseits der Straße', () => {
    const plan = planSurroundings(maxLayout(3), 'sommer');
    const amt = plan.signs.filter((s) => s.style === 'amt');
    expect(amt.length).toBeGreaterThanOrEqual(3);
    for (const s of amt) {
      const inRegion =
        s.x > plan.region.x &&
        s.x < plan.region.x + plan.region.w &&
        s.y > plan.region.y &&
        s.y < plan.region.y + plan.region.d;
      expect(inRegion).toBe(false);
    }
    expect(plan.items.filter((i) => i.kind === 'flagpole')).toHaveLength(5);
  });

  it('Schilder kommen mit der Pixelschrift aus', () => {
    const texts = [...NEIGHBOUR_NAMES, BUS_STOP_NAME, 'Pforte'];
    for (const t of texts) {
      for (const ch of t.replace(/\n/g, '')) expect(PIXEL_FONT_CHARS).toContain(ch);
    }
  });

  it('Dezember: Weihnachtsbaum, Lichterketten und Schneemann; Herbst ohne', () => {
    const dec = planSurroundings(maxLayout(2), 'dezember');
    expect(kinds(dec).has('xmastree')).toBe(true);
    expect(kinds(dec).has('snowman')).toBe(true);
    expect(dec.items.some((i) => i.lights)).toBe(true);
    const autumn = planSurroundings(maxLayout(2), 'herbst');
    expect(kinds(autumn).has('xmastree')).toBe(false);
    expect(autumn.items.some((i) => i.lights)).toBe(false);
    expect(autumn.crowns.length).toBeGreaterThan(10);
  });

  it('Fahrspuren liegen auf der Fahrbahn vor der Liegenschaft, vor ihnen steht nichts', () => {
    const plan = planSurroundings(maxLayout(3), 'sommer');
    for (const lane of plan.lanes) {
      expect(lane.x).toBeGreaterThan(plan.interior.x + plan.interior.w + 1);
      expect(lane.x + 1).toBeLessThan(plan.interior.x + plan.interior.w + STREET - 1);
      const laneRect: TileRect = { x: lane.x, y: lane.y0, w: 1, d: lane.y1 - lane.y0 };
      for (const it of plan.items) expect(blocksView(it, laneRect, 0) && it.x > lane.x).toBe(false);
    }
  });
});

describe('Hintergrund-Isometrie: Hilfsfunktionen', () => {
  const box = (x: number, y: number, w: number, d: number, h: number): SurroundItem => ({
    kind: 'office',
    x,
    y,
    w,
    d,
    h,
    variant: 0,
    lights: false,
    arch: false,
  });

  it('sortiert große Kästen vor die Bäume davor', () => {
    const office = box(10, 10, 30, 4, 80);
    // Baum vor dem langen Riegel: kleinere Tiefe als dessen Mitte (26,5 < 37), steht aber davor
    const tree = { ...box(11, 14.5, 1, 1, 40), kind: 'tree' as const };
    const sorted = sortForPainting([tree, office]);
    expect(sorted.indexOf(office)).toBeLessThan(sorted.indexOf(tree));
  });

  it('erkennt Objekte, die vor einer Fläche stehen und hineinragen', () => {
    const r: TileRect = { x: 0, y: 0, w: 10, d: 10 };
    expect(blocksView(box(10.5, 3, 1, 1, 40), r, 0)).toBe(true);
    expect(blocksView(box(14, 3, 1, 1, 40), r, 0)).toBe(false);
    expect(blocksView(box(-3, 3, 1, 1, 80), r, 0)).toBe(false);
    expect(blocksView(box(3, 3, 1, 1, 4), r, 0)).toBe(true);
  });

  it('prüft Bildrechtecke gegen Rauten', () => {
    const r: TileRect = { x: 0, y: 0, w: 10, d: 10 };
    // Mitte der Raute (5, 5) liegt bei (0, 80)
    expect(screenRectInside(-10, 70, 20, 20, r)).toBe(true);
    expect(screenRectInside(-200, 70, 20, 20, r)).toBe(false);
    expect(screenRectTouches(-10, 70, 20, 20, r, 0)).toBe(true);
    expect(screenRectTouches(400, 70, 20, 20, r, 0)).toBe(false);
    // Über der hinteren Spitze nur mit Überstand nach oben
    expect(screenRectTouches(-5, -40, 10, 20, r, 0)).toBe(false);
    expect(screenRectTouches(-5, -40, 10, 20, r, 40)).toBe(true);
  });
});
