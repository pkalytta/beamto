import { describe, expect, it } from 'vitest';
import { CHANNEL_IDS, channelsForRank, type ChannelId } from '../src/content/channels';
import {
  CAPACITY,
  computeLayout,
  layoutScreenBounds,
  MAX_BOILER_ROOMS,
  MAX_OFFICES,
  MAX_UNIT_OFFICES,
  ROOM_PITCH,
  ROOM_SIZE,
  VACANCY_NOTICE,
  type BuildingLayout,
  type OwnedCounts,
  type PlacedObject,
  type TileRect,
} from '../src/scene/layout';
import { PHASE_PILOT } from '../src/content/projects';
import { commissionProject } from '../src/core/projects';
import { createInitialState } from '../src/core/state';
import { isoToScreen } from '../src/scene/iso';
import {
  MAX_SITES,
  MAX_STACK,
  projectSiteLayout,
  siteKey,
  siteSummary,
  STACK_HEIGHT,
  STACK_LEVELS,
  withProjectGrounds,
  type SiteSummary,
} from '../src/scene/projectLayout';

function owned(partial: Partial<Record<ChannelId, number>> = {}): OwnedCounts {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, partial[id] ?? 0])) as OwnedCounts;
}

function ofChannel(layout: BuildingLayout, channel: ChannelId): PlacedObject[] {
  return layout.objects.filter((o) => o.channel === channel && o.unit >= 0);
}

function roomKinds(layout: BuildingLayout): string[] {
  return layout.rooms.map((r) => r.id);
}

/** Einfacher deterministischer Zufall für die Eigenschaftstests. */
function lcg(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Bebauungsplan', () => {
  it('beginnt mit dem Dienstzimmer Z 4 und dem Dienstofen', () => {
    const layout = computeLayout(owned());
    expect(layout.rooms).toHaveLength(1);
    expect(layout.rooms[0]).toMatchObject({ id: 'dienstzimmer-0', sign: 'Z 4', x: 0, y: 0 });
    const stove = layout.objects.find((o) => o.id === 'dienstofen');
    expect(stove).toMatchObject({ kind: 'stove', burnable: true, channel: null });
    expect(layout.overflow).toEqual([]);
  });

  it('baut ab der ersten Sachbearbeitung ein Büro an, alle vier Köpfe ein weiteres', () => {
    expect(roomKinds(computeLayout(owned({ sachbearbeitung: 1 })))).toContain('buero-0');
    const four = computeLayout(owned({ sachbearbeitung: CAPACITY.staffPerOffice }));
    expect(four.rooms.filter((r) => r.kind === 'buero')).toHaveLength(1);
    const five = computeLayout(owned({ sachbearbeitung: CAPACITY.staffPerOffice + 1 }));
    expect(five.rooms.filter((r) => r.kind === 'buero').map((r) => r.sign)).toEqual(['Z 5', 'Z 6']);
    expect(ofChannel(five, 'sachbearbeitung')).toHaveLength(CAPACITY.staffPerOffice + 1);
  });

  it('stellt jeden Ofen und jeden Papierkorb als Objekt auf und baut Heizräume an', () => {
    const small = computeLayout(owned({ kanonenofen: CAPACITY.z4Stoves, papierkorb: 1 }));
    expect(small.rooms).toHaveLength(1);
    expect(ofChannel(small, 'kanonenofen')).toHaveLength(CAPACITY.z4Stoves);
    expect(ofChannel(small, 'papierkorb')).toHaveLength(1);

    const more = computeLayout(owned({ kanonenofen: CAPACITY.z4Stoves + 1 }));
    expect(roomKinds(more)).toContain('heizraum-0');
    const stoves = ofChannel(more, 'kanonenofen');
    expect(stoves).toHaveLength(CAPACITY.z4Stoves + 1);
    expect(stoves.every((o) => o.kind === 'stove' && o.burnable)).toBe(true);
    expect(stoves.at(-1)!.room).toBe('heizraum-0');
  });

  it('gibt den übrigen Kanälen eigene Räume', () => {
    const layout = computeLayout(
      owned({ dienstreise: 2, fortbildung: 1, gutachten: 3, fachtagung: 1, lizenzen: 2 }),
    );
    expect(roomKinds(layout)).toEqual(
      expect.arrayContaining([
        'reisestelle-0',
        'seminarraum-0',
        'registratur-0',
        'konferenzsaal-0',
        'serverraum-0',
      ]),
    );
    expect(ofChannel(layout, 'dienstreise').every((o) => o.kind === 'suitcase')).toBe(true);
    expect(ofChannel(layout, 'gutachten')).toHaveLength(3);
    expect(ofChannel(layout, 'lizenzen').every((o) => o.kind === 'rack')).toBe(true);
    expect(layout.objects.some((o) => o.kind === 'table' && o.channel === 'fachtagung')).toBe(true);
  });

  it('ist deterministisch', () => {
    const counts = owned({ kanonenofen: 17, papierkorb: 9, sachbearbeitung: 7, gutachten: 4 });
    expect(computeLayout(counts)).toEqual(computeLayout(counts));
  });

  it('verschiebt beim Kauf einer weiteren Einheit nichts Bestehendes', () => {
    const rand = lcg(42);
    for (let run = 0; run < 300; run++) {
      const base: Partial<Record<ChannelId, number>> = {};
      for (const id of CHANNEL_IDS) base[id] = Math.floor(rand() * rand() * 60);
      const before = computeLayout(owned(base));
      const id = CHANNEL_IDS[Math.floor(rand() * CHANNEL_IDS.length)]!;
      const after = computeLayout(owned({ ...base, [id]: (base[id] ?? 0) + 1 }));

      const afterObjects = new Map(after.objects.map((o) => [o.id, o]));
      for (const o of before.objects) expect(afterObjects.get(o.id)).toEqual(o);
      const afterRooms = new Map(after.rooms.map((r) => [r.id, r]));
      for (const r of before.rooms) expect(afterRooms.get(r.id)).toEqual(r);
      expect(after.objects.length).toBeGreaterThanOrEqual(before.objects.length);
    }
  });

  it('legt Objekte überschneidungsfrei in ihre Räume', () => {
    const big = Object.fromEntries(CHANNEL_IDS.map((id) => [id, 1000])) as OwnedCounts;
    const layout = computeLayout(big);
    const rooms = new Map(layout.rooms.map((r) => [r.id, r]));
    const occupied = new Set<string>();
    for (const o of layout.objects) {
      const room = rooms.get(o.room)!;
      expect(o.x).toBeGreaterThanOrEqual(room.x);
      expect(o.y).toBeGreaterThanOrEqual(room.y);
      expect(o.x + o.w).toBeLessThanOrEqual(room.x + ROOM_SIZE);
      expect(o.y + o.d).toBeLessThanOrEqual(room.y + ROOM_SIZE);
      for (let x = o.x; x < o.x + o.w; x++) {
        for (let y = o.y; y < o.y + o.d; y++) {
          const key = `${x},${y}`;
          expect(occupied.has(key), `${o.id} auf ${key}`).toBe(false);
          occupied.add(key);
        }
      }
    }
    const positions = new Set(layout.rooms.map((r) => `${r.gx},${r.gy}`));
    expect(positions.size).toBe(layout.rooms.length);
  });

  it('deckelt die Objektzahl und zeigt den Rest als Überhang', () => {
    const layout = computeLayout(owned({ kanonenofen: 500, papierkorb: 500, sachbearbeitung: 99 }));
    const stoves = ofChannel(layout, 'kanonenofen').length;
    expect(stoves).toBe(CAPACITY.z4Stoves + MAX_BOILER_ROOMS * CAPACITY.heizStoves);
    expect(layout.rooms.filter((r) => r.kind === 'heizraum')).toHaveLength(MAX_BOILER_ROOMS);
    expect(layout.rooms.filter((r) => r.kind === 'buero')).toHaveLength(MAX_OFFICES);
    const over = Object.fromEntries(layout.overflow.map((o) => [o.channel, o.count]));
    expect(over.kanonenofen).toBe(500 - stoves);
    expect(over.sachbearbeitung).toBe(99 - MAX_OFFICES * CAPACITY.staffPerOffice);
    expect(layout.objects.length).toBeLessThan(400);
  });

  it('wächst mit dem Gebäude auch im Bildschirmrechteck', () => {
    const small = layoutScreenBounds(computeLayout(owned()));
    const large = layoutScreenBounds(
      computeLayout(Object.fromEntries(CHANNEL_IDS.map((id) => [id, 50])) as OwnedCounts),
    );
    expect(large.width).toBeGreaterThan(small.width);
    expect(large.height).toBeGreaterThan(small.height);
  });

  it('bleibt in Rang 1 ohne Leerstand, Flur und Organigramm', () => {
    const counts = owned({ kanonenofen: 9, sachbearbeitung: 6, gutachten: 2 });
    const plain = computeLayout(counts);
    expect(plain).toEqual(computeLayout(counts, { rank: 1, units: [] }));
    // Sachgebiete gibt es erst ab Rang 2, auch wenn der Spielstand welche enthält.
    expect(
      computeLayout(counts, { rank: 1, units: [{ code: 'SG Z 4.1', staffed: true }] }),
    ).toEqual(plain);
    expect(plain.vacant).toEqual([]);
    expect(plain.corridor).toBeNull();
    expect(plain.rooms.some((r) => r.kind === 'teekueche')).toBe(false);
  });
});

const RANK2_CHANNELS: readonly [ChannelId, string, string][] = [
  ['moderation', 'moderationsraum-0', 'modchart'],
  ['workshop', 'workshopraum-0', 'pinboard'],
  ['broschuere', 'broschuerenlager-0', 'pallet'],
  ['imagefilm', 'filmstudio-0', 'filmcam'],
  ['messestand', 'messegelaende-0', 'booth'],
  ['dienstwagen', 'parkplatz-0', 'limo'],
];

function rank2(
  partial: Partial<Record<ChannelId, number>> = {},
  units: { code: string; staffed: boolean }[] = [],
): BuildingLayout {
  return computeLayout(owned(partial), { rank: 2, units });
}

function sg(n: number, staffed = true): { code: string; staffed: boolean }[] {
  return Array.from({ length: n }, (_, i) => ({ code: `SG Z 4.${i + 1}`, staffed }));
}

describe('Bebauungsplan ab Rang 2 (Referatsflur)', () => {
  it('zeigt sofort den ganzen Grundriss: Dienstzimmer, Teeküche, Leerstand und Flur', () => {
    const layout = rank2();
    expect(layout.rank).toBe(2);
    expect(layout.rooms.map((r) => r.id)).toEqual(['dienstzimmer-0', 'teekueche-0']);
    expect(layout.rooms.find((r) => r.kind === 'teekueche')!.sign).toBe('TK');
    // 5 × 5 im Haus plus zwei Plätze im Außengelände, abzüglich der zwei gebauten Räume
    expect(layout.vacant).toHaveLength(25 + 2 - 2);
    expect(layout.vacant.filter((r) => r.outdoor).every((r) => r.kind === 'freiflaeche')).toBe(
      true,
    );
    expect(layout.vacant.every((r) => r.sign === '')).toBe(true);
    expect(layout.corridor).not.toBeNull();
    expect(layout.objects.some((o) => o.id === 'dienstofen')).toBe(true);
  });

  it('gibt jedem Sachgebiet ein Büro mit Türschild, unbesetzte mit Wiederbesetzungssperre', () => {
    const layout = rank2({}, [
      { code: 'SG Z 4.1', staffed: true },
      { code: 'SG Z 4.2', staffed: false },
    ]);
    const offices = layout.rooms.filter((r) => r.kind === 'sachgebiet');
    expect(offices.map((r) => r.sign)).toEqual(['SG Z 4.1', 'SG Z 4.2']);
    // Die Büros liegen nebeneinander am Referatsflur, direkt vor dem Flur.
    expect(new Set(offices.map((r) => r.gy)).size).toBe(1);
    expect(offices[0]!.y).toBe(layout.corridor!.y + 1);

    const inRoom = (id: string) => layout.objects.filter((o) => o.room === id);
    expect(inRoom('sachgebiet-0').filter((o) => o.kind === 'desk')).toHaveLength(2);
    expect(inRoom('sachgebiet-1').filter((o) => o.kind === 'desk')).toHaveLength(0);
    expect(inRoom('sachgebiet-1').filter((o) => o.kind === 'emptydesk')).toHaveLength(2);
    expect(layout.notices).toEqual([{ room: 'sachgebiet-1', text: VACANCY_NOTICE }]);
  });

  it('wiederbesetzt eine Stelle, ohne Räume zu verschieben', () => {
    const before = rank2({}, [{ code: 'SG Z 4.1', staffed: false }]);
    const after = rank2({}, [{ code: 'SG Z 4.1', staffed: true }]);
    expect(after.rooms).toEqual(before.rooms);
    expect(after.notices).toEqual([]);
    expect(after.objects.filter((o) => o.kind === 'desk')).toHaveLength(2);
  });

  it('baut höchstens so viele Sachgebietsbüros, wie die Leitungsspanne erlaubt', () => {
    const layout = rank2({}, sg(MAX_UNIT_OFFICES + 2));
    expect(layout.rooms.filter((r) => r.kind === 'sachgebiet')).toHaveLength(MAX_UNIT_OFFICES);
  });

  it('gibt den Rang-2-Kanälen eigene Räume mit eigenen Objekten', () => {
    const counts = Object.fromEntries(RANK2_CHANNELS.map(([id]) => [id, 2]));
    const layout = rank2(counts);
    for (const [channel, room, kind] of RANK2_CHANNELS) {
      expect(layout.rooms.map((r) => r.id)).toContain(room);
      const units = ofChannel(layout, channel);
      expect(units, channel).toHaveLength(2);
      expect(units.every((o) => o.kind === kind && o.room === room && !o.burnable)).toBe(true);
    }
    // Fahrbereitschaft und Behörden-Expo liegen im Freien, ohne Wände.
    const outdoor = layout.rooms.filter((r) => r.outdoor).map((r) => r.kind);
    expect(outdoor.sort()).toEqual(['messegelaende', 'parkplatz']);
    expect(layout.rooms.filter((r) => r.outdoor).every((r) => !r.outerWallX && !r.outerWallY)).toBe(
      true,
    );
  });

  it('zeigt über der Sichtgrenze der Rang-2-Räume einen Überhang', () => {
    const layout = rank2({
      broschuere: CAPACITY.pallets + 7,
      dienstwagen: CAPACITY.limos + 2,
      messestand: CAPACITY.booths,
    });
    const over = Object.fromEntries(layout.overflow.map((o) => [o.channel, o]));
    expect(over.broschuere).toMatchObject({ count: 7, room: 'broschuerenlager-0' });
    expect(over.dienstwagen).toMatchObject({ count: 2, room: 'parkplatz-0' });
    expect(over.messestand).toBeUndefined();
    expect(ofChannel(layout, 'broschuere')).toHaveLength(CAPACITY.pallets);
  });

  it('legt auch voll ausgebaut alles überschneidungsfrei ab und füllt den Grundriss lückenlos', () => {
    const big = Object.fromEntries(CHANNEL_IDS.map((id) => [id, 1000])) as OwnedCounts;
    const layout = computeLayout(big, { rank: 2, units: sg(4) });
    const rooms = new Map(layout.rooms.map((r) => [r.id, r]));
    const occupied = new Set<string>();
    for (const o of layout.objects) {
      const room = rooms.get(o.room)!;
      expect(o.x).toBeGreaterThanOrEqual(room.x);
      expect(o.y).toBeGreaterThanOrEqual(room.y);
      expect(o.x + o.w).toBeLessThanOrEqual(room.x + ROOM_SIZE);
      expect(o.y + o.d).toBeLessThanOrEqual(room.y + ROOM_SIZE);
      for (let x = o.x; x < o.x + o.w; x++) {
        for (let y = o.y; y < o.y + o.d; y++) {
          const key = `${x},${y}`;
          expect(occupied.has(key), `${o.id} auf ${key}`).toBe(false);
          occupied.add(key);
        }
      }
    }
    expect(new Set(layout.objects.map((o) => o.id)).size).toBe(layout.objects.length);
    // Voll ausgebaut bleibt kein Leerstand, jeder Rasterplatz ist genau einmal vergeben.
    expect(layout.vacant).toEqual([]);
    const positions = layout.rooms.map((r) => `${r.gx},${r.gy}`);
    expect(new Set(positions).size).toBe(positions.length);
    expect(positions).toHaveLength(25 + 2);
  });

  it('verschiebt auch in Rang 2 beim Kauf nichts Bestehendes', () => {
    const rand = lcg(7);
    for (let run = 0; run < 200; run++) {
      const base: Partial<Record<ChannelId, number>> = {};
      for (const id of CHANNEL_IDS) base[id] = Math.floor(rand() * rand() * 40);
      const units = sg(Math.floor(rand() * 5), rand() < 0.5);
      const before = rank2(base, units);
      const id = CHANNEL_IDS[Math.floor(rand() * CHANNEL_IDS.length)]!;
      const after = rank2({ ...base, [id]: (base[id] ?? 0) + 1 }, units);

      const afterObjects = new Map(after.objects.map((o) => [o.id, o]));
      for (const o of before.objects) expect(afterObjects.get(o.id)).toEqual(o);
      const afterRooms = new Map(after.rooms.map((r) => [r.id, r]));
      for (const r of before.rooms) expect(afterRooms.get(r.id)).toEqual(r);
      // Ein neuer Raum ersetzt genau einen Leerstand.
      expect(after.rooms.length + after.vacant.length).toBe(
        before.rooms.length + before.vacant.length,
      );
    }
  });

  it('zoomt heraus: Der Grundriss ist größer als in Rang 1 und hängt nicht von Käufen ab', () => {
    const fullRank1 = layoutScreenBounds(
      computeLayout(owned(Object.fromEntries(channelsForRank(1).map((id) => [id, 50])))),
    );
    const empty = layoutScreenBounds(rank2());
    const full = layoutScreenBounds(
      computeLayout(Object.fromEntries(CHANNEL_IDS.map((id) => [id, 50])) as OwnedCounts, {
        rank: 2,
        units: sg(4),
      }),
    );
    expect(empty).toEqual(full);
    expect(empty.width).toBeGreaterThan(fullRank1.width);
    expect(empty.height).toBeGreaterThan(fullRank1.height);
    // Das Außengelände ragt nicht über das Haus hinaus: So passt alles bei Zoom ½ in die Szene.
    const house = layoutScreenBounds({ ...rank2(), grounds: [], plaza: rank2().building });
    expect(empty).toEqual(house);
  });
});

// --- Projekte in der Szene (GDD 4.3, 4.3a) ---------------------------------------------

function siteSummaryOf(it: number, legacy: number, bau: number): SiteSummary {
  return {
    it: Array.from({ length: it }, (_, i) => ({
      uid: i + 1,
      sign: i === 0 ? 'PILOT' : 'BEDARF',
      pilot: i === 0,
      halted: false,
    })),
    legacy: Array.from({ length: legacy }, (_, i) => ({
      uid: 100 + i,
      orphaned: false,
      halted: false,
    })),
    bau: Array.from({ length: bau }, (_, i) => ({
      uid: 200 + i,
      short: `Bau ${i}`,
      progress: 0.5,
      section: 2,
      halted: false,
    })),
  };
}

function overlaps(a: TileRect, b: TileRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
}

function inside(p: { x: number; y: number }, r: TileRect): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.d;
}

/** Alles, was im Bebauungsplan schon Fläche belegt (Haus, Vorplatz, Außengelände, Außenräume). */
function occupied(layout: BuildingLayout): TileRect[] {
  const outdoor = [...layout.rooms, ...layout.vacant]
    .filter((r) => r.outdoor)
    .map((r) => ({ x: r.x, y: r.y, w: ROOM_PITCH, d: ROOM_PITCH }));
  return [layout.building, layout.plaza, ...layout.grounds, ...outdoor];
}

describe('Projekte in der Szene', () => {
  it('ohne Projekte bleibt der Bebauungsplan unverändert', () => {
    const layout = computeLayout(owned({ papierkorb: 3 }));
    const site = projectSiteLayout(layout, siteSummaryOf(0, 0, 0));
    expect(site.rects).toEqual([]);
    expect(site.itArea).toBeNull();
    expect(withProjectGrounds(layout, site)).toBe(layout);
  });

  it('Rang 1: IT-Fläche mit Racks und Keller neben dem Haus, ohne Überschneidung', () => {
    for (const o of [owned(), owned({ sachbearbeitung: 12, dienstreise: 4 })]) {
      const layout = computeLayout(o);
      const site = projectSiteLayout(layout, siteSummaryOf(3, 5, 0));
      const area = site.itArea!;
      expect(area).not.toBeNull();
      for (const r of occupied(layout)) expect(overlaps(area, r)).toBe(false);
      expect(site.racks).toHaveLength(3);
      for (const rack of site.racks) {
        expect(inside(rack, area)).toBe(true);
        expect(inside({ x: rack.x + 1, y: rack.y + 1 }, area)).toBe(true);
      }
      const keller = site.keller!;
      expect(inside({ x: keller.x, y: keller.y }, area)).toBe(true);
      expect(inside({ x: keller.x + keller.w, y: keller.y + keller.d }, area)).toBe(true);
      // Racks stehen nicht im Keller
      for (const rack of site.racks) {
        expect(overlaps({ x: rack.x, y: rack.y, w: 1, d: 1 }, keller)).toBe(false);
      }
    }
  });

  it('Altsysteme stapeln sich im Keller, nach oben begrenzt', () => {
    const layout = computeLayout(owned());
    const site = projectSiteLayout(layout, siteSummaryOf(0, MAX_STACK + 10, 0));
    expect(site.itArea).not.toBeNull();
    expect(site.stack).toHaveLength(MAX_STACK);
    const keller = site.keller!;
    for (const s of site.stack) {
      expect(inside(s, keller)).toBe(true);
      expect(inside({ x: s.x + 1, y: s.y + 1 }, keller)).toBe(true);
      expect(s.z % STACK_HEIGHT).toBe(0);
    }
    // Erst die Grundfläche füllen, dann in die Höhe
    const levels = site.stack.map((s) => s.z / STACK_HEIGHT);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(Math.max(...levels)).toBe(STACK_LEVELS - 1);
    // Keine zwei Systeme am selben Platz
    const keys = new Set(site.stack.map((s) => `${s.x}:${s.y}:${s.z}`));
    expect(keys.size).toBe(site.stack.length);
  });

  it('Rang 2: Baustellen und IT-Fläche überschneiden sich nicht und vergrößern das Bild nicht', () => {
    const layout = rank2({ messestand: 1, dienstwagen: 2 }, sg(3));
    const site = projectSiteLayout(layout, siteSummaryOf(4, 6, MAX_SITES + 2));
    expect(site.bau).toHaveLength(MAX_SITES);
    const rects = site.rects;
    expect(rects).toHaveLength(MAX_SITES + 1);
    for (const r of rects) for (const o of occupied(layout)) expect(overlaps(r, o)).toBe(false);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i]!, rects[j]!)).toBe(false);
    }
    // Die Kamera passt weiter wie beim Grundriss: Das Bildrechteck bleibt gleich.
    const before = layoutScreenBounds(layout);
    const after = layoutScreenBounds(withProjectGrounds(layout, site));
    expect(after).toEqual(before);
  });

  it('Rang 1: Die IT-Fläche zählt zu den Kameragrenzen', () => {
    const layout = computeLayout(owned());
    const site = projectSiteLayout(layout, siteSummaryOf(1, 0, 0));
    const b = layoutScreenBounds(withProjectGrounds(layout, site));
    const area = site.itArea!;
    for (const [x, y] of [
      [area.x, area.y],
      [area.x + area.w, area.y],
      [area.x, area.y + area.d],
      [area.x + area.w, area.y + area.d],
    ] as const) {
      const p = isoToScreen(x, y);
      expect(p.x).toBeGreaterThanOrEqual(b.x);
      expect(p.x).toBeLessThanOrEqual(b.x + b.width);
      expect(p.y).toBeGreaterThanOrEqual(b.y);
      expect(p.y).toBeLessThanOrEqual(b.y + b.height);
    }
  });

  it('der Schlüssel ändert sich nur, wenn Flächen dazukommen oder wegfallen', () => {
    expect(siteKey(siteSummaryOf(1, 0, 0))).toBe(siteKey(siteSummaryOf(3, 7, 0)));
    expect(siteKey(siteSummaryOf(0, 0, 0))).not.toBe(siteKey(siteSummaryOf(0, 1, 0)));
    expect(siteKey(siteSummaryOf(1, 0, 1))).not.toBe(siteKey(siteSummaryOf(1, 0, 2)));
    expect(siteKey(siteSummaryOf(1, 0, MAX_SITES))).toBe(
      siteKey(siteSummaryOf(1, 0, MAX_SITES + 3)),
    );
  });

  it('liest Racks, Altsysteme und Baustellen aus dem Spielstand', () => {
    const s = createInitialState(3);
    s.rank = 2;
    s.cash = 1e9;
    s.files = 1e6;
    expect(commissionProject(s, 'passwort')).toBe('ok');
    expect(commissionProject(s, 'fahrrad')).toBe('ok');
    const it = s.projects.active.find((p) => p.type === 'it');
    if (it?.type !== 'it') throw new Error('IT-Projekt fehlt');
    it.phase = PHASE_PILOT;
    s.projects.incident = { target: it.uid, variant: 0, until: 999 };
    const summary = siteSummary(s);
    expect(summary.it).toEqual([{ uid: it.uid, sign: 'STÖRUNG', pilot: true, halted: true }]);
    expect(summary.bau).toHaveLength(1);
    expect(summary.bau[0]!.section).toBe(0);
    s.projects.incident = null;
    expect(siteSummary(s).it[0]!.sign).toBe('PILOT');
  });
});
