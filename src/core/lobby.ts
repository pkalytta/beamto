import { BALANCE } from '../content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS, type ChannelId } from '../content/channels';
import {
  LOBBY,
  LOBBY_OFFER_BY_ID,
  LOBBY_OFFERS,
  offerChannel,
  type LobbyEffect,
  type LobbyOfferDef,
  type LobbyOfferId,
} from '../content/lobby';
import { monthIndex } from './calendar';
import { formatChange, formatFactor, formatNumber, formatPercent } from './format';
import { announce } from './headlines';
import { spend } from './ledger';
import { channelBlocked } from './lobbyState';
import { chance, pick } from './rng';
import { addScandal } from './scandal';
import { buyProtectiveGear } from './affairs';
import { MASKEN } from '../content/affairs';
import { addNote, pushNews, type GameState } from './state';

export {
  channelBlocked,
  lobbyFilesFactor,
  lobbyPriceFactor,
  lobbyRateFactor,
  lobbyScandalFactor,
} from './lobbyState';

/*
 * Lobby (GDD 6.4), Teil 2: Angebote erfundener Verbände, Lobby-Meter, Gegenmaßnahmen und Lobbyaffäre.
 * Deterministisch: Der Zufall kommt aus dem eigenen Strom `state.lobby.rng`. Wie alle Aktionen
 * verändern die Funktionen den übergebenen Zustand direkt.
 */

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** 0 = Laufkundschaft, 1 = Stammgäste, 2 = Hausausweis. */
export type LobbyLevel = 0 | 1 | 2;

export function lobbyLevel(state: GameState): LobbyLevel {
  const [regulars, badge] = LOBBY.levelThresholds;
  if (state.lobby.meter >= badge) return 2;
  if (state.lobby.meter >= regulars) return 1;
  return 0;
}

// --- Angebote -----------------------------------------------------------------------

function unlocked(state: GameState, id: ChannelId): boolean {
  return (CHANNEL_BY_ID[id].minRank ?? 1) <= state.rank;
}

/** Läuft die Vergünstigung dieses Verbands noch? */
export function boostActive(state: GameState, id: LobbyOfferId): boolean {
  return state.lobby.boosts.some((b) => b.offer === id && b.until > state.playTime);
}

/** Hätte das Angebot gerade einen Nutzen? Nur solche Verbände kommen vorbei. */
export function offerEligible(state: GameState, def: LobbyOfferDef): boolean {
  if ((def.minRank ?? 1) > state.rank) return false;
  if (boostActive(state, def.id as LobbyOfferId)) return false;
  const e = def.effect;
  switch (e.kind) {
    case 'rate':
    case 'price':
      return (
        unlocked(state, e.channel) &&
        state.owned[e.channel] > 0 &&
        !channelBlocked(state, e.channel)
      );
    case 'approve':
      return (
        unlocked(state, e.channel) &&
        (CHANNEL_BY_ID[e.channel].approvalFiles ?? 0) > 0 &&
        !state.approved[e.channel] &&
        !channelBlocked(state, e.channel)
      );
    case 'files':
    case 'scandal':
      return true;
    case 'direktvergabe':
      // Kommt nur im Krisenjahr über die Affären (src/core/affairs.ts).
      return false;
  }
}

/** Verbände, die gerade ein Angebot machen könnten (der zuletzt dagewesene nicht noch einmal). */
export function eligibleOffers(state: GameState): LobbyOfferId[] {
  const all = LOBBY_OFFERS.filter((d) => offerEligible(state, d)).map((d) => d.id as LobbyOfferId);
  const fresh = all.filter((id) => id !== state.lobby.lastOffer);
  return fresh.length > 0 ? fresh : all;
}

/** Legt ein Angebot an den Empfang (auch für Tests und die Konsole). */
export function presentOffer(state: GameState, id: LobbyOfferId): void {
  state.lobby.offer = { id, expiresAt: state.playTime + LOBBY.visibleSeconds };
  state.lobby.lastOffer = id;
}

function closeOffer(state: GameState, cooldown: number = LOBBY.cooldownSeconds): void {
  state.lobby.offer = null;
  state.lobby.cooldownUntil = Math.max(state.lobby.cooldownUntil, state.playTime + cooldown);
}

export interface LobbyTickOptions {
  /** Dienstschluss: Kein Verband kommt vorbei, Laufendes endet planmäßig. */
  readonly offline?: boolean;
}

/**
 * Fortschreibung je Simulationsschritt (aus `advance`, vor dem Weiterzählen der Spielzeit):
 * Meter klingt ab, Fristen laufen ab, neue Angebote werden gewürfelt.
 */
export function updateLobby(state: GameState, dt: number, options: LobbyTickOptions = {}): void {
  const lobby = state.lobby;
  if (lobby.meter > 0) lobby.meter = clamp01(lobby.meter - LOBBY.decayPerSecond * dt);
  if (lobby.offer && state.playTime >= lobby.offer.expiresAt) closeOffer(state);
  if (lobby.boosts.length > 0) {
    lobby.boosts = lobby.boosts.filter((b) => b.until > state.playTime);
  }
  if (lobby.block && state.playTime >= lobby.block.until) {
    const name = CHANNEL_BY_ID[lobby.block.channel].name;
    lobby.block = null;
    pushNews(state, `Vergabesperre aufgehoben: ${name} darf wieder Geld ausgeben`);
  }

  if (options.offline || state.yearEnd || lobby.offer) return;
  if (
    state.playTime < Math.max(lobby.cooldownUntil, LOBBY.firstOfferAt, BALANCE.eventGraceSeconds)
  ) {
    return;
  }
  if (!chance(lobby, LOBBY.offerChancePerSecond, dt)) return;
  const candidates = eligibleOffers(state);
  if (candidates.length > 0) presentOffer(state, pick(lobby, candidates));
}

/** Restsekunden des Angebots am Empfang (für das UI). */
export function offerSecondsLeft(state: GameState): number {
  const offer = state.lobby.offer;
  return offer ? Math.max(offer.expiresAt - state.playTime, 0) : 0;
}

/** Restsekunden einer laufenden Vergünstigung. */
export function boostSecondsLeft(state: GameState, id: LobbyOfferId): number {
  const boost = state.lobby.boosts.find((b) => b.offer === id);
  return boost ? Math.max(boost.until - state.playTime, 0) : 0;
}

export type LobbyResult = 'ok' | 'no-offer' | 'too-expensive' | 'not-possible';

/** Führt die Wirkung eines Angebots aus. */
function applyEffect(state: GameState, id: LobbyOfferId, effect: LobbyEffect): void {
  if (effect.kind === 'approve') {
    state.approved[effect.channel] = true;
    return;
  }
  if (effect.kind === 'direktvergabe') {
    buyProtectiveGear(state);
    return;
  }
  state.lobby.boosts = [
    ...state.lobby.boosts.filter((b) => b.offer !== id),
    { offer: id, until: state.playTime + effect.seconds },
  ];
}

/** Angebot annehmen: Wirkung tritt sofort ein, das Lobby-Meter steigt. Bei 100 % kommt die Lobbyaffäre. */
export function acceptOffer(state: GameState): LobbyResult {
  const offer = state.lobby.offer;
  if (!offer) return 'no-offer';
  if (state.yearEnd) return 'not-possible';
  const def = LOBBY_OFFER_BY_ID[offer.id];
  closeOffer(state);
  applyEffect(state, offer.id, def.effect);
  state.lobby.accepted += 1;
  state.lobby.meter = clamp01(state.lobby.meter + def.lobby);
  announce(state, 'lobby-accept');
  if (state.lobby.meter >= 1 - 1e-9) startAffair(state, offerChannel(def));
  return 'ok';
}

/** Angebot ablehnen („Absage-Schreiben“): kostet ein paar Vorgänge und senkt das Meter ein wenig. */
export function declineOffer(state: GameState): LobbyResult {
  if (!state.lobby.offer) return 'no-offer';
  if (state.yearEnd) return 'not-possible';
  if (state.files < LOBBY.declineFiles) return 'too-expensive';
  state.files -= LOBBY.declineFiles;
  state.lobby.declined += 1;
  state.lobby.meter = clamp01(state.lobby.meter - LOBBY.declineEffect);
  closeOffer(state);
  return 'ok';
}

// --- Lobbyaffäre ------------------------------------------------------------------

/** Größter Posten unter den Kanälen (Stückzahl × Grundrate), bei Gleichstand der erste. */
function largest(state: GameState, ids: readonly ChannelId[]): ChannelId | null {
  let best: ChannelId | null = null;
  let bestValue = 0;
  for (const id of ids) {
    const value = state.owned[id] * CHANNEL_BY_ID[id].ratePerUnit;
    if (value > bestValue) {
      best = id;
      bestValue = value;
    }
  }
  return best;
}

/**
 * Kanal, den eine Lobbyaffäre jetzt sperren würde: der größte Posten unter den Kanälen, um die es bei den
 * laufenden Vergünstigungen (und dem gerade angenommenen Angebot `extra`) geht. Gibt es keinen, sucht sich
 * die Presse den größten Posten überhaupt. null, wenn nichts vorhanden ist. Deterministisch, damit das UI
 * die Gefahr vorher anzeigen kann.
 */
export function affairTarget(state: GameState, extra: ChannelId | null = null): ChannelId | null {
  const involved = state.lobby.boosts
    .filter((b) => b.until > state.playTime)
    .map((b) => offerChannel(LOBBY_OFFER_BY_ID[b.offer]))
    .filter((id): id is ChannelId => id !== null);
  if (extra) involved.push(extra);
  return largest(state, involved) ?? largest(state, CHANNEL_IDS);
}

/** Lobbyaffäre: Skandal +50 %, alle Lobby-Boni entfallen, ein Kanal wird ein Jahr gesperrt. */
export function startAffair(state: GameState, preferred: ChannelId | null = null): void {
  const lobby = state.lobby;
  const channel = affairTarget(state, preferred);
  lobby.boosts = [];
  lobby.meter = LOBBY.afterAffair;
  lobby.affairs += 1;
  closeOffer(state, LOBBY.affairCooldownSeconds);
  if (channel) lobby.block = { channel, until: state.playTime + LOBBY.blockSeconds };
  const month = monthIndex(state.elapsedInYear);
  lobby.notice = { year: state.year, month, channel };
  addNote(state, {
    year: state.year,
    month,
    kind: 'lobby',
    memoryGap: false,
    ...(channel ? { channel } : {}),
  });
  announce(state, 'lobby-affair');
  addScandal(state, LOBBY.affairScandal);
}

/** Umlauf zur Lobbyaffäre abzeichnen. */
export function acknowledgeAffair(state: GameState): boolean {
  if (!state.lobby.notice) return false;
  state.lobby.notice = null;
  return true;
}

/** Restsekunden der Vergabesperre. */
export function blockSecondsLeft(state: GameState): number {
  const block = state.lobby.block;
  return block ? Math.max(block.until - state.playTime, 0) : 0;
}

// --- Gegenmaßnahmen ---------------------------------------------------------------

/** Nutzungen im laufenden Haushaltsjahr (zählt zum Jahreswechsel von selbst neu). */
function usesThisYear(state: GameState, kind: 'register' | 'training'): number {
  return state.lobby.uses.year === state.year ? state.lobby.uses[kind] : 0;
}

function countUse(state: GameState, kind: 'register' | 'training'): void {
  const uses = state.lobby.uses;
  if (uses.year !== state.year) state.lobby.uses = { year: state.year, register: 0, training: 0 };
  state.lobby.uses[kind] += 1;
}

/** „Lobbyregister-Eintrag“: Vorgänge, steigend mit jeder Nutzung im Jahr. */
export function registerCost(state: GameState): number {
  return Math.ceil(LOBBY.registerFiles * LOBBY.costGrowth ** usesThisYear(state, 'register'));
}

/** „Compliance-Schulung“: Euro, steigend mit jeder Nutzung im Jahr. */
export function trainingCost(state: GameState): number {
  const base = Math.max(LOBBY.trainingMinCost, state.budget * LOBBY.trainingBudgetShare);
  return Math.ceil(base * LOBBY.costGrowth ** usesThisYear(state, 'training'));
}

/** Lobbyregister-Eintrag: kostet Vorgänge, senkt das Lobby-Meter. */
export function fileRegisterEntry(state: GameState): LobbyResult {
  if (state.yearEnd || state.lobby.meter <= 0) return 'not-possible';
  const cost = registerCost(state);
  if (state.files < cost) return 'too-expensive';
  state.files -= cost;
  countUse(state, 'register');
  state.lobby.meter = clamp01(state.lobby.meter - LOBBY.registerEffect);
  announce(state, 'lobby-register');
  return 'ok';
}

/** Compliance-Schulung: kostet Geld (zählt als Mittelabfluss), senkt das Lobby-Meter. */
export function holdComplianceTraining(state: GameState): LobbyResult {
  if (state.yearEnd || state.lobby.meter <= 0) return 'not-possible';
  const cost = trainingCost(state);
  if (state.cash < cost) return 'too-expensive';
  spend(state, cost);
  countUse(state, 'training');
  state.lobby.meter = clamp01(state.lobby.meter - LOBBY.trainingEffect);
  announce(state, 'lobby-training', { betrag: cost });
  return 'ok';
}

// --- Texte ----------------------------------------------------------------------------

/** Laufzeit in Monaten („6 Monate“, „1 Jahr“). */
export function durationText(seconds: number): string {
  const months = Math.round(seconds / BALANCE.monthSeconds);
  if (months === 12) return '1 Jahr';
  return `${formatNumber(months)} ${months === 1 ? 'Monat' : 'Monate'}`;
}

/** Wirkung in einer Zeile, z. B. „Fachtagung … ×2 für 6 Monate“. */
export function effectText(effect: LobbyEffect): string {
  switch (effect.kind) {
    case 'rate':
      return `${CHANNEL_BY_ID[effect.channel].name} ${formatFactor(effect.factor)} für ${durationText(effect.seconds)}`;
    case 'price':
      return `${CHANNEL_BY_ID[effect.channel].name}: Preis ${formatChange(effect.factor)} für ${durationText(effect.seconds)}`;
    case 'files':
      return `Vorgänge ${formatFactor(effect.factor)} für ${durationText(effect.seconds)}`;
    case 'scandal':
      return `Skandal-Anstieg ${formatChange(effect.factor)} für ${durationText(effect.seconds)}`;
    case 'approve':
      return `${CHANNEL_BY_ID[effect.channel].name} sofort genehmigt (spart ${formatNumber(CHANNEL_BY_ID[effect.channel].approvalFiles ?? 0)} Vorgänge)`;
    case 'direktvergabe':
      return `Schutzausrüstung zum ${formatNumber(MASKEN.markup)}-fachen Preis: ${formatPercent(MASKEN.priceShare, 0)} des Ansatzes sofort, danach Lagerkosten`;
  }
}

/** Kurzform für Abzeichen und Listen (neben Kanal oder „Vorgänge“), z. B. „×2“ oder „Preis −25 %“. */
export function effectShort(effect: LobbyEffect): string {
  switch (effect.kind) {
    case 'rate':
    case 'files':
      return formatFactor(effect.factor);
    case 'price':
      return `Preis ${formatChange(effect.factor)}`;
    case 'scandal':
      return formatChange(effect.factor);
    case 'approve':
      return 'genehmigt';
    case 'direktvergabe':
      return 'Direktvergabe';
  }
}
