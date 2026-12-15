import { XMAS_PARTY } from '../content/balance';
import { isDecember } from './calendar';
import { announce } from './headlines';
import { spend } from './ledger';
import { nameHash } from './names';
import { addScandal } from './scandal';
import type { GameState } from './state';

export { isXmasBoostActive } from './xmasPartyState';

/*
 * Weihnachtsfeier (GDD 14, „Weihnachts-Gimmicks“): einmal je Haushaltsjahr im Dezember des Spielkalenders
 * beantragbar. Kostet einen Anteil am Ansatz (zählt als Mittelabfluss), danach läuft kurz der Glühweinrausch.
 * Mit `XMAS_PARTY.leakChance` landen Fotos in der Presse (Skandal und eigene Schlagzeilen). Deterministisch und
 * ohne den Spiel-Zufall zu berühren: Ob Fotos auftauchen, folgt aus einem Hash von Namens-Seed und Haushaltsjahr
 * (wie bei Komet), damit die Feier den übrigen Spielverlauf nicht umwürfelt.
 */

/** Kosten der Feier: Anteil am Haushaltsansatz, mindestens `XMAS_PARTY.minCost`. */
export function xmasPartyCost(state: GameState): number {
  return Math.ceil(Math.max(XMAS_PARTY.minCost, state.budget * XMAS_PARTY.budgetShare));
}

/** Landen Fotos der Feier dieses Haushaltsjahres in der Presse? (Hash, etwa jede vierte Feier) */
export function xmasPartyLeaks(state: GameState): boolean {
  return (
    (nameHash(state.names.seed, `weihnachtsfeier:${state.year}`) % 1000) / 1000 <
    XMAS_PARTY.leakChance
  );
}

/** Wurde im laufenden Haushaltsjahr schon gefeiert? */
export function xmasPartyHeld(state: GameState): boolean {
  return state.xmasParty.year === state.year;
}

/** Beantragbar: im Dezember des Spielkalenders, einmal je Haushaltsjahr, nicht im Jahresabschluss. */
export function xmasPartyAvailable(state: GameState): boolean {
  return !state.yearEnd && isDecember(state.elapsedInYear) && !xmasPartyHeld(state);
}

export type XmasPartyResult = 'ok' | 'leaked' | 'not-available' | 'too-expensive';

/** Weihnachtsfeier beantragen und abhalten. */
export function holdXmasParty(state: GameState): XmasPartyResult {
  if (!xmasPartyAvailable(state)) return 'not-available';
  const cost = xmasPartyCost(state);
  if (state.cash < cost) return 'too-expensive';
  spend(state, cost);
  const party = state.xmasParty;
  party.year = state.year;
  party.held += 1;
  party.boostUntil = state.playTime + XMAS_PARTY.boostSeconds;
  const leaked = xmasPartyLeaks(state);
  party.leaked = leaked;
  if (leaked) {
    party.leaks += 1;
    addScandal(state, XMAS_PARTY.leakScandal);
    announce(state, 'xmas-leak', { betrag: cost });
    return 'leaked';
  }
  announce(state, 'xmas-party', { betrag: cost });
  return 'ok';
}
