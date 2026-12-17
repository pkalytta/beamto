/**
 * Handarbeit am Ofen (GDD 5.2): Ausrüstung der Belegschaft, Brenngut je Rang und Sonderscheine.
 * Die Zahlen zur Kombo und zu den Sonderscheinen stehen in `HANDWORK` (balance.ts), die Regeln in
 * src/core/handwork.ts.
 */

/**
 * Ausrüstungsstufe der Belegschaft. Jeder Klick verbrennt zusätzlich einen Betrag je Kopf: einen Bruchteil der
 * Sollrate (Ansatz ÷ Jahreslänge), damit die Schaufel mit dem Haushalt mitwächst.
 */
export interface GearDef {
  readonly id: string;
  /** Gegenstand, passend hinter „Beschaffung: …“. */
  readonly name: string;
  readonly flavor: string;
  /** Rang, in dem die Stufe beschafft werden kann (bei der Beförderung bleibt sie im alten Referat). */
  readonly rank: number;
  /** Sekunden Sollrate je Kopf und Klick (z. B. 0,001 = ein Tausendstel der Sekundenrate). */
  readonly perHead: number;
  /** Kaufpreis als Anteil am aktuellen Haushaltsansatz (zählt als Mittelabfluss) … */
  readonly priceShare: number;
  /** … mindestens so viele Euro. */
  readonly minPrice: number;
  /** Bildchen in der Szene (Werkzeug neben den Figuren). */
  readonly sprite: GearSprite;
}

export type GearSprite =
  'shovel' | 'barrow' | 'forklift' | 'conveyor' | 'tipper' | 'excavator' | 'pipe';

export const GEAR = [
  {
    id: 'schaufel',
    name: 'Schaufel (DIN, inventarisiert)',
    flavor: 'Mit Inventarnummer am Stiel. Wer sie verliert, füllt Formblatt V 12 aus.',
    rank: 1,
    perHead: 0.0009,
    priceShare: 0.04,
    minPrice: 1_500,
    sprite: 'shovel',
  },
  {
    id: 'schubkarre',
    name: 'Schubkarre mit Prüfplakette',
    flavor: 'Fasst 80 Liter Scheine. Die Plakette ist bis 2031 gültig, die Karre nicht.',
    rank: 1,
    perHead: 0.00225,
    priceShare: 0.08,
    minPrice: 6_000,
    sprite: 'barrow',
  },
  {
    id: 'gabelstapler',
    name: 'Gabelstapler (mit Staplerschein)',
    flavor: 'Der Staplerschein kostete mehr als der Stapler. Beides zählt als Abfluss.',
    rank: 2,
    perHead: 0.0009,
    priceShare: 0.04,
    minPrice: 40_000,
    sprite: 'forklift',
  },
  {
    id: 'foerderband',
    name: 'Förderband zum Heizkeller',
    flavor: 'Läuft auch ohne Auftrag. Abschalten bedarf der Mitzeichnung der Haustechnik.',
    rank: 2,
    perHead: 0.00225,
    priceShare: 0.08,
    minPrice: 150_000,
    sprite: 'conveyor',
  },
  {
    id: 'muldenkipper',
    name: 'Muldenkipper im Innenhof',
    flavor: 'Wendet im Innenhof in elf Zügen. Der Brandschutz hat Bedenken zu Protokoll gegeben.',
    rank: 3,
    perHead: 0.000225,
    priceShare: 0.04,
    minPrice: 10_000_000,
    sprite: 'tipper',
  },
  {
    id: 'schaufelradbagger',
    name: 'Schaufelradbagger (Leihgabe)',
    flavor: 'Eine Leihgabe des Tagebaus. Die Rückgabe ist für das Haushaltsjahr 2099 vorgesehen.',
    rank: 3,
    perHead: 0.0006,
    priceShare: 0.08,
    minPrice: 40_000_000,
    sprite: 'excavator',
  },
  {
    id: 'rohrpost',
    name: 'Rohrpost-Großanlage zum Kraftwerk',
    flavor: 'Jeder Dienstsitz hat einen Anschluss. Was hineingeht, kommt nie zurück.',
    rank: 4,
    perHead: 0.000075,
    priceShare: 0.04,
    minPrice: 200_000_000,
    sprite: 'pipe',
  },
  {
    id: 'pipeline',
    name: 'Mittelabfluss-Pipeline (planfestgestellt)',
    flavor: 'Nach 14 Jahren Planfeststellung genehmigt. Durchsatz: unbegrenzt, Zweck: ebenso.',
    rank: 4,
    perHead: 0.00018,
    priceShare: 0.08,
    minPrice: 800_000_000,
    sprite: 'pipe',
  },
] as const satisfies readonly GearDef[];

export type GearId = (typeof GEAR)[number]['id'];

/** Stufen eines Rangs in Beschaffungsreihenfolge. */
export function gearForRank(rank: number): readonly GearDef[] {
  return GEAR.filter((g) => g.rank === rank);
}

/**
 * Was der Verbrennen-Knopf je Rang verbrennt: Geldschein → Bündel → Koffer → Palette → Anordnung. Die Szene
 * zeigt dazu ein passendes Brenngut (`particle`, Textur in src/scene/textures.ts).
 */
export interface BurnItemDef {
  /** Wort auf dem Knopf, passend vor „verbrennen“. */
  readonly noun: string;
  readonly particle: 'note' | 'note-bundle' | 'note-case' | 'note-pallet' | 'note-decree';
}

export const BURN_ITEMS: readonly BurnItemDef[] = [
  { noun: 'Geldschein', particle: 'note' },
  { noun: 'Bündel', particle: 'note-bundle' },
  { noun: 'Koffer', particle: 'note-case' },
  { noun: 'Palette', particle: 'note-pallet' },
  { noun: 'Anordnung', particle: 'note-decree' },
];

/** Brenngut des Rangs (ab Rang 5 die Auszahlungsanordnung). */
export function burnItem(rank: number): BurnItemDef {
  return BURN_ITEMS[Math.min(Math.max(Math.round(rank), 1), BURN_ITEMS.length) - 1]!;
}

/** Sonderscheine, die gelegentlich durch die Szene flattern (der „goldene Schein“). */
export const GOLDEN_NOTES: readonly string[] = [
  'Nachtragshaushalt',
  'Eilerlass',
  'Restmittel-Erlass',
];
