/**
 * Läuft Haushaltsjahre mit einem Bot durch den Spielkern und sammelt Kennzahlen je Jahr.
 * Keine Ausgabe, kein Node: wird von scripts/sim.ts und tests/sim.test.ts benutzt.
 */
import { BALANCE } from '../../src/content/balance';
import { CHANNEL_IDS, type ChannelId } from '../../src/content/channels';
import { isDecember } from '../../src/core/calendar';
import { consultingBaseRate } from '../../src/core/consulting';
import {
  budgetCalculation,
  budgetGrowth,
  capacityRate,
  globalMultiplier,
  quota,
} from '../../src/core/economy';
import { rankDef } from '../../src/content/ranks';
import { appraisal, promote } from '../../src/core/career';
import { reorganizeForRank } from '../../src/core/org';
import { advance, startNextYear } from '../../src/core/simulation';
import { PARTY_BY_ID, type YearModifierId } from '../../src/content/politics';
import { activeModifiers } from '../../src/core/politicsEffects';
import { createInitialState, type GameState, type YearEndReport } from '../../src/core/state';
import {
  botAfterPromotion,
  botTick,
  botWantsPromotion,
  createBot,
  type BotActions,
  type BotConfig,
  type StrategyName,
  type WhatIfRules,
} from './bot';

export interface YearRow {
  readonly strategy: StrategyName;
  readonly seed: number;
  /** 1 = erstes Haushaltsjahr. */
  readonly index: number;
  readonly year: number;
  /** Ansatz zu Jahresbeginn. */
  readonly startBudget: number;
  /** Ansatz am Jahresende (inklusive Sondermittel und Nachbewilligungen). */
  readonly budget: number;
  /** Davon im Laufe des Jahres zusätzlich bewilligt. */
  readonly addedFunds: number;
  readonly spent: number;
  readonly quota: number;
  /** Sekunden im Jahr, bis die Quote zum ersten Mal 100 % erreichte, sonst null. */
  readonly fullAt: number | null;
  /** Sekunden mit (fast) leerer Kasse: Haushaltssperre, die Kanäle stehen. */
  readonly lockedSeconds: number;
  /** Kassenbestand am 31.12. (Haushaltsrest). */
  readonly rest: number;
  /** Anteil des Jahresabflusses, der im Dezember abfloss. */
  readonly decemberShare: number;
  readonly peakScandal: number;
  readonly reprimands: number;
  readonly audits: number;
  readonly accidents: number;
  readonly inquiries: number;
  readonly grantsShown: number;
  readonly actions: BotActions;
  /** Grundrate der Kanäle am Jahresende in €/s (ohne Dezember, Skandal, Rausch und Unfall). */
  readonly rateAtEnd: number;
  readonly filesAtEnd: number;
  readonly owned: Readonly<Record<ChannelId, number>>;
  /** Bis zum Jahresende bewilligte Anträge (insgesamt, nicht nur in diesem Jahr). */
  readonly upgrades: number;
  readonly nextBudget: number;
  /** Dienstrang in diesem Jahr. */
  readonly rank: number;
  /** Beurteilungsstufe am Jahresende (0 bis 2). */
  readonly appraisal: number;
  /** Zum Jahresende befördert? */
  readonly promoted: boolean;
  /** Besetzte Organisationseinheiten am Jahresende. */
  readonly orgUnits: number;
  /** Lobbyaffären in diesem Jahr (GDD 6.4). */
  readonly lobbyAffairs: number;
  /** Beratung: Anteil von Honoraren und Tagessätzen am Jahresabfluss und Berateraffären im Jahr. */
  readonly consultingShare: number;
  readonly consultingAffairs: number;
  /** Hausleitung und Haushaltsrundschreiben des Jahres (GDD 2.3), z. B. „PSM+UdT NH SB“. */
  readonly politics: string;
}

export interface CampaignOptions {
  readonly strategy: StrategyName;
  readonly seed: number;
  readonly years: number;
  readonly config?: BotConfig;
  readonly rules?: WhatIfRules;
  /** Wird nach jedem Simulationsschritt aufgerufen, z. B. für Invarianten in Tests. */
  readonly onTick?: (state: GameState) => void;
  /** Mit diesem Rang (und dessen Startansatz) beginnen, z. B. um Rang-3-Inhalte zu testen. */
  readonly startRank?: number;
}

/** Kasse gilt als leer, wenn weniger als dieser Anteil des Ansatzes übrig ist. */
const LOCKED_SHARE = 0.005;
/** Quote, ab der ein Jahr als „vollständig abgeflossen“ zählt. */
const FULL_QUOTA = 0.999;

const ZERO_ACTIONS: BotActions = {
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
};

function diffActions(now: BotActions, before: BotActions): BotActions {
  const out = { ...ZERO_ACTIONS };
  for (const key of Object.keys(out) as (keyof BotActions)[]) out[key] = now[key] - before[key];
  return out;
}

/** Spielt `years` Haushaltsjahre und liefert je Jahr eine Zeile. Deterministisch für Seed und Bot. */
export function runCampaign(options: CampaignOptions): YearRow[] {
  const { strategy, seed, years, onTick } = options;
  const state = createInitialState(seed);
  if (options.startRank && options.startRank > 1) {
    state.rank = options.startRank;
    state.budget = rankDef(options.startRank).startBudget;
    state.cash = state.budget;
    // Ab Rang 4 bringt man die alte Abteilung 2 mit (wie nach einer Beförderung, aber besetzt).
    if (options.startRank >= 4) reorganizeForRank(state, true);
  }
  const rules = options.rules ?? {};
  const bot = createBot(strategy, options.config, rules);
  const dt = BALANCE.tickSeconds;
  const rows: YearRow[] = [];

  for (let index = 1; index <= years; index++) {
    const startBudget = state.budget;
    const politics = politicsLabel(state);
    const actionsBefore = { ...bot.actions };
    const affairsBefore = state.lobby.affairs;
    const consultingAffairsBefore = state.consulting.stats.affairs;
    const consultingFeesBefore = state.consulting.stats.fees;
    let consultingBurned = 0;
    let fullAt: number | null = null;
    let lockedSeconds = 0;
    let spentBeforeDecember: number | null = null;
    let audits = 0;
    let accidents = 0;
    let inquiries = 0;
    let grantsShown = 0;

    while (!state.yearEnd) {
      const audit = state.audit;
      const accident = state.accident;
      const inquiry = state.inquiry;
      const grant = state.grant;

      botTick(bot, state, dt);
      if (spentBeforeDecember === null && isDecember(state.elapsedInYear)) {
        spentBeforeDecember = state.spentThisYear;
      }
      if (fullAt === null && quota(state.spentThisYear, state.budget) >= FULL_QUOTA) {
        fullAt = state.elapsedInYear;
      }
      if (state.cash <= state.budget * LOCKED_SHARE) lockedSeconds += dt;
      else consultingBurned += consultingBaseRate(state) * globalMultiplier(state) * dt;

      advance(state, dt);
      // Ein neues Objekt bedeutet ein neues Ereignis (auch, wenn der Bot es sofort erledigt).
      if (state.audit && state.audit !== audit) audits += 1;
      if (state.accident && state.accident !== accident) accidents += 1;
      if (state.inquiry && !inquiry) inquiries += 1;
      if (state.grant && state.grant !== grant) grantsShown += 1;
      if (fullAt === null && quota(state.spentThisYear, state.budget) >= FULL_QUOTA) {
        fullAt = state.elapsedInYear;
      }
      onTick?.(state);
    }

    let end = state.yearEnd as YearEndReport | null;
    if (!end) throw new Error('Jahresabschluss fehlt');
    if (rules.fixQuotaRounding && end.quota < 1 && end.rest < 0.5) {
      end = {
        ...end,
        quota: 1,
        nextBudget: budgetCalculation(
          end.budget,
          end.budget,
          capacityRate(state),
          end.reprimands,
          budgetGrowth(state),
        ).nextBudget,
      };
      state.yearEnd = end;
    }
    rows.push({
      strategy,
      seed,
      index,
      year: end.year,
      startBudget,
      budget: end.budget,
      addedFunds: end.budget - startBudget,
      spent: end.spent,
      quota: end.quota,
      fullAt,
      lockedSeconds,
      rest: end.rest,
      decemberShare:
        end.spent > 0 ? (end.spent - (spentBeforeDecember ?? end.spent)) / end.spent : 0,
      peakScandal: end.peakScandal,
      reprimands: end.reprimands,
      audits,
      accidents,
      inquiries,
      grantsShown,
      actions: diffActions(bot.actions, actionsBefore),
      rateAtEnd: capacityRate(state),
      filesAtEnd: state.files,
      owned: { ...state.owned },
      upgrades: Object.values(state.upgrades).filter(Boolean).length,
      nextBudget: end.nextBudget,
      rank: state.rank,
      appraisal: appraisal(state),
      promoted: botWantsPromotion(bot, state),
      orgUnits: state.org.units.filter((u) => u.staffed).length,
      lobbyAffairs: state.lobby.affairs - affairsBefore,
      consultingShare:
        end.spent > 0
          ? Math.min(
              1,
              (consultingBurned + state.consulting.stats.fees - consultingFeesBefore) / end.spent,
            )
          : 0,
      consultingAffairs: state.consulting.stats.affairs - consultingAffairsBefore,
      politics: politics + (state.politics.freezeYear === end.year ? ' HS' : ''),
    });
    if (botWantsPromotion(bot, state)) {
      promote(state);
      botAfterPromotion(bot, state);
    } else startNextYear(state);
    applyYearChangeRules(state, rules);
  }
  return rows;
}

const MODIFIER_SHORT: Record<YearModifierId, string> = {
  provisional: 'VH',
  supplementary: 'NH',
  debtBrake: 'SB',
  jubilee: 'JU',
};

/** Hausleitung und Rundschreiben zu Jahresbeginn: „–“ (kommissarisch), „PSM“, „PSM+UdT“ (Große Koalition). */
function politicsLabel(state: GameState): string {
  const l = state.politics.leadership;
  const lead = l.party
    ? PARTY_BY_ID[l.party].abbr + (l.partner ? `+${PARTY_BY_ID[l.partner].abbr}` : '')
    : '–';
  return [lead, ...activeModifiers(state).map((m) => MODIFIER_SHORT[m])].join(' ');
}

/** Was-wäre-wenn-Regeln zum Jahreswechsel (gibt es im Spielkern nicht). */
function applyYearChangeRules(state: GameState, rules: WhatIfRules): void {
  if (rules.filesCarryCap !== undefined) state.files = Math.min(state.files, rules.filesCarryCap);
  if (rules.unitRetention !== undefined) {
    for (const id of CHANNEL_IDS)
      state.owned[id] = Math.floor(state.owned[id] * rules.unitRetention);
  }
}

/** Prüft Plausibilitätsbedingungen des Spielstands. Liefert die verletzten Bedingungen. */
export function checkInvariants(state: GameState): string[] {
  const problems: string[] = [];
  const numbers: Record<string, number> = {
    playTime: state.playTime,
    elapsedInYear: state.elapsedInYear,
    budget: state.budget,
    cash: state.cash,
    spentThisYear: state.spentThisYear,
    lifetimeSpent: state.lifetimeSpent,
    files: state.files,
    scandal: state.scandal,
  };
  for (const id of CHANNEL_IDS) numbers[`owned.${id}`] = state.owned[id];
  for (const [key, value] of Object.entries(numbers)) {
    if (!Number.isFinite(value)) problems.push(`${key} ist ${value}`);
  }
  const eps = 1e-6 * Math.max(state.budget, 1);
  if (state.cash < -eps) problems.push(`Kasse negativ: ${state.cash}`);
  if (state.files < -1e-9) problems.push(`Vorgänge negativ: ${state.files}`);
  if (state.spentThisYear > state.budget + eps) {
    problems.push(`Abfluss ${state.spentThisYear} > Ansatz inkl. Zuweisungen ${state.budget}`);
  }
  if (Math.abs(state.cash + state.spentThisYear - state.budget) > eps) {
    problems.push(
      `Kasse + Abfluss ≠ Ansatz (${state.cash} + ${state.spentThisYear} ≠ ${state.budget})`,
    );
  }
  if (state.scandal < 0 || state.scandal > 1)
    problems.push(`Skandal außerhalb 0..1: ${state.scandal}`);
  return problems;
}
