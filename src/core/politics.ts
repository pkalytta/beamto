import { BALANCE } from '../content/balance';
import type { HeadlineTrigger } from '../content/headlines';
import {
  BUDGET_FREEZE,
  ELECTION,
  JUBILEE_BY_ID,
  PARTIES,
  PARTY_BY_ID,
  PARTY_IDS,
  YEAR_MODIFIER_IDS,
  YEAR_MODIFIERS,
  type JubileeItemId,
  type PartyId,
  type YearModifierId,
} from '../content/politics';
import { monthIndex } from './calendar';
import { capacityRate } from './economy';
import { announce } from './headlines';
import { grantFunds, spend } from './ledger';
import {
  hasModifier,
  isElectionYear,
  isFrozen,
  isJubileeYear,
  KNOWN_JUBILEE,
  politicsBudgetFactor,
  yearIndex,
  type BudgetCut,
  type ElectionResult,
  type Leadership,
  type PoliticsLogEntry,
  type PoliticsLogKind,
  type PoliticsState,
} from './politicsEffects';
import { chance, random, type RngHolder } from './rng';
import { addScandal } from './scandal';
import type { GameState } from './state';

/*
 * Haushaltsereignisse und Wahljahre (GDD 2.3), Teil 2: Wahl, Haushaltsrundschreiben, Haushaltssperre,
 * Nachtragshaushalt, Schuldenbremse und Jubiläum. Alle Zustandsänderungen; der Zufall kommt aus dem eigenen
 * Strom `state.politics.rng`, damit Wahlen den übrigen Spielablauf (state.rng) nicht verschieben.
 *
 * Ablauf eines Jahreswechsels:
 *   closeYear → closeYearPolitics: Schuldenbremse abrechnen, ggf. wählen, Rundschreiben fürs Folgejahr würfeln.
 *   startNextYear → startYearPolitics: Rundschreiben in Kraft setzen, Ansatz ggf. kürzen.
 *   promote → applyBudgetPolicy: Kürzung auf den Startansatz des neuen Rangs anwenden.
 */

/** Höchstens so viele Einträge behält die Chronik. */
export const MAX_POLITICS_LOG = 200;

function addLog(
  state: GameState,
  kind: PoliticsLogKind,
  extra: Omit<PoliticsLogEntry, 'year' | 'month' | 'kind'> = {},
): void {
  const p = state.politics;
  const entry: PoliticsLogEntry = {
    year: state.year,
    month: monthIndex(state.elapsedInYear),
    kind,
    ...extra,
  };
  p.log = [...p.log, entry].slice(-MAX_POLITICS_LOG);
}

// --- Wahl ------------------------------------------------------------------------

/** Gewichte der Parteien vor der Wahl: Grundgewicht, Amtsbonus, Skandal stärkt die Sparsamen. */
export function electionWeights(state: GameState): Record<PartyId, number> {
  const l = state.politics.leadership;
  const scandal = state.peakScandalThisYear;
  const out = {} as Record<PartyId, number>;
  for (const def of PARTIES) {
    const id = def.id as PartyId;
    let w: number = def.weight;
    if (l.party === id || l.partner === id) w += ELECTION.incumbentBonus;
    w += (ELECTION.scandalWeight[id] ?? 0) * scandal;
    out[id] = w;
  }
  return out;
}

export interface Vote {
  readonly shares: Record<PartyId, number>;
  readonly party: PartyId;
  readonly partner: PartyId | null;
}

/** Parteien nach Stimmenanteil, stärkste zuerst (bei Gleichstand in Reihenfolge der Liste). */
export function ranking(shares: Readonly<Record<PartyId, number>>): PartyId[] {
  return [...PARTY_IDS].sort((a, b) => shares[b] - shares[a]);
}

/**
 * Gewichteter Würfelwurf: Jede Partei bekommt Gewicht × Zufall (± Streuung), dazu „Sonstige“. Die stärkste Partei
 * regiert; liegt sie unter der Schwelle, in Großer Koalition mit der zweitstärksten.
 */
export function rollVote(holder: RngHolder, weights: Readonly<Record<PartyId, number>>): Vote {
  const raw = {} as Record<PartyId, number>;
  let sum = 0;
  for (const id of PARTY_IDS) {
    const v =
      Math.max(weights[id], 0) * (1 - ELECTION.spread + 2 * ELECTION.spread * random(holder));
    raw[id] = v;
    sum += v;
  }
  const [minOthers, maxOthers] = ELECTION.othersShare;
  const others = minOthers + (maxOthers - minOthers) * random(holder);
  const shares = {} as Record<PartyId, number>;
  for (const id of PARTY_IDS) shares[id] = sum > 0 ? (raw[id] / sum) * (1 - others) : 0;
  const [first, second] = ranking(shares) as [PartyId, PartyId];
  const partner = shares[first] < ELECTION.coalitionThreshold ? second : null;
  return { shares, party: first, partner };
}

function leadershipOf(vote: Vote, since: number): Leadership {
  return { party: vote.party, partner: vote.partner, since };
}

/** Grundrate unter einer anderen Hausleitung (Maßstab, welche Auszählung mit Parteibuch „besser“ ist). */
export function capacityUnder(state: GameState, leadership: Leadership): number {
  return capacityRate({ ...state, politics: { ...state.politics, leadership } });
}

/**
 * Wahl am 31.12. des Wahljahrs. Mit dem Netzwerk-Kontakt „Parteibuch“ wird zweimal ausgezählt, und es gilt die
 * Auszählung, unter der die eigene Behörde mehr verbrennt (höhere Grundrate; bei Gleichstand die erste).
 */
export function holdElection(state: GameState): ElectionResult {
  const p = state.politics;
  const weights = electionWeights(state);
  const since = state.year + 1;
  let vote = rollVote(p, weights);
  let recount = false;
  if (state.network.parteibuch) {
    const second = rollVote(p, weights);
    if (
      capacityUnder(state, leadershipOf(second, since)) >
      capacityUnder(state, leadershipOf(vote, since))
    ) {
      vote = second;
      recount = true;
    }
  }
  const result: ElectionResult = {
    year: state.year,
    shares: vote.shares,
    party: vote.party,
    partner: vote.partner,
    recount,
    scandal: state.peakScandalThisYear,
  };
  p.leadership = leadershipOf(vote, since);
  p.lastElection = result;
  addLog(state, 'election', { party: vote.party, partner: vote.partner });
  announce(state, (vote.partner ? 'election-groko' : `election-${vote.party}`) as HeadlineTrigger);
  return result;
}

// --- Jahreswechsel ----------------------------------------------------------------

/** Seilschaften für das Sparen unter der Schuldenbremse (Haushaltsrest am 31.12.). */
export function debtBrakeReward(budget: number, rest: number): number {
  const brake = YEAR_MODIFIERS.debtBrake;
  if (budget <= 0 || rest <= 0) return 0;
  const n = Math.floor(rest / (budget * brake.savingsPerSeilschaft) + 1e-9);
  return Math.min(Math.max(n, 0), brake.maxSeilschaften);
}

/** Würfelt die Jahresmodifikatoren des Folgejahres (Haushaltsrundschreiben). */
export function rollModifiers(state: GameState, afterElection: boolean): YearModifierId[] {
  const p = state.politics;
  const next = state.year + 1;
  // Immer gleich viele Würfe, damit eine Regel die anderen nicht verschiebt.
  const [r1, r2, r3] = [random(p), random(p), random(p)];
  const list: YearModifierId[] = [];
  const m = YEAR_MODIFIERS;
  if (afterElection && r1 < m.provisional.chance) list.push('provisional');
  const supplementary = state.rank >= m.supplementary.minRank && r2 < m.supplementary.chance;
  if (supplementary) list.push('supplementary');
  const l = p.leadership;
  const disciplined = l.party === 'lhd' || l.partner === 'lhd';
  const brakeChance = m.debtBrake.chance * (disciplined ? 2 : 1);
  if (
    !supplementary &&
    yearIndex(next) >= m.debtBrake.fromYearIndex &&
    !hasModifier(state, 'debtBrake') &&
    !isJubileeYear(next) &&
    r3 < brakeChance
  ) {
    list.push('debtBrake');
  }
  if (isJubileeYear(next)) list.push('jubilee');
  return list;
}

/**
 * Jahresabschluss (aus `closeYear`, nach dem Bericht): Schuldenbremse abrechnen, im Wahljahr wählen und das
 * Haushaltsrundschreiben für das Folgejahr würfeln.
 */
export function closeYearPolitics(state: GameState): void {
  const p = state.politics;
  if (hasModifier(state, 'debtBrake')) {
    const n = debtBrakeReward(state.budget, state.cash);
    if (n > 0) {
      state.seilschaften += n;
      state.seilschaftenEarned += n;
      addLog(state, 'debtBrakeReward', { amount: n });
      announce(state, 'debt-brake-reward', { n });
    }
  }
  const elected = isElectionYear(state.year);
  if (elected) holdElection(state);
  p.modifierYear = state.year + 1;
  p.modifiers = rollModifiers(state, elected);
}

const CIRCULAR_TRIGGERS: Readonly<Record<YearModifierId, HeadlineTrigger>> = {
  provisional: 'circular-provisional',
  supplementary: 'circular-supplementary',
  debtBrake: 'circular-debt-brake',
  jubilee: 'circular-jubilee',
};

/** Beginn des Haushaltsjahrs (aus `startNextYear`): Rundschreiben in Kraft setzen. */
export function startYearPolitics(state: GameState): void {
  const p = state.politics;
  p.provisionalUntil = hasModifier(state, 'provisional')
    ? state.playTime + YEAR_MODIFIERS.provisional.seconds
    : 0;
  p.freezeUntil = 0;
  p.supplementaryPaid = 0;
  p.jubilee = [];
  applyBudgetPolicy(state);
  for (const id of YEAR_MODIFIER_IDS) {
    if (!hasModifier(state, id)) continue;
    addLog(state, id);
    announce(state, CIRCULAR_TRIGGERS[id], {
      betrag: p.budgetCut ? p.budgetCut.before - p.budgetCut.after : 0,
    });
  }
  // Ticker-Schwerpunkt der Hausleitung
  const l = p.leadership;
  if (l.party) announce(state, (l.partner ? 'party-groko' : `party-${l.party}`) as HeadlineTrigger);
}

/**
 * Kürzt den Ansatz zu Jahresbeginn (Globale Minderausgabe der Hausleitung, Schuldenbremse). Wird nach
 * `startNextYear` und nach der Beförderung (neuer Startansatz) aufgerufen; der Vermerk gilt für den letzten Aufruf.
 */
export function applyBudgetPolicy(state: GameState): void {
  const p = state.politics;
  const factor = politicsBudgetFactor(state);
  if (factor >= 1 || state.spentThisYear > 0) {
    p.budgetCut = null;
    return;
  }
  const before = state.budget;
  const after = Math.round(before * factor);
  state.budget = after;
  state.cash = Math.max(state.cash - (before - after), 0);
  p.budgetCut = { year: state.year, before, after };
}

// --- Laufendes Jahr ----------------------------------------------------------------

/**
 * Wird nach jedem Simulationsschritt aufgerufen: Ende der vorläufigen Haushaltsführung und der Haushaltssperre,
 * Wahlkampfauftakt und (nicht im Dienstschluss) die Haushaltssperre.
 */
export function tickPolitics(
  state: GameState,
  dt: number,
  monthBefore: number,
  offline: boolean,
): void {
  const p = state.politics;
  const month = monthIndex(state.elapsedInYear);

  if (p.provisionalUntil > 0 && state.playTime >= p.provisionalUntil) {
    p.provisionalUntil = 0;
    announce(state, 'provisional-end');
  }
  if (p.freezeUntil > 0 && state.playTime >= p.freezeUntil) {
    p.freezeUntil = 0;
    announce(state, 'budget-freeze-end');
  }

  if (month !== monthBefore && month === ELECTION.campaignFromMonth && isElectionYear(state.year)) {
    announce(state, 'campaign-start');
  }

  if (
    !offline &&
    p.freezeYear !== state.year &&
    state.playTime >= BALANCE.eventGraceSeconds &&
    state.scandal >= BUDGET_FREEZE.minScandal &&
    month <= BUDGET_FREEZE.lastMonth &&
    chance(p, BUDGET_FREEZE.chancePerSecond, dt)
  ) {
    p.freezeUntil = state.playTime + BUDGET_FREEZE.seconds;
    p.freezeYear = state.year;
    addLog(state, 'freeze');
    announce(state, 'budget-freeze');
  }
}

// --- Nachtragshaushalt -------------------------------------------------------------

/** Betrag des Nachtragshaushalts, wenn er jetzt abgerufen würde. */
export function supplementaryAmount(state: GameState): number {
  return Math.max(Math.round(state.budget * YEAR_MODIFIERS.supplementary.budgetShare), 1);
}

/** Kann der Nachtragshaushalt jetzt abgerufen werden? (Rundschreiben, ab Juli, einmal je Jahr) */
export function supplementaryAvailable(state: GameState): boolean {
  return (
    !state.yearEnd &&
    hasModifier(state, 'supplementary') &&
    state.politics.supplementaryPaid === 0 &&
    monthIndex(state.elapsedInYear) >= YEAR_MODIFIERS.supplementary.month
  );
}

/**
 * Nachtragshaushalt abrufen: erhöht Ansatz und Kasse. Das Geld muss bis Silvester zusätzlich abfließen, sonst
 * sinkt die Quote. Liefert den Betrag (0, wenn nicht möglich).
 */
export function callSupplementary(state: GameState): number {
  if (!supplementaryAvailable(state)) return 0;
  const amount = supplementaryAmount(state);
  grantFunds(state, amount);
  state.politics.supplementaryPaid = amount;
  addLog(state, 'supplementary', { amount });
  announce(state, 'supplementary-funds', { betrag: amount });
  return amount;
}

// --- Jubiläum ---------------------------------------------------------------------

export function jubileePrice(state: GameState, id: JubileeItemId): number {
  return Math.ceil(state.budget * JUBILEE_BY_ID[id].budgetShare);
}

export type JubileeResult =
  'ok' | 'no-jubilee' | 'bought' | 'frozen' | 'too-expensive' | 'not-enough-files' | 'year-closed';

export function canBuyJubilee(state: GameState, id: JubileeItemId): JubileeResult {
  if (state.yearEnd) return 'year-closed';
  if (!hasModifier(state, 'jubilee')) return 'no-jubilee';
  if (state.politics.jubilee.includes(id)) return 'bought';
  if (isFrozen(state)) return 'frozen';
  if (jubileePrice(state, id) > state.cash) return 'too-expensive';
  if (JUBILEE_BY_ID[id].files > state.files) return 'not-enough-files';
  return 'ok';
}

/** Einmalige Sonderausgabe im Jubiläumsjahr: zählt als Mittelabfluss. */
export function buyJubileeItem(state: GameState, id: JubileeItemId): JubileeResult {
  const result = canBuyJubilee(state, id);
  if (result !== 'ok') return result;
  const def = JUBILEE_BY_ID[id];
  const price = jubileePrice(state, id);
  state.files -= def.files;
  spend(state, price);
  addScandal(state, def.scandal);
  state.politics.jubilee = [...state.politics.jubilee, id];
  announce(state, `jubilee-${id}` as HeadlineTrigger, { betrag: price });
  return 'ok';
}

// --- Quittungen (UI) ---------------------------------------------------------------

/** Wahlabend noch nicht angesehen? (Nur beim Jahresabschluss des Wahljahrs.) */
export function needsElectionNight(state: GameState): boolean {
  const e = state.politics.lastElection;
  return (
    state.yearEnd !== null &&
    e !== null &&
    e.year === state.yearEnd.year &&
    state.politics.electionSeen < e.year
  );
}

export function acknowledgeElection(state: GameState): void {
  state.politics.electionSeen = state.politics.lastElection?.year ?? 0;
}

/** Haushaltsrundschreiben des laufenden Jahres noch nicht quittiert? */
export function needsCircular(state: GameState): boolean {
  const p = state.politics;
  return (
    !state.yearEnd &&
    p.modifierYear === state.year &&
    p.modifiers.length > 0 &&
    p.circularSeen !== state.year
  );
}

export function acknowledgeCircular(state: GameState): void {
  state.politics.circularSeen = state.year;
}

// --- Spielstand -------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

function year(value: unknown, fallback: number): number {
  return Math.floor(num(value, fallback));
}

function partyId(value: unknown): PartyId | null {
  return typeof value === 'string' && value in PARTY_BY_ID ? (value as PartyId) : null;
}

function modifierId(value: unknown): value is YearModifierId {
  return typeof value === 'string' && (YEAR_MODIFIER_IDS as readonly string[]).includes(value);
}

const LOG_KINDS: readonly PoliticsLogKind[] = [
  'election',
  'provisional',
  'supplementary',
  'debtBrake',
  'debtBrakeReward',
  'freeze',
  'jubilee',
];

function leadership(value: unknown, base: Leadership): Leadership {
  if (!isRecord(value)) return base;
  const party = partyId(value.party);
  const partner = party ? partyId(value.partner) : null;
  return {
    party,
    partner: partner === party ? null : partner,
    since: year(value.since, base.since),
  };
}

function election(value: unknown): ElectionResult | null {
  if (!isRecord(value) || !isRecord(value.shares)) return null;
  const party = partyId(value.party);
  if (!party) return null;
  const rawShares = value.shares;
  const shares = {} as Record<PartyId, number>;
  for (const id of PARTY_IDS) shares[id] = Math.min(num(rawShares[id], 0), 1);
  const partner = partyId(value.partner);
  return {
    year: year(value.year, BALANCE.firstYear),
    shares,
    party,
    partner: partner === party ? null : partner,
    recount: value.recount === true,
    scandal: Math.min(num(value.scandal, 0), 1),
  };
}

function budgetCut(value: unknown): BudgetCut | null {
  if (!isRecord(value)) return null;
  const before = num(value.before, NaN);
  const after = num(value.after, NaN);
  if (Number.isNaN(before) || Number.isNaN(after)) return null;
  return { year: year(value.year, BALANCE.firstYear), before, after };
}

function logEntry(value: unknown): PoliticsLogEntry | null {
  if (!isRecord(value)) return null;
  const kind = value.kind;
  if (typeof kind !== 'string' || !(LOG_KINDS as readonly string[]).includes(kind)) return null;
  const party = partyId(value.party);
  const entry: PoliticsLogEntry = {
    year: year(value.year, BALANCE.firstYear),
    month: Math.min(Math.floor(num(value.month, 0)), 11),
    kind: kind as PoliticsLogKind,
    ...(party ? { party, partner: partyId(value.partner) } : {}),
    ...(typeof value.amount === 'number' && Number.isFinite(value.amount)
      ? { amount: Math.max(value.amount, 0) }
      : {}),
  };
  return entry;
}

/**
 * Prüft den Teil `politics` eines geladenen Spielstands. Fehlt er (Spielstände von vor den Wahljahren), regiert
 * eine kommissarische Hausleitung und es gilt kein Rundschreiben. Unbekanntes fällt weg.
 */
export function sanitizePolitics(value: unknown, base: PoliticsState): PoliticsState {
  if (!isRecord(value)) return base;
  const lastElection = election(value.lastElection);
  const modifiers = Array.isArray(value.modifiers)
    ? [...new Set(value.modifiers.filter(modifierId))]
    : [];
  const jubilee = Array.isArray(value.jubilee)
    ? [
        ...new Set(
          value.jubilee.filter(
            (j): j is JubileeItemId => typeof j === 'string' && KNOWN_JUBILEE.has(j),
          ),
        ),
      ]
    : [];
  const log = Array.isArray(value.log)
    ? value.log
        .map(logEntry)
        .filter((e): e is PoliticsLogEntry => e !== null)
        .slice(-MAX_POLITICS_LOG)
    : [];
  const moment = (v: unknown): number =>
    v === 'Infinity' || v === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : num(v, 0);
  return {
    rng: typeof value.rng === 'number' && Number.isFinite(value.rng) ? value.rng | 0 : base.rng,
    leadership: leadership(value.leadership, base.leadership),
    lastElection,
    electionSeen: year(value.electionSeen, 0),
    modifierYear: year(value.modifierYear, 0),
    modifiers,
    circularSeen: year(value.circularSeen, 0),
    provisionalUntil: moment(value.provisionalUntil),
    freezeUntil: moment(value.freezeUntil),
    freezeYear: year(value.freezeYear, 0),
    supplementaryPaid: num(value.supplementaryPaid, 0),
    budgetCut: budgetCut(value.budgetCut),
    jubilee,
    log,
  };
}
