import {
  ACCIDENT,
  AUDIT,
  BALANCE,
  GRANT,
  SCANDAL,
  XMAS_PARTY,
  YEAR_SECONDS,
} from '../content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS, type ChannelDef, type ChannelId } from '../content/channels';
import { rankDef } from '../content/ranks';
import { isDecember } from './calendar';
import { orderBonuses } from './orderEffects';
import {
  networkApprovalFactor,
  networkCareMultiplier,
  networkCategoryPrice,
  networkCategoryRate,
  seilschaftMultiplier,
} from './network';
import { heritageMultiplier, orgBaseRate, orgFilesRate, responsibilityFactor } from './org';
import {
  approvalFactor,
  staffBaseRate,
  staffChannelFactor,
  staffFilesFactor,
  staffFilesRate,
} from './staffing';
import { projectsBaseRate, projectsSavingsBaseRate, projectsVisibleBaseRate } from './projectRates';
import type { GameState } from './state';
import { isXmasBoostActive } from './xmasPartyState';
import { affairsFilesFactor } from './affairsState';
import { lobbyFilesFactor, lobbyPriceFactor, lobbyRateFactor } from './lobbyState';
import {
  consultingBaseRate,
  consultingBoostFactor,
  consultingVisibleBaseRate,
} from './consultingState';
import { politicsChannelFactor, politicsClickFactor, politicsFilesFactor } from './politicsEffects';
import {
  awardFilesFactor,
  channelRateFactor,
  clickFactor,
  decemberBonus,
  filesFactor,
  priceFactor,
} from './upgrades';

/** Preis der nächsten Einheit eines Kanals (auf volle Euro aufgerundet), `factor` = Nachlass durch Upgrades. */
export function channelPrice(def: ChannelDef, owned: number, factor = 1): number {
  return Math.ceil(def.basePrice * BALANCE.priceGrowth ** owned * factor);
}

export function nextPrice(state: GameState, id: ChannelId): number {
  const def = CHANNEL_BY_ID[id];
  return channelPrice(
    def,
    state.owned[id],
    priceFactor(state, id) *
      orderBonuses(state).channelPrice *
      networkCategoryPrice(state, def.category) *
      lobbyPriceFactor(state, id),
  );
}

/**
 * Vorgänge für den Kauf der nächsten Einheit (Vergabevermerk, ggf. durch Upgrades gesenkt). Ab Rang 3 deckt ein
 * Vermerk mehr Euro ab (Zeichnungsbefugnis der Abteilungsleitung).
 */
export function nextPurchaseFiles(state: GameState, id: ChannelId): number {
  return purchaseFiles(nextPrice(state, id), awardFilesFactor(state) / rankDef(state.rank).signing);
}

/**
 * Vorgänge für die einmalige Genehmigung eines Kanals. Ab Rang 2 teurer ohne Botendienst (weiche Bremse) und
 * günstiger mit Zeichnungsbefugnis im gehobenen Dienst (Stellenplan).
 */
export function approvalFiles(state: GameState, id: ChannelId): number {
  const base = CHANNEL_BY_ID[id].approvalFiles ?? 0;
  const factor = approvalFactor(state) * networkApprovalFactor(state);
  return factor === 1 ? base : Math.ceil(base * factor);
}

/** Euro je Klick auf „Geldschein verbrennen“. */
export function clickValue(state: GameState): number {
  return BALANCE.clickValue * clickFactor(state) * politicsClickFactor(state);
}

/** 0 = ruhig, 1 = Lokalpresse, 2 = Hauptstadtpresse, 3 = Untersuchungsausschuss. */
export type ScandalLevel = 0 | 1 | 2 | 3;

export function scandalLevel(state: GameState): ScandalLevel {
  if (state.inquiry) return 3;
  const [local, capital] = SCANDAL.levelThresholds;
  if (state.scandal >= capital) return 2;
  if (state.scandal >= local) return 1;
  return 0;
}

export function isRushActive(state: GameState): boolean {
  return state.playTime < state.rushUntil;
}

/** Verdienstmedaillen: Faktor auf die Verbrennung (GDD 10.1). */
export function orderBurnFactor(state: GameState): number {
  return orderBonuses(state).burn;
}

/** Ehrennadeln: Faktor auf die Vorgänge pro Sekunde (GDD 10.1). */
export function orderFilesFactor(state: GameState): number {
  return orderBonuses(state).files;
}

/** Dauerhafte Boni aus der Laufbahn: Orden, Seilschaften, Netzwerkpflege, „Erbhof“ erhaltener OEs. */
export function careerMultiplier(state: GameState): number {
  return (
    orderBurnFactor(state) *
    seilschaftMultiplier(state) *
    networkCareMultiplier(state) *
    heritageMultiplier(state)
  );
}

/** Dezemberfieber: Grundmultiplikator plus Anträge und Verdienstkreuz „Goldene Schaufel“. */
export function decemberMultiplier(state: GameState): number {
  return BALANCE.decemberMultiplier + decemberBonus(state) + orderBonuses(state).december;
}

/** Budgetwachstum bei vollständigem Abfluss, mit Verdienstkreuz „Lückenloser Mittelabfluss“. */
export function budgetGrowth(state: GameState): number {
  return BALANCE.budgetGrowth + orderBonuses(state).budgetGrowth;
}

/** Multiplikator auf alle Kanäle: Dezemberfieber, Presse, U-Ausschuss, Mittelabfluss-Rausch, Laufbahn. */
export function globalMultiplier(state: GameState): number {
  let m = isDecember(state.elapsedInYear) ? decemberMultiplier(state) : 1;
  m *= careerMultiplier(state);
  const level = scandalLevel(state);
  m *= level === 3 ? SCANDAL.inquiryMultiplier : SCANDAL.levelMultipliers[level];
  if (isRushActive(state)) m *= GRANT.rushMultiplier;
  if (isXmasBoostActive(state)) m *= XMAS_PARTY.boostMultiplier;
  return m * consultingBoostFactor(state);
}

/** Rate eines Kanals ohne Rücksicht auf Unfälle (Grundlage für Verbrennung und Einsparung). */
function baseChannelRate(state: GameState, id: ChannelId): number {
  if (state.owned[id] === 0) return 0;
  const def = CHANNEL_BY_ID[id];
  return (
    state.owned[id] *
    def.ratePerUnit *
    channelRateFactor(state, id) *
    networkCategoryRate(state, def.category) *
    responsibilityFactor(state, def.category) *
    staffChannelFactor(state, def.category) *
    lobbyRateFactor(state, id) *
    politicsChannelFactor(state, id) *
    globalMultiplier(state)
  );
}

/** Verbrennung des Organigramms in €/s (OEs, Leitungsaufwand und Planstellen, GDD 8.3). */
export function orgRate(state: GameState): number {
  const base = orgBaseRate(state) + staffBaseRate(state);
  return base > 0 ? base * globalMultiplier(state) : 0;
}

/** Verbrennungsrate eines Kanals in €/s. Ein Kanal mit Effizienz-Unfall verbrennt nichts. */
export function channelRate(state: GameState, id: ChannelId): number {
  if (state.accident?.target === id) return 0;
  return baseChannelRate(state, id);
}

/** Gesamte Verbrennungsrate in €/s, die die Kanäle anstreben (ohne Rücksicht auf die Kasse). */
export function burnRate(state: GameState): number {
  return CHANNEL_IDS.reduce(
    (sum, id) => sum + channelRate(state, id),
    orgRate(state) +
      (projectsBaseRate(state) + consultingBaseRate(state)) * globalMultiplier(state),
  );
}

/** Einsparung durch einen Effizienz-Unfall in €/s. Das Geld fließt in die Kasse zurück. */
export function savingsRate(state: GameState): number {
  const target = state.accident?.target;
  const projects = projectsSavingsBaseRate(state) * globalMultiplier(state);
  return (target ? baseChannelRate(state, target) * ACCIDENT.savingsShare : 0) + projects;
}

/**
 * Grundrate aller Kanäle in €/s: mit Upgrades und Orden, aber ohne Dezemberfieber,
 * Skandal, Rausch und Unfälle. Grundlage der Bedarfsanmeldung.
 */
export function capacityRate(state: GameState): number {
  return burnRate({
    ...state,
    elapsedInYear: 0,
    scandal: 0,
    inquiry: null,
    rushUntil: 0,
    xmasParty: { ...state.xmasParty, boostUntil: 0 },
    accident: null,
    projects: { ...state.projects, incident: null },
    consulting: { ...state.consulting, boost: null },
  });
}

/** Sichtbare Verbrennung in €/s, gewichtet nach Sichtbarkeit der Kanäle. */
export function visibleRate(state: GameState): number {
  return CHANNEL_IDS.reduce(
    (sum, id) =>
      sum + channelRate(state, id) * SCANDAL.visibilityWeight[CHANNEL_BY_ID[id].visibility],
    // Verwaltung im Organigramm fällt kaum auf.
    orgRate(state) * SCANDAL.visibilityWeight[1] +
      (projectsVisibleBaseRate(state) + consultingVisibleBaseRate(state)) * globalMultiplier(state),
  );
}

/** Rate, die nötig ist, um den Ansatz gleichmäßig bis Silvester abfließen zu lassen. */
export function requiredRate(state: GameState): number {
  return Math.max(state.budget, 1) / YEAR_SECONDS;
}

/** Erzeugte Vorgänge pro Sekunde. */
export function filesRate(state: GameState): number {
  const fromChannels = CHANNEL_IDS.reduce(
    (sum, id) => sum + state.owned[id] * (CHANNEL_BY_ID[id].filesPerUnit ?? 0),
    0,
  );
  return (
    (BALANCE.baseFilesPerSecond + fromChannels + orgFilesRate(state) + staffFilesRate(state)) *
    filesFactor(state) *
    staffFilesFactor(state) *
    orderFilesFactor(state) *
    lobbyFilesFactor(state) *
    politicsFilesFactor(state) *
    affairsFilesFactor(state)
  );
}

/** Mittelabflussquote = Abfluss ÷ Ansatz. */
export function quota(spent: number, budget: number): number {
  if (budget <= 0) return 0;
  // Ein Rest unter 1 € gilt als vollständig abgeflossen (Gleitkomma-Drift beim Aufsummieren vieler Ticks).
  if (budget - spent < 1) return Math.max(spent / budget, 1);
  return spent / budget;
}

/** Welche Regel den Ansatz des Folgejahres bestimmt hat (vor Bedarfsanmeldung und Rügen). */
export type BudgetRule =
  /** Quote ≥ 100 %: Abfluss × Wachstumsfaktor. */
  | 'growth'
  /** Haushaltsrest: Kürzung auf den tatsächlichen Abfluss. */
  | 'cut'
  /** Haushaltsrest: Kürzung, aber nicht unter den Mindestanteil des alten Ansatzes. */
  | 'floor';

/** Rechenweg zum Haushaltsansatz des Folgejahres (GDD 2.2), Schritt für Schritt. */
export interface BudgetCalculation {
  readonly budget: number;
  readonly spent: number;
  readonly quota: number;
  readonly rule: BudgetRule;
  /** Wachstumsfaktor bei vollständigem Abfluss (mit Verdienstkreuz höher). */
  readonly growth: number;
  /** Ergebnis der Regel: Abfluss × Wachstum bzw. Abfluss oder Untergrenze. */
  readonly ruleAmount: number;
  /** Untergrenze bei Kürzung: alter Ansatz × `budgetFloorShare`. */
  readonly floorAmount: number;
  /** Grundrate der Kanäle in €/s, auf der die Bedarfsanmeldung beruht. */
  readonly capacity: number;
  /** Bedarfsanmeldung: Grundrate × Jahreslänge × `capacityBudgetFactor`. */
  readonly demand: number;
  /** True, wenn die Bedarfsanmeldung höher war als die Regel und deshalb gilt. */
  readonly demandApplied: boolean;
  /** Ansatz vor Rügen (gerundet): das Größere aus Regel und Bedarfsanmeldung. */
  readonly beforeReprimands: number;
  readonly reprimands: number;
  /** Faktor aus den Rügen des Rechnungshofs (1 = keine Kürzung). */
  readonly reprimandFactor: number;
  /** Neuer Haushaltsansatz (ohne übertragene Ausgabereste). */
  readonly nextBudget: number;
}

/** Kürzung durch Rügen: je Rüge `reprimandBudgetCut`, höchstens bis `reprimandBudgetFloor`. */
export function reprimandFactor(reprimands: number): number {
  return Math.max(1 - AUDIT.reprimandBudgetCut * reprimands, AUDIT.reprimandBudgetFloor);
}

/**
 * Haushaltsansatz des Folgejahres mit Rechenweg (GDD 2.2):
 * - Quote ≥ 100 %: Abfluss × Wachstumsfaktor
 * - Quote < 100 %: der tatsächliche Abfluss, höchstens aber −50 % (abgefederte Kürzung)
 * - in beiden Fällen mindestens die Bedarfsanmeldung (Grundrate `capacity` in €/s × Jahreslänge ×
 *   `capacityBudgetFactor`)
 * - danach kürzt jede Rüge des Rechnungshofs.
 * `closeYear` rechnet genau hiermit, die Erklärung im Jahresabschluss ebenso.
 */
export function budgetCalculation(
  budget: number,
  spent: number,
  capacity = 0,
  reprimands = 0,
  growth: number = BALANCE.budgetGrowth,
): BudgetCalculation {
  const q = quota(spent, budget);
  const floorAmount = budget * BALANCE.budgetFloorShare;
  const rule: BudgetRule = q >= 1 ? 'growth' : spent >= floorAmount ? 'cut' : 'floor';
  const ruleAmount = rule === 'growth' ? spent * growth : Math.max(spent, floorAmount);
  const demand = capacity * YEAR_SECONDS * BALANCE.capacityBudgetFactor;
  const beforeReprimands = Math.round(Math.max(ruleAmount, demand));
  const factor = reprimandFactor(reprimands);
  return {
    budget,
    spent,
    quota: q,
    rule,
    growth,
    ruleAmount,
    floorAmount,
    capacity,
    demand,
    demandApplied: demand > ruleAmount,
    beforeReprimands,
    reprimands,
    reprimandFactor: factor,
    nextBudget: Math.round(beforeReprimands * factor),
  };
}

/** Haushaltsansatz des Folgejahres vor Rügen (siehe `budgetCalculation`). */
export function nextBudget(budget: number, spent: number, capacity = 0): number {
  return budgetCalculation(budget, spent, capacity).beforeReprimands;
}

/** Übertragene Ausgabereste: Anteil `share` des Haushaltsrests, der nicht verfällt (Netzwerk). */
export function carryOverAmount(rest: number, share: number): number {
  return Math.round(Math.max(rest, 0) * share);
}

/** Vergabevermerk: Vorgänge, die ein Kauf zum angegebenen Preis kostet (`factor` aus Upgrades). */
export function purchaseFiles(price: number, factor = 1): number {
  return Math.ceil((price * factor) / BALANCE.eurosPerFile);
}
