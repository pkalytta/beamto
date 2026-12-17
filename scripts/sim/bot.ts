/**
 * Balancing-Bots (M7): reine Strategien, die einen Spielstand nur über die Aktionen des Spielkerns
 * verändern, genau wie das UI. Kein Zufall, keine Uhr: Bei gleichem Seed spielt ein Bot immer gleich.
 */
import { AUDIT, SCANDAL, XMAS_PARTY, YEAR_SECONDS } from '../../src/content/balance';
import {
  CHANNEL_BY_ID,
  CHANNEL_IDS,
  type ChannelCategory,
  type ChannelId,
} from '../../src/content/channels';
import { UPGRADE_BY_ID, UPGRADE_IDS, type UpgradeId } from '../../src/content/upgrades';
import { approvalFiles, burnRate, nextPrice, nextPurchaseFiles } from '../../src/core/economy';
import {
  answerAudit,
  claimGrant,
  counterReportCost,
  counterReportRisk,
  fixAccident,
  requestSpecialFunds,
  specialFundsAmount,
  specialFundsAvailable,
  specialFundsCost,
} from '../../src/core/events';
import {
  claimMemoryGap,
  commissionReport,
  foundWorkingGroup,
  reportCost,
  workingGroupCost,
} from '../../src/core/scandal';
import { NETWORK_BY_ID, NETWORK_IDS } from '../../src/content/network';
import { appraisal, canPromote } from '../../src/core/career';
import { holdXmasParty, xmasPartyAvailable, xmasPartyCost } from '../../src/core/xmasParty';
import { tendNetwork, unlockNode } from '../../src/core/network';
import {
  attachUnit,
  canAttachUnit,
  canRestaff,
  hasAbteilungen,
  hasReferate,
  restaffPrice,
  restaffUnit,
  unitPrice,
} from '../../src/core/org';
import type { OrgUnitType } from '../../src/content/org';
import {
  canFillPost,
  fillPost,
  OWN_NODE,
  postPlan,
  postPrice,
  staffingAvailable,
} from '../../src/core/staffing';
import {
  approveChannel,
  buyChannel,
  channelUnlocked,
  clickBurn,
  needsApproval,
} from '../../src/core/simulation';
import type { GameState } from '../../src/core/state';
import { purchaseBlocked } from '../../src/core/politicsEffects';
import {
  buyJubileeItem,
  callSupplementary,
  canBuyJubilee,
  supplementaryAmount,
  supplementaryAvailable,
} from '../../src/core/politics';
import { JUBILEE_IDS } from '../../src/content/politics';
import { monthIndex } from '../../src/core/calendar';
import { buyUpgrade } from '../../src/core/upgrades';
import { buyGear, claimGoldenNote, clickBreakdown } from '../../src/core/handwork';
import { LOBBY, LOBBY_OFFER_BY_ID } from '../../src/content/lobby';
import {
  acceptOffer,
  declineOffer,
  fileRegisterEntry,
  holdComplianceTraining,
  registerCost,
  trainingCost,
} from '../../src/core/lobby';
import { botProjects } from './projectBot';
import { botConsulting } from './consultingBot';
import { botAffairs } from './affairBot';

export type StrategyName = 'idle' | 'greedy' | 'active' | 'clicker';

export const STRATEGIES: readonly StrategyName[] = ['idle', 'greedy', 'active', 'clicker'];

export interface BotConfig {
  /** Wie oft die Spieler:in vorbeischaut und Kaufentscheidungen trifft (Sekunden Spielzeit). */
  readonly decisionSeconds: number;
  /** Klicks auf „Geldschein verbrennen“ pro Sekunde. */
  readonly clicksPerSecond: number;
  /** Anteil des Ansatzes, der beim Kaufen in der Kasse bleiben soll. */
  readonly reserveShare: number;
  /** Kaufregel: immer den billigsten Kanal oder den mit der besten Rate pro €. */
  readonly pick: 'cheapest' | 'best-rate';
  /** Genehmigungen gegen Vorgänge erteilen. */
  readonly approve: boolean;
  /** Reagiert auf Rechnungshof, Unfälle, Bescheide, Skandal und leere Kasse. */
  readonly reactive: boolean;
  /** Stellt Anträge (Upgrades), sobald sie bezahlbar sind. */
  readonly upgrades: boolean;
  /**
   * Handarbeit (GDD 5.2): beschafft Ausrüstung für die Belegschaft und sammelt Sonderscheine ein. Ohne Angabe
   * nicht (idle, greedy und active bleiben so, wie sie vor der Handarbeit waren).
   */
  readonly handwork?: boolean;
}

export const BOT_CONFIGS: Readonly<Record<StrategyName, BotConfig>> = {
  // Schaut alle 30 s kurz vorbei, kauft das Billigste und lässt alle Ereignisse laufen.
  idle: {
    decisionSeconds: 30,
    clicksPerSecond: 0,
    reserveShare: 0.1,
    pick: 'cheapest',
    approve: true,
    reactive: false,
    upgrades: false,
  },
  // Rechnet: beste Rate pro €, Genehmigungen und Anträge sofort, aber keine Klicks und keine Ereignisse.
  greedy: {
    decisionSeconds: 10,
    clicksPerSecond: 0,
    reserveShare: 0,
    pick: 'best-rate',
    approve: true,
    reactive: false,
    upgrades: true,
  },
  // Sitzt aktiv davor: klickt, beantwortet Prüfungen, behebt Unfälle, nimmt Bescheide mit.
  active: {
    decisionSeconds: 1,
    clicksPerSecond: 3,
    reserveShare: 0,
    pick: 'best-rate',
    approve: true,
    reactive: true,
    upgrades: true,
  },
  // Fleißige Klicker:in (GDD 5.2): wie active, aber 4 Klicks/s, mit Ausrüstung der Belegschaft und Sonderscheinen.
  clicker: {
    decisionSeconds: 1,
    clicksPerSecond: 4,
    reserveShare: 0,
    pick: 'best-rate',
    approve: true,
    reactive: true,
    upgrades: true,
    handwork: true,
  },
};

/** Was der Bot selbst getan hat (Ereignisse, die von allein passieren, zählt der Runner). */
export interface BotActions {
  clicks: number;
  purchases: number;
  approvals: number;
  auditsAnswered: number;
  accidentsFixed: number;
  grantsClaimed: number;
  /** Eingesammelte Sonderscheine und beschaffte Ausrüstungsstufen (nur clicker). */
  goldenNotes: number;
  gear: number;
  specialFunds: number;
  reports: number;
  workingGroups: number;
  memoryGaps: number;
  upgrades: number;
  /** Lobby (GDD 6.4): angenommene Angebote und Gegenmaßnahmen (Register, Schulung). */
  lobbyAccepted: number;
  lobbyMeasures: number;
}

/**
 * Regeln, die es im Spielkern (noch) nicht gibt, für „Was wäre, wenn“-Läufe.
 * Der Bot hält sich freiwillig daran; ohne Angabe gilt der Spielkern unverändert.
 */
export interface WhatIfRules {
  /** Jeder Kauf kostet zusätzlich so viele Vorgänge („Vergabevermerk“). */
  readonly filesPerPurchase?: number;
  /** Höchstzahl Einheiten je Kanal („Stellenplan“). */
  readonly maxUnits?: number;
  /** Zum Jahreswechsel bleiben höchstens so viele Vorgänge übrig („Aktenaussonderung“). */
  readonly filesCarryCap?: number;
  /** Zum Jahreswechsel bleibt dieser Anteil der Einheiten je Kanal (abgerundet), der Rest läuft aus. */
  readonly unitRetention?: number;
  /** Jahresabschluss: Quote mit Rest unter 1 € gilt als 100 % (Rundungsfehler im Kern umgehen). */
  readonly fixQuotaRounding?: boolean;
}

export interface Bot {
  readonly strategy: StrategyName;
  readonly config: BotConfig;
  readonly rules: WhatIfRules;
  /** Spielzeit der nächsten Kaufentscheidung. */
  nextDecisionAt: number;
  /** Angesparte Bruchteile von Klicks. */
  clickCredit: number;
  readonly actions: BotActions;
}

export function createBot(
  strategy: StrategyName,
  config: BotConfig = BOT_CONFIGS[strategy],
  rules: WhatIfRules = {},
): Bot {
  return {
    strategy,
    config,
    rules,
    nextDecisionAt: 0,
    clickCredit: 0,
    actions: {
      clicks: 0,
      purchases: 0,
      approvals: 0,
      auditsAnswered: 0,
      accidentsFixed: 0,
      grantsClaimed: 0,
      goldenNotes: 0,
      gear: 0,
      specialFunds: 0,
      reports: 0,
      workingGroups: 0,
      memoryGaps: 0,
      upgrades: 0,
      lobbyAccepted: 0,
      lobbyMeasures: 0,
    },
  };
}

/** Vorgänge, die der aktive Bot für den Rechnungshof zurückhält. */
const AUDIT_FILE_RESERVE = AUDIT.shredFiles;
/** Ab diesem Skandal greift der aktive Bot zu Gegenmaßnahmen und hört auf zu klicken. */
const SCANDAL_ALARM = 0.45;
/** Wert eines Vorgangs pro Sekunde in €/s, damit die Sachbearbeitung beim Kaufen nicht untergeht. */
const FILE_VALUE = 40;

/**
 * Einen Simulationsschritt lang handeln. Wird vor `advance(state, dt)` aufgerufen.
 * Verändert `state` ausschließlich über Aktionen des Spielkerns (Ausnahme: `WhatIfRules`).
 */
export function botTick(bot: Bot, state: GameState, dt: number): void {
  if (state.yearEnd) return;
  const { config } = bot;

  if (config.reactive) react(bot, state);

  if (config.clicksPerSecond > 0) {
    bot.clickCredit += config.clicksPerSecond * dt;
    while (bot.clickCredit >= 1) {
      bot.clickCredit -= 1;
      if (wantsToClick(state) && clickBurn(state) > 0) bot.actions.clicks += 1;
    }
  }

  if (state.playTime + 1e-9 >= bot.nextDecisionAt) {
    bot.nextDecisionAt = state.playTime + config.decisionSeconds;
    if (bot.strategy !== 'idle') handleLobby(bot, state);
    if (config.approve) approveNext(bot, state);
    if (config.upgrades) buyUpgrades(bot, state);
    if (config.handwork && buyGear(state) === 'ok') bot.actions.gear += 1;
    botProjects(bot, state);
    botConsulting(bot, state);
    botAffairs(bot, state);
    buyAll(bot, state);
  }
}

// --- Kaufen -----------------------------------------------------------------

function score(bot: Bot, state: GameState, id: ChannelId): number {
  const def = CHANNEL_BY_ID[id];
  const price = nextPrice(state, id);
  if (bot.config.pick === 'cheapest') return -price;
  let value = def.ratePerUnit + (def.filesPerUnit ?? 0) * FILE_VALUE;
  // Der aktive Bot meidet sichtbare Kanäle, sobald die Presse aufmerksam wird.
  if (bot.config.reactive) {
    value *= 1 - 0.5 * SCANDAL.visibilityWeight[def.visibility] * Math.min(state.scandal * 2, 1);
  }
  return value / price;
}

/** Bester kaufbarer Kanal oder null. */
export function chooseChannel(bot: Bot, state: GameState): ChannelId | null {
  const budgetForBuying = state.cash - state.budget * bot.config.reserveShare;
  // Der aktive Bot hält Vorgänge für den Rechnungshof zurück, wenn kein Gegengutachten mehr drin ist.
  const reserve =
    bot.config.reactive && state.cash < 2 * counterReportCost(state) ? AUDIT_FILE_RESERVE : 0;
  const maxUnits = bot.rules.maxUnits ?? Number.POSITIVE_INFINITY;
  let best: ChannelId | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const id of CHANNEL_IDS) {
    if (!channelUnlocked(state, id) || needsApproval(state, id)) continue;
    if (purchaseBlocked(state, id)) continue;
    if (state.owned[id] >= maxUnits) continue;
    if (nextPrice(state, id) > budgetForBuying) continue;
    if (purchaseFiles(bot.rules, state, id) + reserve > state.files) continue;
    const s = score(bot, state, id);
    if (s > bestScore) {
      bestScore = s;
      best = id;
    }
  }
  return best;
}

function buyAll(bot: Bot, state: GameState): void {
  buyOrg(bot, state);
  for (let i = 0; i < 500; i++) {
    const id = chooseChannel(bot, state);
    if (!id) return;
    const extra = bot.rules.filesPerPurchase ?? 0;
    if (buyChannel(state, id) !== 'ok') return;
    // Nur im Was-wäre-wenn-Lauf: pauschale Zusatz-Vorgänge über den Vergabevermerk des Kerns hinaus.
    state.files -= extra;
    bot.actions.purchases += 1;
  }
}

/** Vorgänge für einen Kauf: Vergabevermerk des Kerns plus pauschale Was-wäre-wenn-Zusatzkosten. */
export function purchaseFiles(rules: WhatIfRules, state: GameState, id: ChannelId): number {
  return nextPurchaseFiles(state, id) + (rules.filesPerPurchase ?? 0);
}

// --- Anträge & Upgrades -------------------------------------------------------

/** Nützt das Upgrade diesem Bot überhaupt? (Die Simulation kennt keinen Dienstschluss.) */
function upgradeUseful(bot: Bot, id: UpgradeId): boolean {
  return UPGRADE_BY_ID[id].effects.some(
    (e) =>
      e.kind !== 'offlineCap' &&
      !(e.kind === 'clickValue' && bot.config.clicksPerSecond <= 0) &&
      !(e.kind === 'scandalGain' && e.factor > 1),
  );
}

/**
 * Bewilligt alle nützlichen Anträge, die gerade bezahlbar sind, die billigsten zuerst.
 * Der Preis zählt als Mittelabfluss; knapp sind nur die Vorgänge, daher hält der aktive Bot
 * seine Reserve für den Rechnungshof zurück.
 */
function buyUpgrades(bot: Bot, state: GameState): void {
  const reserve = bot.config.reactive ? AUDIT_FILE_RESERVE : 0;
  const open = UPGRADE_IDS.filter((id) => upgradeUseful(bot, id)).sort(
    (a, b) => UPGRADE_BY_ID[a].euros - UPGRADE_BY_ID[b].euros,
  );
  for (const id of open) {
    if (UPGRADE_BY_ID[id].files + reserve > state.files) continue;
    if (buyUpgrade(state, id) === 'ok') bot.actions.upgrades += 1;
  }
}

/** Genehmigt den billigsten noch gesperrten Kanal, sobald die Vorgänge reichen. */
function approveNext(bot: Bot, state: GameState): void {
  const locked = CHANNEL_IDS.filter((id) => channelUnlocked(state, id) && needsApproval(state, id));
  const next = locked[0];
  if (!next) return;
  if (bot.config.reactive) {
    // Erst genehmigen, wenn der Kanal in Reichweite ist, und Vorgänge für den Rechnungshof behalten.
    if (nextPrice(state, next) > state.budget * 0.5) return;
    const cost = approvalFiles(state, next);
    if (state.files < cost + AUDIT_FILE_RESERVE) return;
  }
  if (approveChannel(state, next) === 'ok') bot.actions.approvals += 1;
}

// --- Aktives Spiel ------------------------------------------------------------

function wantsToClick(state: GameState): boolean {
  return state.cash > 0 && !state.inquiry && state.scandal < SCANDAL_ALARM;
}

function react(bot: Bot, state: GameState): void {
  const a = bot.actions;

  if (state.grant && claimGrant(state)) a.grantsClaimed += 1;
  if (bot.config.handwork && state.handwork.golden && claimGoldenNote(state)) a.goldenNotes += 1;
  if (state.accident && fixAccident(state)) a.accidentsFixed += 1;

  if (state.audit) {
    const answer = auditAnswer(state);
    const result = answerAudit(state, answer);
    if (result !== 'too-expensive' && result !== 'no-audit') a.auditsAnswered += 1;
  }

  if (state.inquiry) {
    if (claimMemoryGap(state) === 'ok') a.memoryGaps += 1;
  } else if (state.scandal >= SCANDAL_ALARM) {
    // Gutachten kostet Geld, zählt also auch als Abfluss: erste Wahl.
    if (state.cash >= reportCost(state) && commissionReport(state) === 'ok') {
      a.reports += 1;
    } else if (
      state.playTime >= state.scandalFrozenUntil &&
      state.files >= workingGroupCost(state) + AUDIT_FILE_RESERVE &&
      foundWorkingGroup(state) === 'ok'
    ) {
      a.workingGroups += 1;
    }
  }

  // Haushaltssperre: Sondermittel, wenn der Skandal das verträgt und sie bis Silvester abfließen.
  // Sonst sinkt die Quote unter 100 % und der nächste Ansatz wird gekürzt.
  if (
    specialFundsAvailable(state) &&
    canBurnUntilYearEnd(state, specialFundsAmount(state), clickRate(bot, state)) &&
    state.scandal + 0.1 < SCANDAL.levelThresholds[1] &&
    state.files >= specialFundsCost(state) &&
    requestSpecialFunds(state) === 'ok'
  ) {
    a.specialFunds += 1;
  }

  // Weihnachtsfeier im Dezember: kostet nur Geld (zählt als Abfluss), wenn ein Pressefoto den Skandal nicht
  // in die Hauptstadtpresse trägt.
  if (
    xmasPartyAvailable(state) &&
    state.cash >= xmasPartyCost(state) &&
    state.scandal + XMAS_PARTY.leakScandal < SCANDAL.levelThresholds[1]
  ) {
    holdXmasParty(state);
  }

  reactToCircular(bot, state);
}

/**
 * Haushaltsereignisse (GDD 2.3), nur der aktive Bot: Nachtragshaushalt abrufen, wenn er bis Silvester zusätzlich
 * abfließt; im Jubiläumsjahr ab Oktober Festschrift und Festakt, wenn sonst ein Haushaltsrest bliebe.
 */
function reactToCircular(bot: Bot, state: GameState): void {
  if (
    supplementaryAvailable(state) &&
    canBurnUntilYearEnd(state, state.cash + supplementaryAmount(state), clickRate(bot, state))
  ) {
    callSupplementary(state);
  }
  if (
    monthIndex(state.elapsedInYear) < 9 ||
    canBurnUntilYearEnd(state, state.cash, clickRate(bot, state))
  )
    return;
  for (const id of JUBILEE_IDS) {
    if (canBuyJubilee(state, id) === 'ok' && state.scandal + 0.1 < SCANDAL_ALARM) {
      buyJubileeItem(state, id);
    }
  }
}

/**
 * Schaffen die Kanäle (und die Klicks der Handarbeit, `clicks` in €/s) `amount` bis zum 31.12.? (mit
 * Sicherheitsabschlag)
 */
function canBurnUntilYearEnd(state: GameState, amount: number, clicks = 0): boolean {
  const left = YEAR_SECONDS - state.elapsedInYear;
  return (burnRate(state) + clicks) * left >= amount * 1.2;
}

/** Klicks der Handarbeit in €/s (nur clicker; ohne Kombo und Rausch, also vorsichtig gerechnet). */
function clickRate(bot: Bot, state: GameState): number {
  if (!bot.config.handwork) return 0;
  const click = clickBreakdown(state, 0);
  return bot.config.clicksPerSecond * (click.base + click.gear);
}

/** Höchstes Risiko, bei dem Bots noch ein Gegengutachten beauftragen. */
export const BOT_COUNTER_RISK = 0.3;

/** Sinnvolle Antwort: Gegengutachten zählt als Abfluss, sonst Vorgänge, notfalls Rüge. */
export function auditAnswer(state: GameState): 'shred' | 'counter-report' | 'postpone' | 'ignore' {
  // Gegengutachten nur, solange das Risiko tragbar ist (jedes weitere im Jahr ist riskanter).
  if (state.cash >= counterReportCost(state) && counterReportRisk(state) <= BOT_COUNTER_RISK)
    return 'counter-report';
  // Schreddern riskiert +15 % Skandal; bei hohem Skandal lieber verschieben.
  if (state.files >= AUDIT.shredFiles && state.scandal + AUDIT.shredScandal < 0.9) return 'shred';
  if (state.files >= AUDIT.postponeFiles) return 'postpone';
  return 'ignore';
}

// --- Lobby (GDD 6.4) ------------------------------------------------------------

/**
 * Lobby-Regel der Bots, per `--set BOT_LOBBY.limit=…` änderbar: greedy und active nehmen Angebote an, solange das
 * Lobby-Meter danach unter `limit` bleibt; ab `alarm` greift der aktive Bot zu Gegenmaßnahmen.
 */
export const BOT_LOBBY = { limit: 0.6, alarm: 0.45, directAward: 0.3 };

/**
 * Einfache Regel (idle ignoriert die Lobby): annehmen, wenn das Meter danach unter `BOT_LOBBY.limit` bleibt,
 * sonst verfallen lassen (greedy) bzw. absagen (active). Der aktive Bot senkt das Meter ab `BOT_LOBBY.alarm`
 * mit Lobbyregister (Vorgänge) oder Compliance-Schulung (Geld, zählt als Abfluss).
 */
function handleLobby(bot: Bot, state: GameState): void {
  const offer = state.lobby.offer;
  if (offer) {
    const gain = LOBBY_OFFER_BY_ID[offer.id].lobby;
    // Direktvergabe im Krisenjahr: Die Provision kann später auffliegen, also nur bei ruhiger Presse.
    const risky = offer.id === 'schutzausruestung' && state.scandal >= BOT_LOBBY.directAward;
    if (risky) {
      if (bot.config.reactive && state.files >= LOBBY.declineFiles + AUDIT_FILE_RESERVE) {
        declineOffer(state);
      }
    } else if (state.lobby.meter + gain < BOT_LOBBY.limit) {
      if (acceptOffer(state) === 'ok') bot.actions.lobbyAccepted += 1;
    } else if (bot.config.reactive && state.files >= LOBBY.declineFiles + AUDIT_FILE_RESERVE) {
      declineOffer(state);
    }
  }
  if (!bot.config.reactive || state.lobby.meter < BOT_LOBBY.alarm) return;
  if (state.files >= registerCost(state) + AUDIT_FILE_RESERVE) {
    if (fileRegisterEntry(state) === 'ok') bot.actions.lobbyMeasures += 1;
  } else if (state.cash >= trainingCost(state) && holdComplianceTraining(state) === 'ok') {
    bot.actions.lobbyMeasures += 1;
  }
}

// --- Laufbahn und Organigramm (M8) -------------------------------------------

/** Kategorie mit der höchsten Kanal-Grundrate: dort lohnt eine Zuständigkeit am meisten. */
function bestCategory(state: GameState): ChannelCategory {
  const sums = new Map<ChannelCategory, number>();
  for (const id of CHANNEL_IDS) {
    const def = CHANNEL_BY_ID[id];
    sums.set(def.category, (sums.get(def.category) ?? 0) + state.owned[id] * def.ratePerUnit);
  }
  let best: ChannelCategory = 'oeffentlichkeit';
  let bestValue = -1;
  for (const [cat, v] of sums) {
    if (v > bestValue) {
      bestValue = v;
      best = cat;
    }
  }
  return best;
}

/** Reihenfolge beim Wiederbesetzen: erst die Leitungsebenen, dann die Sachgebiete. */
const RESTAFF_ORDER: Readonly<Record<OrgUnitType, number>> = {
  abteilung: 0,
  stabsstelle: 1,
  referat: 2,
  arbeitsgruppe: 3,
  sachgebiet: 4,
};

/**
 * Wiederbesetzen und OEs anhängen, sobald sie in die Kasse passen (idle: ohne Zuständigkeit). Ab Rang 3 zuerst
 * Referate (Mitzeichnung), dann Sachgebiete darunter; Arbeitsgruppen nur greedy und active bis September. Ab Rang 4
 * zuerst Abteilungen, dann Referate, Sachgebiete und Stabsstellen.
 */
function buyOrg(bot: Bot, state: GameState): void {
  const budgetForBuying = (): number => state.cash - state.budget * bot.config.reserveShare;
  const byLevel = [...state.org.units].sort(
    (a, b) => RESTAFF_ORDER[a.type] - RESTAFF_ORDER[b.type],
  );
  for (const unit of byLevel) {
    if (canRestaff(state, unit.id) === 'ok' && restaffPrice(state, unit.id) <= budgetForBuying()) {
      restaffUnit(state, unit.id);
    }
  }
  const groups: OrgUnitType[] =
    bot.strategy === 'idle' || monthIndex(state.elapsedInYear) > 8 ? [] : ['arbeitsgruppe'];
  const types: OrgUnitType[] = hasAbteilungen(state)
    ? ['abteilung', 'referat', 'sachgebiet', 'stabsstelle', ...groups]
    : hasReferate(state)
      ? ['referat', 'sachgebiet', ...groups]
      : ['sachgebiet'];
  for (const type of types) {
    while (canAttachUnit(state, type) === 'ok' && unitPrice(state, type) <= budgetForBuying()) {
      attachUnit(state, bot.config.pick === 'cheapest' ? null : bestCategory(state), type);
    }
  }
  fillPosts(state, budgetForBuying);
}

/**
 * Stellenplan (ab Rang 2): alle freien Planstellen besetzen, sobald sie in die Kasse passen, erst am eigenen Knoten
 * (einfacher Dienst löst die Bremse), dann in den OEs der Reihe nach. Beamtenstelle per Ausschreibung; während der
 * Stellenbesetzungssperre befristet nach Tarif.
 */
function fillPosts(state: GameState, budgetForBuying: () => number): void {
  if (!staffingAvailable(state)) return;
  for (const unitId of [OWN_NODE, ...state.org.units.map((u) => u.id)]) {
    for (const id of postPlan(state, unitId)) {
      if (postPrice(state, unitId, id) > budgetForBuying()) continue;
      const mode = canFillPost(state, unitId, id, 'beamte') === 'frozen' ? 'tarif' : 'beamte';
      fillPost(state, unitId, id, mode);
    }
  }
}

/** Bots nehmen die Beförderung erst bei „herausragend“ an (mehr Seilschaften). */
export function botWantsPromotion(_bot: Bot, state: GameState): boolean {
  return canPromote(state) === 'ok' && appraisal(state) === 2;
}

/**
 * Nach der Beförderung: Seilschaften in die billigsten verfügbaren Netzwerk-Knoten stecken (ab Rang 3 auch die
 * neuen Ebenen), den Rest in die Netzwerkpflege.
 */
export function botAfterPromotion(_bot: Bot, state: GameState): void {
  const order = [...NETWORK_IDS].sort((a, b) => NETWORK_BY_ID[a].cost - NETWORK_BY_ID[b].cost);
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of order) if (unlockNode(state, id) === 'ok') progress = true;
  }
  while (tendNetwork(state) === 'ok');
}
