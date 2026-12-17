import { ORDER_BY_ID, ORDER_IDS } from '../content/achievements';
import { CHANNEL_BY_ID, channelsForRank } from '../content/channels';
import { CONSULTING } from '../content/consulting';
import type { OrgUnitType } from '../content/org';
import { rankDef } from '../content/ranks';
import { UPGRADE_BY_ID, UPGRADE_IDS } from '../content/upgrades';
import { hasOrder } from '../core/achievements';
import { appraisal } from '../core/career';
import {
  availableFirms,
  consultingAvailable,
  consultingLevel,
  noticeSecondsLeft,
} from '../core/consulting';
import { firmOf } from '../core/consultingState';
import { networkSomethingAffordable } from '../core/network';
import { canAttachUnit, canRestaff, orgAvailable } from '../core/org';
import { supplementaryAvailable } from '../core/politics';
import { PHASE_PILOT } from '../content/projects';
import { awaitingVendor, projectDef } from '../core/projectRates';
import { availableProjects } from '../core/projects';
import { needsApproval } from '../core/simulation';
import { approvalFiles } from '../core/economy';
import { openPostsAffordable } from '../core/staffing';
import type { GameState } from '../core/state';
import { canBuyUpgrade } from '../core/upgrades';
import { MAUT, PANZER, SCHIFF, SHIP_PHASES } from '../content/affairs';
import { shipAwaitsNachtrag } from '../core/affairs';
import { jubileeOffers } from './politicsView';

/*
 * Hinweis-Punkte (Quality of Life): Was gibt es Neues im Amt? Reines Modell ohne DOM und ohne Speicher.
 *
 * `attentionItems` leitet aus dem Spielzustand die „bemerkenswerten Dinge“ je Bereich ab, jedes mit einem stabilen
 * Schlüssel. Ein Punkt erscheint, solange ein Schlüssel noch nicht gesehen ist. Zustände, die dauerhaft gelten
 * (z. B. „Seilschaft ausgebbar“), tragen im Schlüssel, was sich ändern muss, damit sie wieder auffallen (Anzahl,
 * Rang, Jahr), statt nach dem Ansehen sofort zurückzukehren.
 *
 * Gesehen wird in drei Stufen, vom Groben zum Feinen:
 * 1. TAB: mobiler Reiter bzw. aufklappbare Kopfzeile gesehen,
 * 2. ENTRY: Einstieg (Kopfzeilen-Knopf, Seitenkarte) geöffnet,
 * 3. DETAIL: der Inhalt selbst (Reiter im Fenster, Kanal-Zeile, Formular) gesehen.
 * Eine Anzeige der Stufe n zeigt einen Punkt, solange der Schlüssel unter Stufe n gesehen ist. So verschwindet der
 * Punkt am mobilen Reiter beim Antippen, der an der Karte erst beim Öffnen des Fensters.
 *
 * Der Spielkern bleibt unberührt: Hier wird nur gelesen. Gespeichert wird je Gerät (attentionStore.ts).
 */

export type AttentionArea =
  | 'kanaele'
  | 'antraege'
  | 'projekte.laufend'
  | 'projekte.katalog'
  | 'projekte.keller'
  | 'projekte.sonder'
  | 'beratung'
  | 'organigramm'
  | 'netzwerk'
  | 'akte.beurteilungen'
  | 'akte.vermerke'
  | 'akte.orden'
  | 'lobby'
  | 'politik';

/** Bereich oder Oberbereich: „projekte“ umfasst „projekte.laufend“ usw. */
export type AttentionScope = AttentionArea | 'projekte' | 'akte';

export interface AttentionItem {
  /** Stabiler Schlüssel, z. B. „projekte:live:7“. */
  readonly key: string;
  readonly area: AttentionArea;
  /** Bezug innerhalb des Bereichs (Kanal, Antrag), für Punkte an einzelnen Zeilen. */
  readonly ref?: string;
  /** Kurzer Text für Tooltip und Screenreader. */
  readonly label: string;
}

export const SEEN_NONE = 0;
export const SEEN_TAB = 1;
export const SEEN_ENTRY = 2;
export const SEEN_DETAIL = 3;
export type SeenLevel = typeof SEEN_TAB | typeof SEEN_ENTRY | typeof SEEN_DETAIL;

/** Gehört der Bereich zu einem der Bereiche oder Oberbereiche? */
export function inScope(area: AttentionArea, scopes: readonly AttentionScope[]): boolean {
  return scopes.some((s) => area === s || area.startsWith(`${s}.`));
}

const ORG_TYPES: readonly OrgUnitType[] = ['sachgebiet', 'referat', 'arbeitsgruppe'];

/** Alle bemerkenswerten Dinge im aktuellen Spielzustand. Reine Funktion. */
export function attentionItems(state: GameState): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (area: AttentionArea, key: string, label: string, ref?: string): void => {
    items.push(ref === undefined ? { key, area, label } : { key, area, label, ref });
  };
  const open = state.yearEnd === null;

  // Kanäle: neu freigeschaltet (Rang), Genehmigung jetzt bezahlbar (einmal je Rang).
  for (const id of channelsForRank(state.rank)) {
    const def = CHANNEL_BY_ID[id];
    add('kanaele', `kanal:${id}`, `Neuer Kanal: ${def.name}`, id);
    if (open && needsApproval(state, id) && state.files >= approvalFiles(state, id)) {
      add(
        'kanaele',
        `kanal:genehmigung:${id}:${state.rank}`,
        `Genehmigung möglich: ${def.name}`,
        id,
      );
    }
  }

  // Anträge: erstmals bewilligungsfähig (einmal je Rang, Anträge gelten bis zur Beförderung).
  for (const id of UPGRADE_IDS) {
    if (canBuyUpgrade(state, id) === 'ok') {
      add(
        'antraege',
        `antrag:${id}:${state.rank}`,
        `Antrag bewilligungsfähig: ${UPGRADE_BY_ID[id].name}`,
        id,
      );
    }
  }

  // Projekte.
  for (const def of availableProjects(state)) {
    add('projekte.katalog', `projekte:katalog:${def.id}`, `Neu im Katalog: ${def.name}`, def.id);
  }
  for (const p of state.projects.active) {
    const name = projectDef(p).name;
    if (awaitingVendor(p)) {
      add('projekte.laufend', `projekte:zuschlag:${p.uid}`, `Zuschlag offen: ${name}`);
    }
    if (p.type === 'it' && p.phase === PHASE_PILOT) {
      add(
        'projekte.laufend',
        `projekte:pilot:${p.uid}:${p.changeRequests}`,
        `Pilotbetrieb, Go-Live naht: ${name}`,
      );
    }
  }
  if (state.projects.stats.inaugurated > 0) {
    add(
      'projekte.laufend',
      `projekte:eingeweiht:${state.projects.stats.inaugurated}`,
      'Bauprojekt eingeweiht',
    );
  }
  for (const l of state.projects.legacy) {
    if (l.aborted) continue;
    const name = projectDef(l).name;
    add(
      'projekte.keller',
      `projekte:live:${l.uid}`,
      l.orphaned ? `Anbieter insolvent: ${name}` : `Live gegangen: ${name}`,
    );
  }

  // Sondervorhaben (Infrastrukturabgabe, Panzer, Segelschulschiff): neu im Rang, Nachtrag offen.
  const sonder: [string, number][] = [
    ['schiff', SCHIFF.minRank],
    ['maut', MAUT.minRank],
    ['panzer', PANZER.minRank],
  ];
  for (const [id, minRank] of sonder) {
    if (state.rank >= minRank) add('projekte.sonder', `sonder:${id}`, 'Neues Sondervorhaben', id);
  }
  const ship = state.affairs.schiff;
  if (open && ship && shipAwaitsNachtrag(state)) {
    add(
      'projekte.sonder',
      `sonder:nachtrag:${ship.phase}`,
      `Nachtrag offen: ${SHIP_PHASES[ship.phase]?.name ?? ''}`,
    );
  }

  // Beratung.
  if (consultingAvailable(state)) {
    for (const f of availableFirms(state)) {
      add('beratung', `beratung:haus:${f.id}`, `Neues Beratungshaus: ${f.name}`);
    }
    for (const e of state.consulting.engagements) {
      const left = noticeSecondsLeft(e);
      if (open && !e.cancelled && left > 0 && left <= CONSULTING.noticeSeconds) {
        add(
          'beratung',
          `beratung:frist:${e.uid}:${e.generation}`,
          `Kündigungsfrist läuft ab: ${firmOf(e).name}`,
        );
      }
    }
    if (consultingLevel(state) === 2) {
      add(
        'beratung',
        `beratung:handy:${state.consulting.stats.affairs}`,
        'Diensthandy-Speicher kritisch',
      );
    }
  }

  // Organigramm: freier Platz bezahlbar (bis zur nächsten neuen OE), unbesetzte Stelle besetzbar (je Rang).
  if (orgAvailable(state) && open) {
    if (ORG_TYPES.some((t) => canAttachUnit(state, t) === 'ok')) {
      add(
        'organigramm',
        `org:frei:${state.rank}:${state.org.nextId}`,
        'Freier Platz im Organigramm',
      );
    }
    if (state.org.units.some((u) => canRestaff(state, u.id) === 'ok')) {
      add('organigramm', `org:vakant:${state.rank}`, 'Unbesetzte Stelle ausschreibbar');
    }
    // Stellenplan: freie Planstelle bezahlbar. Neu auffällig erst, wenn neue Planstellen dazukommen (neue oder
    // wiederbesetzte OE) oder eine Befristung ausläuft, nicht nach jeder Einstellung.
    if (openPostsAffordable(state)) {
      const units = state.org.units.filter((u) => u.staffed).length;
      add(
        'organigramm',
        `org:stelle:${state.rank}:${units}:${state.org.expiredContracts}`,
        'Planstelle frei und bezahlbar',
      );
    }
  }

  // Netzwerk: Knoten oder Netzwerkpflege knüpfbar (bis zu neuen Seilschaften, etwa bei der Beförderung).
  if (networkSomethingAffordable(state)) {
    add('netzwerk', `netzwerk:${state.seilschaftenEarned}`, 'Seilschaften ausgebbar');
  }

  // Personalakte.
  for (const id of ORDER_IDS) {
    if (hasOrder(state, id)) {
      add('akte.orden', `akte:orden:${id}`, `Neuer Orden: ${ORDER_BY_ID[id].name}`, id);
    }
  }
  const next = rankDef(state.rank + 1);
  const level = appraisal(state);
  if (next.playable && state.rank < next.rank && level >= 1) {
    add(
      'akte.beurteilungen',
      `akte:beurteilung:${state.rank}:${level}`,
      level === 2 ? 'Beurteilung „herausragend“' : 'Beförderung möglich',
    );
  }
  const noteCount = new Map<string, number>();
  for (const n of state.notes) {
    const base = `${n.year}-${n.month}-${n.kind}`;
    const i = (noteCount.get(base) ?? 0) + 1;
    noteCount.set(base, i);
    add('akte.vermerke', `akte:vermerk:${base}-${i}`, 'Neuer Vermerk in der Personalakte');
  }

  // Lobby: neues Angebot am Empfang.
  const offer = state.lobby.offer;
  if (offer && open) {
    add('lobby', `lobby:angebot:${offer.id}:${offer.expiresAt}`, 'Neues Angebot am Empfang');
  }

  // Hausleitung: neue Hausleitung nach der Wahl, Nachtragshaushalt, Jubiläumsbeschaffungen.
  const election = state.politics.lastElection;
  if (election) {
    add('politik', `politik:wahl:${election.year}`, 'Neue Hausleitung gewählt');
  }
  if (supplementaryAvailable(state)) {
    add('politik', `politik:nachtrag:${state.year}`, 'Nachtragshaushalt abrufbar');
  }
  if (jubileeOffers(state).some((o) => o.status === 'ok')) {
    add('politik', `politik:jubilaeum:${state.year}`, 'Jubiläumsbeschaffung möglich');
  }

  return items;
}

// --- Gesehen ---------------------------------------------------------------------------

export interface AttentionSettings {
  /** Hinweis-Punkte zeigen? */
  readonly enabled: boolean;
  /** Spiel, zu dem `seen` gehört (Namens-Seed). null = noch keins. Ein anderes Spiel beginnt ohne Punkte. */
  readonly game: number | null;
  /** Gesehene Schlüssel mit Stufe (1 bis 3), älteste zuerst. */
  readonly seen: Readonly<Record<string, number>>;
}

export const DEFAULT_ATTENTION_SETTINGS: AttentionSettings = {
  enabled: true,
  game: null,
  seen: {},
};

/** Höchstens so viele Schlüssel bleiben gespeichert (die ältesten fallen heraus). */
export const MAX_SEEN = 600;

/** Kennung des laufenden Spiels: der Namens-Seed (bleibt beim Speichern, ändert sich bei „Behörde auflösen“). */
export function attentionGameId(state: GameState): number {
  return state.names.seed;
}

/** Prüft gelesene Werte. Kaputtes fällt auf die Standardwerte zurück, Unbekanntes fällt weg. */
export function parseAttentionSettings(raw: string | null): AttentionSettings {
  if (!raw) return DEFAULT_ATTENTION_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_ATTENTION_SETTINGS;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return DEFAULT_ATTENTION_SETTINGS;
  }
  const d = data as Record<string, unknown>;
  const seen: Record<string, number> = {};
  if (typeof d.seen === 'object' && d.seen !== null && !Array.isArray(d.seen)) {
    for (const [key, value] of Object.entries(d.seen as Record<string, unknown>)) {
      if (
        key.length > 0 &&
        key.length <= 120 &&
        typeof value === 'number' &&
        Number.isFinite(value)
      ) {
        const level = Math.min(Math.max(Math.floor(value), SEEN_NONE), SEEN_DETAIL);
        if (level > SEEN_NONE) seen[key] = level;
      }
    }
  }
  return {
    enabled: typeof d.enabled === 'boolean' ? d.enabled : DEFAULT_ATTENTION_SETTINGS.enabled,
    game: typeof d.game === 'number' && Number.isFinite(d.game) ? d.game : null,
    seen: prune(seen),
  };
}

function prune(seen: Record<string, number>): Record<string, number> {
  const keys = Object.keys(seen);
  if (keys.length <= MAX_SEEN) return seen;
  return Object.fromEntries(keys.slice(-MAX_SEEN).map((k) => [k, seen[k] as number]));
}

function seenLevel(settings: AttentionSettings, key: string): number {
  return settings.seen[key] ?? SEEN_NONE;
}

/** Ist der Punkt auf Stufe `level` zu zeigen (Schlüssel darunter gesehen)? */
export function isUnseen(
  settings: AttentionSettings,
  item: AttentionItem,
  level: SeenLevel,
): boolean {
  return seenLevel(settings, item.key) < level;
}

/** Noch nicht gesehene Dinge für eine Anzeige der Stufe `level`. Leer, wenn ausgeschaltet oder anderes Spiel. */
export function unseenItems(
  settings: AttentionSettings,
  gameId: number,
  items: readonly AttentionItem[],
  match: (item: AttentionItem) => boolean,
  level: SeenLevel,
): AttentionItem[] {
  if (!settings.enabled || settings.game !== gameId) return [];
  return items.filter((i) => match(i) && isUnseen(settings, i, level));
}

/**
 * Markiert passende Dinge bis Stufe `level` als gesehen. Liefert dasselbe Objekt, wenn sich nichts ändert
 * (dann muss nichts gespeichert werden).
 */
export function markSeen(
  settings: AttentionSettings,
  items: readonly AttentionItem[],
  match: (item: AttentionItem) => boolean,
  level: SeenLevel,
): AttentionSettings {
  let seen: Record<string, number> | null = null;
  for (const item of items) {
    if (!match(item) || seenLevel(settings, item.key) >= level) continue;
    seen ??= { ...settings.seen };
    // Neu einsortieren, damit beim Kürzen die zuletzt gesehenen bleiben.
    delete seen[item.key];
    seen[item.key] = level;
  }
  return seen ? { ...settings, seen: prune(seen) } : settings;
}

/**
 * Gleicht mit dem laufenden Spiel ab: Beim ersten Start und nach einem Spielwechsel gilt alles Vorhandene als
 * gesehen (keine Punkte-Flut für Bestehendes). Liefert dasselbe Objekt, wenn das Spiel schon bekannt ist.
 */
export function syncAttentionGame(
  settings: AttentionSettings,
  gameId: number,
  items: readonly AttentionItem[],
): AttentionSettings {
  if (settings.game === gameId) return settings;
  return {
    ...settings,
    game: gameId,
    seen: prune(Object.fromEntries(items.map((i) => [i.key, SEEN_DETAIL]))),
  };
}

/** Passt auf alle Dinge in den Bereichen, optional nur mit Bezug `ref`. */
export function scopeMatcher(
  scopes: readonly AttentionScope[],
  ref?: string,
): (item: AttentionItem) => boolean {
  return (item) => inScope(item.area, scopes) && (ref === undefined || item.ref === ref);
}
