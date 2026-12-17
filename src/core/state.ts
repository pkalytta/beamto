import type { OrderId } from '../content/achievements';
import { BALANCE } from '../content/balance';
import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import type { NetworkNodeId } from '../content/network';
import { UPGRADE_IDS, type UpgradeId } from '../content/upgrades';
import { createHeadlineState, refreshFiller, type HeadlineState } from './headlines';
import { createNamesState, type NamesState } from './names';
import { createOrgState, type OrgState } from './org';
import { createLobbyState, type LobbyState } from './lobbyState';
import { createConsultingState, type ConsultingState } from './consultingState';
import { createPoliticsState, type PoliticsState } from './politicsEffects';
import { createProjectsState, type ProjectsState } from './projectState';
import { createXmasPartyState, type XmasPartyState } from './xmasPartyState';
import { createHandworkState, type HandworkState } from './handworkState';
import { createAffairsState, type AffairsState } from './affairsState';
import type { AffairNoticeKind } from '../content/affairs';

export { pushNews } from './headlines';

export interface YearEndReport {
  readonly year: number;
  readonly budget: number;
  readonly spent: number;
  /** Mittelabfluss ÷ Haushaltsansatz (kann über 1 liegen). */
  readonly quota: number;
  /** Haushaltsrest, der verfällt. */
  readonly rest: number;
  /** Rügen des Rechnungshofs in diesem Jahr. Jede kürzt den nächsten Ansatz. */
  readonly reprimands: number;
  /** Höchster Skandal-Stand des Jahres. Ab Hauptstadtpresse gibt es einen Eintrag im Graubuch. */
  readonly peakScandal: number;
  /** Neuer Ansatz ohne übertragene Ausgabereste (Rechenweg: `budgetCalculation` in economy.ts). */
  readonly nextBudget: number;
  /**
   * Grundrate der Kanäle in €/s zum Jahresende (Grundlage der Bedarfsanmeldung). Fehlt in Berichten aus
   * Spielständen von vor der Erklärung „Warum ist mein Ansatz so?“.
   */
  readonly capacity?: number;
  /**
   * Wachstumsfaktor bei vollständigem Abfluss (Verdienstkreuz „Lückenloser Mittelabfluss“). Fehlt in älteren
   * Berichten und wenn er dem Grundwert `BALANCE.budgetGrowth` entspricht.
   */
  readonly budgetGrowth?: number;
}

/** Zeile im Lebenslauf der Personalakte (GDD 10.2): ein abgeschlossenes Haushaltsjahr. */
export interface YearRecord extends YearEndReport {
  /** Mittelabfluss im Dezember. */
  readonly decemberSpent: number;
  /** Von Hand verbrannte Geldscheine in diesem Jahr. */
  readonly clicks: number;
  /** Beantragte Sondermittel in diesem Jahr. */
  readonly specialFunds: number;
  /** Untersuchungsausschüsse, die in diesem Jahr begonnen haben. */
  readonly inquiries: number;
  /** Sekunde im Haushaltsjahr, ab der die Kasse leer blieb. null = bis Silvester Geld in der Kasse. */
  readonly emptiedAt: number | null;
}

/** Vermerk in der Personalakte (rot eingestempelt). */
export interface FileNote {
  readonly year: number;
  /** Monat 0 (Januar) bis 11 (Dezember). */
  readonly month: number;
  readonly kind: 'graubuch' | 'inquiry' | 'lobby' | 'berater' | 'affaere';
  /** Nur beim U-Ausschuss: Erinnerungslücke geltend gemacht. */
  readonly memoryGap: boolean;
  /** Nur bei der Lobbyaffäre: gesperrter Kanal. */
  readonly channel?: ChannelId;
  /** Nur bei `affaere`: welche (Infrastrukturabgabe, Schutzausrüstung, Dividenden, Werft). */
  readonly affair?: AffairNoticeKind;
}

/** Zähler für Verdienstorden und Personalakte. */
export interface Stats {
  /** Abfluss des laufenden Jahres bis zum 30.11. null = Dezember noch nicht erreicht. */
  spentBeforeDecember: number | null;
  /** Sekunde im Haushaltsjahr, seit der die Kasse leer ist. null = es ist Geld da. */
  cashEmptySince: number | null;
  /** Stand von `clicks` zu Beginn des laufenden Jahres. */
  clicksAtYearStart: number;
  /** U-Ausschüsse, die im laufenden Jahr begonnen haben. */
  inquiriesThisYear: number;
  /** Überstandene U-Ausschüsse insgesamt. */
  inquiries: number;
  /** Davon ohne Erinnerungslücke überstanden. */
  inquiriesWithoutGap: number;
  specialFunds: number;
  grants: number;
  workingGroups: number;
  /** Mit dem Reißwolf beantwortete Prüfungen. */
  shredded: number;
}

/** Einarbeitungs-Mappe (GDD 5.1). */
export interface TutorialState {
  /** Anzahl abgezeichneter Schritte (0 bis TUTORIAL_STEP_COUNT). */
  step: number;
  /** Die Mappe liegt sichtbar auf dem Schreibtisch. */
  open: boolean;
  /** „Kenntnisnahme ohne Lektüre“: übersprungen. */
  skipped: boolean;
  /** Die Erklärung zur Mittelabflussquote wurde abgezeichnet. */
  quotaSeen: boolean;
}

/** Eintrag „Beurteilungen“ in der Personalakte: eine Beförderung. */
export interface PromotionRecord {
  /** Haushaltsjahr, zu dessen Ende befördert wurde. */
  readonly year: number;
  readonly fromRank: number;
  readonly toRank: number;
  /** Beurteilungsstufe zum Zeitpunkt der Beförderung (1 = übertrifft, 2 = herausragend). */
  readonly appraisal: number;
  /** Mittelabfluss im alten Rang. */
  readonly rankSpent: number;
  /** Erhaltene Seilschaften. */
  readonly seilschaften: number;
}

/** Laufende Rechnungshof-Prüfung. */
export interface Audit {
  readonly target: ChannelId;
  /** Spielzeit (playTime), zu der die Frist abläuft. */
  readonly deadline: number;
}

/** Laufender Effizienz-Unfall: Der Kanal spart, statt zu verbrennen. */
export interface Accident {
  readonly target: ChannelId;
  readonly variant: number;
  /** Spielzeit, zu der sich der Unfall von selbst erledigt. */
  readonly until: number;
}

export interface GameState {
  /** Version des Spielstand-Formats (für Migrationen in M5). */
  version: 1;
  /** Zustand des Zufallsgenerators. */
  rng: number;
  /** Simulierte Spielzeit in Sekunden seit Spielbeginn (läuft nur, solange das Jahr läuft). */
  playTime: number;

  /** Aktuelles Haushaltsjahr, z. B. 2027. */
  year: number;
  /** Verstrichene Sekunden im laufenden Haushaltsjahr (0 bis YEAR_SECONDS). */
  elapsedInYear: number;
  /** Haushaltsansatz des laufenden Jahres (inklusive Sondermittel und Nachbewilligungen). */
  budget: number;
  /** Kassenbestand: was vom Ansatz noch übrig ist. */
  cash: number;
  /** Mittelabfluss im laufenden Jahr. */
  spentThisYear: number;
  /** Mittelabfluss über die gesamte Spielzeit. */
  lifetimeSpent: number;
  /** Vorgänge (Bürokratie-Währung). */
  files: number;
  /** Gekaufte Einheiten je Kanal. */
  owned: Record<ChannelId, number>;
  /** Kanäle, deren Genehmigung erteilt wurde. */
  approved: Record<ChannelId, boolean>;
  /** Anzahl verbrannter Geldscheine per Klick (Statistik). */
  clicks: number;
  /** Bewilligte Anträge & Upgrades (GDD 4.4). */
  upgrades: Record<UpgradeId, boolean>;

  /** Skandal von 0 bis 1. */
  scandal: number;
  /** Höchster Skandal im laufenden Jahr. */
  peakScandalThisYear: number;
  /** Bis zu dieser Spielzeit steigt der Skandal nicht (Arbeitskreis). */
  scandalFrozenUntil: number;
  /** Laufender Untersuchungsausschuss. */
  inquiry: { until: number; memoryGapUsed: boolean } | null;

  audit: Audit | null;
  auditCooldownUntil: number;
  /** Verschobene Prüfung („Zuständigkeit klären“): kommt zu dieser Spielzeit wieder. */
  postponedAudit: { target: ChannelId; at: number } | null;
  reprimandsThisYear: number;

  accident: Accident | null;
  accidentCooldownUntil: number;

  /** Sichtbarer Fördermittelbescheid, der bis `expiresAt` angeklickt werden kann. */
  grant: { expiresAt: number } | null;
  grantCooldownUntil: number;
  /** Mittelabfluss-Rausch aktiv bis zu dieser Spielzeit. */
  rushUntil: number;

  /** Wie oft im laufenden Jahr genutzt (für steigende Kosten). */
  usesThisYear: {
    report: number;
    workingGroup: number;
    specialFunds: number;
    /** Gegengutachten (Rechnungshof): jedes weitere ist riskanter. */
    counterReport: number;
  };

  /** Aktuelle Meldungen für Ticker und Hinweise, neueste zuerst. */
  news: string[];
  /** Nachrichtenredaktion: Zufallsstrom, Sperrliste, Meilensteine und Füllmeldungen des Tickers. */
  headlines: HeadlineState;

  /** Gesetzt, sobald der 31.12. erreicht ist. Solange pausiert die Simulation. */
  yearEnd: YearEndReport | null;

  /** Personalakte: Lebenslauf aller abgeschlossenen Haushaltsjahre, ältestes zuerst. */
  history: YearRecord[];
  /** Personalakte: Vermerke (Graubuch, U-Ausschüsse), ältester zuerst. */
  notes: FileNote[];
  stats: Stats;
  /** Verliehene Verdienstorden: Id → Haushaltsjahr der Verleihung. */
  orders: Partial<Record<OrderId, number>>;
  tutorial: TutorialState;

  /** Dienstrang 1 (Referent:in) bis 6 (Staatssekretär:in), GDD 7. */
  rank: number;
  /** Mittelabfluss im aktuellen Rang: Grundlage der dienstlichen Beurteilung. */
  rankSpent: number;
  /** Verfügbare Seilschaften (Prestige-Währung). */
  seilschaften: number;
  /** Je erhaltene Seilschaften (für den passiven Bonus). */
  seilschaftenEarned: number;
  /** Freigeschaltete Knoten im Netzwerk-Baum. */
  network: Partial<Record<NetworkNodeId, boolean>>;
  /** Stufe des Dauerknotens „Netzwerkpflege“. */
  networkCare: number;
  /** Organigramm: angehängte Organisationseinheiten (GDD 8). */
  org: OrgState;
  /** Personalakte: Beurteilungen und Beförderungen, älteste zuerst. */
  promotions: PromotionRecord[];
  /** Lobby (GDD 6.4): Lobby-Meter, Angebote, Vergünstigungen, Vergabesperre (src/core/lobby.ts). */
  lobby: LobbyState;
  /** Hausleitung, Wahlen und Haushaltsrundschreiben (GDD 2.3). */
  politics: PoliticsState;
  /** Projekte (GDD 4.3, 4.3a): laufende IT- und Bauprojekte, Altsysteme, IT-Vorfälle. */
  projects: ProjectsState;
  /** Beratung: Beraterverträge, Diensthandy-Speicher, Berateraffäre (src/core/consulting.ts). */
  consulting: ConsultingState;
  /** Namen: Spielfigur und Namens-Seed für alle Figuren und Abteilungen (src/core/names.ts). */
  names: NamesState;
  /** Weihnachtsfeier: einmal je Haushaltsjahr im Dezember (src/core/xmasParty.ts). */
  xmasParty: XmasPartyState;
  /** Handarbeit am Ofen: Ausrüstung der Belegschaft, Kombo, Sonderscheine (src/core/handwork.ts). */
  handwork: HandworkState;
  /** Affären und Sondervorhaben: Infrastrukturabgabe, Schutzausrüstung, Dividenden, Panzer, Schiff (affairs.ts). */
  affairs: AffairsState;
}

function recordOf<T>(value: T): Record<ChannelId, T> {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, value])) as Record<ChannelId, T>;
}

/** Kein Antrag bewilligt. */
export function noUpgrades(): Record<UpgradeId, boolean> {
  return Object.fromEntries(UPGRADE_IDS.map((id) => [id, false])) as Record<UpgradeId, boolean>;
}

export function createInitialState(seed = 1): GameState {
  const state: GameState = {
    version: 1,
    rng: seed,
    playTime: 0,
    year: BALANCE.firstYear,
    elapsedInYear: 0,
    budget: BALANCE.startBudget,
    cash: BALANCE.startBudget,
    spentThisYear: 0,
    lifetimeSpent: 0,
    files: 0,
    owned: recordOf(0),
    approved: recordOf(false),
    clicks: 0,
    upgrades: noUpgrades(),
    scandal: 0,
    peakScandalThisYear: 0,
    scandalFrozenUntil: 0,
    inquiry: null,
    audit: null,
    auditCooldownUntil: 0,
    postponedAudit: null,
    reprimandsThisYear: 0,
    accident: null,
    accidentCooldownUntil: 0,
    grant: null,
    grantCooldownUntil: 0,
    rushUntil: 0,
    usesThisYear: { report: 0, workingGroup: 0, specialFunds: 0, counterReport: 0 },
    news: [],
    headlines: createHeadlineState(seed),
    yearEnd: null,
    history: [],
    notes: [],
    stats: createStats(),
    orders: {},
    tutorial: { step: 0, open: true, skipped: false, quotaSeen: false },
    rank: 1,
    rankSpent: 0,
    seilschaften: 0,
    seilschaftenEarned: 0,
    network: {},
    networkCare: 0,
    org: createOrgState(),
    promotions: [],
    lobby: createLobbyState(seed),
    politics: createPoliticsState(seed),
    projects: createProjectsState(),
    consulting: createConsultingState(seed),
    names: createNamesState(seed),
    xmasParty: createXmasPartyState(),
    handwork: createHandworkState(),
    affairs: createAffairsState(),
  };
  refreshFiller(state);
  return state;
}

export function createStats(): Stats {
  return {
    spentBeforeDecember: null,
    cashEmptySince: null,
    clicksAtYearStart: 0,
    inquiriesThisYear: 0,
    inquiries: 0,
    inquiriesWithoutGap: 0,
    specialFunds: 0,
    grants: 0,
    workingGroups: 0,
    shredded: 0,
  };
}

/** Höchstens so viele Vermerke bleiben in der Personalakte (die ältesten wandern ins Archiv). */
const MAX_NOTES = 100;

/** Neuer Vermerk in der Personalakte. */
export function addNote(state: GameState, note: FileNote): void {
  state.notes = [...state.notes, note].slice(-MAX_NOTES);
}
