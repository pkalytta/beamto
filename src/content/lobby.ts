/**
 * Lobby (GDD 6.4): erfundene Interessenverbände machen Angebote, die beim Geldausgeben helfen, aber das
 * Lobby-Meter („Besucherliste am Empfang“) füllen. Bei 100 % kommt die Lobbyaffäre.
 *
 * Alle Verbände, Vereine und Firmen sind erfunden (GDD 1.2). Namen echter Verbände werden nicht verwendet.
 * Die Logik steht in src/core/lobby.ts (Ereignisse, Aktionen) und src/core/lobbyState.ts (Zustand, Wirkungen).
 */
import { YEAR_SECONDS } from './balance';
import type { ChannelId } from './channels';

/** Balancing-Konstanten der Lobby. Das Meter ist ein Anteil von 0 bis 1. */
export const LOBBY = {
  /** Natürliches Abklingen pro Sekunde (≈ 14 % je Haushaltsjahr). */
  decayPerSecond: 0.0002,
  /** Wahrscheinlichkeit eines neuen Angebots pro Sekunde (wenn keins am Empfang liegt). */
  offerChancePerSecond: 1 / 90,
  /** Vor dieser Spielzeit kommt kein Verband vorbei: Im ersten Haushaltsjahr hat die Einarbeitung Vorrang. */
  firstOfferAt: YEAR_SECONDS,
  /** So lange liegt ein Angebot am Empfang, dann wandert es ins Altpapier. */
  visibleSeconds: 40,
  /** Pause nach einem Angebot (angenommen, abgelehnt oder verfallen). */
  cooldownSeconds: 60,
  /** „Absage-Schreiben“: kostet Vorgänge und senkt das Meter ein wenig. */
  declineFiles: 2,
  declineEffect: 0.03,
  /** Lobbyaffäre bei 100 %: Skandal +50 %, danach steht das Meter hier. */
  affairScandal: 0.5,
  afterAffair: 0.25,
  /** Nach einer Affäre traut sich eine Weile kein Verband ins Haus. */
  affairCooldownSeconds: 240,
  /** Vergabesperre für den betroffenen Kanal (ein Jahr Spielzeit). */
  blockSeconds: YEAR_SECONDS,
  /** Gegenmaßnahmen werden mit jeder Nutzung im selben Haushaltsjahr teurer. */
  costGrowth: 1.5,
  /** „Lobbyregister-Eintrag“: Vorgänge, senkt das Meter um … */
  registerFiles: 20,
  registerEffect: 0.15,
  /** „Compliance-Schulung“: Anteil am Ansatz (mindestens …), zählt als Mittelabfluss, senkt das Meter um … */
  trainingBudgetShare: 0.06,
  trainingMinCost: 2_000,
  trainingEffect: 0.25,
  /** Stufen der Besucherliste: ab hier „Stammgäste“, ab hier „Hausausweis“ (Anzeige und Warnung). */
  levelThresholds: [0.4, 0.75] as const,
} as const;

/** Halbes Jahr Spielzeit, häufige Laufzeit der Vergünstigungen. */
const HALF_YEAR = YEAR_SECONDS / 2;

/** Wirkung eines angenommenen Angebots. Zeitlich begrenzte Wirkungen laufen `seconds` Spielzeit. */
export type LobbyEffect =
  /** Rate eines Kanals × Faktor. */
  | {
      readonly kind: 'rate';
      readonly channel: ChannelId;
      readonly factor: number;
      readonly seconds: number;
    }
  /** Preis eines Kanals × Faktor („Behördentarif“). */
  | {
      readonly kind: 'price';
      readonly channel: ChannelId;
      readonly factor: number;
      readonly seconds: number;
    }
  /** Vorgänge/s × Faktor. */
  | { readonly kind: 'files'; readonly factor: number; readonly seconds: number }
  /** Skandal-Anstieg × Faktor. */
  | { readonly kind: 'scandal'; readonly factor: number; readonly seconds: number }
  /** Genehmigung eines Kanals sofort und ohne Vorgänge. */
  | { readonly kind: 'approve'; readonly channel: ChannelId }
  /**
   * Schutzausrüstung per Direktvergabe (src/core/affairs.ts): Sofortabfluss, danach Lagerkosten. Kommt nur im
   * Krisenjahr und nie über den Zufall der Lobby.
   */
  | { readonly kind: 'direktvergabe' };

/** Wie das Angebot am Empfang abgegeben wird. */
export type LobbyForm = 'visitenkarte' | 'praesentkorb' | 'einladung';

export interface LobbyOfferDef {
  readonly id: string;
  /** Erfundener Absender. */
  readonly sender: string;
  readonly form: LobbyForm;
  /** Was abgegeben wird (Präsentkorb, Einladung …). */
  readonly gift: string;
  /** Das Angebot in einem Satz, aus Sicht des Verbands. */
  readonly pitch: string;
  readonly effect: LobbyEffect;
  /** Zuwachs des Lobby-Meters beim Annehmen. */
  readonly lobby: number;
  /** Ab diesem Rang (Standard: 1). */
  readonly minRank?: number;
}

export const LOBBY_OFFERS = [
  // --- aus dem GDD (6.4) -----------------------------------------------------
  {
    id: 'tagungshotellerie',
    sender: 'Verband der Tagungshotellerie e. V.',
    form: 'praesentkorb',
    gift: 'Präsentkorb mit Tagungskeksen und Wellness-Gutschein',
    pitch: 'Wir richten Ihre Fachtagungen aus. Zum doppelten Preis, dafür mit Seeblick.',
    effect: { kind: 'rate', channel: 'fachtagung', factor: 2, seconds: HALF_YEAR },
    lobby: 0.12,
  },
  {
    id: 'berater',
    sender: 'Bundesvereinigung Beratender Berater',
    form: 'visitenkarte',
    gift: 'Visitenkarte mit Prägedruck und Rückseite „Folgeauftrag?“',
    pitch: 'Ihr Gutachten? Ist schon genehmigt. Wir haben die Genehmigung gleich mitgeschrieben.',
    effect: { kind: 'approve', channel: 'gutachten' },
    lobby: 0.15,
  },
  {
    id: 'souveraenitaet',
    sender: 'Initiative Digitale Souveränität (gesponsert von Lizenzhaus AG)',
    form: 'visitenkarte',
    gift: 'USB-Stick mit Whitepaper (Lizenz bis 31.12.)',
    pitch: 'Souverän ist, wer viele Lizenzen hat. Wir hätten da noch ein paar.',
    effect: { kind: 'rate', channel: 'lizenzen', factor: 1.5, seconds: YEAR_SECONDS },
    lobby: 0.2,
  },
  {
    id: 'parlamentarischer-abend',
    sender: 'Forum Haushalt & Häppchen e. V.',
    form: 'einladung',
    gift: 'Einladung zum Parlamentarischen Abend, Dresscode „Haushaltsausschuss“',
    pitch: 'Ein Abend mit allen, die über Sie schreiben könnten. Danach schreiben sie weniger.',
    effect: { kind: 'scandal', factor: 0.6, seconds: YEAR_SECONDS },
    lobby: 0.25,
  },
  // --- weitere Verbände, Rang 1 ---------------------------------------------
  {
    id: 'ofenbau',
    sender: 'Fachverband Behaglicher Behördenwärme e. V.',
    form: 'praesentkorb',
    gift: 'Präsentkorb mit Buchenscheiten und Ofenhandschuh „Dienstgebrauch“',
    pitch: 'Unsere Öfen ziehen besser. Ihr Haushalt auch.',
    effect: { kind: 'rate', channel: 'kanonenofen', factor: 1.5, seconds: HALF_YEAR },
    lobby: 0.1,
  },
  {
    id: 'papier',
    sender: 'Interessengemeinschaft Endlospapier e. V.',
    form: 'praesentkorb',
    gift: 'Palette Durchschlagpapier, fünffach, mit Schleife',
    pitch: 'Mit unserem Papier wird aus jedem Vorgang ein Vorgang mit Folgevorgang.',
    effect: { kind: 'files', factor: 1.25, seconds: HALF_YEAR },
    lobby: 0.12,
  },
  {
    id: 'catering',
    sender: 'Gütegemeinschaft Schnittchen & Häppchen e. V.',
    form: 'praesentkorb',
    gift: 'Häppchenplatte mit Probierfähnchen',
    pitch: 'Fortbildung nur noch mit Vollverpflegung. Lernen geht durch den Magen.',
    effect: { kind: 'rate', channel: 'fortbildung', factor: 1.5, seconds: HALF_YEAR },
    lobby: 0.1,
  },
  // --- weitere Verbände, Rang 2 ---------------------------------------------
  {
    id: 'druckerei',
    sender: 'Bundesinnung Hochglanz & Falz',
    form: 'visitenkarte',
    gift: 'Visitenkarte, 400 g/m², Heißfolie, Duftlack',
    pitch: 'Ihre Broschüre in Hochglanz. Das Altpapier merkt den Unterschied.',
    effect: { kind: 'rate', channel: 'broschuere', factor: 1.5, seconds: HALF_YEAR },
    lobby: 0.12,
    minRank: 2,
  },
  {
    id: 'messebau',
    sender: 'Fachverband Standbau & Glücksrad e. V.',
    form: 'einladung',
    gift: 'Freikarte für die „Behörden-Expo“ mit Losnummer',
    pitch: 'Ein Stand mit zwei Etagen. Die zweite ist für das Glücksrad.',
    effect: { kind: 'rate', channel: 'messestand', factor: 1.5, seconds: HALF_YEAR },
    lobby: 0.15,
    minRank: 2,
  },
  {
    id: 'autohaus',
    sender: 'Vereinigung Gehobener Dienstwagenhändler e. V.',
    form: 'visitenkarte',
    gift: 'Schlüsselanhänger aus Echtleder (Vorführwagen inklusive)',
    pitch: 'Behördenleasing: Sie zahlen weniger pro Limousine und nehmen dafür mehr Limousinen.',
    effect: { kind: 'price', channel: 'dienstwagen', factor: 0.75, seconds: HALF_YEAR },
    lobby: 0.15,
    minRank: 2,
  },
  // --- Krisenjahr (src/core/affairs.ts), nie über den Zufall der Lobby ----------------
  {
    id: 'schutzausruestung',
    sender: 'Vermittlungsbüro Rettungsanker (Inh. ein gut vernetzter Herr)',
    form: 'visitenkarte',
    gift: 'Musterkarton mit einer einzeln verpackten Atemschutzmaske und einer Rechnung',
    pitch:
      'Ich hätte da was. Lieferung sofort, Preis verhandelbar, nach oben. Ein Bekannter kümmert sich um die Provision.',
    effect: { kind: 'direktvergabe' },
    lobby: 0.15,
    minRank: 2,
  },
] as const satisfies readonly LobbyOfferDef[];

export type LobbyOfferId = (typeof LOBBY_OFFERS)[number]['id'];

export const LOBBY_OFFER_BY_ID: Readonly<Record<LobbyOfferId, LobbyOfferDef>> = Object.fromEntries(
  LOBBY_OFFERS.map((o) => [o.id, o]),
) as Record<LobbyOfferId, LobbyOfferDef>;

export const LOBBY_OFFER_IDS: readonly LobbyOfferId[] = LOBBY_OFFERS.map((o) => o.id);

/** Kanal, um den es bei einem Angebot geht (für die Vergabesperre nach einer Affäre). */
export function offerChannel(def: LobbyOfferDef): ChannelId | null {
  return 'channel' in def.effect ? def.effect.channel : null;
}

/** Stufen der Besucherliste (Anzeige). */
export const LOBBY_LEVELS = ['Laufkundschaft', 'Stammgäste', 'Hausausweis'] as const;
