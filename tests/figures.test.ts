import { describe, expect, it } from 'vitest';
import { CHANNEL_IDS, type ChannelId } from '../src/content/channels';
import { placeFigures } from '../src/scene/figures';
import { computeLayout, ROOM_SIZE, type OwnedCounts } from '../src/scene/layout';

function owned(partial: Partial<Record<ChannelId, number>> = {}): OwnedCounts {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, partial[id] ?? 0])) as OwnedCounts;
}

/** Alles voll ausgebaut: jeder Raum mit der größten sichtbaren Ausstattung. */
const FULL = owned(Object.fromEntries(CHANNEL_IDS.map((id) => [id, 999])));
const UNITS = [
  { code: '4.1', staffed: true },
  { code: '4.2', staffed: true },
  { code: '4.3', staffed: false },
  { code: '4.4', staffed: true },
];

describe('Figuren', () => {
  it('stehen nur in Räumen, die es gibt', () => {
    expect(placeFigures(computeLayout(owned()))).toEqual([]);
    const travel = placeFigures(computeLayout(owned({ dienstreise: 1 })));
    expect(travel.map((f) => f.role)).toEqual(['clerk']);
    expect(travel[0]).toMatchObject({ room: 'reisestelle-0', channel: 'dienstreise' });
  });

  it('bringen ab Rang 2 Teeküche, Moderation und Filmteam mit', () => {
    const layout = computeLayout(FULL, { rank: 2, units: UNITS });
    const roles = placeFigures(layout).map((f) => f.role);
    expect(roles).toEqual(
      expect.arrayContaining([
        'clerk',
        'referent',
        'speaker',
        'moderatorin',
        'presenter',
        'camera',
        'coffee',
      ]),
    );
    const coffee = placeFigures(layout).find((f) => f.role === 'coffee');
    expect(coffee?.channel).toBeNull();
  });

  it('stehen im Raum auf Kacheln, die kein Objekt belegt, auch bei vollem Ausbau', () => {
    for (const rank of [1, 2]) {
      const layout = computeLayout(FULL, { rank, units: UNITS });
      const rooms = new Map(layout.rooms.map((r) => [r.id, r]));
      const taken = new Set<string>();
      for (const o of layout.objects) {
        for (let x = o.x; x < o.x + o.w; x++) {
          for (let y = o.y; y < o.y + o.d; y++) taken.add(`${x},${y}`);
        }
      }
      const figures = placeFigures(layout);
      expect(figures.length).toBeGreaterThan(0);
      for (const f of figures) {
        const room = rooms.get(f.room)!;
        expect(f.x).toBeGreaterThan(room.x);
        expect(f.x).toBeLessThan(room.x + ROOM_SIZE);
        expect(f.y).toBeGreaterThan(room.y);
        expect(f.y).toBeLessThan(room.y + ROOM_SIZE);
        expect(taken.has(`${Math.floor(f.x)},${Math.floor(f.y)}`), f.id).toBe(false);
      }
    }
  });

  it('haben stabile, eindeutige Schlüssel', () => {
    const layout = computeLayout(FULL, { rank: 2, units: UNITS });
    const ids = placeFigures(layout).map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(placeFigures(computeLayout(FULL, { rank: 2, units: UNITS })).map((f) => f.id)).toEqual(
      ids,
    );
  });
});
