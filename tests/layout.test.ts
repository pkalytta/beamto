import { describe, expect, it } from 'vitest';
import { CHANNEL_IDS, type ChannelId } from '../src/content/channels';
import {
  CAPACITY,
  computeLayout,
  layoutScreenBounds,
  MAX_BOILER_ROOMS,
  MAX_OFFICES,
  ROOM_SIZE,
  type BuildingLayout,
  type OwnedCounts,
  type PlacedObject,
} from '../src/scene/layout';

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
});
