import { describe, expect, it } from 'vitest';
import { CHANNEL_IDS, channelsForRank, type ChannelId } from '../src/content/channels';
import {
  CAPACITY,
  computeLayout,
  layoutScreenBounds,
  MAX_BOILER_ROOMS,
  MAX_OFFICES,
  MAX_UNIT_OFFICES,
  ROOM_SIZE,
  VACANCY_NOTICE,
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
