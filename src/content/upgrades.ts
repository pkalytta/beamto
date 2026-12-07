/**
 * Anträge & Upgrades (GDD 4.4). Rang 1: Referent:in.
 * Jedes Upgrade wird einmal „bewilligt“ und wirkt danach dauerhaft (bis zur Beförderung, M8).
 * Der Kaufpreis in € zählt als Mittelabfluss, Vorgänge werden zusätzlich verbraucht.
 *
 * Die Namen sind so formuliert, dass sie hinter „Antrag auf …“ passen.
 */
import type { ChannelId } from './channels';

/** Wirkung eines Upgrades. Faktoren mehrerer Upgrades werden multipliziert, Boni addiert. */
export type UpgradeEffect =
  /** Verbrennungsrate × Faktor, für die genannten Kanäle oder (ohne Angabe) für alle. */
  | {
      readonly kind: 'channelRate';
      readonly factor: number;
      readonly channels?: readonly ChannelId[];
    }
  /** Euro je Klick auf „Geldschein verbrennen“ × Faktor. */
  | { readonly kind: 'clickValue'; readonly factor: number }
  /** Erzeugte Vorgänge pro Sekunde × Faktor. */
  | { readonly kind: 'filesRate'; readonly factor: number }
  /** Skandal-Anstieg durch sichtbares Verbrennen (Kanäle und Klicks) × Faktor. */
  | { readonly kind: 'scandalGain'; readonly factor: number }
  /** Kanalpreise × Faktor (also ein Nachlass), für die genannten Kanäle oder alle. */
  | { readonly kind: 'price'; readonly factor: number; readonly channels?: readonly ChannelId[] }
  /** Vorgänge je Kauf (Vergabevermerk) × Faktor. */
  | { readonly kind: 'awardFiles'; readonly factor: number }
  /** Zusätzlicher Multiplikator im Dezember (Dezemberfieber ×2 wird zu ×(2 + Bonus)). */
  | { readonly kind: 'december'; readonly bonus: number }
  /** Zusätzlich anrechenbare Offline-Zeit beim Dienstschluss in Sekunden. */
  | { readonly kind: 'offlineCap'; readonly seconds: number };

export interface UpgradeDef {
  readonly id: string;
  /** Gegenstand des Antrags, passend hinter „Antrag auf …“. */
  readonly name: string;
  readonly flavor: string;
  /** Kosten in € (zählen als Mittelabfluss). */
  readonly euros: number;
  /** Kosten in Vorgängen. */
  readonly files: number;
  /** Voraussetzung: dieses Upgrade muss bereits bewilligt sein. */
  readonly requires?: string;
  /** Voraussetzung: von diesem Kanal müssen mindestens so viele Einheiten vorhanden sein. */
  readonly requiresChannel?: { readonly id: ChannelId; readonly owned: number };
  readonly effects: readonly UpgradeEffect[];
}

export const UPGRADES = [
  {
    id: 'grosseScheine',
    name: 'Ausgabe größerer Scheine',
    flavor:
      'Der Fünfer brennt so mühsam. Künftig wird im Zwanziger verbrannt, Wechselgeld entfällt.',
    euros: 750,
    files: 3,
    effects: [{ kind: 'clickValue', factor: 2 }],
  },
  {
    id: 'normPapierkorb',
    name: 'Normung des Papierkorbs (Großbauform)',
    flavor: 'Fassungsvermögen 40 statt 12 Liter. Die Rauchentwicklung ist mitgenormt.',
    euros: 1_500,
    files: 6,
    requiresChannel: { id: 'papierkorb', owned: 5 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['papierkorb'] }],
  },
  {
    id: 'durchschlag',
    name: 'Formulare mit Durchschlag',
    flavor: 'Ein Vorgang, zwei Akten. Das Kohlepapier wird gesondert beschafft.',
    euros: 2_500,
    files: 10,
    effects: [{ kind: 'filesRate', factor: 1.5 }],
  },
  {
    id: 'brennstoffverordnung',
    name: 'Novellierung der Brennstoffverordnung',
    flavor:
      'Zugelassen sind nun auch Aktenordner, Hartfaserplatten und Briefpapier mit dem alten Logo.',
    euros: 4_000,
    files: 15,
    requiresChannel: { id: 'kanonenofen', owned: 3 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['kanonenofen'] }],
  },
  {
    id: 'sonstiges',
    name: 'Verbuchung als „Sonstiges“',
    flavor: 'Titel 546 99, Vermischte Ausgaben. Dort hat noch nie jemand nachgefragt.',
    euros: 6_000,
    files: 25,
    effects: [{ kind: 'scandalGain', factor: 0.7 }],
  },
  {
    id: 'zweihand',
    name: 'Einführung der Zweihandverbrennung',
    flavor: 'Laut Gefährdungsbeurteilung zulässig, sofern beide Hände dienstlich sind.',
    euros: 8_000,
    files: 30,
    requires: 'grosseScheine',
    effects: [{ kind: 'clickValue', factor: 2 }],
  },
  {
    id: 'vertrauensarbeitszeit',
    name: 'Vertrauensarbeitszeit',
    flavor: 'Das Amt vertraut darauf, dass gearbeitet wird. Überprüft wird das ausdrücklich nicht.',
    euros: 10_000,
    files: 40,
    effects: [{ kind: 'offlineCap', seconds: 8 * 60 * 60 }],
  },
  {
    id: 'reisekosten',
    name: 'Großzügige Auslegung der Reisekostenrichtlinie',
    flavor: 'Die Anreise am Vortag ist zumutbar. Die Abreise am Folgetag ebenfalls.',
    euros: 12_000,
    files: 40,
    requiresChannel: { id: 'dienstreise', owned: 3 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['dienstreise'] }],
  },
  {
    id: 'rahmenvertrag',
    name: 'Rahmenvertrag für Bürobedarf und Verwandtes',
    flavor:
      'Laufzeit 12 Jahre, Mindestabnahme: alles. Der Lieferant hat die Ausschreibung verfasst.',
    euros: 15_000,
    files: 50,
    effects: [{ kind: 'price', factor: 0.9 }],
  },
  {
    id: 'dreifach',
    name: 'Ausfertigung in dreifacher Form',
    flavor: 'Original, Durchschlag und Durchschlag vom Durchschlag. Zusammen dreifache Arbeit.',
    euros: 20_000,
    files: 60,
    requires: 'durchschlag',
    effects: [{ kind: 'filesRate', factor: 2 }],
  },
  {
    id: 'deckungsfaehig',
    name: 'Haushaltsvermerk „gegenseitig deckungsfähig“',
    flavor: 'Was in einem Titel nicht abfließt, fließt eben im anderen ab.',
    euros: 25_000,
    files: 70,
    effects: [{ kind: 'channelRate', factor: 1.25 }],
  },
  {
    id: 'freihaendig',
    name: 'Freihändige Vergabe',
    flavor: 'Ausschreibungen dauern. Die Firma vom Nachbarn hätte zufällig sofort Zeit.',
    euros: 30_000,
    files: 80,
    effects: [
      { kind: 'awardFiles', factor: 0.6 },
      { kind: 'scandalGain', factor: 1.15 },
    ],
  },
  {
    id: 'fortbildungsoffensive',
    name: 'Fortbildungsoffensive „Lebenslanges Lernen“',
    flavor: 'Pflichtmodul 1: Wie beantrage ich eine Fortbildung? Pflichtmodul 2: siehe Modul 1.',
    euros: 40_000,
    files: 100,
    requiresChannel: { id: 'fortbildung', owned: 2 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['fortbildung'] }],
  },
  {
    id: 'viertesQuartal',
    name: 'Erlass zur Mittelbindung im vierten Quartal',
    flavor: 'Was im Dezember nicht abfließt, hat es nie gegeben. Gezeichnet: die Hausleitung.',
    euros: 60_000,
    files: 120,
    effects: [{ kind: 'december', bonus: 1 }],
  },
  {
    id: 'sammelverbrennung',
    name: 'Sammelverbrennung per Umlaufmappe',
    flavor: 'Jeder Schein läuft über sieben Schreibtische und wird dann gebündelt verbrannt.',
    euros: 80_000,
    files: 150,
    requires: 'zweihand',
    effects: [{ kind: 'clickValue', factor: 2.5 }],
  },
  {
    id: 'anschlussgutachten',
    name: 'Anschlussgutachten von Amts wegen',
    flavor: 'Jedes Gutachten empfiehlt ein weiteres. So ist es im Rahmenvertrag vereinbart.',
    euros: 100_000,
    files: 150,
    requiresChannel: { id: 'gutachten', owned: 2 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['gutachten'] }],
  },
  {
    id: 'stabsstelle',
    name: 'Einrichtung einer Stabsstelle Mittelabflusssteuerung',
    flavor: 'Eine Stabsstelle, die anderen Stellen beim Abfließen zusieht. Mit eigenem Vorzimmer.',
    euros: 150_000,
    files: 200,
    requires: 'deckungsfaehig',
    effects: [{ kind: 'channelRate', factor: 1.5 }],
  },
  {
    id: 'premiumCatering',
    name: 'Cateringrichtlinie „Wertschätzung“',
    flavor: 'Fingerfood nur noch mit Blattgold. Die Teilnehmendenzahl bleibt bei 14.',
    euros: 250_000,
    files: 250,
    requiresChannel: { id: 'fachtagung', owned: 1 },
    effects: [{ kind: 'channelRate', factor: 2, channels: ['fachtagung'] }],
  },
] as const satisfies readonly UpgradeDef[];

export type UpgradeId = (typeof UPGRADES)[number]['id'];

/** Alle Upgrades mit dem allgemeinen Typ (optionale Felder sind so überall lesbar). */
export const UPGRADE_LIST: readonly UpgradeDef[] = UPGRADES;

export const UPGRADE_BY_ID: Readonly<Record<UpgradeId, UpgradeDef>> = Object.fromEntries(
  UPGRADE_LIST.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;

export const UPGRADE_IDS: readonly UpgradeId[] = UPGRADES.map((u) => u.id);

/** Wie viele noch nicht bezahlbare Anträge die Liste zusätzlich als Ausblick zeigt. */
export const UPGRADE_PREVIEW = 2;
