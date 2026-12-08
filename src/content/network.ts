import type { ChannelCategory } from './channels';

/**
 * Netzwerk-Baum (GDD 7.1): Wofür man Seilschaften ausgibt. Knoten bleiben über alle Beförderungen erhalten.
 * Knoten mit `fromRank` lassen sich erst ab diesem Rang knüpfen (eigene Ebene mit eigener Wurzel). Dazu kommt der
 * wiederholbare Dauerknoten „Netzwerkpflege“ (`NETWORK_CARE`) als Senke für übrige Seilschaften.
 */

export type NetworkEffect =
  | { readonly kind: 'startBudget'; readonly factor: number }
  | { readonly kind: 'scandalDecay'; readonly factor: number }
  | { readonly kind: 'categoryPrice'; readonly category: ChannelCategory; readonly factor: number }
  | { readonly kind: 'categoryRate'; readonly category: ChannelCategory; readonly factor: number }
  | { readonly kind: 'auditChance'; readonly factor: number }
  | { readonly kind: 'staffedOnPromotion' }
  | { readonly kind: 'carryOver'; readonly share: number }
  /** Vorgänge für Sondermittel. */
  | { readonly kind: 'specialFundsFiles'; readonly factor: number }
  /** Vorgänge für die Genehmigung eines Kanals. */
  | { readonly kind: 'approvalFiles'; readonly factor: number }
  /** Risiko, dass ein Gegengutachten auffliegt. */
  | { readonly kind: 'counterReportRisk'; readonly factor: number }
  /** Skandal-Zuwachs durch sichtbare Verbrennung. */
  | { readonly kind: 'scandalGain'; readonly factor: number }
  /** Preis neuer Organisationseinheiten und der Wiederbesetzung. */
  | { readonly kind: 'orgPrice'; readonly factor: number }
  /** Preis der Planstellen im Stellenplan. */
  | { readonly kind: 'postPrice'; readonly factor: number }
  /** Zusätzliche Effizienz im Homeoffice (Prozentpunkte als Anteil). */
  | { readonly kind: 'offlineEfficiency'; readonly bonus: number };

export interface NetworkNodeDef {
  readonly id: string;
  readonly name: string;
  /** Kosten in Seilschaften. */
  readonly cost: number;
  /** Knoten, die vorher freigeschaltet sein müssen. */
  readonly requires: readonly string[];
  /** Erst ab diesem Rang knüpfbar (fehlt: ab Rang 1). */
  readonly fromRank?: number;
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
  // --- ab Rang 3: Abteilungsleitung ---------------------------------------------------------------------------
  {
    id: 'kaminabend',
    name: 'Kaminabend im Ministerium',
    cost: 8,
    requires: [],
    fromRank: 3,
    effect: { kind: 'specialFundsFiles', factor: 0.75 },
    summary: 'Sondermittel kosten 25 % weniger Vorgänge',
    flavor: 'Der Antrag wurde beim Digestif mündlich gestellt und gilt als eingegangen.',
  },
  {
    id: 'foerderverein',
    name: 'Ehrenmitglied im Förderverein',
    cost: 12,
    requires: ['kaminabend'],
    fromRank: 3,
    effect: { kind: 'auditChance', factor: 0.75 },
    summary: 'Rechnungshof kommt 25 % seltener (zusätzlich zur Fraktionsdisziplin)',
    flavor: 'Förderverein der Rechnungsprüfung e. V. Jahresbeitrag: ein Grußwort.',
  },
  {
    id: 'beirat',
    name: 'Beiratsvorsitz',
    cost: 16,
    requires: ['kaminabend'],
    fromRank: 3,
    effect: { kind: 'approvalFiles', factor: 0.75 },
    summary: 'Genehmigungen von Kanälen kosten 25 % weniger Vorgänge',
    flavor: 'Der Beirat berät, was längst beschlossen ist. Einstimmig.',
  },
  {
    id: 'hintergrundkreis',
    name: 'Hintergrundkreis Hauptstadtpresse',
    cost: 20,
    requires: ['foerderverein'],
    fromRank: 3,
    effect: { kind: 'scandalGain', factor: 0.8 },
    summary: 'Skandal wächst 20 % langsamer',
    flavor: 'Alles unter drei. Gedruckt wird erst nach der Pensionierung.',
  },
  {
    id: 'pate',
    name: 'Ministerialrat a. D. als Pate',
    cost: 24,
    requires: ['beirat'],
    fromRank: 3,
    effect: { kind: 'counterReportRisk', factor: 0.5 },
    summary: 'Gegengutachten fliegen halb so oft auf',
    flavor: 'Hat den Rechnungshof schon geprüft, als der noch Kreisrechnungsamt hieß.',
  },
  // --- ab Rang 4: Vizepräsidium -------------------------------------------------------------------------------
  {
    id: 'aufsichtsrat',
    name: 'Aufsichtsratsmandat',
    cost: 20,
    requires: [],
    fromRank: 4,
    effect: { kind: 'categoryRate', category: 'it', factor: 1.4 },
    summary: 'IT +40 % Rate (Kanäle und IT-Projekte)',
    flavor:
      'Bei der landeseigenen Digitalgesellschaft. Sitzungsgeld inklusive, Sitzungen exklusive.',
  },
  {
    id: 'kuratorium',
    name: 'Kuratorium der Stiftung Amtskultur',
    cost: 25,
    requires: ['aufsichtsrat'],
    fromRank: 4,
    effect: { kind: 'orgPrice', factor: 0.75 },
    summary: 'Abteilungen, Stabsstellen und alle anderen OEs −25 % Preis (auch Wiederbesetzung)',
    flavor: 'Die Stiftung fördert Verwaltungskultur. Vor allem die eigene.',
  },
  {
    id: 'parlamentarischerAbend',
    name: 'Parlamentarischer Abend',
    cost: 30,
    requires: ['aufsichtsrat'],
    fromRank: 4,
    effect: { kind: 'offlineEfficiency', bonus: 0.15 },
    summary: 'Dienstschluss: Homeoffice-Effizienz +15 Prozentpunkte',
    flavor: 'Fingerfood bis Mitternacht. Am nächsten Morgen arbeitet man lieber von zu Hause.',
  },
  {
    id: 'verdienstnetz',
    name: 'Bundesverdienst-Netzwerk',
    cost: 35,
    requires: ['kuratorium'],
    fromRank: 4,
    effect: { kind: 'postPrice', factor: 0.75 },
    summary: 'Planstellen im Stellenplan −25 % Preis',
    flavor: 'Wer einen Orden hat, kennt jemanden, der Stellen vergibt. Und umgekehrt.',
  },
  {
    id: 'haushaltsausschuss',
    name: 'Ständiger Gast im Haushaltsausschuss',
    cost: 40,
    requires: ['parlamentarischerAbend'],
    fromRank: 4,
    effect: { kind: 'carryOver', share: 0.5 },
    summary: '50 % des Haushaltsrests verfallen nicht (statt 25 %)',
    flavor: 'Sitzt in der letzten Reihe und nickt an den richtigen Stellen.',
  },
] as const satisfies readonly NetworkNodeDef[];

export type NetworkNodeId = (typeof NETWORK_NODES)[number]['id'];

export const NETWORK_BY_ID: Readonly<Record<NetworkNodeId, NetworkNodeDef>> = Object.fromEntries(
  NETWORK_NODES.map((n) => [n.id, n]),
) as unknown as Record<NetworkNodeId, NetworkNodeDef>;

export const NETWORK_IDS: readonly NetworkNodeId[] = NETWORK_NODES.map((n) => n.id);

/** Ränge, ab denen eigene Ebenen des Netzwerks beginnen (1 = Grundbaum). */
export function nodeFromRank(def: NetworkNodeDef): number {
  return def.fromRank ?? 1;
}

/**
 * Dauerknoten „Netzwerkpflege“: beliebig oft knüpfbar, ab `fromRank`. Stufe n kostet
 * `ceil(baseCost × costGrowth^n)` Seilschaften (n = bisherige Stufen) und gibt je Stufe `ratePerLevel` auf alle Raten.
 */
export const NETWORK_CARE = {
  name: 'Netzwerkpflege',
  fromRank: 3,
  baseCost: 5,
  costGrowth: 1.2,
  ratePerLevel: 0.02,
  flavor:
    'Geburtstagskarten, Kondolenzschreiben, Weihnachtsstollen. Kontakte wollen gegossen werden.',
} as const;
