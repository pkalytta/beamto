/**
 * Bebauungsplan des BAMA-Gebäudes (GDD Abschnitt 11).
 *
 * Reine Funktion ohne Phaser: Aus den gekauften Einheiten je Kanal ergibt sich, welche Räume
 * stehen und wo jedes Objekt in der Welt liegt. Der Plan ist stabil: Jede Einheit hat einen
 * festen Platz, der nur von ihrer eigenen Nummer abhängt. Eine weitere Einheit fügt also nur
 * Objekte (und eventuell Räume) hinzu, verschiebt aber nie bestehende.
 */
import type { ChannelId } from '../content/channels';
import { isoToScreen } from './iso';

/** Innenmaß eines Raums in Kacheln. */
export const ROOM_SIZE = 8;
/** Rasterabstand der Räume: Raum plus eine Kachel Flur an den Vorderkanten. */
export const ROOM_PITCH = ROOM_SIZE + 1;
/** Höhe der Außenwände in Pixeln (hintere Gebäudekanten). Innenwände sind niedrig. */
export const WALL_HEIGHT = 40;
export const PARTITION_HEIGHT = 10;

export type RoomKind =
  | 'dienstzimmer'
  | 'buero'
  | 'heizraum'
  | 'reisestelle'
  | 'seminarraum'
  | 'registratur'
  | 'konferenzsaal'
  | 'serverraum';

export type ObjectKind =
  | 'stove'
  | 'bin'
  | 'desk'
  | 'chefdesk'
  | 'cabinet'
  | 'counter'
  | 'suitcase'
  | 'chair'
  | 'flipchart'
  | 'report'
  | 'table'
  | 'screen'
  | 'rack';

export interface Room {
  /** Stabiler Schlüssel, z. B. `buero-2`. */
  readonly id: string;
  readonly kind: RoomKind;
  /** Laufende Nummer innerhalb der Raumart (0-basiert). */
  readonly index: number;
  /** Türschild, kurz. */
  readonly sign: string;
  readonly name: string;
  /** Rasterposition im Bebauungsplan. */
  readonly gx: number;
  readonly gy: number;
  /** Kachelposition der hinteren Ecke. */
  readonly x: number;
  readonly y: number;
  /** Hintere Wand entlang x (bei y) bzw. entlang y (bei x) ist eine Außenwand in voller Höhe. */
  readonly outerWallX: boolean;
  readonly outerWallY: boolean;
}

export interface PlacedObject {
  /** Stabiler Schlüssel, z. B. `kanonenofen#3` oder `deko:konferenzsaal-0:table`. */
  readonly id: string;
  readonly kind: ObjectKind;
  /** Kanal, zu dem das Objekt gehört (für Unfälle), `null` für die Grundausstattung. */
  readonly channel: ChannelId | null;
  /** Nummer der Einheit im Kanal, -1 für Ausstattung ohne eigene Einheit. */
  readonly unit: number;
  readonly room: string;
  /** Kachelposition der hinteren Ecke der Grundfläche. */
  readonly x: number;
  readonly y: number;
  /** Grundfläche in Kacheln. */
  readonly w: number;
  readonly d: number;
  /** Optische Variante (Hemdfarbe, Stapelhöhe …), deterministisch aus der Nummer. */
  readonly variant: number;
  /** Kann angeklickt werden, um einen Schein zu verbrennen. */
  readonly burnable: boolean;
}

export interface Overflow {
  readonly channel: ChannelId;
  /** Einheiten, die nicht mehr einzeln dargestellt werden. */
  readonly count: number;
  /** Raum, in dem das Schild „+N“ hängt. */
  readonly room: string;
}

export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
}

export interface BuildingLayout {
  readonly rooms: readonly Room[];
  readonly objects: readonly PlacedObject[];
  readonly overflow: readonly Overflow[];
  /** Kachelbereich des Gebäudes inklusive Flure. */
  readonly building: TileRect;
  /** Vorplatz neben dem Gebäude (Presse, Übertragungswagen). */
  readonly plaza: TileRect;
}

export type OwnedCounts = Readonly<Record<ChannelId, number>>;

type Slot = readonly [x: number, y: number];

/** Rasterplätze je Raumart in Bauabfolge. Das Dienstzimmer Z 4 steht immer bei (0, 0). */
const PLAN: Readonly<Record<RoomKind, readonly Slot[]>> = {
  dienstzimmer: [[0, 0]],
  buero: [
    [1, 0],
    [2, 0],
    [3, 0],
    [3, 1],
    [3, 3],
  ],
  heizraum: [
    [0, 1],
    [0, 2],
    [1, 2],
    [0, 3],
    [1, 3],
  ],
  reisestelle: [[1, 1]],
  seminarraum: [[2, 1]],
  registratur: [[2, 2]],
  konferenzsaal: [[3, 2]],
  serverraum: [[2, 3]],
};

/** Plätze im Raum (lokale Kacheln) je Objektart. */
const Z4_STOVES: readonly Slot[] = [
  [6, 3],
  [6, 5],
];
const Z4_BINS: readonly Slot[] = [
  [1, 6],
  [2, 6],
  [3, 6],
];
const HEIZ_STOVES: readonly Slot[] = grid([1, 3, 5], [1, 3]);
const HEIZ_BINS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [5, 6]);
const DESKS: readonly Slot[] = [
  [1, 1],
  [4, 1],
  [1, 4],
  [4, 4],
];
const SUITCASES: readonly Slot[] = grid([1, 2, 3, 4, 5], [3, 4, 5, 6]);
const SEMINAR_CHAIRS: readonly Slot[] = grid([2, 3, 4, 5], [3, 4, 5, 6]);
const REPORTS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 3, 5]);
const CONFERENCE_CHAIRS: readonly Slot[] = [
  [2, 2],
  [3, 2],
  [4, 2],
  [5, 2],
  [1, 3],
  [6, 3],
  [1, 4],
  [6, 4],
  [2, 5],
  [3, 5],
  [4, 5],
  [5, 5],
];
const RACKS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [2, 5]);

/** Wie viele Einheiten je Raum sichtbar werden. */
export const CAPACITY = {
  z4Stoves: Z4_STOVES.length,
  z4Bins: Z4_BINS.length,
  heizStoves: HEIZ_STOVES.length,
  heizBins: HEIZ_BINS.length,
  staffPerOffice: DESKS.length,
  suitcases: SUITCASES.length,
  seminarChairs: SEMINAR_CHAIRS.length,
  reports: REPORTS.length,
  conferenceChairs: CONFERENCE_CHAIRS.length,
  racks: RACKS.length,
} as const;

export const MAX_OFFICES = PLAN.buero.length;
export const MAX_BOILER_ROOMS = PLAN.heizraum.length;

const SINGLE_ROOMS: Readonly<
  Record<
    'reisestelle' | 'seminarraum' | 'registratur' | 'konferenzsaal' | 'serverraum',
    { channel: ChannelId; sign: string; name: string }
  >
> = {
  reisestelle: { channel: 'dienstreise', sign: 'R 11', name: 'Reisestelle' },
  seminarraum: { channel: 'fortbildung', sign: 'S 12', name: 'Seminarraum' },
  registratur: { channel: 'gutachten', sign: 'A 13', name: 'Registratur (Gutachten)' },
  konferenzsaal: { channel: 'fachtagung', sign: 'SAAL', name: 'Konferenzsaal' },
  serverraum: { channel: 'lizenzen', sign: 'IT', name: 'Serverraum' },
};

function grid(xs: readonly number[], ys: readonly number[]): Slot[] {
  return ys.flatMap((y) => xs.map((x) => [x, y] as const));
}

/** Kleine deterministische Streuung für Varianten (keine Zufallszahlen in der Szene). */
function variantOf(unit: number, salt: number, modulo: number): number {
  const h = Math.imul(unit + 1, 2654435761) ^ Math.imul(salt + 7, 40503);
  return ((h >>> 0) % 9973) % modulo;
}

function count(owned: OwnedCounts, id: ChannelId): number {
  const n = owned[id] ?? 0;
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

/** Berechnet Räume und Objekte aus den gekauften Einheiten. */
export function computeLayout(owned: OwnedCounts): BuildingLayout {
  const rooms: Room[] = [];
  const objects: PlacedObject[] = [];
  const overflow: Overflow[] = [];

  const addRoom = (kind: RoomKind, index: number, sign: string, name: string): Room => {
    const slot = PLAN[kind][index];
    if (!slot) throw new Error(`Kein Bauplatz für ${kind} ${index}`);
    const [gx, gy] = slot;
    const room: Room = {
      id: `${kind}-${index}`,
      kind,
      index,
      sign,
      name,
      gx,
      gy,
      x: gx * ROOM_PITCH,
      y: gy * ROOM_PITCH,
      outerWallX: gy === 0,
      outerWallY: gx === 0,
    };
    rooms.push(room);
    return room;
  };

  const place = (
    room: Room,
    kind: ObjectKind,
    channel: ChannelId | null,
    unit: number,
    [lx, ly]: Slot,
    w = 1,
    d = 1,
    variant = 0,
  ): void => {
    objects.push({
      id: unit >= 0 && channel ? `${channel}#${unit}` : `deko:${room.id}:${kind}`,
      kind,
      channel,
      unit,
      room: room.id,
      x: room.x + lx,
      y: room.y + ly,
      w,
      d,
      variant,
      burnable: kind === 'stove' || kind === 'bin',
    });
  };

  // Dienstzimmer Z 4: Grundausstattung mit dem Dienstofen, der immer brennt.
  const z4 = addRoom('dienstzimmer', 0, 'Z 4', 'Dienstzimmer Z 4');
  place(z4, 'cabinet', null, -1, [1, 1]);
  place(z4, 'chefdesk', null, -1, [2, 3], 2, 2);
  objects.push({
    id: 'dienstofen',
    kind: 'stove',
    channel: null,
    unit: -1,
    room: z4.id,
    x: z4.x + 5,
    y: z4.y + 1,
    w: 1,
    d: 1,
    variant: 0,
    burnable: true,
  });

  // Öfen und Papierkörbe: zuerst Z 4, dann Heizräume mit festen Plätzen je Einheit.
  const stoves = count(owned, 'kanonenofen');
  const bins = count(owned, 'papierkorb');
  const stoveExtra = Math.max(0, stoves - Z4_STOVES.length);
  const binExtra = Math.max(0, bins - Z4_BINS.length);
  const boilerRooms = Math.min(
    MAX_BOILER_ROOMS,
    Math.max(Math.ceil(stoveExtra / HEIZ_STOVES.length), Math.ceil(binExtra / HEIZ_BINS.length)),
  );
  const heiz: Room[] = [];
  for (let i = 0; i < boilerRooms; i++) {
    heiz.push(addRoom('heizraum', i, `HR ${i + 1}`, `Heizraum ${i + 1}`));
  }

  const placeFired = (
    channel: 'kanonenofen' | 'papierkorb',
    kind: 'stove' | 'bin',
    total: number,
    z4Slots: readonly Slot[],
    roomSlots: readonly Slot[],
  ): void => {
    const visible = Math.min(total, z4Slots.length + MAX_BOILER_ROOMS * roomSlots.length);
    for (let i = 0; i < visible; i++) {
      const v = variantOf(i, kind === 'stove' ? 1 : 2, 3);
      if (i < z4Slots.length) {
        place(z4, kind, channel, i, z4Slots[i]!, 1, 1, v);
      } else {
        const j = i - z4Slots.length;
        const room = heiz[Math.floor(j / roomSlots.length)]!;
        place(room, kind, channel, i, roomSlots[j % roomSlots.length]!, 1, 1, v);
      }
    }
    if (total > visible) {
      overflow.push({ channel, count: total - visible, room: heiz[heiz.length - 1]!.id });
    }
  };
  placeFired('kanonenofen', 'stove', stoves, Z4_STOVES, HEIZ_STOVES);
  placeFired('papierkorb', 'bin', bins, Z4_BINS, HEIZ_BINS);

  // Personal: Jede weitere Sachbearbeitung zieht in ein Büro, alle vier Köpfe wird angebaut.
  const staff = count(owned, 'sachbearbeitung');
  const offices = Math.min(MAX_OFFICES, Math.ceil(staff / DESKS.length));
  const officeRooms: Room[] = [];
  for (let i = 0; i < offices; i++) {
    officeRooms.push(addRoom('buero', i, `Z ${5 + i}`, `Büro Z ${5 + i}`));
  }
  const visibleStaff = Math.min(staff, MAX_OFFICES * DESKS.length);
  for (let i = 0; i < visibleStaff; i++) {
    const room = officeRooms[Math.floor(i / DESKS.length)]!;
    place(room, 'desk', 'sachbearbeitung', i, DESKS[i % DESKS.length]!, 2, 2, variantOf(i, 3, 4));
  }
  if (staff > visibleStaff) {
    overflow.push({
      channel: 'sachbearbeitung',
      count: staff - visibleStaff,
      room: officeRooms[officeRooms.length - 1]!.id,
    });
  }

  // Einzelräume der übrigen Kanäle: ein Raum mit fester Ausstattung und Plätzen je Einheit.
  const single = (
    kind: keyof typeof SINGLE_ROOMS,
    unitKind: ObjectKind,
    slots: readonly Slot[],
    furnish: (room: Room, channel: ChannelId) => void,
  ): void => {
    const { channel, sign, name } = SINGLE_ROOMS[kind];
    const n = count(owned, channel);
    if (n === 0) return;
    const room = addRoom(kind, 0, sign, name);
    furnish(room, channel);
    const visible = Math.min(n, slots.length);
    for (let i = 0; i < visible; i++) {
      place(room, unitKind, channel, i, slots[i]!, 1, 1, variantOf(i, slots.length, 3));
    }
    if (n > visible) overflow.push({ channel, count: n - visible, room: room.id });
  };

  single('reisestelle', 'suitcase', SUITCASES, (room, ch) =>
    place(room, 'counter', ch, -1, [1, 1], 3, 1),
  );
  single('seminarraum', 'chair', SEMINAR_CHAIRS, (room, ch) =>
    place(room, 'flipchart', ch, -1, [6, 1]),
  );
  single('registratur', 'report', REPORTS, () => undefined);
  single('konferenzsaal', 'chair', CONFERENCE_CHAIRS, (room, ch) => {
    place(room, 'table', ch, -1, [2, 3], 4, 2);
    place(room, 'screen', ch, -1, [3, 0], 2, 1);
  });
  single('serverraum', 'rack', RACKS, () => undefined);

  rooms.sort((a, b) => a.gy - b.gy || a.gx - b.gx);

  const maxGx = Math.max(...rooms.map((r) => r.gx));
  const maxGy = Math.max(...rooms.map((r) => r.gy));
  const building: TileRect = {
    x: 0,
    y: 0,
    w: (maxGx + 1) * ROOM_PITCH,
    d: (maxGy + 1) * ROOM_PITCH,
  };
  const plaza: TileRect = { x: building.w + 1, y: 1, w: 5, d: 6 };

  return { rooms, objects, overflow, building, plaza };
}

export interface ScreenRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Bildschirmrechteck (Weltpixel) von Gebäude und Vorplatz, inklusive Wandhöhe. */
export function layoutScreenBounds(layout: BuildingLayout, margin = 8): ScreenRect {
  const corners = [layout.building, layout.plaza].flatMap((r) => [
    isoToScreen(r.x, r.y),
    isoToScreen(r.x + r.w, r.y),
    isoToScreen(r.x, r.y + r.d),
    isoToScreen(r.x + r.w, r.y + r.d),
  ]);
  const minX = Math.min(...corners.map((p) => p.x)) - margin;
  const maxX = Math.max(...corners.map((p) => p.x)) + margin;
  const minY = Math.min(...corners.map((p) => p.y)) - WALL_HEIGHT - margin;
  const maxY = Math.max(...corners.map((p) => p.y)) + margin;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
