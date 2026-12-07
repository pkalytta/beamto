import { CHANNEL_IDS } from '../content/channels';
import {
  TUTORIAL_STEP_COUNT,
  TUTORIAL_STEPS,
  type TutorialStepDef,
  type TutorialStepId,
} from '../content/tutorial';
import { isDecember } from './calendar';
import type { GameState } from './state';

/*
 * Einarbeitungs-Mappe (GDD 5.1) als kleine Zustandsmaschine: `tutorial.step` zählt die abgezeichneten
 * Schritte. Ein Schritt wird abgezeichnet, sobald seine Bedingung im Spielstand erfüllt ist und alle
 * vorigen abgezeichnet sind. Die Mappe blockiert nichts: Wer vorgreift, bekommt die Stempel nachgereicht.
 */

const DONE: Readonly<Record<TutorialStepId, (s: GameState) => boolean>> = {
  burn: (s) => s.clicks > 0,
  buy: (s) => s.owned.papierkorb > 0,
  quota: (s) => s.tutorial.quotaSeen,
  approve: (s) => CHANNEL_IDS.some((id) => s.approved[id]),
  december: (s) => isDecember(s.elapsedInYear) || s.history.length > 0,
  yearEnd: (s) => s.history.length > 0 && s.yearEnd === null,
};

export function isTutorialComplete(state: GameState): boolean {
  return state.tutorial.step >= TUTORIAL_STEP_COUNT;
}

/** Der nächste noch nicht abgezeichnete Schritt (null = alles erledigt). */
export function currentTutorialStep(state: GameState): TutorialStepDef | null {
  return TUTORIAL_STEPS[state.tutorial.step] ?? null;
}

/** Zeichnet alle erledigten Schritte der Reihe nach ab. Liefert true, wenn sich etwas geändert hat. */
export function advanceTutorial(state: GameState): boolean {
  const before = state.tutorial.step;
  let step = currentTutorialStep(state);
  while (step && DONE[step.id](state)) {
    state.tutorial.step += 1;
    step = currentTutorialStep(state);
  }
  return state.tutorial.step !== before;
}

/** Schritt „Mittelabflussquote“: Die Erklärung wurde gelesen und abgezeichnet. */
export function acknowledgeQuota(state: GameState): void {
  state.tutorial.quotaSeen = true;
  advanceTutorial(state);
}

/** „Kenntnisnahme ohne Lektüre“: Mappe zuklappen. Bringt die gleichnamige Ehrennadel. */
export function skipTutorial(state: GameState): boolean {
  if (isTutorialComplete(state)) return false;
  state.tutorial.open = false;
  state.tutorial.skipped = true;
  return true;
}

/** Mappe wieder auf den Schreibtisch legen. Eine fertige Mappe beginnt von vorn. */
export function reopenTutorial(state: GameState): void {
  if (isTutorialComplete(state)) resetTutorial(state);
  else state.tutorial.open = true;
}

/** Einarbeitung von vorn. Bereits erfüllte Bedingungen werden sofort wieder abgezeichnet. */
export function resetTutorial(state: GameState): void {
  state.tutorial = { ...state.tutorial, step: 0, open: true, quotaSeen: false };
  advanceTutorial(state);
}

/** Erledigte Mappe zu den Akten legen. */
export function closeTutorial(state: GameState): void {
  state.tutorial.open = false;
}
