import { budgetCalculation, carryOverAmount, type BudgetCalculation } from './economy';
import type { YearEndReport } from './state';

/*
 * „Warum ist mein Ansatz so?“ (Jahresabschluss): der Rechenweg zum neuen Haushaltsansatz. Rechnet mit derselben
 * Funktion wie `closeYear` (budgetCalculation), damit Erklärung und Bescheid nie auseinanderlaufen.
 */

export interface BudgetExplanation extends BudgetCalculation {
  /** False bei Berichten aus Spielständen von vor dieser Erklärung: Die Grundrate wurde nicht überliefert. */
  readonly capacityKnown: boolean;
  /**
   * Nur bei unbekannter Grundrate: Liegt der Bescheid über dem, was die Regel ergibt, muss die Bedarfsanmeldung
   * gegriffen haben. Das ist der daraus erschlossene Ansatz vor Rügen, sonst null.
   */
  readonly inferredDemand: number | null;
  /** Neuer Ansatz laut Bescheid (maßgeblich, auch wenn die Erklärung unvollständig ist). */
  readonly reportedNextBudget: number;
  /** Stimmt die Rechnung mit dem Bescheid überein? */
  readonly matches: boolean;
  /** Anteil des Haushaltsrests, der übertragen wird (Netzwerk „Ausgabereste übertragen“). */
  readonly carryShare: number;
  /** Übertragene Ausgabereste in €. */
  readonly carry: number;
  /** Was im neuen Jahr tatsächlich in der Kasse liegt: Bescheid plus Ausgabereste. */
  readonly total: number;
}

/** Erklärt den neuen Ansatz eines Jahresabschlusses. `carryShare` wie in `startNextYear` (Netzwerk). */
export function explainBudget(report: YearEndReport, carryShare = 0): BudgetExplanation {
  const capacityKnown = report.capacity !== undefined;
  const calc = budgetCalculation(
    report.budget,
    report.spent,
    report.capacity ?? 0,
    report.reprimands,
    report.budgetGrowth,
  );
  const matches = calc.nextBudget === report.nextBudget;
  // Ohne Grundrate: Ein höherer Bescheid lässt sich nur mit der Bedarfsanmeldung erklären.
  const inferredDemand =
    !capacityKnown && report.nextBudget > calc.nextBudget && calc.reprimandFactor > 0
      ? Math.round(report.nextBudget / calc.reprimandFactor)
      : null;
  const carry = carryOverAmount(report.rest, carryShare);
  return {
    ...calc,
    capacityKnown,
    inferredDemand,
    reportedNextBudget: report.nextBudget,
    matches,
    carryShare,
    carry,
    total: report.nextBudget + carry,
  };
}
