import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import {
  LOBBY_OFFER_BY_ID,
  LOBBY_OFFER_IDS,
  type LobbyEffect,
  type LobbyOfferId,
} from '../content/lobby';

/*
 * Lobby (GDD 6.4), Teil 1: Zustand im Spielstand, Prüfung beim Laden und die Wirkungen der Lobby-Boni,
 * die Wirtschaft, Skandal und Kaufprüfung abfragen. Bewusst ohne Abhängigkeiten in den Spielkern
 * (nur Inhalte), damit economy.ts, scandal.ts und simulation.ts dieses Modul ohne Zirkelbezüge einbinden.
 * Ereignisse und Aktionen stehen in lobby.ts.
 */

/** Angenommene Vergünstigung, wirkt bis zur Spielzeit `until`. */
export interface LobbyBoost {
  readonly offer: LobbyOfferId;
  readonly until: number;
}

/** Angebot, das gerade am Empfang liegt. */
export interface LobbyOffer {
  readonly id: LobbyOfferId;
  /** Spielzeit, zu der das Angebot ins Altpapier wandert. */
  readonly expiresAt: number;
}

/** Vergabesperre nach einer Lobbyaffäre: Der Kanal verbrennt nichts und kann nicht gekauft werden. */
export interface LobbyBlock {
  readonly channel: ChannelId;
  readonly until: number;
}

/** Hinweis auf eine Lobbyaffäre, bis er abgezeichnet ist (Umlauf im UI). */
export interface LobbyAffairNotice {
  readonly year: number;
  readonly month: number;
  readonly channel: ChannelId | null;
}

export interface LobbyState {
  /** Eigener Zufallsstrom, damit die Lobby den Zufall der übrigen Ereignisse nicht verschiebt. */
  rng: number;
  /** Lobby-Meter („Besucherliste am Empfang“) von 0 bis 1. */
  meter: number;
  offer: LobbyOffer | null;
  /** Vor dieser Spielzeit kommt kein neues Angebot. */
  cooldownUntil: number;
  /** Zuletzt angebotener Verband (kommt nicht zweimal hintereinander). */
  lastOffer: LobbyOfferId | null;
  boosts: LobbyBoost[];
  block: LobbyBlock | null;
  /** Gegenmaßnahmen im Haushaltsjahr `year` (für steigende Kosten). */
  uses: { year: number; register: number; training: number };
  /** Zähler für Personalakte und Orden. */
  accepted: number;
  declined: number;
  affairs: number;
  notice: LobbyAffairNotice | null;
}

/** Startzustand. Der Zufallsstrom wird aus dem Spiel-Seed abgeleitet. */
export function createLobbyState(seed: number): LobbyState {
  return {
    rng: (Math.imul(seed | 0, 0x85ebca6b) ^ 0x1b873593) | 0,
    meter: 0,
    offer: null,
    cooldownUntil: 0,
    lastOffer: null,
    boosts: [],
    block: null,
    uses: { year: 0, register: 0, training: 0 },
    accepted: 0,
    declined: 0,
    affairs: 0,
    notice: null,
  };
}

// --- Wirkungen (von economy.ts, scandal.ts und simulation.ts abgefragt) ---------------

/** Ausschnitt des Spielstands, den die Wirkungen brauchen. */
interface LobbyHolder {
  readonly playTime: number;
  readonly lobby: LobbyState;
}

/** Wirkungen aller laufenden Vergünstigungen. */
function activeEffects(state: LobbyHolder): LobbyEffect[] {
  const out: LobbyEffect[] = [];
  for (const b of state.lobby.boosts) {
    if (b.until > state.playTime) out.push(LOBBY_OFFER_BY_ID[b.offer].effect);
  }
  return out;
}

/** Ist der Kanal nach einer Lobbyaffäre gesperrt? */
export function channelBlocked(state: LobbyHolder, id: ChannelId): boolean {
  const block = state.lobby.block;
  return block !== null && block.channel === id && block.until > state.playTime;
}

/** Faktor auf die Rate eines Kanals: Lobby-Boni, 0 bei Vergabesperre. */
export function lobbyRateFactor(state: LobbyHolder, id: ChannelId): number {
  if (channelBlocked(state, id)) return 0;
  let f = 1;
  for (const e of activeEffects(state)) if (e.kind === 'rate' && e.channel === id) f *= e.factor;
  return f;
}

/** Faktor auf den Preis eines Kanals („Behördentarif“). */
export function lobbyPriceFactor(state: LobbyHolder, id: ChannelId): number {
  let f = 1;
  for (const e of activeEffects(state)) if (e.kind === 'price' && e.channel === id) f *= e.factor;
  return f;
}

/** Faktor auf die Vorgänge je Sekunde. */
export function lobbyFilesFactor(state: LobbyHolder): number {
  let f = 1;
  for (const e of activeEffects(state)) if (e.kind === 'files') f *= e.factor;
  return f;
}

/** Faktor auf den Skandal-Anstieg (Parlamentarischer Abend). */
export function lobbyScandalFactor(state: LobbyHolder): number {
  let f = 1;
  for (const e of activeEffects(state)) if (e.kind === 'scandal') f *= e.factor;
  return f;
}

// --- Prüfung beim Laden -----------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

function int(value: unknown, fallback = 0): number {
  return Math.floor(num(value, fallback));
}

/** Spielzeit-Zeitpunkt: Unendlich ist erlaubt (als Zahl oder als Zeichenkette aus dem JSON). */
function moment(value: unknown): number {
  if (value === 'Infinity' || value === Number.POSITIVE_INFINITY) return Number.POSITIVE_INFINITY;
  return num(value, 0);
}

function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

function offerId(value: unknown): LobbyOfferId | null {
  return typeof value === 'string' && (LOBBY_OFFER_IDS as readonly string[]).includes(value)
    ? (value as LobbyOfferId)
    : null;
}

function channelId(value: unknown): ChannelId | null {
  return typeof value === 'string' && (CHANNEL_IDS as readonly string[]).includes(value)
    ? (value as ChannelId)
    : null;
}

/**
 * Baut aus rohen Daten einen gültigen Lobby-Zustand. Fehlt er (Spielstand von vor der Lobby),
 * beginnt die Lobby leer. Unbekannte Verbände und Kanäle fallen weg.
 */
export function sanitizeLobby(value: unknown, base: LobbyState): LobbyState {
  if (!isRecord(value)) return base;
  const rawOffer = isRecord(value.offer) ? value.offer : null;
  const offer = rawOffer ? offerId(rawOffer.id) : null;
  const rawBlock = isRecord(value.block) ? value.block : null;
  const blockChannel = rawBlock ? channelId(rawBlock.channel) : null;
  const rawNotice = isRecord(value.notice) ? value.notice : null;
  const uses = isRecord(value.uses) ? value.uses : {};
  const boosts: LobbyBoost[] = [];
  if (Array.isArray(value.boosts)) {
    for (const b of value.boosts) {
      const id = isRecord(b) ? offerId(b.offer) : null;
      if (id && isRecord(b) && !boosts.some((x) => x.offer === id)) {
        boosts.push({ offer: id, until: moment(b.until) });
      }
    }
  }
  return {
    rng: typeof value.rng === 'number' && Number.isFinite(value.rng) ? value.rng | 0 : base.rng,
    meter: clamp01(num(value.meter, base.meter)),
    offer: rawOffer && offer ? { id: offer, expiresAt: moment(rawOffer.expiresAt) } : null,
    cooldownUntil: moment(value.cooldownUntil),
    lastOffer: offerId(value.lastOffer),
    boosts,
    block:
      rawBlock && blockChannel ? { channel: blockChannel, until: moment(rawBlock.until) } : null,
    uses: {
      year: int(uses.year),
      register: int(uses.register),
      training: int(uses.training),
    },
    accepted: int(value.accepted),
    declined: int(value.declined),
    affairs: int(value.affairs),
    notice: rawNotice
      ? {
          year: int(rawNotice.year),
          month: Math.min(int(rawNotice.month), 11),
          channel: channelId(rawNotice.channel),
        }
      : null,
  };
}
