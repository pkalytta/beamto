import { HANDWORK } from '../content/balance';
import { gearForRank, GOLDEN_NOTES, type GearDef } from '../content/handwork';
import { isDecember } from './calendar';
import { burnRate, clickValue, requiredRate } from './economy';
import { formatMoney } from './format';
import { pushNews } from './headlines';
import { spend } from './ledger';
import { nameHash } from './names';
import { upgradesBlocked } from './politicsEffects';
import { staffCount } from './staffing';
import type { GameState } from './state';
import { createHandworkState, isFrenzyActive } from './handworkState';

export { isFrenzyActive } from './handworkState';

/*
 * Handarbeit am Ofen (GDD 5.2). Der Klick auf „Geldschein verbrennen“ besteht aus:
 * - Grundanteil: `clickValue` (Anträge, Hausleitung). Nur er ist „sichtbare Handarbeit“ für den Skandal.
 * - Schaufel-Anteil: Ausrüstung der Belegschaft, je Kopf ein Bruchteil der Sollrate (wächst mit dem Haushalt).
 * - Kombo „Dezemberfieber von Hand“: schnelle Klickserien bis ×3 (im Dezember mehr, dann auch mehr Skandal).
 * - Klickrausch eines Sonderscheins: ×7 für ein paar Sekunden.
 * Sonderscheine erscheinen deterministisch nach einem Hash aus Namens-Seed und laufender Nummer (wie die
 * Weihnachtsfeier), damit sie den Zufallsstrom des Spiels nicht verschieben.
 */

// --- Belegschaft und Ausrüstung ---------------------------------------------------

/** Köpfe, die mitschaufeln: Sie selbst plus Sachbearbeitung (Rang 1) bzw. besetzte Planstellen (ab Rang 2). */
export function headcount(state: GameState): number {
  return 1 + staffCount(state);
}

/** Ausrüstungsstufen des aktuellen Rangs. */
export function gearTiers(state: GameState): readonly GearDef[] {
  return gearForRank(state.rank);
}

/** Beschaffte Stufe (null = noch von Hand). */
export function currentGear(state: GameState): GearDef | null {
  return gearTiers(state)[state.handwork.gear - 1] ?? null;
}

/** Nächste beschaffbare Stufe (null = alles beschafft oder keine im Rang). */
export function nextGear(state: GameState): GearDef | null {
  return gearTiers(state)[state.handwork.gear] ?? null;
}

/** Kaufpreis einer Stufe: Anteil am aktuellen Ansatz, mindestens `minPrice`. */
export function gearPrice(state: GameState, def: GearDef): number {
  return Math.ceil(Math.max(def.minPrice, def.priceShare * state.budget));
}

/** Verdienstkreuz „Goldene Schaufel“: Die Ausrüstung schaufelt etwas mehr. */
export function goldenShovelFactor(state: GameState): number {
  return state.orders.schaufel !== undefined ? HANDWORK.goldenShovelFactor : 1;
}

/** Euro je Kopf und Klick mit der Stufe `def` (Standard: der beschafften). */
export function perHeadValue(state: GameState, def: GearDef | null = currentGear(state)): number {
  return def ? def.perHead * requiredRate(state) * goldenShovelFactor(state) : 0;
}

/** Schaufel-Anteil eines Klicks ohne Kombo und Rausch. */
export function gearValue(state: GameState): number {
  return headcount(state) * perHeadValue(state);
}

export type GearResult = 'ok' | 'year-closed' | 'none' | 'frozen' | 'too-expensive';

export function canBuyGear(state: GameState): GearResult {
  if (state.yearEnd) return 'year-closed';
  const def = nextGear(state);
  if (!def) return 'none';
  if (upgradesBlocked(state)) return 'frozen';
  if (gearPrice(state, def) > state.cash) return 'too-expensive';
  return 'ok';
}

/** Beschafft die nächste Ausrüstungsstufe. Der Preis zählt als Mittelabfluss. */
export function buyGear(state: GameState): GearResult {
  const check = canBuyGear(state);
  const def = nextGear(state);
  if (check !== 'ok' || !def) return check;
  const price = gearPrice(state, def);
  spend(state, price);
  state.handwork.gear += 1;
  pushNews(
    state,
    `Beschaffung abgeschlossen: ${def.name} für ${headcount(state)} Köpfe, Stückpreis ${formatMoney(price)}`,
  );
  return 'ok';
}

// --- Kombo -----------------------------------------------------------------------

/** Kombo-Stapel zum Zeitpunkt `now` (laufender Abbau, nach `comboResetSeconds` ohne Klick ganz weg). */
export function comboStacks(state: GameState, now = state.playTime): number {
  const h = state.handwork;
  if (h.comboAt === null) return 0;
  const dt = Math.max(now - h.comboAt, 0);
  if (dt > HANDWORK.comboResetSeconds) return 0;
  return Math.max(h.combo - HANDWORK.comboDecayPerSecond * dt, 0);
}

/** Höchster Kombo-Multiplikator (im Dezember stärker). */
export function comboMaxMultiplier(state: GameState): number {
  const boost = isDecember(state.elapsedInYear) ? HANDWORK.comboDecemberBoost : 1;
  return 1 + (HANDWORK.comboMaxMultiplier - 1) * boost;
}

/** Multiplikator zu `stacks` Stapeln: ab dem zweiten Stapel linear bis `comboMaxMultiplier`. */
export function comboMultiplierFor(state: GameState, stacks: number): number {
  const share = Math.min(Math.max((stacks - 1) / (HANDWORK.comboMaxStacks - 1), 0), 1);
  return 1 + (comboMaxMultiplier(state) - 1) * share;
}

/** Aktueller Kombo-Multiplikator (für die Anzeige am Knopf). */
export function comboMultiplier(state: GameState): number {
  return comboMultiplierFor(state, comboStacks(state));
}

/**
 * Zählt einen Klick für die Kombo. Gegen Autoklicker zählt höchstens ein Klick je `comboMinInterval` (weitere
 * Klicks verbrennen, bauen aber nichts auf). Liefert die Stapel nach dem Klick.
 */
function countClick(state: GameState): number {
  const h = state.handwork;
  const now = state.playTime;
  if (h.comboAt !== null && now >= h.comboAt && now - h.comboAt < HANDWORK.comboMinInterval) {
    return h.combo;
  }
  h.combo = Math.min(comboStacks(state, now) + 1, HANDWORK.comboMaxStacks);
  h.comboAt = now;
  return h.combo;
}

// --- Klick -------------------------------------------------------------------------

export interface ClickBreakdown {
  /** Grundanteil (Anträge, Hausleitung): sichtbare Handarbeit. */
  readonly base: number;
  /** Schaufel-Anteil der Belegschaft. */
  readonly gear: number;
  /** Kombo-Multiplikator. */
  readonly combo: number;
  /** Klickrausch eines Sonderscheins (1 = keiner). */
  readonly frenzy: number;
  /** Ganzer Klick: (Grund + Schaufel) × Kombo × Rausch. */
  readonly total: number;
}

export function clickBreakdown(state: GameState, stacks = comboStacks(state)): ClickBreakdown {
  const base = clickValue(state);
  const gear = gearValue(state);
  const combo = comboMultiplierFor(state, stacks);
  const frenzy = isFrenzyActive(state) ? HANDWORK.frenzyMultiplier : 1;
  return { base, gear, combo, frenzy, total: (base + gear) * combo * frenzy };
}

/** Wert des nächsten Klicks, falls er für die Kombo zählt (für die Anzeige am Knopf). */
export function nextClickValue(state: GameState): number {
  return clickBreakdown(state, Math.min(comboStacks(state) + 1, HANDWORK.comboMaxStacks)).total;
}

/**
 * Skandal-Faktor eines Klicks relativ zum Grundanteil: Außerhalb des Dezembers zählt nur der Grundanteil; im
 * Dezember fällt das hektische Verbrennen auf und die Kombo zählt mit.
 */
export function clickScandalFactor(state: GameState, click: ClickBreakdown): number {
  return isDecember(state.elapsedInYear) ? click.combo : 1;
}

/** Bereitet einen Klick vor: zählt ihn für die Kombo und liefert seine Zusammensetzung. */
export function prepareClick(state: GameState): ClickBreakdown {
  return clickBreakdown(state, countClick(state));
}

// --- Sonderscheine -----------------------------------------------------------------

function hash01(state: GameState, key: string): number {
  return (nameHash(state.names.seed, key) % 100_000) / 100_000;
}

/** Abstand bis zum Sonderschein Nummer `index` in Sekunden Spielzeit. */
export function goldenDelay(state: GameState, index: number): number {
  const { goldenMinSeconds: min, goldenMaxSeconds: max } = HANDWORK;
  return min + (max - min) * hash01(state, `sonderschein:${index}`);
}

/** Bringt Sonderscheine: erscheinen, verschwinden. Dienstschluss (offline): keiner erscheint. */
export function tickHandwork(state: GameState, offline: boolean): void {
  const h = state.handwork;
  if (h.golden && state.playTime >= h.golden.expiresAt) h.golden = null;
  if (state.playTime < h.goldenNextAt) return;
  const index = h.goldenIndex;
  h.goldenIndex += 1;
  h.goldenNextAt = state.playTime + goldenDelay(state, h.goldenIndex);
  if (offline || h.golden || state.yearEnd) return;
  h.golden = {
    index,
    kind: nameHash(state.names.seed, `sonderschein-art:${index}`) % GOLDEN_NOTES.length,
    lane: hash01(state, `sonderschein-bahn:${index}`),
    appearedAt: state.playTime,
    expiresAt: state.playTime + HANDWORK.goldenVisibleSeconds,
  };
}

/** Wirkung eines eingesammelten Sonderscheins. */
export type GoldenEffect =
  | { readonly kind: 'frenzy'; readonly name: string }
  | { readonly kind: 'instant'; readonly name: string; readonly amount: number };

/** Ob ein Sonderschein den Klickrausch bringt (sonst Sofortabfluss), folgt aus dem Hash seiner Nummer. */
export function goldenIsFrenzy(state: GameState, index: number): boolean {
  return hash01(state, `sonderschein-wirkung:${index}`) < HANDWORK.frenzyChance;
}

/** Sofortabfluss eines Sonderscheins: Sekunden der aktuellen Rate, mindestens etwas Sollrate, höchstens die Kasse. */
export function instantAmount(state: GameState): number {
  return Math.min(
    Math.max(
      burnRate(state) * HANDWORK.instantSeconds,
      requiredRate(state) * HANDWORK.instantMinRequiredSeconds,
    ),
    state.cash,
  );
}

/** Sonderschein anklicken. null = keiner (mehr) zu sehen. */
export function claimGoldenNote(state: GameState): GoldenEffect | null {
  const h = state.handwork;
  const note = h.golden;
  if (!note || state.yearEnd || state.playTime >= note.expiresAt) return null;
  h.golden = null;
  h.goldenClaimed += 1;
  const name = GOLDEN_NOTES[note.kind] ?? GOLDEN_NOTES[0]!;
  if (goldenIsFrenzy(state, note.index)) {
    h.frenzyUntil = state.playTime + HANDWORK.frenzySeconds;
    pushNews(
      state,
      `${name} eingegangen: Klickrausch am Ofen, ×${HANDWORK.frenzyMultiplier} für ${HANDWORK.frenzySeconds} Sekunden`,
    );
    return { kind: 'frenzy', name };
  }
  const amount = spend(state, instantAmount(state));
  pushNews(state, `${name} vollzogen: ${formatMoney(amount)} Sofortabfluss ohne Rückfragen`);
  return { kind: 'instant', name, amount };
}

// --- Beförderung -------------------------------------------------------------------

/** Beförderung: Die Ausrüstung bleibt im alten Referat, Kombo und Rausch enden. Die Sonderschein-Uhr läuft weiter. */
export function resetHandworkOnPromotion(state: GameState): void {
  const fresh = createHandworkState(state.playTime);
  const h = state.handwork;
  state.handwork = {
    ...fresh,
    goldenNextAt: h.goldenNextAt,
    goldenIndex: h.goldenIndex,
    goldenClaimed: h.goldenClaimed,
  };
}
