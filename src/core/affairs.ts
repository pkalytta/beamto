import {
  DIVIDENDEN,
  MASKEN,
  MAUT,
  PANZER,
  PANZER_DEFECTS,
  SCHIFF,
  SHIP_HULL_PHASE,
  SHIP_INSOLVENCY_PHASE,
  SHIP_PHASES,
  type AffairNoticeKind,
} from '../content/affairs';
import { LOBBY } from '../content/lobby';
import { monthIndex } from './calendar';
import { announce } from './headlines';
import { spend } from './ledger';
import { nameHash } from './names';
import { yearIndex } from './politicsEffects';
import { addScandal } from './scandal';
import { addNote, type GameState } from './state';
import { MAX_AFFAIR_NOTICES, type MaskBatch } from './affairsState';

export {
  affairCount,
  affairParticipation,
  affairsFilesFactor,
  createAffairsState,
  sanitizeAffairs,
} from './affairsState';

/*
 * Affären und Sondervorhaben (src/content/affairs.ts): Infrastrukturabgabe, Schutzausrüstung, Dividendenkarussell,
 * Schützenpanzer und Segelschulschiff. Alle Aktionen verändern `state` direkt, wie simulation.ts.
 *
 * Zufall nur über einen Hash aus Namens-Seed und Schlüssel (wie Weihnachtsfeier und Sonderscheine), nie über
 * `state.rng`: Sonst verschieben sich Prüfungen, Unfälle, Bescheide und damit die Beförderungsjahre. Beträge sind
 * Anteile am Haushaltsansatz zum Zeitpunkt der Zahlung und zählen als Mittelabfluss (`spend`, gedeckelt durch die
 * Kasse).
 */

export type AffairResult = 'ok' | 'not-possible' | 'too-expensive' | 'not-enough-files';

/** Hash-Würfel in [0, 1) aus Namens-Seed und Schlüssel (verändert nichts). */
export function affairRoll(state: GameState, key: string): number {
  return (nameHash(state.names.seed, key) % 10_000) / 10_000;
}

function share(state: GameState, part: number, min = 0): number {
  return Math.ceil(Math.max(min, state.budget * part));
}

function pushNotice(state: GameState, kind: AffairNoticeKind, amount: number): void {
  const notice = { kind, year: state.year, month: monthIndex(state.elapsedInYear), amount };
  state.affairs.notices = [...state.affairs.notices, notice].slice(-MAX_AFFAIR_NOTICES);
}

function noteAffair(state: GameState, kind: AffairNoticeKind): void {
  addNote(state, {
    year: state.year,
    month: monthIndex(state.elapsedInYear),
    kind: 'affaere',
    memoryGap: false,
    affair: kind,
  });
}

/** Umlauf zur ältesten Affäre abzeichnen. */
export function acknowledgeAffairNotice(state: GameState): boolean {
  if (state.affairs.notices.length === 0) return false;
  state.affairs.notices = state.affairs.notices.slice(1);
  return true;
}

// --- 1. Infrastrukturabgabe ----------------------------------------------------------

export function mautPlanCost(state: GameState): number {
  return share(state, MAUT.planShare, MAUT.planMin);
}

export function mautSignCost(state: GameState): number {
  return share(state, MAUT.signShare);
}

/** Kippt das Gericht die Abgabe? (Hash, steht ab der Beauftragung fest, bleibt aber verborgen) */
export function mautFails(state: GameState): boolean {
  return affairRoll(state, 'infrastrukturabgabe:urteil') < MAUT.failChance;
}

export function canCommissionMaut(state: GameState): AffairResult {
  if (state.yearEnd || state.rank < MAUT.minRank || state.affairs.maut) return 'not-possible';
  if (state.cash < mautPlanCost(state)) return 'too-expensive';
  if (state.files < MAUT.planFiles) return 'not-enough-files';
  return 'ok';
}

/** Infrastrukturabgabe beschließen: Planung und Gesetz (Abfluss), danach verhandelt das Gericht. */
export function commissionMaut(state: GameState): AffairResult {
  const check = canCommissionMaut(state);
  if (check !== 'ok') return check;
  const cost = mautPlanCost(state);
  state.files -= MAUT.planFiles;
  spend(state, cost);
  state.affairs.maut = {
    status: 'klage',
    signed: false,
    signedEarly: false,
    verdictAt: state.playTime + MAUT.courtSeconds,
    startedYear: state.year,
  };
  announce(state, 'maut-start', { betrag: cost });
  return 'ok';
}

export function canSignMaut(state: GameState): AffairResult {
  const m = state.affairs.maut;
  if (!m || m.status !== 'klage' || m.signed || state.yearEnd) return 'not-possible';
  if (state.files < MAUT.signFiles) return 'not-enough-files';
  if (state.cash < mautSignCost(state)) return 'too-expensive';
  return 'ok';
}

/** Betreiberverträge unterschreiben, bevor das Gericht entschieden hat. */
export function signMaut(state: GameState): AffairResult {
  const check = canSignMaut(state);
  const m = state.affairs.maut;
  if (check !== 'ok' || !m) return check;
  const cost = mautSignCost(state);
  state.files -= MAUT.signFiles;
  spend(state, cost);
  m.signed = true;
  m.signedEarly = true;
  addScandal(state, MAUT.signScandal);
  announce(state, 'maut-vertrag', { betrag: cost });
  return 'ok';
}

/** Restsekunden bis zum Urteil. */
export function mautVerdictLeft(state: GameState): number {
  const m = state.affairs.maut;
  return m && m.status === 'klage' ? Math.max(m.verdictAt - state.playTime, 0) : 0;
}

function mautVerdict(state: GameState): void {
  const m = state.affairs.maut;
  if (!m) return;
  if (mautFails(state)) {
    m.status = 'gekippt';
    if (m.signed) {
      // Mittelabfluss ohne Gegenleistung: Die Betreiber werden entschädigt.
      const paid = spend(state, share(state, MAUT.compensationShare));
      announce(state, 'maut-gekippt', { betrag: paid });
      pushNotice(state, 'maut', paid);
      noteAffair(state, 'maut');
      addScandal(state, MAUT.failScandal);
    } else {
      addScandal(state, MAUT.luckyScandal);
      announce(state, 'maut-glueck');
    }
    return;
  }
  m.status = 'eingefuehrt';
  const paid = spend(state, share(state, m.signed ? MAUT.launchShare : MAUT.lateShare));
  m.signed = true;
  announce(state, 'maut-eingefuehrt', { betrag: paid });
}

// --- 2. Schutzausrüstung per Direktvergabe -------------------------------------------

/** Ist dieses Haushaltsjahr ein Krisenjahr? (Hash aus Namens-Seed und Jahr, ab `MASKEN.fromYearIndex`) */
export function isCrisisYear(state: GameState, year = state.year): boolean {
  return (
    yearIndex(year) >= MASKEN.fromYearIndex &&
    affairRoll(state, `krise:${year}`) < MASKEN.crisisChance
  );
}

/** Monat (0–11), ab dem der Vermittler im Krisenjahr vorbeikommt. */
export function crisisOfferMonth(state: GameState, year = state.year): number {
  return (
    MASKEN.firstMonth + (nameHash(state.names.seed, `krise:monat:${year}`) % MASKEN.monthSpread)
  );
}

export function maskPrice(state: GameState): number {
  return share(state, MASKEN.priceShare, MASKEN.priceMin);
}

/** Lagerkosten je Jahr und Entsorgung einer Lieferung. */
export function maskStorageCost(b: MaskBatch): number {
  return Math.ceil(b.price * MASKEN.storageShare);
}

export function maskDisposalCost(b: MaskBatch): number {
  return Math.ceil(b.price * MASKEN.disposalShare);
}

/** Lieferung annehmen (aus der Lobby, `acceptOffer`): Sofortabfluss, die Ware zieht in den Keller. */
export function buyProtectiveGear(state: GameState): number {
  const masks = state.affairs.masks;
  const index = masks.bought;
  const paid = spend(state, maskPrice(state));
  const leaks = affairRoll(state, `schutzausruestung:provision:${index}`) < MASKEN.leakChance;
  const delay =
    MASKEN.revealMin + affairRoll(state, `schutzausruestung:verzug:${index}`) * MASKEN.revealSpread;
  masks.bought += 1;
  masks.batches = [
    ...masks.batches,
    {
      year: state.year,
      price: paid,
      chargedYear: state.year,
      revealAt: leaks ? state.playTime + delay : null,
    },
  ].slice(-10);
  announce(state, 'masken-kauf', { betrag: paid });
  return paid;
}

function tickMasks(state: GameState, offline: boolean): void {
  const masks = state.affairs.masks;
  const crisis = state.rank >= MASKEN.minRank && isCrisisYear(state);
  if (crisis && masks.crisisYear !== state.year && !offline) {
    masks.crisisYear = state.year;
    announce(state, 'krise');
  }
  // Der Vermittler kommt einmal je Krisenjahr, sobald am Empfang Platz ist.
  const lobby = state.lobby;
  const month = monthIndex(state.elapsedInYear);
  if (
    crisis &&
    !offline &&
    masks.offeredYear !== state.year &&
    month >= crisisOfferMonth(state) &&
    month <= MASKEN.lastMonth &&
    !lobby.offer &&
    state.playTime >= lobby.cooldownUntil
  ) {
    masks.offeredYear = state.year;
    lobby.offer = { id: 'schutzausruestung', expiresAt: state.playTime + LOBBY.visibleSeconds };
    lobby.lastOffer = 'schutzausruestung';
  }

  if (masks.batches.length === 0) return;
  const kept: MaskBatch[] = [];
  for (const b of masks.batches) {
    if (b.revealAt !== null && state.playTime >= b.revealAt) {
      b.revealAt = null;
      maskAffair(state, b);
    }
    if (b.chargedYear < state.year) {
      b.chargedYear = state.year;
      if (state.year - b.year > MASKEN.storageYears) {
        // Haltbarkeit abgelaufen: Entsorgung, die Lieferung verlässt den Keller. (Die Provision ist dann längst
        // bekannt oder bleibt geheim: `revealMin + revealSpread` liegt vor dem Ende der Lagerdauer.)
        announce(state, 'masken-entsorgung', { betrag: spend(state, maskDisposalCost(b)) });
        continue;
      }
      announce(state, 'masken-lager', { betrag: spend(state, maskStorageCost(b)) });
    }
    kept.push(b);
  }
  masks.batches = kept;
}

/** Die Provision wird bekannt: Maskenaffäre. */
function maskAffair(state: GameState, b: MaskBatch): void {
  const masks = state.affairs.masks;
  masks.affairs += 1;
  state.lobby.meter = Math.min(state.lobby.meter + MASKEN.affairLobby, 0.99);
  pushNotice(state, 'masken', Math.ceil(b.price * MASKEN.commissionShare));
  noteAffair(state, 'masken');
  announce(state, 'masken-affaere');
  addScandal(state, MASKEN.affairScandal);
}

// --- 3. Dividendenkarussell -----------------------------------------------------------

/** Monat (0–11) des Erstattungsantrags in diesem Jahr, null = kein Antrag. */
export function dividendClaimMonth(state: GameState, year = state.year): number | null {
  if (affairRoll(state, `dividende:${year}`) >= DIVIDENDEN.claimChance) return null;
  return (
    DIVIDENDEN.firstMonth +
    (nameHash(state.names.seed, `dividende:monat:${year}`) % DIVIDENDEN.monthSpread)
  );
}

export function dividendCheckFiles(state: GameState): number {
  return Math.ceil(DIVIDENDEN.checkFiles + state.files * DIVIDENDEN.checkFilesShare);
}

export function dividendPayout(state: GameState): number {
  return share(state, DIVIDENDEN.payoutShare, DIVIDENDEN.payoutMin);
}

/** Würde die nächste Auszahlung die Staatsanwaltschaft auf den Plan rufen? */
export function dividendRisky(state: GameState): boolean {
  return state.affairs.dividends.series + 1 >= DIVIDENDEN.investigationFrom;
}

export function dividendSecondsLeft(state: GameState): number {
  const claim = state.affairs.dividends.claim;
  return claim ? Math.max(claim.expiresAt - state.playTime, 0) : 0;
}

/** Antrag stellen (auch für Tests und die Konsole). */
export function presentDividendClaim(state: GameState): void {
  const d = state.affairs.dividends;
  d.claim = { expiresAt: state.playTime + DIVIDENDEN.deadlineSeconds, index: d.claims };
  d.claims += 1;
  d.lastYear = state.year;
  announce(state, 'dividende-antrag');
}

export type DividendAnswer = 'check' | 'pay';

/**
 * Antrag bescheiden: „gründlich prüfen“ (Vorgänge, die Prüfgruppe bremst eine Weile die Vorgänge) oder
 * „bürgernah auszahlen“ (Abfluss; ab der dritten Auszahlung ermittelt Jahre später die Staatsanwaltschaft).
 */
export function answerDividendClaim(state: GameState, answer: DividendAnswer): AffairResult {
  const d = state.affairs.dividends;
  if (!d.claim || state.yearEnd) return 'not-possible';
  if (answer === 'check') {
    const files = dividendCheckFiles(state);
    if (state.files < files) return 'not-enough-files';
    state.files -= files;
    d.claim = null;
    d.checked += 1;
    d.busyUntil = state.playTime + DIVIDENDEN.checkSeconds;
    announce(state, 'dividende-pruefung');
    return 'ok';
  }
  payDividend(state);
  return 'ok';
}

function payDividend(state: GameState): void {
  const d = state.affairs.dividends;
  d.claim = null;
  const paid = spend(state, dividendPayout(state));
  d.paid += 1;
  d.series += 1;
  addScandal(state, DIVIDENDEN.payoutScandal);
  announce(state, 'dividende-auszahlung', { betrag: paid, n: d.series });
  if (d.series >= DIVIDENDEN.investigationFrom && d.investigationAt === null) {
    d.investigationAt =
      state.playTime +
      DIVIDENDEN.investigationDelay +
      affairRoll(state, `dividende:ermittlung:${d.investigations}`) *
        DIVIDENDEN.investigationSpread;
  }
}

function investigate(state: GameState): void {
  const d = state.affairs.dividends;
  d.investigationAt = null;
  d.investigations += 1;
  d.series = 0;
  state.reprimandsThisYear += DIVIDENDEN.investigationReprimands;
  pushNotice(state, 'dividenden', 0);
  noteAffair(state, 'dividenden');
  announce(state, 'dividende-ermittlung');
  addScandal(state, DIVIDENDEN.investigationScandal);
}

function tickDividends(state: GameState, offline: boolean): void {
  const d = state.affairs.dividends;
  if (d.claim && state.playTime >= d.claim.expiresAt) {
    // Genehmigungsfiktion: Wer nicht entscheidet, zahlt aus.
    payDividend(state);
  }
  if (d.investigationAt !== null && state.playTime >= d.investigationAt) investigate(state);
  if (offline || d.claim || state.rank < DIVIDENDEN.minRank || d.lastYear === state.year) return;
  const month = dividendClaimMonth(state);
  if (month === null) {
    d.lastYear = state.year;
    return;
  }
  if (monthIndex(state.elapsedInYear) >= month) presentDividendClaim(state);
}

// --- 4. Schützenpanzer „Igel“ ------------------------------------------------------

export function panzerCost(state: GameState): number {
  return share(state, PANZER.costShare, PANZER.costMin);
}

export function panzerRoundCost(state: GameState): number {
  return share(state, PANZER.roundShare);
}

export function canCommissionPanzer(state: GameState): AffairResult {
  if (state.yearEnd || state.rank < PANZER.minRank || state.affairs.panzer) return 'not-possible';
  if (state.cash < panzerCost(state)) return 'too-expensive';
  if (state.files < PANZER.files) return 'not-enough-files';
  return 'ok';
}

export function commissionPanzer(state: GameState): AffairResult {
  const check = canCommissionPanzer(state);
  if (check !== 'ok') return check;
  const cost = panzerCost(state);
  state.files -= PANZER.files;
  spend(state, cost);
  state.affairs.panzer = {
    status: 'zulauf',
    nextAt: state.playTime + PANZER.deliverySeconds,
    rounds: 0,
    defects: PANZER.startDefects,
    fixed: 0,
    startedYear: state.year,
  };
  addScandal(state, PANZER.commissionScandal);
  announce(state, 'panzer-start', { betrag: cost });
  return 'ok';
}

/** Ausmustern: Die Nachrüstung endet, die Fahrzeuge bleiben als Denkmal im Hof. */
export function decommissionPanzer(state: GameState): AffairResult {
  const p = state.affairs.panzer;
  if (!p || p.status !== 'nachruestung' || state.yearEnd) return 'not-possible';
  p.status = 'ausgemustert';
  addScandal(state, PANZER.decommissionScandal);
  announce(state, 'panzer-ausmusterung');
  return 'ok';
}

/** Einsatzbereite Fahrzeuge (in aller Regel keins). */
export function panzerReady(state: GameState): number {
  const p = state.affairs.panzer;
  if (!p || p.status !== 'nachruestung' || p.rounds < 6) return 0;
  return affairRoll(state, `igel:bereit:${p.rounds}`) < 0.1 ? 1 : 0;
}

/** Offene Mängel als Liste (die ältesten zuerst). */
export function panzerDefects(state: GameState): string[] {
  const p = state.affairs.panzer;
  if (!p) return [];
  return Array.from(
    { length: p.defects },
    (_, i) => PANZER_DEFECTS[(p.fixed + i) % PANZER_DEFECTS.length]!,
  );
}

function tickPanzer(state: GameState): void {
  const p = state.affairs.panzer;
  if (!p || p.status === 'ausgemustert' || state.playTime < p.nextAt) return;
  if (p.status === 'zulauf') p.status = 'nachruestung';
  // Nachrüstungsrunde: ein Mangel behoben, ein bis zwei neue gefunden.
  const paid = spend(state, panzerRoundCost(state));
  p.rounds += 1;
  p.fixed += 1;
  const found = 1 + (nameHash(state.names.seed, `igel:runde:${p.rounds}`) % 2);
  p.defects = Math.min(p.defects - 1 + found, PANZER_DEFECTS.length);
  p.nextAt = state.playTime + PANZER.roundSeconds;
  if (p.rounds % PANZER.reportEvery === 0) {
    announce(state, 'panzer-bereitschaft', { n: panzerReady(state) });
  } else {
    announce(state, 'panzer-runde', { betrag: paid, n: p.rounds });
  }
}

// --- 5. Segelschulschiff „Albatros“ -------------------------------------------------

export function schiffEstimate(state: GameState): number {
  return share(state, SCHIFF.estimateShare, SCHIFF.estimateMin);
}

/** Kosten der Werftphase `phase` (Vielfaches des Kostenansatzes). */
export function shipPhaseCost(estimate: number, phase: number): number {
  return Math.ceil(estimate * (SHIP_PHASES[phase]?.factor ?? 0));
}

export function shipNachtragFiles(phase: number): number {
  return Math.ceil(SCHIFF.nachtragFiles * SCHIFF.nachtragGrowth ** phase);
}

export function canCommissionSchiff(state: GameState): AffairResult {
  if (state.yearEnd || state.rank < SCHIFF.minRank || state.affairs.schiff) return 'not-possible';
  if (state.cash < schiffEstimate(state)) return 'too-expensive';
  if (state.files < SCHIFF.files) return 'not-enough-files';
  return 'ok';
}

/** Sanierung beauftragen: Der Kostenansatz ist die erste Phase (Bestandsaufnahme im Dock). */
export function commissionSchiff(state: GameState): AffairResult {
  const check = canCommissionSchiff(state);
  if (check !== 'ok') return check;
  const estimate = schiffEstimate(state);
  state.files -= SCHIFF.files;
  const paid = spend(state, estimate);
  state.affairs.schiff = {
    phase: 0,
    endsAt: state.playTime + SCHIFF.phaseSeconds,
    estimate,
    paid,
    done: false,
    startedYear: state.year,
  };
  announce(state, 'schiff-start', { betrag: paid });
  return 'ok';
}

/** Nachtrag für die nächste Werftphase offen? */
export function shipAwaitsNachtrag(state: GameState): boolean {
  const s = state.affairs.schiff;
  return !!s && !s.done && s.endsAt === null;
}

export function canApproveNachtrag(state: GameState): AffairResult {
  const s = state.affairs.schiff;
  if (!s || s.done || s.endsAt !== null || state.yearEnd) return 'not-possible';
  if (state.files < shipNachtragFiles(s.phase)) return 'not-enough-files';
  if (state.cash < shipPhaseCost(s.estimate, s.phase)) return 'too-expensive';
  return 'ok';
}

/** Nachtrag bewilligen: Die Werft arbeitet weiter (Abfluss), und der Kostenansatz ist Geschichte. */
export function approveNachtrag(state: GameState): AffairResult {
  const check = canApproveNachtrag(state);
  const s = state.affairs.schiff;
  if (check !== 'ok' || !s) return check;
  state.files -= shipNachtragFiles(s.phase);
  const paid = spend(state, shipPhaseCost(s.estimate, s.phase));
  s.paid += paid;
  s.endsAt = state.playTime + SCHIFF.phaseSeconds;
  addScandal(state, SCHIFF.nachtragScandal);
  if (s.phase === SHIP_HULL_PHASE) announce(state, 'schiff-rumpf');
  else announce(state, 'schiff-nachtrag', { betrag: paid, n: s.phase });
  return 'ok';
}

/** Kostensteigerung gegenüber dem Kostenansatz (×1 bis ×20). */
export function shipCostFactor(state: GameState): number {
  const s = state.affairs.schiff;
  return s && s.estimate > 0 ? s.paid / s.estimate : 0;
}

function tickSchiff(state: GameState): void {
  const s = state.affairs.schiff;
  if (!s || s.done || s.endsAt === null || state.playTime < s.endsAt) return;
  if (s.phase >= SHIP_PHASES.length - 1) {
    s.done = true;
    s.endsAt = null;
    announce(state, 'schiff-indienst', { betrag: s.paid });
    return;
  }
  s.phase += 1;
  s.endsAt = null;
  if (s.phase === SHIP_INSOLVENCY_PHASE) {
    pushNotice(state, 'werft', s.paid);
    announce(state, 'schiff-insolvenz');
    addScandal(state, SCHIFF.insolvencyScandal);
  }
}

// --- Fortschreibung ------------------------------------------------------------------

/**
 * Je Simulationsschritt (aus `advance`, vor dem Weiterzählen der Spielzeit): Urteil, Lager, Anträge, Ermittlungen,
 * Nachrüstung und Werftphasen. Im Dienstschluss (offline) kommen keine neuen Anträge oder Vermittler; Angesetztes
 * (Urteil, Nachrüstung, Werft, Ermittlung) läuft planmäßig weiter.
 */
export function tickAffairs(state: GameState, offline = false): void {
  if (state.yearEnd) return;
  const m = state.affairs.maut;
  if (m && m.status === 'klage' && state.playTime >= m.verdictAt) mautVerdict(state);
  tickMasks(state, offline);
  tickDividends(state, offline);
  tickPanzer(state);
  tickSchiff(state);
}

/** Zum Jahresabschluss: Ein offener Antrag verfällt ohne Folgen (die Frist wird neu gesetzt). */
export function clearAffairEvents(state: GameState): void {
  state.affairs.dividends.claim = null;
}
