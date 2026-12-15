import { ACCIDENT, AUDIT, BALANCE, GRANT, SPECIAL_FUNDS } from '../content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS, type ChannelId } from '../content/channels';
import { rankDef } from '../content/ranks';
import { ACCIDENTS } from '../content/texts';
import { filesRate } from './economy';
import { announce } from './headlines';
import { grantFunds, spend } from './ledger';
import { chance, pick, random } from './rng';
import { addScandal } from './scandal';
import type { GameState } from './state';
import {
  networkAuditFactor,
  networkCounterReportFactor,
  networkSpecialFundsFactor,
} from './network';
import {
  politicsAccidentFactor,
  politicsAuditFactor,
  politicsBlocksSpecialFunds,
} from './politicsEffects';

/*
 * Zufallsereignisse (GDD 5 und 6): Rechnungshof-Prüfung, Effizienz-Unfälle, Fördermittelbescheid.
 * Dazu die Sondermittel bei leerer Kasse.
 */

function ownedChannels(state: GameState): ChannelId[] {
  return CHANNEL_IDS.filter((id) => state.owned[id] > 0);
}

/** Kanal für eine Prüfung: sichtbare Kanäle fallen eher auf. */
function pickAuditTarget(state: GameState): ChannelId | null {
  const owned = ownedChannels(state);
  if (owned.length === 0) return null;
  const weighted = owned.flatMap((id) => Array<ChannelId>(CHANNEL_BY_ID[id].visibility).fill(id));
  return pick(state, weighted);
}

/** Wird in jedem Simulationsschritt aufgerufen: Fristen prüfen und neue Ereignisse würfeln. */
export function tickEvents(state: GameState, dt: number): void {
  expireEvents(state);
  spawnEvents(state, dt);
}

/** Erledigt abgelaufene Ereignisse (Fristen, Unfälle, Bescheide), ohne neue zu würfeln. */
export function expireEvents(state: GameState): void {
  if (state.audit && state.playTime >= state.audit.deadline) {
    reprimand(state, state.audit.target);
    state.audit = null;
    state.auditCooldownUntil = Math.max(
      state.auditCooldownUntil,
      state.playTime + AUDIT.cooldownSeconds,
    );
  }
  if (state.accident && state.playTime >= state.accident.until) {
    fixAccident(state);
  }
  if (state.grant && state.playTime >= state.grant.expiresAt) {
    state.grant = null;
    state.grantCooldownUntil = Math.max(
      state.grantCooldownUntil,
      state.playTime + GRANT.cooldownSeconds,
    );
  }
}

/** Würfelt neue Zufallsereignisse. Im Dienstschluss (offline) wird das nicht aufgerufen. */
function spawnEvents(state: GameState, dt: number): void {
  if (state.playTime < BALANCE.eventGraceSeconds) return;

  // Rechnungshof: verschobene Prüfung kommt sicher wieder, sonst Zufall
  if (!state.audit && state.postponedAudit && state.playTime >= state.postponedAudit.at) {
    startAudit(state, state.postponedAudit.target);
    state.postponedAudit = null;
  } else if (
    !state.audit &&
    !state.postponedAudit &&
    state.playTime >= state.auditCooldownUntil &&
    chance(
      state,
      AUDIT.chancePerSecond *
        (1 + AUDIT.scandalFactor * state.scandal) *
        networkAuditFactor(state) *
        politicsAuditFactor(state),
      dt,
    )
  ) {
    const target = pickAuditTarget(state);
    if (target) startAudit(state, target);
  }

  // Effizienz-Unfall
  if (
    !state.accident &&
    state.playTime >= state.accidentCooldownUntil &&
    chance(state, ACCIDENT.chancePerSecond * politicsAccidentFactor(state), dt)
  ) {
    const owned = ownedChannels(state);
    if (owned.length > 0) startAccident(state, pick(state, owned));
  }

  // Fördermittelbescheid
  if (
    !state.grant &&
    state.playTime >= state.grantCooldownUntil &&
    chance(state, GRANT.chancePerSecond, dt)
  ) {
    state.grant = { expiresAt: state.playTime + GRANT.visibleSeconds };
  }
}

/** Räumt laufende Ereignisse zum Jahresabschluss ab (ohne Strafe). */
export function clearEvents(state: GameState): void {
  state.audit = null;
  state.postponedAudit = null;
  state.accident = null;
  state.grant = null;
  state.rushUntil = 0;
  state.xmasParty.boostUntil = 0;
}

// --- Rechnungshof ---------------------------------------------------------

export function startAudit(state: GameState, target: ChannelId): void {
  state.audit = { target, deadline: state.playTime + AUDIT.deadlineSeconds };
  announce(state, 'audit-start', { kanal: target });
}

export function counterReportCost(state: GameState): number {
  return Math.ceil(
    Math.max(AUDIT.counterReportMinCost, state.budget * AUDIT.counterReportBudgetShare),
  );
}

/** Risiko, dass das nächste Gegengutachten als Gefälligkeitsgutachten auffliegt (0 bis 1). */
export function counterReportRisk(state: GameState): number {
  return (
    Math.min(
      AUDIT.counterReportRisk + AUDIT.counterReportRiskStep * state.usesThisYear.counterReport,
      AUDIT.counterReportRiskMax,
    ) * networkCounterReportFactor(state)
  );
}

function reprimand(state: GameState, target: ChannelId): void {
  state.reprimandsThisYear += 1;
  addScandal(state, AUDIT.reprimandScandal);
  announce(state, 'audit-reprimand', { kanal: target, n: state.reprimandsThisYear });
}

export type AuditAnswer = 'shred' | 'counter-report' | 'postpone' | 'ignore';
export type AuditResult =
  'ok' | 'ok-but-leaked' | 'reprimand' | 'counter-failed' | 'too-expensive' | 'no-audit';

export function answerAudit(state: GameState, answer: AuditAnswer): AuditResult {
  const audit = state.audit;
  if (!audit || state.yearEnd) return 'no-audit';

  let result: AuditResult = 'ok';
  switch (answer) {
    case 'shred':
      if (state.files < AUDIT.shredFiles) return 'too-expensive';
      state.files -= AUDIT.shredFiles;
      state.stats.shredded += 1;
      if (random(state) < AUDIT.shredRisk) {
        addScandal(state, AUDIT.shredScandal);
        result = 'ok-but-leaked';
      }
      announce(state, result === 'ok' ? 'audit-shred' : 'audit-leak', { kanal: audit.target });
      break;
    case 'counter-report': {
      const cost = counterReportCost(state);
      if (state.cash < cost) return 'too-expensive';
      const risk = counterReportRisk(state);
      spend(state, cost);
      state.usesThisYear.counterReport += 1;
      if (random(state) < risk) {
        // Gefälligkeitsgutachten: Geld ist weg, dazu mehrere Rügen und Skandal.
        announce(state, 'audit-counter-failed', { kanal: audit.target, betrag: cost });
        for (let i = 0; i < AUDIT.counterReportFailReprimands; i++) reprimand(state, audit.target);
        addScandal(state, AUDIT.counterReportFailScandal);
        result = 'counter-failed';
      } else {
        announce(state, 'audit-counter', { kanal: audit.target, betrag: cost });
      }
      break;
    }
    case 'postpone':
      if (state.files < AUDIT.postponeFiles) return 'too-expensive';
      state.files -= AUDIT.postponeFiles;
      state.postponedAudit = { target: audit.target, at: state.playTime + AUDIT.postponeSeconds };
      announce(state, 'audit-postpone', { kanal: audit.target });
      break;
    case 'ignore':
      reprimand(state, audit.target);
      result = 'reprimand';
      break;
  }
  state.audit = null;
  state.auditCooldownUntil = Math.max(
    state.auditCooldownUntil,
    state.playTime + AUDIT.cooldownSeconds,
  );
  return result;
}

// --- Effizienz-Unfälle ----------------------------------------------------

export function startAccident(state: GameState, target: ChannelId): void {
  const variants = ACCIDENTS[CHANNEL_BY_ID[target].category];
  state.accident = {
    target,
    variant: Math.floor(random(state) * variants.length),
    until: state.playTime + ACCIDENT.autoFixSeconds,
  };
  announce(state, 'accident-start', { kanal: target });
}

export function accidentText(state: GameState): { text: string; fix: string } | null {
  const a = state.accident;
  if (!a) return null;
  const variants = ACCIDENTS[CHANNEL_BY_ID[a.target].category];
  return variants[a.variant] ?? variants[0] ?? null;
}

/** Behebt den Unfall: Der Kanal verschwendet wieder wie gewohnt. */
export function fixAccident(state: GameState): boolean {
  if (!state.accident) return false;
  const target = state.accident.target;
  state.accident = null;
  state.accidentCooldownUntil = Math.max(
    state.accidentCooldownUntil,
    state.playTime + ACCIDENT.cooldownSeconds,
  );
  announce(state, 'accident-fix', { kanal: target });
  return true;
}

// --- Fördermittelbescheid -------------------------------------------------

export type GrantEffect = 'rush' | 'funds' | 'files';

/** Klick auf den Bescheid. Liefert die gewürfelte Wirkung oder null, wenn keiner sichtbar ist. */
export function claimGrant(state: GameState): GrantEffect | null {
  if (!state.grant || state.yearEnd) return null;
  state.grant = null;
  state.grantCooldownUntil = Math.max(
    state.grantCooldownUntil,
    state.playTime + GRANT.cooldownSeconds,
  );

  state.stats.grants += 1;
  const roll = random(state);
  if (roll < GRANT.rushChance) {
    state.rushUntil = state.playTime + GRANT.rushSeconds;
    announce(state, 'grant-rush');
    return 'rush';
  }
  if (roll < GRANT.rushChance + GRANT.fundsChance) {
    const before = state.budget;
    grantFunds(state, state.budget * GRANT.budgetShare);
    announce(state, 'grant-funds', { betrag: state.budget - before });
    return 'funds';
  }
  const files = Math.max(GRANT.filesMin, filesRate(state) * GRANT.filesSeconds);
  state.files += files;
  announce(state, 'grant-files', { anzahl: Math.floor(files) });
  return 'files';
}

// --- Sondermittel ---------------------------------------------------------

export function specialFundsCost(state: GameState): number {
  return Math.ceil(
    SPECIAL_FUNDS.files *
      (rankDef(state.rank).specialFundsFiles ?? 1) *
      networkSpecialFundsFactor(state) *
      SPECIAL_FUNDS.costGrowth ** state.usesThisYear.specialFunds,
  );
}

export function specialFundsAmount(state: GameState): number {
  return Math.round(state.budget * SPECIAL_FUNDS.budgetShare);
}

/** Sondermittel können beantragt werden, sobald die Kasse (fast) leer ist. */
export function specialFundsAvailable(state: GameState): boolean {
  return (
    !state.yearEnd &&
    state.cash <= state.budget * SPECIAL_FUNDS.availableBelowShare &&
    !politicsBlocksSpecialFunds(state)
  );
}

export type SpecialFundsResult = 'ok' | 'not-available' | 'too-expensive';

/** Sondermittel beantragen: kostet Vorgänge, erhöht den Skandal, stockt Ansatz und Kasse auf. */
export function requestSpecialFunds(state: GameState): SpecialFundsResult {
  if (!specialFundsAvailable(state)) return 'not-available';
  const cost = specialFundsCost(state);
  if (state.files < cost) return 'too-expensive';
  state.files -= cost;
  state.usesThisYear.specialFunds += 1;
  const amount = specialFundsAmount(state);
  state.stats.specialFunds += 1;
  grantFunds(state, amount);
  addScandal(state, SPECIAL_FUNDS.scandal);
  announce(state, 'special-funds', { betrag: amount, n: state.usesThisYear.specialFunds });
  return 'ok';
}
