/**
 * Kleine Leute in der Iso-Szene: Wer wo steht, ergibt sich rein aus dem Bebauungsplan.
 *
 * Die Sachbearbeiter:innen sitzen schon in der Schreibtisch-Kunst (textures.ts). Hier stehen die
 * übrigen Figuren: die Reisestelle hinter dem Tresen, der Referent am Flipchart, die Rednerin vor
 * der Leinwand im Saal, die Moderatorin an der Moderationswand, das Kamerateam im Filmstudio und
 * jemand mit Kaffeetasse in der Teeküche. Reine Funktion ohne Phaser, damit sie testbar bleibt.
 */
import type { ChannelId } from '../content/channels';
import type { BuildingLayout, RoomKind } from './layout';

export type FigureRole =
  'clerk' | 'referent' | 'speaker' | 'moderatorin' | 'presenter' | 'camera' | 'coffee';

export interface FigurePlacement {
  /** Stabiler Schlüssel, z. B. `figur:reisestelle-0:clerk`. */
  readonly id: string;
  readonly role: FigureRole;
  readonly room: string;
  /** Kanal des Raums (für Effizienz-Unfälle), `null` in der Teeküche. */
  readonly channel: ChannelId | null;
  /** Fußpunkt in Weltkacheln (Mitte der Figur am Boden). */
  readonly x: number;
  readonly y: number;
}

interface Spot {
  readonly role: FigureRole;
  /** Fußpunkt relativ zur hinteren Raumecke. */
  readonly x: number;
  readonly y: number;
}

/**
 * Feste Standplätze je Raumart, jeweils auf Kacheln, die der Bebauungsplan nie belegt
 * (siehe die Slot-Listen in layout.ts; tests/figures.test.ts prüft das für volle Räume).
 */
const SPOTS: Partial<Record<RoomKind, readonly Spot[]>> = {
  // hinter dem Tresen, zwischen Stempel und Bildschirm
  reisestelle: [{ role: 'clerk', x: 1.55, y: 0.75 }],
  // neben dem Flipchart, vor den Stuhlreihen
  seminarraum: [{ role: 'referent', x: 6.25, y: 2.5 }],
  // rechts neben der Leinwand
  konferenzsaal: [{ role: 'speaker', x: 5.5, y: 0.75 }],
  // vor der ersten Reihe Moderationswände
  moderationsraum: [{ role: 'moderatorin', x: 0.5, y: 3.6 }],
  // vor dem Greenscreen, die Kamera davor
  filmstudio: [
    { role: 'presenter', x: 4.25, y: 2.5 },
    { role: 'camera', x: 3, y: 3.5 },
  ],
  // vor der Kaffeemaschine
  teekueche: [{ role: 'coffee', x: 3.5, y: 2.5 }],
  // Rang 3: Grußwort neben dem Buffet, Moderation vor dem Leitbild, Servicekraft am leeren Portal
  foyer: [{ role: 'speaker', x: 5.5, y: 1.6 }],
  strategieraum: [{ role: 'moderatorin', x: 0.5, y: 3.6 }],
  antragsportal: [{ role: 'clerk', x: 6.5, y: 5.5 }],
  agraum: [{ role: 'coffee', x: 1.5, y: 6.5 }],
  // Rang 4: jemand mit Tablett zwischen Ausgabe und Tischen
  kantine: [{ role: 'coffee', x: 6.5, y: 2.5 }],
};

/** Standplätze aller Figuren für einen Bebauungsplan, in Raumreihenfolge. */
export function placeFigures(layout: BuildingLayout): FigurePlacement[] {
  const channelOf = new Map<string, ChannelId | null>();
  for (const o of layout.objects) {
    if (!channelOf.has(o.room) || channelOf.get(o.room) === null) channelOf.set(o.room, o.channel);
  }
  const out: FigurePlacement[] = [];
  for (const room of layout.rooms) {
    for (const spot of SPOTS[room.kind] ?? []) {
      out.push({
        id: `figur:${room.id}:${spot.role}`,
        role: spot.role,
        room: room.id,
        channel: channelOf.get(room.id) ?? null,
        x: room.x + spot.x,
        y: room.y + spot.y,
      });
    }
  }
  return out;
}
