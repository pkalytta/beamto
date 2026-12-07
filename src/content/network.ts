import type { ChannelCategory } from './channels';

/**
 * Netzwerk-Baum (GDD 7.1): Wofür man Seilschaften ausgibt. Knoten bleiben über alle Beförderungen erhalten.
 * Knoten mit `fromRank` über dem aktuellen Rang lassen sich schon freischalten, wirken aber erst ab dort.
 */

export type NetworkEffect =
  | { readonly kind: 'startBudget'; readonly factor: number }
  | { readonly kind: 'scandalDecay'; readonly factor: number }
  | { readonly kind: 'categoryPrice'; readonly category: ChannelCategory; readonly factor: number }
  | { readonly kind: 'categoryRate'; readonly category: ChannelCategory; readonly factor: number }
  | { readonly kind: 'auditChance'; readonly factor: number }
  | { readonly kind: 'staffedOnPromotion' }
  | { readonly kind: 'carryOver'; readonly share: number };

export interface NetworkNodeDef {
  readonly id: string;
  readonly name: string;
  /** Kosten in Seilschaften. */
  readonly cost: number;
  /** Knoten, die vorher freigeschaltet sein müssen. */
  readonly requires: readonly string[];
  readonly effect: NetworkEffect;
  /** Kurzbeschreibung der Wirkung. */
  readonly summary: string;
  readonly flavor: string;
}

export const NETWORK_NODES = [
  {
    id: 'parteibuch',
    name: 'Parteibuch',
    cost: 1,
    requires: [],
    effect: { kind: 'startBudget', factor: 1.1 },
    summary: 'Startansatz jedes Rangs +10 % · bei Wahlen wird zweimal ausgezählt',
    flavor: 'Mitgliedsnummer im Lebenslauf, ganz oben.',
  },
  {
    id: 'stammtisch',
    name: 'Stammtisch',
    cost: 1,
    requires: ['parteibuch'],
    effect: { kind: 'scandalDecay', factor: 1.25 },
    summary: 'Skandal klingt 25 % schneller ab',
    flavor: 'Jeden zweiten Donnerstag mit dem Lokalredakteur.',
  },
  {
    id: 'golfclub',
    name: 'Golfclub',
    cost: 2,
    requires: ['parteibuch'],
    effect: { kind: 'categoryPrice', category: 'beratung', factor: 0.8 },
    summary: 'Beratung −20 % Preis (Kanäle und Honorare) · Diensthandy füllt sich −20 % langsamer',
    flavor: 'Handicap 36, Kontakte unbezahlbar.',
  },
  {
    id: 'vetternwirtschaft',
    name: 'Vetternwirtschaft',
    cost: 2,
    requires: ['parteibuch'],
    effect: { kind: 'staffedOnPromotion' },
    summary: 'Nach der Beförderung bleiben alle Stellen besetzt',
    flavor: 'Die Ausschreibung war rein formal.',
  },
  {
    id: 'fraktionsdisziplin',
    name: 'Fraktionsdisziplin',
    cost: 2,
    requires: ['stammtisch'],
    effect: { kind: 'auditChance', factor: 0.7 },
    summary: 'Rechnungshof kommt 30 % seltener',
    flavor: 'Der Prüfauftrag liegt im Ausschuss. Seit 2019.',
  },
  {
    id: 'drehtuer',
    name: 'Drehtür in die Wirtschaft',
    cost: 3,
    requires: ['golfclub'],
    effect: { kind: 'categoryRate', category: 'beratung', factor: 1.5 },
    summary: 'Beratung +50 % Rate (Kanäle und Tagessätze)',
    flavor: 'Nächstes Jahr sitzt man auf der anderen Seite des Tischs.',
  },
  {
    id: 'schwager',
    name: 'Schwager im Bauamt',
    cost: 3,
    requires: ['stammtisch'],
    effect: { kind: 'categoryPrice', category: 'bau', factor: 0.8 },
    summary: 'Bauprojekte (ab Rang 2) und Bau-Kanäle −20 % Preis',
    flavor: 'Kennt einen, der einen kennt, der baut.',
  },
  {
    id: 'ausgabereste',
    name: 'Ausgabereste übertragen',
    cost: 4,
    requires: ['fraktionsdisziplin'],
    effect: { kind: 'carryOver', share: 0.25 },
    summary: '25 % des Haushaltsrests verfallen nicht',
    flavor: 'Übertragbarkeit nach § 19 BHO, sehr frei ausgelegt.',
  },
] as const satisfies readonly NetworkNodeDef[];

export type NetworkNodeId = (typeof NETWORK_NODES)[number]['id'];

export const NETWORK_BY_ID: Readonly<Record<NetworkNodeId, NetworkNodeDef>> = Object.fromEntries(
  NETWORK_NODES.map((n) => [n.id, n]),
) as unknown as Record<NetworkNodeId, NetworkNodeDef>;

export const NETWORK_IDS: readonly NetworkNodeId[] = NETWORK_NODES.map((n) => n.id);
