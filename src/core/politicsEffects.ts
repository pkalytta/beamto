import { BALANCE } from '../content/balance';
import {
  CHANNEL_BY_ID,
  CHANNEL_IDS,
  type ChannelCategory,
  type ChannelId,
} from '../content/channels';
import {
  ELECTION,
  JUBILEE_IDS,
  PARTY_BY_ID,
  YEAR_MODIFIERS,
  type JubileeItemId,
  type PartyEffect,
  type PartyId,
  type YearModifierId,
} from '../content/politics';
import { monthIndex } from './calendar';
import { formatChange, formatFactor } from './format';
import type { GameState } from './state';

/*
 * Haushaltsereignisse und Wahljahre (GDD 2.3), Teil 1: Zustand und Modifikatoren. Nur Lesefunktionen, damit
 * economy.ts, events.ts, scandal.ts und simulation.ts sie ohne Importzyklus einrechnen können. Wahl, Jahreswechsel
 * und Aktionen stehen in politics.ts.
 */

/** Hausleitung des Ministeriums. */
export interface Leadership {
  /** Regierende Partei, bei Großer Koalition die stärkere. null = kommissarisch (vor der ersten Wahl). */
  readonly party: PartyId | null;
  /** Partnerin der Großen Koalition, sonst null. */
  readonly partner: PartyId | null;
  /** Im Amt seit diesem Haushaltsjahr. */
  readonly since: number;
}

/** Ergebnis einer Wahl (für Wahlabend und Personalakte). */
export interface ElectionResult {
  /** Wahljahr (gewählt wird am 31.12., die Hausleitung regiert ab dem 1.1.). */
  readonly year: number;
  /** Stimmenanteile je Partei (0 bis 1). Der Rest auf 100 % sind „Sonstige“. */
  readonly shares: Readonly<Record<PartyId, number>>;
  readonly party: PartyId;
  readonly partner: PartyId | null;
  /** Mit Parteibuch: Es wurde zweimal ausgezählt, und die zweite Zählung gilt. */
  readonly recount: boolean;
  /** Skandal-Höchststand im Wahljahr (stärkt die Sparsamen). */
  readonly scandal: number;
}

export type PoliticsLogKind =
  | 'election'
  | 'provisional'
  | 'supplementary'
  | 'debtBrake'
  | 'debtBrakeReward'
  | 'freeze'
  | 'jubilee';

/** Eintrag in der Chronik der Personalakte. */
export interface PoliticsLogEntry {
  readonly year: number;
  /** Monat 0 (Januar) bis 11 (Dezember). */
  readonly month: number;
  readonly kind: PoliticsLogKind;
  /** Wahl: Partei und Partnerin. */
  readonly party?: PartyId;
  readonly partner?: PartyId | null;
  /** Betrag (Nachtrag) oder Anzahl (Seilschaften). */
  readonly amount?: number;
}

/** Kürzung des Ansatzes zu Jahresbeginn (Schuldenbremse, Globale Minderausgabe). */
export interface BudgetCut {
  readonly year: number;
  readonly before: number;
  readonly after: number;
}

export interface PoliticsState {
  /** Eigener Zufallsstrom (Wahlen, Rundschreiben, Haushaltssperre), abgeleitet aus dem Spiel-Seed. */
  rng: number;
  leadership: Leadership;
  lastElection: ElectionResult | null;
  /** Jahr der zuletzt angesehenen Wahl (Wahlabend quittiert). 0 = keine. */
  electionSeen: number;
  /** Haushaltsjahr, für das `modifiers` gelten. */
  modifierYear: number;
  modifiers: YearModifierId[];
  /** Jahr des zuletzt quittierten Haushaltsrundschreibens. */
  circularSeen: number;
  /** Vorläufige Haushaltsführung bis zu dieser Spielzeit (0 = keine). */
  provisionalUntil: number;
  /** Haushaltssperre (keine Käufe) bis zu dieser Spielzeit (0 = keine). */
  freezeUntil: number;
  /** Jahr der letzten Haushaltssperre (höchstens eine je Jahr). */
  freezeYear: number;
  /** Ausgezahlter Nachtragshaushalt im laufenden Jahr (0 = noch nicht). */
  supplementaryPaid: number;
  budgetCut: BudgetCut | null;
  /** Im Jubiläumsjahr bereits beschaffte Sonderausgaben. */
  jubilee: JubileeItemId[];
  /** Chronik, älteste zuerst. */
  log: PoliticsLogEntry[];
}

/** Startzustand. Der Zufallsstrom wird aus dem Spiel-Seed abgeleitet (unabhängig von state.rng). */
export function createPoliticsState(seed: number): PoliticsState {
  return {
    rng: (Math.imul(seed | 0, 0x85ebca6b) ^ 0x2c1b3c6d) | 0,
    leadership: { party: null, partner: null, since: BALANCE.firstYear },
    lastElection: null,
    electionSeen: 0,
    modifierYear: 0,
    modifiers: [],
    circularSeen: 0,
    provisionalUntil: 0,
    freezeUntil: 0,
    freezeYear: 0,
    supplementaryPaid: 0,
    budgetCut: null,
    jubilee: [],
    log: [],
  };
}

// --- Kalender -------------------------------------------------------------------

/** Haushaltsjahr als laufende Nummer (1 = erstes Jahr). */
export function yearIndex(year: number): number {
  return year - BALANCE.firstYear + 1;
}

/** Wird in diesem Haushaltsjahr (am 31.12.) gewählt? */
export function isElectionYear(year: number): boolean {
  const offset = yearIndex(year) - ELECTION.firstElectionYearIndex;
  return offset >= 0 && offset % ELECTION.termYears === 0;
}

/** Nächstes Wahljahr ab `year` (einschließlich). */
export function nextElectionYear(year: number): number {
  const offset = yearIndex(year) - ELECTION.firstElectionYearIndex;
  if (offset <= 0) return year - offset;
  const rest = offset % ELECTION.termYears;
  return rest === 0 ? year : year + ELECTION.termYears - rest;
}

/** Wahlkampf: im Wahljahr ab Juli bis zur Wahl am 31.12. */
export function isCampaign(state: GameState): boolean {
  return (
    isElectionYear(state.year) &&
    monthIndex(state.elapsedInYear) >= ELECTION.campaignFromMonth &&
    !state.yearEnd
  );
}

/** Ist das Haushaltsjahr ein Jubiläumsjahr des BAMA? */
export function isJubileeYear(year: number): boolean {
  const age = year - YEAR_MODIFIERS.jubilee.founded;
  return age > 0 && age % YEAR_MODIFIERS.jubilee.every === 0;
}

/** Jahresmodifikatoren, die im laufenden Haushaltsjahr gelten. */
export function activeModifiers(state: GameState): readonly YearModifierId[] {
  const p = state.politics;
  return p.modifierYear === state.year ? p.modifiers : [];
}

export function hasModifier(state: GameState, id: YearModifierId): boolean {
  return activeModifiers(state).includes(id);
}

/** Vorläufige Haushaltsführung läuft gerade. */
export function isProvisional(state: GameState): boolean {
  return state.playTime < state.politics.provisionalUntil;
}

/** Haushaltssperre läuft gerade. */
export function isFrozen(state: GameState): boolean {
  return state.playTime < state.politics.freezeUntil;
}

// --- Wirkungen der Hausleitung ---------------------------------------------------

/** Halbierte Wirkung (Große Koalition): ×2 wird ×1,5, ×0,5 wird ×0,75. */
export function halveFactor(factor: number): number {
  return 1 + (factor - 1) / 2;
}

/** Alle Wirkungen einer Partei, in der Großen Koalition halbiert. Schalter entfallen dort (Kompromiss). */
export function partyEffects(party: PartyId, halved: boolean): PartyEffect[] {
  const def = PARTY_BY_ID[party];
  const all = [...def.boosts, ...def.drawbacks];
  if (!halved) return all;
  return all.flatMap((e): PartyEffect[] =>
    'factor' in e ? [{ ...e, factor: halveFactor(e.factor) }] : [],
  );
}

/** Wirkungen der Hausleitung (beide Parteien bei Großer Koalition). */
export function leadershipEffects(leadership: Leadership): PartyEffect[] {
  if (!leadership.party) return [];
  const halved = leadership.partner !== null;
  const own = partyEffects(leadership.party, halved);
  return leadership.partner ? [...own, ...partyEffects(leadership.partner, true)] : own;
}

/** Vorberechnete Faktoren (die Raten werden in jedem Tick mehrfach abgefragt). */
interface EffectTable {
  readonly channel: Readonly<Record<ChannelId, number>>;
  readonly clickValue: number;
  readonly filesRate: number;
  readonly scandalGain: number;
  readonly scandalDecay: number;
  readonly auditChance: number;
  readonly accidentChance: number;
  readonly budget: number;
  readonly reportEffect: number;
  readonly noApproval: ReadonlySet<ChannelCategory>;
  readonly noSpecialFunds: boolean;
}

const TABLES = new Map<string, EffectTable>();

function buildTable(leadership: Leadership): EffectTable {
  const channel = Object.fromEntries(CHANNEL_IDS.map((id) => [id, 1])) as Record<ChannelId, number>;
  const t = {
    clickValue: 1,
    filesRate: 1,
    scandalGain: 1,
    scandalDecay: 1,
    auditChance: 1,
    accidentChance: 1,
    budget: 1,
    reportEffect: 1,
  };
  const noApproval = new Set<ChannelCategory>();
  let noSpecialFunds = false;
  for (const e of leadershipEffects(leadership)) {
    switch (e.kind) {
      case 'categoryRate':
        for (const id of CHANNEL_IDS) {
          if (CHANNEL_BY_ID[id].category === e.category) channel[id] *= e.factor;
        }
        break;
      case 'channelRate':
        for (const id of e.channels) channel[id] *= e.factor;
        break;
      case 'noApproval':
        noApproval.add(e.category);
        break;
      case 'noSpecialFunds':
        noSpecialFunds = true;
        break;
      default:
        t[e.kind] *= e.factor;
    }
  }
  return { ...t, channel, noApproval, noSpecialFunds };
}

function table(state: GameState): EffectTable {
  const l = state.politics.leadership;
  const key = `${l.party ?? '-'}|${l.partner ?? '-'}`;
  let t = TABLES.get(key);
  if (!t) {
    t = buildTable(l);
    TABLES.set(key, t);
  }
  return t;
}

/** Faktor auf die Rate eines Kanals: Partei und vorläufige Haushaltsführung. */
export function politicsChannelFactor(state: GameState, id: ChannelId): number {
  const f = table(state).channel[id];
  return isProvisional(state) ? f * YEAR_MODIFIERS.provisional.rateFactor : f;
}

export function politicsClickFactor(state: GameState): number {
  return table(state).clickValue;
}

export function politicsFilesFactor(state: GameState): number {
  return table(state).filesRate;
}

/** Skandal-Anstieg: Partei und Wahlkampf. */
export function politicsScandalGainFactor(state: GameState): number {
  const f = table(state).scandalGain;
  return isCampaign(state) ? f * ELECTION.campaignScandalFactor : f;
}

export function politicsScandalDecayFactor(state: GameState): number {
  return table(state).scandalDecay;
}

export function politicsAuditFactor(state: GameState): number {
  return table(state).auditChance;
}

export function politicsAccidentFactor(state: GameState): number {
  return table(state).accidentChance;
}

/** Wirkung der Gegenmaßnahme „Gutachten: Wirtschaftlichkeit bestätigt“. */
export function politicsReportFactor(state: GameState): number {
  return table(state).reportEffect;
}

/** Faktor auf den Ansatz zu Jahresbeginn: Partei (Globale Minderausgabe) und Schuldenbremse. */
export function politicsBudgetFactor(state: GameState): number {
  const brake = hasModifier(state, 'debtBrake') ? YEAR_MODIFIERS.debtBrake.budgetFactor : 1;
  return table(state).budget * brake;
}

/** Braucht der Kanal unter dieser Hausleitung keine Genehmigung? */
export function politicsWaivesApproval(state: GameState, id: ChannelId): boolean {
  return table(state).noApproval.has(CHANNEL_BY_ID[id].category);
}

/** Sondermittel gesperrt (Bewegung Neue Ehrlichkeit). */
export function politicsBlocksSpecialFunds(state: GameState): boolean {
  return table(state).noSpecialFunds;
}

/**
 * Kauf eines Kanals gesperrt? Haushaltssperre: gar keine Käufe. Vorläufige Haushaltsführung: keine neuen
 * Maßnahmen (Kanäle ohne Einheit), begonnene dürfen fortgeführt werden.
 */
export function purchaseBlocked(state: GameState, id: ChannelId): boolean {
  return isFrozen(state) || (isProvisional(state) && state.owned[id] === 0);
}

/** Anträge (Upgrades) gesperrt: Haushaltssperre und vorläufige Haushaltsführung. */
export function upgradesBlocked(state: GameState): boolean {
  return isFrozen(state) || isProvisional(state);
}

// --- Beschreibung fürs UI ----------------------------------------------------------

export interface PartyEffectText {
  readonly label: string;
  readonly value: string;
}

const CATEGORY_LABELS: Readonly<Record<ChannelCategory, string>> = {
  buero: 'Öfen und Papierkörbe',
  reisen: 'Reisen und Fahrbereitschaft',
  personal: 'Personal und Fortbildung',
  beratung: 'Gutachten und Beratung',
  it: 'IT und Lizenzen',
  bau: 'Bau',
  oeffentlichkeit: 'Öffentlichkeitsarbeit',
};

/** Wirkung in Worten (`label`) und als Zahl (`value`, im UI in VT323). */
export function describePartyEffect(e: PartyEffect): PartyEffectText {
  switch (e.kind) {
    case 'categoryRate':
      return { label: CATEGORY_LABELS[e.category], value: formatFactor(e.factor) };
    case 'channelRate':
      return {
        label: e.channels.map((id) => CHANNEL_BY_ID[id].name).join(', '),
        value: formatFactor(e.factor),
      };
    case 'clickValue':
      return { label: 'Euro je verbranntem Schein', value: formatFactor(e.factor) };
    case 'filesRate':
      return { label: 'Vorgänge pro Sekunde', value: formatChange(e.factor) };
    case 'scandalGain':
      return { label: 'Skandal-Anstieg', value: formatChange(e.factor) };
    case 'scandalDecay':
      return { label: 'Skandal klingt ab', value: formatFactor(e.factor) };
    case 'auditChance':
      return { label: 'Rechnungshof-Prüfungen', value: formatChange(e.factor) };
    case 'accidentChance':
      return { label: 'Effizienz-Unfälle', value: formatFactor(e.factor) };
    case 'budget':
      return {
        label: 'Ansatz zu Jahresbeginn (Globale Minderausgabe)',
        value: formatChange(e.factor),
      };
    case 'reportEffect':
      return {
        label: 'Gutachten „Wirtschaftlichkeit bestätigt“ wirkt',
        value: formatFactor(e.factor),
      };
    case 'noApproval':
      return { label: `${CATEGORY_LABELS[e.category]} ohne Genehmigung`, value: '✓' };
    case 'noSpecialFunds':
      return { label: 'Sondermittel gesperrt', value: '✗' };
  }
}

/** Alle bekannten Jubiläums-Sonderausgaben (für die Prüfung beim Laden). */
export const KNOWN_JUBILEE: ReadonlySet<string> = new Set(JUBILEE_IDS);
