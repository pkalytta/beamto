import type { ChannelCategory, ChannelId } from './channels';

/**
 * Haushaltsereignisse und Wahljahre (GDD 2.3): erfundene Parteien für die Hausleitung des übergeordneten
 * Ministeriums (BMHV), Wahlen alle vier Haushaltsjahre und Jahresmodifikatoren aus dem Haushaltsrundschreiben.
 *
 * Satire-Leitplanken (GDD 1.2): Alle Parteien, Kürzel und Ministerfiguren sind erfunden. Sie stehen für Haltungen
 * gegenüber dem Geldausgeben, nicht für reale Vorbilder. Jede Partei hat genau eine Fantasiefarbe aus der
 * Spielpalette (keine Farbkombinationen, keine Logos).
 */

/** Wirkung einer Partei auf das Spiel. Faktoren multiplizieren, Schalter gelten nur bei Alleinregierung. */
export type PartyEffect =
  | { readonly kind: 'categoryRate'; readonly category: ChannelCategory; readonly factor: number }
  | {
      readonly kind: 'channelRate';
      readonly channels: readonly ChannelId[];
      readonly factor: number;
    }
  | { readonly kind: 'clickValue'; readonly factor: number }
  | { readonly kind: 'filesRate'; readonly factor: number }
  | { readonly kind: 'scandalGain'; readonly factor: number }
  | { readonly kind: 'scandalDecay'; readonly factor: number }
  | { readonly kind: 'auditChance'; readonly factor: number }
  | { readonly kind: 'accidentChance'; readonly factor: number }
  /** Ansatz zu Jahresbeginn (Globale Minderausgabe). */
  | { readonly kind: 'budget'; readonly factor: number }
  /** Gegenmaßnahme „Gutachten: Wirtschaftlichkeit bestätigt“ senkt den Skandal nur um diesen Anteil. */
  | { readonly kind: 'reportEffect'; readonly factor: number }
  /** Kanäle der Kategorie brauchen keine Genehmigung. */
  | { readonly kind: 'noApproval'; readonly category: ChannelCategory }
  /** Sondermittel gesperrt. */
  | { readonly kind: 'noSpecialFunds' };

/** Erfundene Ministerfigur (Porträt als Pixel-Art, `src/ui/MinisterPortrait.tsx`). */
export interface MinisterDef {
  readonly name: string;
  /** Spruch zum Amtsantritt. */
  readonly quote: string;
  readonly hair: string;
  readonly hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly';
  readonly glasses: boolean;
  readonly skin: string;
}

export interface PartyDef {
  readonly id: string;
  readonly name: string;
  /** Kürzel (erfunden). */
  readonly abbr: string;
  /** Haltung in einem Satz. */
  readonly motto: string;
  /** Fantasiefarbe (eine einzige, aus der Spielpalette abgeleitet). */
  readonly color: string;
  /** Grundgewicht beim Würfeln der Wahl. */
  readonly weight: number;
  /** „Lieblingskanal“ der Partei (nur Anzeige im Koalitionsvertrag). */
  readonly favorite: string;
  readonly boosts: readonly PartyEffect[];
  readonly drawbacks: readonly PartyEffect[];
  readonly minister: MinisterDef;
}

export const PARTIES = [
  {
    id: 'psm',
    name: 'Partei der Sachlichen Mitte',
    abbr: 'PSM',
    motto: 'Erst einmal ein Gutachten.',
    color: '#b8a37a',
    weight: 17,
    favorite: 'Gutachten und Beratung',
    boosts: [{ kind: 'categoryRate', category: 'beratung', factor: 1.5 }],
    drawbacks: [{ kind: 'scandalGain', factor: 1.2 }],
    minister: {
      name: 'Dr. Helga Ausgewogen',
      quote: 'Wir prüfen ergebnisoffen, mit welchem Ergebnis.',
      hair: '#8a8a8a',
      hairStyle: 'bun',
      glasses: true,
      skin: '#e8b48a',
    },
  },
  {
    id: 'bzd',
    name: 'Bündnis Zukunft Digital',
    abbr: 'BZD',
    motto: 'Erst digitalisieren, dann nachdenken.',
    color: '#2a9d9a',
    weight: 16,
    favorite: 'Software-Lizenzen',
    boosts: [
      { kind: 'categoryRate', category: 'it', factor: 2 },
      { kind: 'noApproval', category: 'it' },
    ],
    drawbacks: [{ kind: 'accidentChance', factor: 2 }],
    minister: {
      name: 'Tobias Tablet',
      quote: 'Das Faxgerät bleibt, bekommt aber eine App.',
      hair: '#3a2a1a',
      hairStyle: 'short',
      glasses: false,
      skin: '#f0c8a0',
    },
  },
  {
    id: 'lhd',
    name: 'Liga für Haushaltsdisziplin',
    abbr: 'LHD',
    motto: 'Jeder Euro ist einer zu viel.',
    color: '#6b7280',
    weight: 15,
    favorite: 'keiner (grundsätzlich)',
    boosts: [{ kind: 'auditChance', factor: 0.5 }],
    drawbacks: [{ kind: 'budget', factor: 0.8 }],
    minister: {
      name: 'Dr. Gudrun Rotstift',
      quote: 'Ich habe den Haushalt gelesen. Komplett.',
      hair: '#c9c9c9',
      hairStyle: 'short',
      glasses: true,
      skin: '#f3d2b0',
    },
  },
  {
    id: 'lws',
    name: 'Liste Warme Stube',
    abbr: 'LWS',
    motto: 'Ofen an, Sorgen aus.',
    color: '#d9762a',
    weight: 16,
    favorite: 'Kanonenofen im Dienstzimmer',
    boosts: [
      { kind: 'categoryRate', category: 'buero', factor: 1.5 },
      { kind: 'clickValue', factor: 2 },
    ],
    drawbacks: [{ kind: 'channelRate', channels: ['fortbildung', 'dienstreise'], factor: 0.5 }],
    minister: {
      name: 'Heinz Kachel',
      quote: 'Wer friert, hat nicht genug beantragt.',
      hair: '#6b4a2f',
      hairStyle: 'bald',
      glasses: false,
      skin: '#e0a080',
    },
  },
  {
    id: 'udt',
    name: 'Union der Tagungsfreunde',
    abbr: 'UdT',
    motto: 'Darüber sollten wir einmal in Ruhe tagen.',
    color: '#8a8a3a',
    weight: 16,
    favorite: 'Fachtagung „Verwaltung 2040“',
    boosts: [
      { kind: 'channelRate', channels: ['fachtagung', 'messestand'], factor: 2 },
      { kind: 'categoryRate', category: 'reisen', factor: 1.5 },
    ],
    drawbacks: [{ kind: 'filesRate', factor: 0.75 }],
    minister: {
      name: 'Birgit Buffet',
      quote: 'Ich komme gerade von einer Tagung und fahre gleich zur nächsten.',
      hair: '#a0522d',
      hairStyle: 'long',
      glasses: false,
      skin: '#f0c8a0',
    },
  },
  {
    id: 'bne',
    name: 'Bewegung Neue Ehrlichkeit',
    abbr: 'BNE',
    motto: 'Wir sagen, was es kostet. Leider.',
    color: '#9fb8c8',
    weight: 15,
    favorite: 'Pressestelle (Dementis)',
    boosts: [{ kind: 'scandalDecay', factor: 2 }],
    drawbacks: [{ kind: 'noSpecialFunds' }, { kind: 'reportEffect', factor: 0.5 }],
    minister: {
      name: 'Ole Offenherz',
      quote: 'Ich habe nichts zu verbergen, außer dem Haushalt.',
      hair: '#d9c49a',
      hairStyle: 'curly',
      glasses: true,
      skin: '#f3d2b0',
    },
  },
] as const satisfies readonly PartyDef[];

export type PartyId = (typeof PARTIES)[number]['id'];

export const PARTY_BY_ID: Readonly<Record<PartyId, PartyDef>> = Object.fromEntries(
  PARTIES.map((p) => [p.id, p]),
) as unknown as Record<PartyId, PartyDef>;

export const PARTY_IDS: readonly PartyId[] = PARTIES.map((p) => p.id);

/** Name der Hausleitung aus zwei Parteien mit halbierten Wirkungen. */
export const COALITION_NAME = 'Große Koalition';

/** Kommissarische Hausleitung vor der ersten Wahl: keine Wirkungen. */
export const CARETAKER = {
  name: 'Kommissarische Hausleitung',
  abbr: 'kommissarisch',
  minister: 'Staatssekretär a. D. Bernd Übergang',
} as const;

/** Wahlen und Wahlkampf (GDD 2.3, Hausleitung in Parteien-Hand). */
export const ELECTION = {
  /** Eine Wahlperiode dauert so viele Haushaltsjahre. */
  termYears: 4,
  /** Die erste Wahl ist im soundsovielten Haushaltsjahr (1 = erstes Jahr). Danach alle `termYears`. */
  firstElectionYearIndex: 4,
  /** Wahlkampf ab diesem Monat des Wahljahrs (0 = Januar, 6 = Juli) bis zur Wahl am 31.12. */
  campaignFromMonth: 6,
  /** Im Wahlkampf steigt der Skandal so viel schneller (GDD: „Skandal zählt doppelt“). */
  campaignScandalFactor: 2,
  /** Hat die stärkste Partei weniger als diesen Anteil, regiert sie in Großer Koalition mit der zweitstärksten. */
  coalitionThreshold: 0.22,
  /** Amtsbonus: Gewicht der regierenden Partei(en) bei der nächsten Wahl. */
  incumbentBonus: 4,
  /** Zusätzliches Gewicht je 100 % Skandal-Höchststand im Wahljahr: Verschwendung stärkt die Sparsamen. */
  scandalWeight: { bne: 8, lhd: 4 } as Readonly<Partial<Record<PartyId, number>>>,
  /** Streuung beim Würfeln: Stimmen = Gewicht × (1 − spread … 1 + spread). */
  spread: 0.8,
  /** Anteil „Sonstige“ (kleinste und größte). */
  othersShare: [0.02, 0.06] as const,
} as const;

/** Jahresmodifikatoren aus dem Haushaltsrundschreiben. */
export type YearModifierId = 'provisional' | 'supplementary' | 'debtBrake' | 'jubilee';

export const YEAR_MODIFIER_IDS: readonly YearModifierId[] = [
  'provisional',
  'supplementary',
  'debtBrake',
  'jubilee',
];

export const YEAR_MODIFIERS = {
  /** Vorläufige Haushaltsführung im Jahr nach einer Wahl. */
  provisional: {
    name: 'Vorläufige Haushaltsführung',
    chance: 0.5,
    /** Dauer ab Jahresbeginn in Spielsekunden (bis Ende Februar). */
    seconds: 120,
    /** Laufende Kanäle verbrennen nur so viel. */
    rateFactor: 0.5,
  },
  /** Nachtragshaushalt im Sommer: ab Juli abrufbar, einmal im Jahr. */
  supplementary: {
    name: 'Nachtragshaushalt',
    chance: 0.25,
    minRank: 2,
    /** Abrufbar ab diesem Monat (6 = Juli) bis Silvester. */
    month: 6,
    /** Anteil am aktuellen Ansatz. */
    budgetShare: 0.25,
  },
  /** Schuldenbremse: weniger Ansatz, dafür Seilschaften fürs Sparen. */
  debtBrake: {
    name: 'Schuldenbremse',
    chance: 0.08,
    /** Frühestens im soundsovielten Haushaltsjahr. */
    fromYearIndex: 3,
    budgetFactor: 0.8,
    /** Je so viel Haushaltsrest (Anteil am Ansatz) eine Seilschaft … */
    savingsPerSeilschaft: 0.1,
    /** … aber höchstens so viele je Jahr. */
    maxSeilschaften: 2,
  },
  /** Jubiläumsjahr des BAMA. */
  jubilee: {
    name: 'Jubiläumsjahr',
    /** Gründungsjahr des (fiktiven) Bundesamts. */
    founded: 1958,
    every: 25,
  },
} as const;

/** Haushaltssperre bei hohem Skandal: zwei Monate keine Käufe (GDD 2.3). */
export const BUDGET_FREEZE = {
  name: 'Haushaltssperre',
  /** Nur ab diesem Skandal … */
  minScandal: 0.6,
  /** … mit dieser Wahrscheinlichkeit je Sekunde … */
  chancePerSecond: 1 / 300,
  /** … und höchstens bis zu diesem Monat (Beginn), damit der Dezember frei bleibt. */
  lastMonth: 8,
  seconds: 120,
} as const;

/** Einmalige Sonderausgaben im Jubiläumsjahr („Riesen-Kanäle“). */
export interface JubileeItemDef {
  readonly id: string;
  readonly name: string;
  /** Preis als Anteil am Haushaltsansatz. */
  readonly budgetShare: number;
  /** Vorgänge (Redaktions- und Protokollausschuss). */
  readonly files: number;
  /** Sichtbarkeit: Skandal beim Kauf. */
  readonly scandal: number;
  readonly flavor: string;
}

export const JUBILEE_ITEMS = [
  {
    id: 'festschrift',
    name: 'Festschrift',
    budgetShare: 0.15,
    files: 20,
    scandal: 0,
    flavor: '480 Seiten, Hardcover, Goldprägung. Gelesen von der Druckerei.',
  },
  {
    id: 'festakt',
    name: 'Festakt mit Empfang',
    budgetShare: 0.3,
    files: 50,
    scandal: 0.1,
    flavor: 'Streichquartett, Fingerfood, elf Grußworte. Die Presse ist eingeladen.',
  },
] as const satisfies readonly JubileeItemDef[];

export type JubileeItemId = (typeof JUBILEE_ITEMS)[number]['id'];

export const JUBILEE_BY_ID: Readonly<Record<JubileeItemId, JubileeItemDef>> = Object.fromEntries(
  JUBILEE_ITEMS.map((j) => [j.id, j]),
) as Record<JubileeItemId, JubileeItemDef>;

export const JUBILEE_IDS: readonly JubileeItemId[] = JUBILEE_ITEMS.map((j) => j.id);
