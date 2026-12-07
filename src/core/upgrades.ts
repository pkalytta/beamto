import { BALANCE } from '../content/balance';
import { CHANNEL_BY_ID, type ChannelId } from '../content/channels';
import {
  UPGRADE_BY_ID,
  UPGRADE_IDS,
  UPGRADE_LIST,
  UPGRADE_PREVIEW,
  type UpgradeEffect,
  type UpgradeId,
} from '../content/upgrades';
import { formatChange, formatFactor, formatNumber } from './format';
import { spend } from './ledger';
import { pushNews, type GameState } from './state';
import { upgradesBlocked } from './politicsEffects';

/*
 * Anträge & Upgrades (GDD 4.4): Bewilligen und die Modifikatoren, die economy.ts, scandal.ts
 * und offline.ts einrechnen. Reine Funktionen auf dem Spielstand, kein Zufall.
 */

export type UpgradeResult =
  | 'ok'
  | 'granted'
  | 'locked'
  | 'too-expensive'
  | 'not-enough-files'
  | 'year-closed'
  /** Haushaltssperre oder vorläufige Haushaltsführung (GDD 2.3). */
  | 'frozen';

/** Sind alle Voraussetzungen erfüllt (vorheriges Upgrade, Kanalbestand)? */
export function upgradeUnlocked(state: GameState, id: UpgradeId): boolean {
  const def = UPGRADE_BY_ID[id];
  if (def.requires !== undefined && !state.upgrades[def.requires as UpgradeId]) return false;
  const channel = def.requiresChannel;
  return !channel || state.owned[channel.id] >= channel.owned;
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): UpgradeResult {
  if (state.yearEnd) return 'year-closed';
  if (state.upgrades[id]) return 'granted';
  if (!upgradeUnlocked(state, id)) return 'locked';
  if (upgradesBlocked(state)) return 'frozen';
  const def = UPGRADE_BY_ID[id];
  if (def.euros > state.cash) return 'too-expensive';
  if (def.files > state.files) return 'not-enough-files';
  return 'ok';
}

/** Bewilligt ein Upgrade. Der Preis zählt als Mittelabfluss, die Vorgänge sind verbraucht. */
export function buyUpgrade(state: GameState, id: UpgradeId): UpgradeResult {
  const result = canBuyUpgrade(state, id);
  if (result !== 'ok') return result;
  const def = UPGRADE_BY_ID[id];
  state.files -= def.files;
  spend(state, def.euros);
  state.upgrades[id] = true;
  pushNews(state, `Hausmitteilung: Antrag auf ${def.name} bewilligt`);
  return 'ok';
}

export interface UpgradeListing {
  /** Anträge, die man jetzt oder als Nächstes stellen kann, nach Preis sortiert. */
  readonly offers: readonly UpgradeId[];
  /** Bereits bewilligte Anträge in Reihenfolge der Liste. */
  readonly granted: readonly UpgradeId[];
}

/**
 * Was die Antragsliste zeigt: alle bezahlbaren Anträge, dazu die nächsten UPGRADE_PREVIEW
 * noch nicht bezahlbaren als Ausblick. Anträge mit unerfüllten Voraussetzungen bleiben verborgen.
 */
export function listUpgrades(state: GameState): UpgradeListing {
  const open = UPGRADE_IDS.filter((id) => !state.upgrades[id] && upgradeUnlocked(state, id)).sort(
    (a, b) => UPGRADE_BY_ID[a].euros - UPGRADE_BY_ID[b].euros,
  );
  let preview = 0;
  const offers = open.filter((id) => {
    if (canBuyUpgrade(state, id) === 'ok') return true;
    preview += 1;
    return preview <= UPGRADE_PREVIEW;
  });
  return { offers, granted: UPGRADE_IDS.filter((id) => state.upgrades[id]) };
}

// --- Modifikatoren -----------------------------------------------------------

/** Ruft `visit` für jede Wirkung aller bewilligten Upgrades auf (ohne Zwischenlisten: läuft in jedem Tick). */
function forEachEffect(state: GameState, visit: (effect: UpgradeEffect) => void): void {
  for (const def of UPGRADE_LIST) {
    if (state.upgrades[def.id as UpgradeId]) def.effects.forEach(visit);
  }
}

function appliesTo(channels: readonly ChannelId[] | undefined, id: ChannelId): boolean {
  return channels === undefined || channels.includes(id);
}

/** Faktor auf die Verbrennungsrate eines Kanals. */
export function channelRateFactor(state: GameState, id: ChannelId): number {
  let f = 1;
  forEachEffect(state, (e) => {
    if (e.kind === 'channelRate' && appliesTo(e.channels, id)) f *= e.factor;
  });
  return f;
}

/** Faktor auf den Preis eines Kanals (< 1 = Nachlass). */
export function priceFactor(state: GameState, id: ChannelId): number {
  let f = 1;
  forEachEffect(state, (e) => {
    if (e.kind === 'price' && appliesTo(e.channels, id)) f *= e.factor;
  });
  return f;
}

type FactorKind = 'clickValue' | 'filesRate' | 'scandalGain' | 'awardFiles';

function factorOf(state: GameState, kind: FactorKind): number {
  let f = 1;
  forEachEffect(state, (e) => {
    if (e.kind === kind) f *= e.factor;
  });
  return f;
}

/** Faktor auf den Euro-Betrag je Klick. */
export function clickFactor(state: GameState): number {
  return factorOf(state, 'clickValue');
}

/** Faktor auf die erzeugten Vorgänge pro Sekunde. */
export function filesFactor(state: GameState): number {
  return factorOf(state, 'filesRate');
}

/** Faktor auf den Skandal-Anstieg durch sichtbares Verbrennen (Kanäle und Klicks). */
export function scandalGainFactor(state: GameState): number {
  return factorOf(state, 'scandalGain');
}

/** Faktor auf die Vorgänge je Kauf (Vergabevermerk). */
export function awardFilesFactor(state: GameState): number {
  return factorOf(state, 'awardFiles');
}

/** Zusätzlicher Dezember-Multiplikator (addiert sich zum Dezemberfieber). */
export function decemberBonus(state: GameState): number {
  let bonus = 0;
  forEachEffect(state, (e) => {
    if (e.kind === 'december') bonus += e.bonus;
  });
  return bonus;
}

/** Zusätzlich anrechenbare Offline-Sekunden beim Dienstschluss. */
export function offlineBonusSeconds(state: GameState): number {
  let seconds = 0;
  forEachEffect(state, (e) => {
    if (e.kind === 'offlineCap') seconds += e.seconds;
  });
  return seconds;
}

// --- Beschreibung fürs UI ----------------------------------------------------

/** Wirkung in Worten (`label`) und als Zahl (`value`), damit das UI die Zahl in VT323 setzen kann. */
export interface EffectText {
  readonly label: string;
  readonly value: string;
}

function channelNames(channels: readonly ChannelId[] | undefined, all: string): string {
  return channels ? channels.map((id) => CHANNEL_BY_ID[id].name).join(', ') : all;
}

export function describeEffect(effect: UpgradeEffect): EffectText {
  switch (effect.kind) {
    case 'channelRate':
      return {
        label: channelNames(effect.channels, 'Alle Kanäle'),
        value: formatFactor(effect.factor),
      };
    case 'clickValue':
      return { label: 'Euro je verbranntem Schein', value: formatFactor(effect.factor) };
    case 'filesRate':
      return { label: 'Vorgänge pro Sekunde', value: formatFactor(effect.factor) };
    case 'scandalGain':
      return { label: 'Skandal-Anstieg', value: formatChange(effect.factor) };
    case 'price':
      return {
        label: `Preise: ${channelNames(effect.channels, 'alle Kanäle')}`,
        value: formatChange(effect.factor),
      };
    case 'awardFiles':
      return { label: 'Vorgänge je Kauf (Vergabevermerk)', value: formatChange(effect.factor) };
    case 'december':
      // Es gibt in Rang 1 nur einen Dezember-Antrag, daher lässt sich der neue Multiplikator direkt angeben.
      return {
        label: 'Dezemberfieber',
        value: formatFactor(BALANCE.decemberMultiplier + effect.bonus),
      };
    case 'offlineCap':
      return {
        label: 'Dienstschluss angerechnet',
        value: `+${formatNumber(effect.seconds / 3600)}\u00a0h`,
      };
  }
}
