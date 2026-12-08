import { BALANCE } from '../content/balance';
import {
  CONSULTING,
  CONSULTING_FIRM_BY_ID,
  CONSULTING_FIRMS,
  consultingPriceScale,
  type AwardMode,
  type ConsultingDeliverable,
  type ConsultingFirmDef,
  type ConsultingFirmId,
  KOMET,
} from '../content/consulting';
import type { NetworkNodeId } from '../content/network';
import { monthIndex } from './calendar';
import {
  digitalOffensiveFactor,
  firmOf,
  generationFactor,
  type ConsultingState,
  type Engagement,
} from './consultingState';
import { formatChange, formatNumber, formatPercent } from './format';
import { announce } from './headlines';
import { spend } from './ledger';
import { nameHash } from './names';
import { networkCategoryPrice } from './network';
import { random } from './rng';
import { addScandal } from './scandal';
import { addNote, type GameState } from './state';

export {
  consultingBaseRate,
  consultingBoostFactor,
  engagementBaseRate,
  generationFactor,
} from './consultingState';

/*
 * Beratung, Teil 2 (GDD 14 „Beratungsfirmen und Berater:innen einstellen“): Beraterverträge beauftragen,
 * Laufzeit mit Tagessatz, Ergebnis am Laufzeitende, Folgeauftrag-Automatik mit Kündigungsfrist,
 * Diensthandy-Speicher, Berateraffäre (U-Ausschuss „Diensthandy“) und Gegenmaßnahmen.
 * Deterministisch: Zufall nur aus dem eigenen Strom `state.consulting.rng`. Wie alle Aktionen verändern die
 * Funktionen den übergebenen Zustand direkt.
 */

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** 0 = Speicher frei, 1 = fast voll, 2 = kritisch. */
export type ConsultingLevel = 0 | 1 | 2;

export function consultingLevel(state: GameState): ConsultingLevel {
  const [full, critical] = CONSULTING.levelThresholds;
  if (state.consulting.meter >= critical) return 2;
  if (state.consulting.meter >= full) return 1;
  return 0;
}

// --- Verfügbarkeit -------------------------------------------------------------------

/** Gibt es im aktuellen Rang den Rahmenvertrag überhaupt? */
export function consultingAvailable(state: GameState): boolean {
  return state.rank >= CONSULTING.minRank;
}

/** Seltenes Haus (Easter Egg „Komet“)? */
export function isRareFirm(firm: ConsultingFirmId): boolean {
  return (CONSULTING_FIRM_BY_ID[firm] as ConsultingFirmDef).rare === true;
}

/**
 * Ist Komet in diesem Quartal in der Gegend? Hash aus Namens-Seed, Haushaltsjahr und Quartal: rein, ohne den
 * Spiel-Zufall zu berühren. Etwa jedes `KOMET.quarterOdds`-te Quartal.
 */
export function kometInTown(state: GameState): boolean {
  const quarter = Math.floor(monthIndex(state.elapsedInYear) / 3);
  return nameHash(state.names.seed, `komet:${state.year}:${quarter}`) % KOMET.quarterOdds === 0;
}

/** Steht ein Haus gerade im Portal? Seltene Häuser nur, wenn sie in der Gegend sind oder schon arbeiten. */
function offered(state: GameState, f: ConsultingFirmDef): boolean {
  if (!f.rare) return true;
  return kometInTown(state) || state.consulting.engagements.some((e) => e.firm === f.id);
}

/** Beratungshäuser, die im aktuellen Rang beauftragt werden dürfen. */
export function availableFirms(state: GameState): ConsultingFirmDef[] {
  return (CONSULTING_FIRMS as readonly ConsultingFirmDef[]).filter(
    (f) => f.minRank <= state.rank && offered(state, f),
  );
}

/** Beratungshäuser, die erst in höheren Rängen kommen (Ausblick im Katalog; seltene bleiben geheim). */
export function lockedFirms(state: GameState): ConsultingFirmDef[] {
  return (CONSULTING_FIRMS as readonly ConsultingFirmDef[]).filter(
    (f) => f.minRank > state.rank && !f.rare,
  );
}

export function runningEngagement(
  state: GameState,
  firm: ConsultingFirmId,
): Engagement | undefined {
  return state.consulting.engagements.find((e) => e.firm === firm);
}

export function findEngagement(state: GameState, uid: number): Engagement | undefined {
  return state.consulting.engagements.find((e) => e.uid === uid);
}

// --- Kosten und Risiko -----------------------------------------------------------

/** Honorar bei Beauftragung (Preisliste des Rangs): Der „Golfclub“ macht Beratung billiger. */
export function engagementFee(state: GameState, firm: ConsultingFirmId): number {
  const def: ConsultingFirmDef = CONSULTING_FIRM_BY_ID[firm];
  return Math.ceil(
    def.fee * consultingPriceScale(state.rank, def) * networkCategoryPrice(state, 'beratung'),
  );
}

/** Vorgänge für den Vergabevermerk: freihändig nur ein Bruchteil. */
export function engagementFiles(firm: ConsultingFirmId, mode: AwardMode): number {
  const files = CONSULTING_FIRM_BY_ID[firm].files;
  return mode === 'freihaendig' ? Math.ceil(files * CONSULTING.directFilesShare) : files;
}

/** Faktor des Netzwerks auf alle SMS („Golfclub“: Absprachen auf dem Green). */
export function consultingRiskFactor(state: GameState): number {
  // Rang 4: Die Digitalisierungsoffensive zieht Beraterverträge an, das Diensthandy vibriert öfter.
  let f = digitalOffensiveFactor(state);
  for (const [id, factor] of Object.entries(CONSULTING.networkRisk)) {
    if (state.network[id as NetworkNodeId] && factor !== undefined) f *= factor;
  }
  return f;
}

/** Sprung im Diensthandy-Speicher bei der Beauftragung. */
export function commissionRisk(state: GameState, firm: ConsultingFirmId, mode: AwardMode): number {
  // Komet schreibt keine SMS, auch nicht freihändig.
  if (isRareFirm(firm)) return 0;
  const extra = mode === 'freihaendig' ? CONSULTING.directRisk : 0;
  return (CONSULTING_FIRM_BY_ID[firm].riskCommission + extra) * consultingRiskFactor(state);
}

/** SMS je Sekunde eines Vertrags (wachsen mit jeder Verlängerung, freihändig schneller). */
export function engagementRiskRate(state: GameState, e: Engagement): number {
  const def = firmOf(e);
  return (
    def.riskPerSecond *
    (1 + CONSULTING.riskGrowthPerGeneration * e.generation) *
    (e.direct ? CONSULTING.directRiskRate : 1) *
    consultingRiskFactor(state)
  );
}

/** Zuwachs des Speichers je Sekunde über alle Verträge. */
export function consultingRiskRate(state: GameState): number {
  return state.consulting.engagements.reduce((sum, e) => sum + engagementRiskRate(state, e), 0);
}

/** Sprung bei einer automatischen Verlängerung. */
export function renewalRisk(state: GameState, e: Engagement): number {
  return firmOf(e).riskRenewal * consultingRiskFactor(state);
}

// --- Beauftragen ------------------------------------------------------------------

export type ConsultingCheck =
  'ok' | 'year-closed' | 'locked' | 'running' | 'cooldown' | 'too-expensive' | 'not-enough-files';

export function canCommissionConsulting(
  state: GameState,
  firm: ConsultingFirmId,
  mode: AwardMode = 'ausschreibung',
): ConsultingCheck {
  if (state.yearEnd) return 'year-closed';
  const def: ConsultingFirmDef = CONSULTING_FIRM_BY_ID[firm];
  if (!consultingAvailable(state) || def.minRank > state.rank) return 'locked';
  if (def.rare && !runningEngagement(state, firm) && !kometInTown(state)) return 'locked';
  if (runningEngagement(state, firm)) return 'running';
  if (state.playTime < state.consulting.cooldownUntil) return 'cooldown';
  if (engagementFee(state, firm) > state.cash) return 'too-expensive';
  if (engagementFiles(firm, mode) > state.files) return 'not-enough-files';
  return 'ok';
}

/** Beratervertrag schließen: Honorar (Abfluss) und Vorgänge, der Diensthandy-Speicher springt. */
export function commissionConsulting(
  state: GameState,
  firm: ConsultingFirmId,
  mode: AwardMode = 'ausschreibung',
): ConsultingCheck {
  const check = canCommissionConsulting(state, firm, mode);
  if (check !== 'ok') return check;
  const c = state.consulting;
  const fee = engagementFee(state, firm);
  state.files -= engagementFiles(firm, mode);
  spend(state, fee);
  c.engagements.push({
    uid: c.nextUid++,
    firm,
    generation: 0,
    elapsed: 0,
    cancelled: false,
    direct: mode === 'freihaendig',
    startedYear: state.year,
  });
  c.stats.commissioned += 1;
  c.stats.fees += fee;
  c.stats.maxConcurrent = Math.max(c.stats.maxConcurrent, c.engagements.length);
  if (isRareFirm(firm)) {
    c.stats.komet += 1;
    announce(state, 'komet-start', { betrag: fee });
  } else {
    announce(state, 'consulting-start', { firma: CONSULTING_FIRM_BY_ID[firm].name, betrag: fee });
  }
  raiseMeter(state, commissionRisk(state, firm, mode));
  return 'ok';
}

// --- Folgeauftrag kündigen ----------------------------------------------------------

/** Restsekunden der laufenden Laufzeit. */
export function engagementSecondsLeft(e: Engagement): number {
  return Math.max(firmOf(e).seconds - e.elapsed, 0);
}

/** Bis wann (Restsekunden) sich der Folgeauftrag noch kündigen lässt; 0 = Frist verpasst. */
export function noticeSecondsLeft(e: Engagement): number {
  return Math.max(engagementSecondsLeft(e) - CONSULTING.noticeSeconds, 0);
}

export type CancelResult = 'ok' | 'not-possible' | 'too-late';

/** Folgeauftrag fristgerecht kündigen: Der Vertrag endet (meistens) mit der laufenden Laufzeit. */
export function cancelFollowUp(state: GameState, uid: number): CancelResult {
  const e = findEngagement(state, uid);
  // Komet hat keinen Folgeauftrag, den man kündigen müsste.
  if (!e || e.cancelled || state.yearEnd || isRareFirm(e.firm)) return 'not-possible';
  if (noticeSecondsLeft(e) <= 0) return 'too-late';
  e.cancelled = true;
  return 'ok';
}

/** Kündigung zurücknehmen („Wir haben das intern noch einmal abgestimmt“). */
export function revokeCancellation(state: GameState, uid: number): CancelResult {
  const e = findEngagement(state, uid);
  if (!e || !e.cancelled || state.yearEnd) return 'not-possible';
  e.cancelled = false;
  return 'ok';
}

// --- Ergebnis und Verlängerung -----------------------------------------------------

/** Wert eines Ergebnisses beim aktuellen Stand des Vertrags (für Anzeige und Wirkung, Vorgänge ohne Preisliste). */
export function deliverableAmount(state: GameState, e: Engagement): number {
  const d = firmOf(e).deliverable;
  const base = engagementFee(state, e.firm) * generationFactor(e);
  switch (d.kind) {
    case 'files':
      // Die Prozesslandkarte wird mit der Preisliste der Hausleitung teurer, aber nicht größer: Sonst würde ein
      // Vertrag ab Rang 4 Vorgänge für Milliarden an Käufen liefern (ein Vorgang deckt dort ohnehin mehr ab).
      return Math.ceil(
        (base * d.share) / consultingPriceScale(state.rank, firmOf(e)) / BALANCE.eurosPerFile,
      );
    case 'invoice':
      return Math.ceil(base * d.share);
    default:
      return 0;
  }
}

/** Ergebnis übergeben: Foliensatz, Testat, Prozesslandkarte oder Schlussrechnung. */
function deliver(state: GameState, e: Engagement): void {
  const c = state.consulting;
  const d = firmOf(e).deliverable;
  switch (d.kind) {
    case 'boost': {
      const until = state.playTime + d.seconds;
      const current = c.boost && c.boost.until > state.playTime ? c.boost : null;
      c.boost = { factor: Math.max(d.factor, current?.factor ?? 1), until };
      break;
    }
    case 'testat':
      if (!state.inquiry) state.scandal = clamp01(state.scandal - d.scandal);
      c.meter = clamp01(c.meter - d.meter);
      break;
    case 'files':
      state.files += deliverableAmount(state, e);
      break;
    case 'invoice': {
      const paid = spend(state, deliverableAmount(state, e));
      c.stats.fees += paid;
      break;
    }
  }
  c.stats.delivered += 1;
  if (isRareFirm(e.firm)) announce(state, 'komet-deliver');
  else announce(state, 'consulting-deliver', { firma: firmOf(e).name });
}

function endEngagement(state: GameState, e: Engagement): void {
  const c = state.consulting;
  c.engagements = c.engagements.filter((x) => x !== e);
  announce(state, 'consulting-end', { firma: firmOf(e).name });
}

/** Laufzeitende: Ergebnis, dann Folgeauftrag-Automatik. */
function finishPeriod(state: GameState, e: Engagement, offline: boolean): void {
  const c = state.consulting;
  deliver(state, e);
  // Komet liefert und geht: kein Folgeauftrag, kein Würfeln, keine Abschiedsmeldung.
  if (isRareFirm(e.firm)) {
    c.engagements = c.engagements.filter((x) => x !== e);
    return;
  }
  // Trotz Kündigung: „Anschlussauftrag bereits mündlich zugesagt“ (im Dienstschluss wird nicht gewürfelt).
  const sticky = e.cancelled && !offline && random(c) < firmOf(e).stickiness;
  if (e.cancelled && !sticky) {
    endEngagement(state, e);
    return;
  }
  e.elapsed = Math.max(e.elapsed - firmOf(e).seconds, 0);
  e.generation += 1;
  e.cancelled = false;
  c.stats.renewals += 1;
  c.stats.maxGeneration = Math.max(c.stats.maxGeneration, e.generation);
  if (sticky) c.stats.sticky += 1;
  announce(state, sticky ? 'consulting-sticky' : 'consulting-renew', {
    firma: firmOf(e).name,
    n: e.generation,
  });
  raiseMeter(state, renewalRisk(state, e), offline);
}

// --- Diensthandy und Berateraffäre --------------------------------------------------

/** Erhöht den Speicher. Bei 100 % kommt die Affäre (im Dienstschluss bleibt es bei „fast voll“). */
function raiseMeter(state: GameState, amount: number, offline = false): void {
  const c = state.consulting;
  if (amount <= 0) return;
  c.meter = clamp01(c.meter + amount);
  if (c.meter < 1 - 1e-9) return;
  if (offline) c.meter = OFFLINE_CAP;
  else startConsultingAffair(state);
}

/** Im Dienstschluss steigt der Speicher höchstens bis hier: Die Presse liest nachts keine SMS. */
const OFFLINE_CAP = 0.99;

/**
 * Berateraffäre: Alle Verträge enden, der Skandal springt (bis zum Untersuchungsausschuss „Diensthandy“),
 * eine Weile vergibt das Haus keine Beratung, und es gibt einen Vermerk in der Personalakte.
 */
export function startConsultingAffair(state: GameState): void {
  const c = state.consulting;
  // Komet hat nichts zu verbergen und arbeitet weiter.
  const kept = c.engagements.filter((e) => isRareFirm(e.firm));
  const ended = c.engagements.length - kept.length;
  c.engagements = kept;
  c.boost = null;
  c.meter = CONSULTING.afterAffair;
  c.stats.affairs += 1;
  c.cooldownUntil = state.playTime + CONSULTING.affairCooldownSeconds;
  const month = monthIndex(state.elapsedInYear);
  addNote(state, { year: state.year, month, kind: 'berater', memoryGap: false });
  announce(state, 'consulting-affair');
  const before = state.inquiry;
  addScandal(state, CONSULTING.affairScandal);
  const inquiry = before === null && state.inquiry !== null;
  if (inquiry) c.inquiry = true;
  c.notice = { year: state.year, month, ended, inquiry };
}

/** Umlauf zur Berateraffäre abzeichnen. */
export function acknowledgeConsultingAffair(state: GameState): boolean {
  if (!state.consulting.notice) return false;
  state.consulting.notice = null;
  return true;
}

/** Läuft der Untersuchungsausschuss „Diensthandy“ (gelöschte Handydaten)? */
export function isHandyInquiry(state: GameState): boolean {
  return state.inquiry !== null && state.consulting.inquiry;
}

// --- Gegenmaßnahmen ---------------------------------------------------------------

type Measure = 'reset' | 'backdate';

function usesThisYear(state: GameState, kind: Measure): number {
  return state.consulting.uses.year === state.year ? state.consulting.uses[kind] : 0;
}

function countUse(state: GameState, kind: Measure): void {
  const c: ConsultingState = state.consulting;
  if (c.uses.year !== state.year) c.uses = { year: state.year, reset: 0, backdate: 0 };
  c.uses[kind] += 1;
}

/** „Diensthandy zurücksetzen“: Vorgänge für das IT-Ticket, steigend mit jeder Nutzung im Jahr. */
export function resetCost(state: GameState): number {
  return Math.ceil(CONSULTING.resetFiles * CONSULTING.costGrowth ** usesThisYear(state, 'reset'));
}

/** „Vergabevermerk nachträglich anlegen“: Anteil der Vorgänge aller laufenden Verträge, steigend im Jahr. */
export function backdateCost(state: GameState): number {
  // Komets Vergabeakte ist vollständig.
  const files = state.consulting.engagements
    .filter((e) => !isRareFirm(e.firm))
    .reduce((sum, e) => sum + firmOf(e).files, 0);
  const base = Math.max(CONSULTING.backdateMinFiles, files * CONSULTING.backdateShare);
  return Math.ceil(base * CONSULTING.costGrowth ** usesThisYear(state, 'backdate'));
}

export type MeasureResult = 'ok' | 'not-possible' | 'too-expensive';

/** Diensthandy auf Werkseinstellungen: Speicher −40 %, aber die Löschung fällt auf (Skandal). */
export function resetPhone(state: GameState): MeasureResult {
  if (state.yearEnd || state.consulting.meter <= 0) return 'not-possible';
  const cost = resetCost(state);
  if (state.files < cost) return 'too-expensive';
  state.files -= cost;
  countUse(state, 'reset');
  state.consulting.stats.resets += 1;
  state.consulting.meter = clamp01(state.consulting.meter - CONSULTING.resetEffect);
  announce(state, 'consulting-reset');
  addScandal(state, CONSULTING.resetScandal);
  return 'ok';
}

/** Vergabevermerk nachträglich anlegen: kostet Vorgänge, senkt den Speicher, fällt nicht auf. */
export function backdateAwardNote(state: GameState): MeasureResult {
  if (state.yearEnd || state.consulting.meter <= 0) return 'not-possible';
  const cost = backdateCost(state);
  if (state.files < cost) return 'too-expensive';
  state.files -= cost;
  countUse(state, 'backdate');
  state.consulting.stats.backdated += 1;
  state.consulting.meter = clamp01(state.consulting.meter - CONSULTING.backdateEffect);
  announce(state, 'consulting-backdate');
  return 'ok';
}

// --- Fortschreibung -------------------------------------------------------------------

/**
 * Je Simulationsschritt (aus `advance`): Speicher klingt ab und füllt sich mit den SMS der laufenden Verträge,
 * Laufzeiten enden mit Ergebnis und Folgeauftrag. Im Dienstschluss läuft alles weiter, aber ohne Würfeln und
 * ohne Affäre.
 */
export function tickConsulting(state: GameState, dt: number, offline = false): void {
  const c = state.consulting;
  if (c.inquiry && !state.inquiry) c.inquiry = false;
  if (c.boost && c.boost.until <= state.playTime) c.boost = null;
  // Netto: SMS der laufenden Verträge minus Abklingen. Steht der Speicher auf 100 %, reicht ein Überschuss.
  const net = (consultingRiskRate(state) - CONSULTING.decayPerSecond) * dt;
  if (net > 0) raiseMeter(state, net, offline);
  else if (c.meter > 0) c.meter = clamp01(c.meter + net);
  if (c.engagements.length === 0) return;

  for (const e of [...c.engagements]) {
    if (!c.engagements.includes(e)) continue; // Affäre hat alle Verträge beendet
    e.elapsed += dt;
    if (e.elapsed >= firmOf(e).seconds) finishPeriod(state, e, offline);
  }
}

// --- Texte ------------------------------------------------------------------------

/** Laufzeit in Monaten („2 Monate“, „2,5 Monate“). */
export function periodText(seconds: number): string {
  const months = seconds / BALANCE.monthSeconds;
  return `${formatNumber(months)} ${months === 1 ? 'Monat' : 'Monate'}`;
}

/** Ergebnis in einer Zeile, z. B. „alle Raten +10 % für 30 s“. */
export function deliverableText(d: ConsultingDeliverable): string {
  switch (d.kind) {
    case 'boost':
      return `alle Raten ${formatChange(d.factor)} für ${formatNumber(d.seconds)} s`;
    case 'testat':
      return `Skandal −${formatPercent(d.scandal, 0)}, Diensthandy −${formatPercent(d.meter, 0)}`;
    case 'files':
      return `Vorgänge für ${formatPercent(d.share, 0)} des Honorars`;
    case 'invoice':
      return `Schlussrechnung über ${formatPercent(d.share, 0)} des Honorars (Abfluss)`;
  }
}
