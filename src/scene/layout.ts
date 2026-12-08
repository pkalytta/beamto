/**
 * Bebauungsplan des BAMA-Gebäudes (GDD Abschnitt 11).
 *
 * Reine Funktion ohne Phaser: Aus den gekauften Einheiten je Kanal ergibt sich, welche Räume
 * stehen und wo jedes Objekt in der Welt liegt. Der Plan ist stabil: Jede Einheit hat einen
 * festen Platz, der nur von ihrer eigenen Nummer abhängt. Eine weitere Einheit fügt also nur
 * Objekte (und eventuell Räume) hinzu, verschiebt aber nie bestehende.
 *
 * Ab Rang 2 (Referatsleitung) zoomt die Szene heraus: Der ganze Grundriss des Referats steht,
 * leere Rasterplätze erscheinen als Leerstand. Vor dem Rang-1-Block verläuft der Referatsflur mit
 * den Büros der Sachgebiete (Türschild = Kürzel aus dem Organigramm) und der Teeküche. Rechts
 * liegen die Räume der Rang-2-Kanäle und das Außengelände (Fahrbereitschaft, Behörden-Expo, Vorplatz).
 *
 * Ab Rang 3 (Abteilungsleitung) steht eine ganze Etage: Vor dem Referatsflur von Z 4 liegen die Flure der
 * weiteren Referate (vorne links die Referatsleitung, daneben die Sachgebiete), rechts eine Spalte mit den
 * Räumen der Rang-3-Kanäle und ganz hinten rechts die Abteilungsleitung mit Vorzimmer. Das Außengelände rückt
 * eine Spalte nach rechts und bekommt das Containerdorf des Interimsquartiers.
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
  | 'serverraum'
  // Rang 2
  | 'sachgebiet'
  | 'teekueche'
  | 'moderationsraum'
  | 'workshopraum'
  | 'broschuerenlager'
  | 'filmstudio'
  | 'messegelaende'
  | 'parkplatz'
  // Rang 3
  | 'referatsleitung'
  | 'abteilungsleitung'
  | 'vorzimmer'
  | 'agraum'
  | 'kartonlager'
  | 'foyer'
  | 'strategieraum'
  | 'antragsportal'
  | 'modellraum'
  | 'containerdorf'
  // Leere Rasterplätze ab Rang 2: nur Boden und Wände, keine Objekte
  | 'leerstand'
  | 'freiflaeche';

/** Raumarten unter freiem Himmel: keine Wände, kein Flur, Asphalt statt Teppich. */
const OUTDOOR_KINDS: ReadonlySet<RoomKind> = new Set<RoomKind>([
  'messegelaende',
  'parkplatz',
  'containerdorf',
  'freiflaeche',
]);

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
  | 'rack'
  // Rang 2
  | 'emptydesk'
  | 'kitchen'
  | 'fridge'
  | 'bistro'
  | 'modchart'
  | 'pinboard'
  | 'pallet'
  | 'altpapier'
  | 'filmcam'
  | 'greenscreen'
  | 'booth'
  | 'limo'
  // Rang 3
  | 'crate'
  | 'stehtisch'
  | 'buffet'
  | 'canvas'
  | 'terminal'
  | 'barrier'
  | 'modell'
  | 'container';

export interface Room {
  /** Stabiler Schlüssel, z. B. `buero-2`. */
  readonly id: string;
  readonly kind: RoomKind;
  /** Laufende Nummer innerhalb der Raumart (0-basiert). */
  readonly index: number;
  /** Türschild, kurz. Leer bei Leerstand und Freifläche. */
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
  /** Unter freiem Himmel (Parkplatz, Messegelände): ohne Wände und Flur. */
  readonly outdoor: boolean;
}

export interface PlacedObject {
  /** Stabiler Schlüssel, z. B. `kanonenofen#3` oder `deko:konferenzsaal-0:table`. */
  readonly id: string;
  readonly kind: ObjectKind;
  /** Kanal, zu dem das Objekt gehört (für Unfälle und die Auswahl), `null` für die Grundausstattung. */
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

/** Aushang in einem Raum, z. B. „Wiederbesetzungssperre“ an einem unbesetzten Sachgebiet. */
export interface Notice {
  readonly room: string;
  readonly text: string;
}

export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
}

export interface BuildingLayout {
  /** Rang, für den der Plan gilt (bestimmt den Grundriss). */
  readonly rank: number;
  readonly rooms: readonly Room[];
  /** Leere Rasterplätze im Grundriss (erst ab Rang 2): Leerstand drinnen, Freifläche draußen. */
  readonly vacant: readonly Room[];
  readonly objects: readonly PlacedObject[];
  readonly overflow: readonly Overflow[];
  readonly notices: readonly Notice[];
  /** Kachelbereich des Gebäudes inklusive Flure. */
  readonly building: TileRect;
  /** Vorplatz neben dem Gebäude (Presse, Übertragungswagen, Behördenschild). */
  readonly plaza: TileRect;
  /** Weitere Außenflächen (Asphalt), die zum Bild gehören. */
  readonly grounds: readonly TileRect[];
  /** Referatsflur ab Rang 2 (mit Läufer), sonst null. */
  readonly corridor: TileRect | null;
  /** Alle Flure mit Läufer (ab Rang 3 einer je Referat), der erste ist `corridor`. */
  readonly corridors: readonly TileRect[];
}

export type OwnedCounts = Readonly<Record<ChannelId, number>>;

/** Eine OE aus dem Organigramm, so weit der Bebauungsplan sie braucht. */
export interface LayoutUnit {
  readonly code: string;
  readonly staffed: boolean;
  /** Art der OE (fehlt = Sachgebiet). */
  readonly type?: 'sachgebiet' | 'referat' | 'arbeitsgruppe' | 'abteilung' | 'stabsstelle';
  readonly id?: number;
  /** Übergeordnetes Referat eines Sachgebiets (ab Rang 3). */
  readonly parent?: number | null;
}

/** Was der Bebauungsplan über Rang und Organigramm wissen muss. */
export interface LayoutContext {
  readonly rank: number;
  /** OEs in der Reihenfolge des Organigramms (in Rang 2 nur Sachgebiete). */
  readonly units: readonly LayoutUnit[];
}

const RANK1: LayoutContext = { rank: 1, units: [] };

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
  // Rang 2: Referatsflur vor dem Rang-1-Block, Kanalräume rechts daneben, Außengelände ganz rechts.
  // Rang 2: vier Büros am Referatsflur. Ab Rang 3 je Referat eine Reihe (Platz = 4 × Referat + Nummer).
  sachgebiet: [
    [0, 4],
    [1, 4],
    [2, 4],
    [3, 4],
    ...[5, 6, 7].flatMap((gy) => [1, 2, 3, 4].map((gx) => [gx, gy] as const)),
  ],
  teekueche: [[4, 4]],
  moderationsraum: [[4, 0]],
  workshopraum: [[4, 1]],
  broschuerenlager: [[4, 2]],
  filmstudio: [[4, 3]],
  parkplatz: [[5, 1]],
  messegelaende: [[5, 2]],
  // Rang 3: Referatsleitungen vorne links, Kanalräume in der Spalte rechts, Leitung ganz hinten rechts.
  referatsleitung: [
    [0, 5],
    [0, 6],
    [0, 7],
  ],
  kartonlager: [[5, 0]],
  foyer: [[5, 1]],
  strategieraum: [[5, 2]],
  antragsportal: [[5, 3]],
  modellraum: [[5, 4]],
  agraum: [[5, 5]],
  abteilungsleitung: [[6, 0]],
  vorzimmer: [[6, 1]],
  containerdorf: [[7, 3]],
  leerstand: [],
  freiflaeche: [],
};

/**
 * Grundriss ab Rang 2: 5 × 5 Rasterplätze im Haus, dazu rechts die Außenspalte mit dem Vorplatz.
 * Die Außenspalte beginnt eine Reihe weiter vorn: So ragt sie im Bild weder seitlich noch nach
 * unten über das Haus hinaus, und der ganze Grundriss passt bei Zoom ½ ins Bild.
 */
const RANK2_INDOOR = 5;
const RANK2_OUTDOOR: readonly Slot[] = [
  [5, 1],
  [5, 2],
];
const RANK2_PLAZA: Slot = [5, 3];

/** Grundriss ab Rang 3: 7 × 8 Rasterplätze im Haus, das Außengelände eine Spalte weiter rechts. */
const RANK3_INDOOR_W = 7;
const RANK3_INDOOR_D = 8;
const RANK3_OUTDOOR: readonly Slot[] = [
  [7, 1],
  [7, 2],
  [7, 3],
];
const RANK3_PLAZA: Slot = [7, 4];
/** Rang 3 verlegt das Außengelände (gleiche Raumart, anderer Platz). */
const RANK3_MOVED: Partial<Record<RoomKind, readonly Slot[]>> = {
  parkplatz: [[7, 1]],
  messegelaende: [[7, 2]],
};
/** Referate mit eigenem Flur (außer Z 4, das den alten Referatsflur behält). */
export const MAX_REFERAT_ROWS = 3;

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
// Rang 2
const MOD_CHARTS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 2]);
const STUHLKREIS: readonly Slot[] = [
  [3, 4],
  [4, 4],
  [2, 5],
  [5, 5],
  [3, 6],
  [4, 6],
];
const PINBOARDS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 4]);
const PALLETS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 2, 4, 5]);
const FILM_GEAR: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [4, 6]);
const BOOTHS: readonly Slot[] = grid([0, 3, 6], [1, 5]);
const LIMOS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 5]);
const SG_DESKS: readonly Slot[] = [
  [1, 1],
  [4, 4],
];
// Rang 3
const CRATES: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 2, 4, 5]);
const STEHTISCHE: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [4, 6]);
const CANVASES: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 6]);
const TERMINALS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [1, 3]);
const MODELS: readonly Slot[] = grid([1, 2, 3, 4, 5, 6], [2, 5]);
const CONTAINERS: readonly Slot[] = grid([1, 4], [1, 3, 5, 7]);
/** Moderationswände der Arbeitsgruppen im Sitzungsraum. */
const AG_CHARTS: readonly Slot[] = [
  [1, 1],
  [3, 1],
  [5, 1],
];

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
  modCharts: MOD_CHARTS.length,
  pinboards: PINBOARDS.length,
  pallets: PALLETS.length,
  filmGear: FILM_GEAR.length,
  booths: BOOTHS.length,
  limos: LIMOS.length,
  crates: CRATES.length,
  stehtische: STEHTISCHE.length,
  canvases: CANVASES.length,
  terminals: TERMINALS.length,
  models: MODELS.length,
  containers: CONTAINERS.length,
} as const;

export const MAX_OFFICES = PLAN.buero.length;
export const MAX_BOILER_ROOMS = PLAN.heizraum.length;
/** Büros für Sachgebiete am Referatsflur (Leitungsspanne in Rang 2, ab Rang 3 je Referat). */
export const MAX_UNIT_OFFICES = 4;
/** Aushang an unbesetzten Sachgebieten (GDD 8.6). */
export const VACANCY_NOTICE = 'Wiederbesetzungssperre';

type SingleRoomKind =
  | 'reisestelle'
  | 'seminarraum'
  | 'registratur'
  | 'konferenzsaal'
  | 'serverraum'
  | 'moderationsraum'
  | 'workshopraum'
  | 'broschuerenlager'
  | 'filmstudio'
  | 'messegelaende'
  | 'parkplatz'
  | 'kartonlager'
  | 'foyer'
  | 'strategieraum'
  | 'antragsportal'
  | 'modellraum'
  | 'containerdorf';

const SINGLE_ROOMS: Readonly<
  Record<SingleRoomKind, { channel: ChannelId; sign: string; name: string }>
> = {
  reisestelle: { channel: 'dienstreise', sign: 'R 11', name: 'Reisestelle' },
  seminarraum: { channel: 'fortbildung', sign: 'S 12', name: 'Seminarraum' },
  registratur: { channel: 'gutachten', sign: 'A 13', name: 'Registratur (Gutachten)' },
  konferenzsaal: { channel: 'fachtagung', sign: 'SAAL', name: 'Konferenzsaal' },
  serverraum: { channel: 'lizenzen', sign: 'IT', name: 'Serverraum' },
  moderationsraum: { channel: 'moderation', sign: 'M 21', name: 'Moderationsraum' },
  workshopraum: { channel: 'workshop', sign: 'W 22', name: 'Workshopraum' },
  broschuerenlager: { channel: 'broschuere', sign: 'L 23', name: 'Broschürenlager' },
  filmstudio: { channel: 'imagefilm', sign: 'F 24', name: 'Filmstudio' },
  messegelaende: { channel: 'messestand', sign: 'EXPO', name: 'Behörden-Expo' },
  parkplatz: { channel: 'dienstwagen', sign: 'P', name: 'Fahrbereitschaft' },
  kartonlager: { channel: 'rahmenvertrag', sign: 'K 31', name: 'Lager Rahmenvertrag' },
  foyer: { channel: 'jahresempfang', sign: 'FOYER', name: 'Foyer (Jahresempfang)' },
  strategieraum: { channel: 'leitbild', sign: 'S 33', name: 'Strategieraum „Leitbild 2040“' },
  antragsportal: { channel: 'foerderprogramm', sign: 'IT 34', name: 'Servicestelle Antragsportal' },
  modellraum: { channel: 'modellregion', sign: 'M 35', name: 'Modellraum „Modellregion“' },
  containerdorf: { channel: 'interimsquartier', sign: 'IQ', name: 'Interimsquartier (Container)' },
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

function makeRoom(kind: RoomKind, index: number, sign: string, name: string, slot: Slot): Room {
  const [gx, gy] = slot;
  const outdoor = OUTDOOR_KINDS.has(kind);
  const placeholder = kind === 'leerstand' || kind === 'freiflaeche';
  return {
    id: placeholder ? `${kind}-${gx}-${gy}` : `${kind}-${index}`,
    kind,
    index,
    sign,
    name,
    gx,
    gy,
    x: gx * ROOM_PITCH,
    y: gy * ROOM_PITCH,
    outerWallX: !outdoor && gy === 0,
    outerWallY: !outdoor && gx === 0,
    outdoor,
  };
}

function byGrid(a: Room, b: Room): number {
  return a.gy - b.gy || a.gx - b.gx;
}

/**
 * Berechnet Räume und Objekte aus den gekauften Einheiten. Ohne `context` gilt Rang 1 ohne Organigramm.
 */
export function computeLayout(owned: OwnedCounts, context: LayoutContext = RANK1): BuildingLayout {
  const rooms: Room[] = [];
  const objects: PlacedObject[] = [];
  const overflow: Overflow[] = [];
  const notices: Notice[] = [];
  const rank = Math.max(1, Math.floor(context.rank) || 1);

  const addRoom = (kind: RoomKind, index: number, sign: string, name: string): Room => {
    const slot = (rank >= 3 ? RANK3_MOVED[kind]?.[index] : undefined) ?? PLAN[kind][index];
    if (!slot) throw new Error(`Kein Bauplatz für ${kind} ${index}`);
    const room = makeRoom(kind, index, sign, name, slot);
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
    tag = '',
  ): void => {
    const deko = `deko:${room.id}:${kind}${tag ? `:${tag}` : ''}`;
    objects.push({
      id: unit >= 0 && channel ? `${channel}#${unit}` : deko,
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
    kind: SingleRoomKind,
    unitKind: ObjectKind,
    slots: readonly Slot[],
    furnish: (room: Room, channel: ChannelId) => void,
    [w, d]: readonly [number, number] = [1, 1],
  ): void => {
    const { channel, sign, name } = SINGLE_ROOMS[kind];
    const n = count(owned, channel);
    if (n === 0) return;
    const room = addRoom(kind, 0, sign, name);
    furnish(room, channel);
    const visible = Math.min(n, slots.length);
    for (let i = 0; i < visible; i++) {
      place(room, unitKind, channel, i, slots[i]!, w, d, variantOf(i, slots.length, 3));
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

  // Rang 2: Kanalräume rechts vom Rang-1-Block und das Außengelände.
  single('moderationsraum', 'modchart', MOD_CHARTS, (room, ch) =>
    STUHLKREIS.forEach((slot, i) => place(room, 'chair', ch, -1, slot, 1, 1, i % 3, `${i}`)),
  );
  single('workshopraum', 'pinboard', PINBOARDS, (room, ch) =>
    place(room, 'table', ch, -1, [2, 6], 4, 2),
  );
  single('broschuerenlager', 'pallet', PALLETS, (room, ch) =>
    place(room, 'altpapier', ch, -1, [3, 7], 2, 1),
  );
  single('filmstudio', 'filmcam', FILM_GEAR, (room, ch) =>
    place(room, 'greenscreen', ch, -1, [2, 1], 4, 1),
  );
  single('messegelaende', 'booth', BOOTHS, () => undefined, [2, 2]);
  single('parkplatz', 'limo', LIMOS, () => undefined, [1, 2]);

  // Rang 3: Kanalräume in der Spalte rechts, das Containerdorf draußen (erst im Grundriss der Etage).
  if (rank >= 3) {
    single('kartonlager', 'crate', CRATES, () => undefined);
    single('foyer', 'stehtisch', STEHTISCHE, (room, ch) =>
      place(room, 'buffet', ch, -1, [1, 1], 3, 1),
    );
    single('strategieraum', 'canvas', CANVASES, (room, ch) =>
      place(room, 'table', ch, -1, [2, 3], 4, 2),
    );
    single('antragsportal', 'terminal', TERMINALS, (room, ch) =>
      place(room, 'barrier', ch, -1, [2, 5], 4, 1),
    );
    single('modellraum', 'modell', MODELS, () => undefined);
    single('containerdorf', 'container', CONTAINERS, () => undefined, [2, 1]);
  }

  // Organigramm (ab Rang 2): Jedes Sachgebiet bezieht ein Büro am Referatsflur, dazu die Teeküche.
  if (rank >= 2) {
    const sgRoom = (unit: LayoutUnit, i: number): void => {
      const room = addRoom('sachgebiet', i, unit.code, `Sachgebiet ${unit.code}`);
      const kind: ObjectKind = unit.staffed ? 'desk' : 'emptydesk';
      SG_DESKS.forEach((slot, j) =>
        place(room, kind, null, -1, slot, 2, 2, variantOf(i * 2 + j, 5, 4), `${j}`),
      );
      place(room, 'cabinet', null, -1, [1, 5]);
      if (!unit.staffed) notices.push({ room: room.id, text: VACANCY_NOTICE });
    };
    const referate = rank >= 3 ? context.units.filter((u) => u.type === 'referat') : [];
    if (referate.length === 0) {
      context.units
        .filter((u) => (u.type ?? 'sachgebiet') === 'sachgebiet')
        .slice(0, MAX_UNIT_OFFICES)
        .forEach(sgRoom);
    }
    // Ab Rang 3: Referat Z 4 behält den alten Flur, jedes weitere Referat bekommt eine eigene Reihe.
    referate.slice(0, MAX_REFERAT_ROWS + 1).forEach((ref, k) => {
      if (k > 0) {
        const room = addRoom('referatsleitung', k - 1, ref.code, `Referatsleitung ${ref.code}`);
        place(room, 'cabinet', null, -1, [1, 1]);
        place(room, 'cabinet', null, -1, [2, 1], 1, 1, 0, 'b');
        place(room, ref.staffed ? 'chefdesk' : 'emptydesk', null, -1, [3, 3], 2, 2);
        if (!ref.staffed) notices.push({ room: room.id, text: VACANCY_NOTICE });
      }
      context.units
        .filter((u) => (u.type ?? 'sachgebiet') === 'sachgebiet' && u.parent === ref.id)
        .slice(0, MAX_UNIT_OFFICES)
        .forEach((u, j) => sgRoom(u, k * MAX_UNIT_OFFICES + j));
    });

    if (rank >= 3) {
      // Abteilungsleitung mit Vorzimmer: Termine nur über das Vorzimmer.
      const al = addRoom('abteilungsleitung', 0, 'AL 2', 'Abteilungsleitung');
      place(al, 'cabinet', null, -1, [1, 1]);
      place(al, 'cabinet', null, -1, [2, 1], 1, 1, 0, 'b');
      place(al, 'chefdesk', null, -1, [4, 3], 2, 2);
      place(al, 'bistro', null, -1, [2, 5]);
      place(al, 'chair', null, -1, [1, 5], 1, 1, 2, 'a');
      place(al, 'chair', null, -1, [3, 5], 1, 1, 1, 'b');
      const vz = addRoom('vorzimmer', 0, 'VZ', 'Vorzimmer der Abteilungsleitung');
      place(vz, 'cabinet', null, -1, [1, 1]);
      place(vz, 'desk', null, -1, [3, 2], 2, 2, 1);
      ['a', 'b', 'c'].forEach((tag, i) =>
        place(vz, 'chair', null, -1, [2 + i, 6], 1, 1, i % 3, tag),
      );
      // Sitzungsraum der Arbeitsgruppen: großer Tisch, je Arbeitsgruppe eine Moderationswand.
      const ag = addRoom('agraum', 0, 'AG', 'Sitzungsraum Arbeitsgruppen');
      place(ag, 'table', null, -1, [2, 4], 4, 2);
      context.units
        .filter((u) => u.type === 'arbeitsgruppe')
        .slice(0, AG_CHARTS.length)
        .forEach((_, i) => place(ag, 'modchart', null, -1, AG_CHARTS[i]!, 1, 1, i, `${i}`));
    }

    const tk = addRoom('teekueche', 0, 'TK', 'Teeküche');
    place(tk, 'kitchen', null, -1, [1, 1], 3, 1);
    place(tk, 'fridge', null, -1, [5, 1]);
    place(tk, 'bistro', null, -1, [3, 4]);
    place(tk, 'chair', null, -1, [2, 4], 1, 1, 0, 'a');
    place(tk, 'chair', null, -1, [4, 4], 1, 1, 1, 'b');
  }

  rooms.sort(byGrid);

  if (rank < 2) {
    const maxGx = Math.max(...rooms.map((r) => r.gx));
    const maxGy = Math.max(...rooms.map((r) => r.gy));
    const building: TileRect = {
      x: 0,
      y: 0,
      w: (maxGx + 1) * ROOM_PITCH,
      d: (maxGy + 1) * ROOM_PITCH,
    };
    const plaza: TileRect = { x: building.w + 1, y: 1, w: 5, d: 6 };
    return {
      rank,
      rooms,
      vacant: [],
      objects,
      overflow,
      notices,
      building,
      plaza,
      grounds: [],
      corridor: null,
      corridors: [],
    };
  }

  // Ab Rang 2 steht der ganze Grundriss: Was noch nicht gebaut ist, bleibt Leerstand.
  const rank3 = rank >= 3;
  const indoorW = rank3 ? RANK3_INDOOR_W : RANK2_INDOOR;
  const indoorD = rank3 ? RANK3_INDOOR_D : RANK2_INDOOR;
  const outdoorSlots = rank3 ? RANK3_OUTDOOR : RANK2_OUTDOOR;
  const plazaSlot = rank3 ? RANK3_PLAZA : RANK2_PLAZA;
  const taken = new Set(rooms.map((r) => `${r.gx},${r.gy}`));
  const vacant: Room[] = [];
  for (let gy = 0; gy < indoorD; gy++) {
    for (let gx = 0; gx < indoorW; gx++) {
      if (!taken.has(`${gx},${gy}`)) {
        vacant.push(makeRoom('leerstand', 0, '', 'Leerstand', [gx, gy]));
      }
    }
  }
  for (const slot of outdoorSlots) {
    if (!taken.has(`${slot[0]},${slot[1]}`)) {
      vacant.push(makeRoom('freiflaeche', 0, '', 'Freifläche', slot));
    }
  }
  vacant.sort(byGrid);

  const spanW = indoorW * ROOM_PITCH;
  const building: TileRect = { x: 0, y: 0, w: spanW, d: indoorD * ROOM_PITCH };
  const plaza: TileRect = {
    x: plazaSlot[0] * ROOM_PITCH,
    y: plazaSlot[1] * ROOM_PITCH,
    w: ROOM_PITCH,
    d: ROOM_PITCH,
  };
  // Außenspalte rechts neben dem Haus: Parkplatz, Messegelände (ab Rang 3 Containerdorf), Vorplatz.
  const outdoorRows = outdoorSlots.map(([, gy]) => gy);
  const firstRow = Math.min(...outdoorRows, plazaSlot[1]);
  const lastRow = Math.max(...outdoorRows, plazaSlot[1]);
  const grounds: TileRect[] = [
    {
      x: spanW,
      y: firstRow * ROOM_PITCH,
      w: ROOM_PITCH,
      d: (lastRow - firstRow + 1) * ROOM_PITCH,
    },
  ];
  // Der Referatsflur verläuft zwischen dem Rang-1-Block und den Büros der Sachgebiete; ab Rang 3 hat
  // jedes weitere Referat seinen eigenen Flur davor.
  const corridorRows = rank3 ? [4, 5, 6, 7] : [RANK2_INDOOR - 1];
  const corridors: TileRect[] = corridorRows.map((gy) => ({
    x: 0,
    y: gy * ROOM_PITCH - 1,
    w: spanW,
    d: 1,
  }));
  const corridor = corridors[0]!;

  return {
    rank,
    rooms,
    vacant,
    objects,
    overflow,
    notices,
    building,
    plaza,
    grounds,
    corridor,
    corridors,
  };
}

export interface ScreenRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Bildschirmrechteck (Weltpixel) von Gebäude, Vorplatz und Außenflächen, inklusive Wandhöhe. */
export function layoutScreenBounds(layout: BuildingLayout, margin = 8): ScreenRect {
  const corners = [layout.building, layout.plaza, ...layout.grounds].flatMap((r) => [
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
