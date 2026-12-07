import { createInitialState, type GameState } from '../src/core/state';

/** Spielstand ohne Zufallsereignisse, für Tests der reinen Wirtschaftslogik. */
export function quietState(seed = 1): GameState {
  const s = createInitialState(seed);
  s.auditCooldownUntil = Number.POSITIVE_INFINITY;
  s.accidentCooldownUntil = Number.POSITIVE_INFINITY;
  s.grantCooldownUntil = Number.POSITIVE_INFINITY;
  return s;
}
