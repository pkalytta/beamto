import { CHANNEL_IDS } from '../content/channels';
import { rankDef, SEILSCHAFTEN, seilschaftDivisor, type AppraisalLevel } from '../content/ranks';
import { keepsStaffOnPromotion, networkStartBudgetFactor } from './network';
import { announce } from './headlines';
import { reorganizeForRank } from './org';
import { resetHandworkOnPromotion } from './handwork';
import { vacatePostsOnPromotion } from './staffing';
import { applyBudgetPolicy } from './politics';
import { startNextYear } from './simulation';
import { noUpgrades, pushNews, type GameState, type PromotionRecord } from './state';

/*
 * Laufbahn (GDD 7): dienstliche Beurteilung nach Leistung, Beförderung zum Jahreswechsel.
 * „Strukturen bleiben, Besetzung geht“ (GDD 8.6): Kanäle, Anträge und Budget werden zurückgesetzt,
 * das Organigramm bleibt, seine Stellen sind danach unbesetzt.
 */

/** Dienstliche Beurteilung aus dem Mittelabfluss im aktuellen Rang. */
export function appraisal(state: GameState): AppraisalLevel {
  const [good, outstanding] = rankDef(state.rank).appraisal;
  if (state.rankSpent >= outstanding) return 2;
  if (state.rankSpent >= good) return 1;
  return 0;
}

/** Fortschritt bis zur nächsten Beurteilungsstufe (0 bis 1), 1 bei „herausragend“. */
export function appraisalProgress(state: GameState): number {
  const [good, outstanding] = rankDef(state.rank).appraisal;
  if (state.rankSpent >= outstanding) return 1;
  if (state.rankSpent >= good) return (state.rankSpent - good) / (outstanding - good);
  return state.rankSpent / good;
}

/** Seilschaften, die eine Beförderung jetzt einbrächte. */
export function seilschaftenForPromotion(state: GameState): number {
  const base = Math.floor(Math.sqrt(state.rankSpent / seilschaftDivisor(state.rank)));
  return base + (appraisal(state) === 2 ? SEILSCHAFTEN.outstandingBonus : 0);
}

export type PromotionCheck = 'ok' | 'not-year-end' | 'appraisal-too-low' | 'max-rank';

/**
 * Beförderung ist zum Jahreswechsel möglich, ab Beurteilung „übertrifft die Anforderungen“
 * („Wegloben“, weniger Seilschaften) und regulär bei „herausragend“.
 */
export function canPromote(state: GameState): PromotionCheck {
  if (!rankDef(state.rank + 1).playable || state.rank >= rankDef(state.rank + 1).rank) {
    return 'max-rank';
  }
  if (!state.yearEnd) return 'not-year-end';
  if (appraisal(state) < 1) return 'appraisal-too-low';
  return 'ok';
}

/** Startansatz des nächsten Rangs (mit Netzwerk „Parteibuch“). */
export function promotionBudget(state: GameState): number {
  return Math.round(rankDef(state.rank + 1).startBudget * networkStartBudgetFactor(state));
}

/**
 * Nimmt die Beförderung an: beginnt das neue Jahr im höheren Rang. Liefert den Eintrag für die Personalakte
 * oder null, wenn die Beförderung (noch) nicht möglich ist.
 */
export function promote(state: GameState): PromotionRecord | null {
  if (canPromote(state) !== 'ok' || !state.yearEnd) return null;
  const record: PromotionRecord = {
    year: state.yearEnd.year,
    fromRank: state.rank,
    toRank: state.rank + 1,
    appraisal: appraisal(state),
    rankSpent: state.rankSpent,
    seilschaften: seilschaftenForPromotion(state),
  };
  const budget = promotionBudget(state);

  startNextYear(state);
  state.rank = record.toRank;
  state.rankSpent = 0;
  state.seilschaften += record.seilschaften;
  state.seilschaftenEarned += record.seilschaften;
  state.promotions.push(record);

  // Die Nachfolge streicht alles zusammen.
  state.budget = budget;
  state.cash = budget;
  applyBudgetPolicy(state);
  for (const id of CHANNEL_IDS) {
    state.owned[id] = 0;
    state.approved[id] = false;
  }
  state.upgrades = noUpgrades();
  state.scandal = 0;
  state.peakScandalThisYear = 0;
  state.scandalFrozenUntil = 0;
  state.inquiry = null;
  state.accident = null;
  state.audit = null;
  state.postponedAudit = null;
  state.rushUntil = 0;
  // Handarbeit: Ausrüstung bleibt im alten Referat, Kombo und Klickrausch enden.
  resetHandworkOnPromotion(state);
  // Wiederbesetzungssperre (außer mit „Vetternwirtschaft“)
  const keep = keepsStaffOnPromotion(state);
  for (const unit of state.org.units) unit.staffed = keep;
  // Ab Rang 3 wird das alte eigene Referat ein Referat unter der neuen Abteilung, ab Rang 4 die alte Abteilung
  // eine Abteilung unter dem Vizepräsidium (GDD 8.6).
  reorganizeForRank(state, keep);
  // Stellenplan: Planstellen werden neu ausgeschrieben (mit „Vetternwirtschaft“ bleiben besetzte Beamtenstellen).
  vacatePostsOnPromotion(state, keep);

  const def = rankDef(record.toRank);
  pushNews(
    state,
    `Personalie: Neue ${def.title} (${def.grade}) im BAMA – „Ich freue mich auf die Herausforderung“`,
  );
  if (record.toRank === 3) announce(state, 'promotion-rank3');
  if (record.toRank === 4) announce(state, 'promotion-rank4');
  return record;
}
