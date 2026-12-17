/**
 * Flurfunk (GDD 14, „Sprechblasen fürs Personal“), reine Logik ohne Phaser: Wer spricht worüber, wann und was.
 *
 *  - `chatterSituation`: die Lage im Haus (Dezember, leere Kasse, Presse, Skandal, Wahljahr …),
 *  - `chatterSnapshot` und `detectChatterEvents`: Spieleraktionen aus dem Vergleich zweier Zustände erkennen
 *    (Kauf, Organigramm, Projekte, Beratung, Lobby, Haushaltssperre …), ohne den Spielkern anzufassen,
 *  - `ChatterDirector`: Taktung (wenige Blasen, Reaktionen mit Sperrfrist), Sprecherwahl und Spruchwahl ohne direkte
 *    Wiederholung. Eigener Zufallsstrom aus dem Namens-Seed, der Spiel-RNG bleibt unberührt.
 *
 * Gezeichnet wird in speechBubbles.ts; die Sprüche stehen in src/content/chatter.ts.
 */
import { CHANNEL_IDS, type ChannelId } from '../content/channels';
import {
  CHATTER_MOODS,
  CHATTER_PURCHASES,
  CHATTER_REACTIONS,
  CHATTER_TOPICS,
  TOPIC_SAYINGS,
  type ChatterMood,
  type ChatterReaction,
  type ChatterTopic,
} from '../content/chatter';
import { SAYINGS } from '../content/names';
import { isRareFirm } from '../core/consulting';
import { isDecember } from '../core/calendar';
import { isRushActive, scandalLevel } from '../core/economy';
import { isElectionYear, isFrozen } from '../core/politicsEffects';
import type { GameState } from '../core/state';
import type { FigureRole } from './figures';
import { kometMember, kometSaying, TAG_LINE, wrapText } from './nameTexts';
import { toPixelSafe } from './pixelFont';

// --- Takt -----------------------------------------------------------------------------

/** Höchstens so viele Blasen gleichzeitig. */
export const MAX_BUBBLES = 2;
/** Höchstens so viele Zeilen je Blase. */
export const BUBBLE_LINES = 2;
/** Abstand zwischen zwei beiläufigen Sprüchen (ms), im Dezember und im Rausch kürzer. */
const IDLE_MS: readonly [number, number] = [6000, 12000];
const HECTIC_FACTOR = 0.6;
/** Erster Spruch nach dem Start. */
const FIRST_IDLE_MS: readonly [number, number] = [2500, 5000];
/** Mindestabstand zwischen zwei Reaktionen (ms). */
const REACTION_GAP_MS = 1200;
/** Eine Reaktion, die so lange nicht gezeigt werden konnte, verfällt (ms). */
const REACTION_TTL_MS = 6000;
/** Höchstens so viele Reaktionen warten. */
const MAX_PENDING = 3;
/** Sperrfrist je Anlass (ms): Wer zehnmal hintereinander kauft, hört nicht zehnmal denselben Kommentar. */
const COOLDOWN_MS = { purchase: 15_000, other: 8_000 } as const;
/** So lange tuschelt das Haus nach einer Beförderung (ms). */
const PROMOTION_GOSSIP_MS = 90_000;
/** Zuletzt gesagte Sprüche, die nicht gleich wiederkommen. */
const RECENT = 10;

/** Wie lange eine Blase stehen bleibt (ms): 2 bis 3 s, längere Sprüche etwas länger. */
export function bubbleDuration(text: string): number {
  return Math.min(3000, Math.max(2000, 1600 + text.length * 35));
}

/** Text der Blase: auf höchstens zwei Zeilen umbrochen und in der Pixelschrift setzbar. */
export function bubbleText(line: string): string {
  return toPixelSafe(wrapText(line, TAG_LINE).join('\n'));
}

/** Passt der Spruch in eine Blase (höchstens zwei Zeilen zu je 28 Zeichen)? */
export function fitsBubble(line: string): boolean {
  const lines = wrapText(line, TAG_LINE);
  return (
    lines.length >= 1 && lines.length <= BUBBLE_LINES && lines.every((l) => l.length <= TAG_LINE)
  );
}

// --- Sprecher --------------------------------------------------------------------------

/** Rollen der Sprecher: Figuren (figures.ts), Schreibtische und die Berater:innen im Glaskasten. */
export type SpeakerRole = FigureRole | 'desk' | 'chef' | 'berater';

export interface ChatterSpeaker {
  /** Stabiler Schlüssel (Objekt- bzw. Figuren-Id). */
  readonly id: string;
  readonly role: SpeakerRole;
  /** Raumart (`buero`, `sachgebiet`, `reisestelle` …). */
  readonly roomKind: string;
  /** Kanal des Platzes (für Effizienz-Unfälle), sonst null. */
  readonly channel: ChannelId | null;
  /** Kachelposition (Mitte der Grundfläche), für „in der Nähe des gekauften Objekts“. */
  readonly x: number;
  readonly y: number;
}

/** Worüber eine Figur von sich aus redet. */
export function speakerTopic(role: SpeakerRole, roomKind: string): ChatterTopic {
  switch (role) {
    case 'berater':
      return 'beratung';
    case 'chef':
      return 'leitung';
    case 'desk':
      if (roomKind === 'sachgebiet') return 'sachgebiet';
      if (roomKind === 'vorzimmer') return 'vorzimmer';
      return 'sachbearbeitung';
    case 'clerk':
      return roomKind === 'antragsportal' ? 'antragsportal' : 'reisestelle';
    case 'referent':
      return 'fortbildung';
    case 'speaker':
      return roomKind === 'foyer' ? 'jahresempfang' : 'fachtagung';
    case 'moderatorin':
      return roomKind === 'strategieraum' ? 'leitbild' : 'moderation';
    case 'presenter':
      return 'imagefilm';
    case 'camera':
      return 'kamera';
    case 'coffee':
      return roomKind === 'agraum' ? 'arbeitsgruppe' : 'teekueche';
  }
}

/** Stammpersonal: schnappt Flurthemen auf (Ofen, IT, Berater) und kommentiert Spieleraktionen. */
export function isStaff(role: SpeakerRole): boolean {
  return role !== 'berater';
}

/** Sitzt am Chefschreibtisch die Spielfigur selbst? (Die redet nicht in Blasen.) */
export function isPlayerDesk(roomKind: string, rank: number): boolean {
  return (
    roomKind === 'vizepraesidium' ||
    (roomKind === 'abteilungsleitung' && rank < 4) ||
    (roomKind === 'dienstzimmer' && rank < 3)
  );
}

/** Sprecher an einem Schreibtisch; null, wenn dort niemand (oder die Spielfigur) sitzt. */
export function deskSpeaker(
  obj: {
    readonly id: string;
    readonly kind: string;
    readonly channel: ChannelId | null;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly d: number;
  },
  roomKind: string,
  rank: number,
): ChatterSpeaker | null {
  if (obj.kind !== 'desk' && obj.kind !== 'chefdesk') return null;
  if (obj.kind === 'chefdesk' && isPlayerDesk(roomKind, rank)) return null;
  return {
    id: obj.id,
    role: obj.kind === 'chefdesk' ? 'chef' : 'desk',
    roomKind,
    channel: obj.channel,
    x: obj.x + obj.w / 2,
    y: obj.y + obj.d / 2,
  };
}

// --- Lage ---------------------------------------------------------------------------------

export interface ChatterSituation {
  readonly december: boolean;
  /** Mittelabfluss-Rausch. */
  readonly rush: boolean;
  /** Kasse leer. */
  readonly broke: boolean;
  /** Presse vor der Tür (Skandalstufe ab 1). */
  readonly press: boolean;
  /** Hoher Skandal (Hauptstadtpresse). */
  readonly scandal: boolean;
  readonly inquiry: boolean;
  readonly election: boolean;
  readonly frozen: boolean;
  readonly accident: ChannelId | null;
  /** Flurthemen: Öfen im Haus, IT (Lizenzen oder IT-Projekte), Berater im Glaskasten. */
  readonly stoves: boolean;
  readonly it: boolean;
  readonly consultants: boolean;
  /** Jahresabschluss offen: Das Haus hält die Luft an. */
  readonly paused: boolean;
  /** Advent nach dem echten Datum (rein kosmetisch, src/ui/xmas.ts). */
  readonly xmas: boolean;
}

/** Lage aus dem Spielstand; `xmas` kommt vom echten Datum (nicht aus dem Spielkern). */
export function chatterSituation(state: GameState, xmas = false): ChatterSituation {
  const level = scandalLevel(state);
  return {
    december: isDecember(state.elapsedInYear),
    rush: isRushActive(state),
    broke: state.cash <= 0,
    press: level >= 1,
    scandal: level >= 2,
    inquiry: state.inquiry !== null || state.consulting.inquiry,
    election: isElectionYear(state.year),
    frozen: isFrozen(state),
    accident: state.accident?.target ?? null,
    stoves: (state.owned.kanonenofen ?? 0) > 0,
    it: (state.owned.lizenzen ?? 0) > 0 || state.projects.active.some((p) => p.type === 'it'),
    consultants: state.consulting.engagements.length > 0,
    paused: state.yearEnd !== null,
    xmas,
  };
}

/** Hektik: kürzere Abstände, zwei beiläufige Blasen gleichzeitig. */
function hectic(s: ChatterSituation): boolean {
  return s.december || s.rush;
}

/** Lagen, die bei diesem Sprecher gerade mitreden, mit Gewicht (Summe ≈ Wahrscheinlichkeit). */
export function activeMoods(
  speaker: ChatterSpeaker,
  s: ChatterSituation,
  promoted: boolean,
): [ChatterMood, number][] {
  if (!isStaff(speaker.role)) return s.press ? [['presse', 0.4]] : [];
  if (s.accident !== null && speaker.channel === s.accident) return [['unfall', 0.9]];
  const out: [ChatterMood, number][] = [];
  if (s.inquiry) out.push(['ausschuss', 0.35]);
  if (s.press) out.push(['presse', 0.35]);
  if (s.scandal) out.push(['skandal', 0.3]);
  if (s.broke) out.push(['pleite', 0.55]);
  if (s.frozen) out.push(['sperre', 0.4]);
  if (promoted) out.push(['befoerdert', 0.5]);
  if (s.december && !s.broke) out.push(['dezember', 0.4]);
  if (s.rush && !s.broke) out.push(['rausch', 0.2]);
  if (s.election) out.push(['wahljahr', 0.2]);
  if (s.xmas) out.push(['weihnachten', 0.3]);
  return out;
}

// --- Spieleraktionen -----------------------------------------------------------------------

/** Was vom Spielstand für den Vergleich gebraucht wird (klein, ohne Verweise auf den Zustand). */
export interface ChatterSnapshot {
  readonly year: number;
  readonly rank: number;
  readonly owned: Readonly<Record<ChannelId, number>>;
  readonly approved: number;
  readonly upgrades: number;
  readonly units: ReadonlyMap<
    number,
    {
      readonly type: string;
      readonly code: string;
      readonly staffed: boolean;
      readonly resp: string;
    }
  >;
  readonly projects: ReadonlyMap<
    number,
    { readonly type: 'it' | 'bau'; readonly changes: number; readonly delays: number }
  >;
  readonly goLives: number;
  readonly aborted: number;
  readonly engagements: ReadonlyMap<
    number,
    { readonly generation: number; readonly cancelled: boolean; readonly komet: boolean }
  >;
  readonly affairs: number;
  readonly lobbyAccepted: number;
  readonly lobbyDeclined: number;
  readonly frozen: boolean;
  readonly specialFunds: number;
  readonly report: number;
  readonly workingGroup: number;
  readonly network: number;
  readonly election: number;
  readonly xmasParties: number;
  /** Affären (src/core/affairs.ts). */
  readonly maut: string;
  readonly mautSigned: boolean;
  readonly masksBought: number;
  readonly maskAffairs: number;
  readonly dividendsPaid: number;
  readonly dividendsChecked: number;
  readonly investigations: number;
  readonly panzer: boolean;
  readonly panzerRounds: number;
  readonly schiffPhase: number;
  readonly schiffDone: boolean;
}

export function chatterSnapshot(state: GameState): ChatterSnapshot {
  const owned = {} as Record<ChannelId, number>;
  let approved = 0;
  for (const id of CHANNEL_IDS) {
    owned[id] = state.owned[id] ?? 0;
    if (state.approved[id]) approved++;
  }
  return {
    year: state.year,
    rank: state.rank,
    owned,
    approved,
    upgrades: Object.values(state.upgrades).filter(Boolean).length,
    units: new Map(
      state.org.units.map((u) => [
        u.id,
        { type: u.type, code: u.code, staffed: u.staffed, resp: u.responsibility ?? '' },
      ]),
    ),
    projects: new Map(
      state.projects.active.map((p) => [
        p.uid,
        p.type === 'it'
          ? { type: 'it' as const, changes: p.changeRequests, delays: 0 }
          : { type: 'bau' as const, changes: 0, delays: p.delays },
      ]),
    ),
    goLives: state.projects.stats.goLives,
    aborted: state.projects.stats.aborted,
    engagements: new Map(
      state.consulting.engagements.map((e) => [
        e.uid,
        { generation: e.generation, cancelled: e.cancelled, komet: isRareFirm(e.firm) },
      ]),
    ),
    affairs: state.consulting.stats.affairs,
    lobbyAccepted: state.lobby.accepted,
    lobbyDeclined: state.lobby.declined,
    frozen: isFrozen(state),
    specialFunds: state.usesThisYear.specialFunds,
    report: state.usesThisYear.report,
    workingGroup: state.usesThisYear.workingGroup,
    network: Object.values(state.network).filter(Boolean).length,
    election: state.politics.lastElection?.year ?? 0,
    xmasParties: state.xmasParty.held,
    maut: state.affairs.maut?.status ?? '',
    mautSigned: state.affairs.maut?.signed ?? false,
    masksBought: state.affairs.masks.bought,
    maskAffairs: state.affairs.masks.affairs,
    dividendsPaid: state.affairs.dividends.paid,
    dividendsChecked: state.affairs.dividends.checked,
    investigations: state.affairs.dividends.investigations,
    panzer: state.affairs.panzer !== null,
    panzerRounds: state.affairs.panzer?.rounds ?? 0,
    schiffPhase: state.affairs.schiff?.phase ?? -1,
    schiffDone: state.affairs.schiff?.done ?? false,
  };
}

/** Wo die Reaktion passiert: Die Blase erscheint über einer Figur in der Nähe. */
export type ChatterAnchor =
  | { readonly kind: 'channel'; readonly channel: ChannelId }
  | { readonly kind: 'unit'; readonly code: string }
  | { readonly kind: 'project'; readonly uid: number }
  | { readonly kind: 'consulting' }
  | { readonly kind: 'office' }
  | { readonly kind: 'any' };

export interface ChatterEvent {
  readonly reaction: ChatterReaction;
  /** Beim Kauf: welcher Kanal (eigene Sprüche je Kanal). */
  readonly channel?: ChannelId;
  readonly anchor: ChatterAnchor;
  /** Schlüssel der Sperrfrist (gleicher Anlass am gleichen Ort). */
  readonly key: string;
  /** Wichtigere Anlässe verdrängen Käufe aus der Warteschlange. */
  readonly priority: number;
}

const ANY: ChatterAnchor = { kind: 'any' };

function event(
  reaction: ChatterReaction,
  anchor: ChatterAnchor,
  priority = 2,
  key: string = reaction,
  channel?: ChannelId,
): ChatterEvent {
  return channel
    ? { reaction, anchor, key, priority, channel }
    : { reaction, anchor, key, priority };
}

/**
 * Spieleraktionen (und ein paar Folgen davon) zwischen zwei Ständen. Rückgänge (Jahreswechsel, Beförderung)
 * lösen nichts aus. Höchstens eine Reaktion je Anlass und Vergleich.
 */
export function detectChatterEvents(prev: ChatterSnapshot, next: ChatterSnapshot): ChatterEvent[] {
  const out: ChatterEvent[] = [];
  const promoted = next.rank > prev.rank;
  if (promoted) out.push(event('befoerderung', { kind: 'office' }, 3));

  // Kanäle: neue Einheiten (bei einer Beförderung baut sich das Haus um, das ist kein Kauf).
  if (!promoted) {
    for (const id of CHANNEL_IDS) {
      const before = prev.owned[id];
      if (next.owned[id] <= before) continue;
      const anchor: ChatterAnchor = { kind: 'channel', channel: id };
      out.push(
        before === 0
          ? event('kanalNeu', anchor, 2, `kauf:${id}`, id)
          : event('kauf', anchor, 1, `kauf:${id}`, id),
      );
    }
  }
  if (next.approved > prev.approved) out.push(event('genehmigung', ANY, 1));
  if (next.upgrades > prev.upgrades) out.push(event('antrag', { kind: 'office' }, 1));

  // Organigramm
  for (const [id, u] of next.units) {
    const old = prev.units.get(id);
    const anchor: ChatterAnchor = { kind: 'unit', code: u.code };
    if (!old) {
      const reaction =
        u.type === 'referat'
          ? 'referat'
          : u.type === 'arbeitsgruppe'
            ? 'arbeitsgruppe'
            : 'sachgebiet';
      if (!promoted) out.push(event(reaction, anchor, 2, `oe:${id}`));
    } else if (!old.staffed && u.staffed) {
      out.push(event('wiederbesetzung', anchor, 2, `oe:${id}`));
    } else if (old.resp !== u.resp && u.resp !== '') {
      out.push(event('zustaendigkeit', anchor, 2, `oe:${id}`));
    }
  }

  // Projekte
  for (const [uid, p] of next.projects) {
    const old = prev.projects.get(uid);
    const anchor: ChatterAnchor = { kind: 'project', uid };
    if (!old) out.push(event(p.type === 'it' ? 'itProjekt' : 'bauProjekt', anchor, 2));
    else if (p.changes > old.changes) out.push(event('changeRequest', anchor, 2));
    else if (p.delays > old.delays) out.push(event('bauVerzug', anchor, 1));
  }
  if (next.goLives > prev.goLives) out.push(event('goLive', ANY, 2));
  if (next.aborted > prev.aborted) out.push(event('projektAbbruch', ANY, 2));

  // Beratung
  const consulting: ChatterAnchor = { kind: 'consulting' };
  for (const [uid, e] of next.engagements) {
    const old = prev.engagements.get(uid);
    if (!old) out.push(event(e.komet ? 'komet' : 'berater', consulting, 2));
    else if (e.generation > old.generation) {
      out.push(
        e.generation === 3
          ? event('verlaengerung3', consulting, 3)
          : event('verlaengerung', consulting, 2),
      );
    } else if (e.cancelled && !old.cancelled) out.push(event('kuendigung', consulting, 2));
  }
  if (next.affairs > prev.affairs) out.push(event('beraterAffaere', ANY, 3));

  // Lobby, Haushalt, Gegenmaßnahmen, Netzwerk, Wahl
  if (next.lobbyAccepted > prev.lobbyAccepted)
    out.push(event('lobbyAngenommen', { kind: 'office' }, 3));
  if (next.lobbyDeclined > prev.lobbyDeclined)
    out.push(event('lobbyAbgelehnt', { kind: 'office' }, 2));
  if (next.frozen && !prev.frozen) out.push(event('haushaltssperre', ANY, 3));
  if (next.specialFunds > prev.specialFunds) out.push(event('sondermittel', ANY, 2));
  if (next.report > prev.report) out.push(event('gutachten', ANY, 2));
  if (next.workingGroup > prev.workingGroup) out.push(event('arbeitskreis', ANY, 2));
  if (next.network > prev.network) out.push(event('netzwerk', { kind: 'office' }, 1));
  if (next.election > prev.election) out.push(event('wahl', ANY, 3));
  if (next.xmasParties > prev.xmasParties) out.push(event('weihnachtsfeier', ANY, 3));

  // Affären und Sondervorhaben
  if (next.maut !== '' && prev.maut === '') out.push(event('maut', { kind: 'office' }, 2));
  if (next.mautSigned && !prev.mautSigned) out.push(event('mautVertrag', { kind: 'office' }, 2));
  if (next.maut === 'gekippt' && prev.maut === 'klage') out.push(event('mautGekippt', ANY, 3));
  if (next.masksBought > prev.masksBought) out.push(event('masken', ANY, 2));
  if (next.maskAffairs > prev.maskAffairs) out.push(event('maskenAffaere', ANY, 3));
  if (next.dividendsPaid > prev.dividendsPaid) out.push(event('dividende', ANY, 2));
  if (next.dividendsChecked > prev.dividendsChecked) out.push(event('dividendePruefung', ANY, 1));
  if (next.investigations > prev.investigations) out.push(event('ermittlung', ANY, 3));
  if (next.panzer && !prev.panzer) out.push(event('panzer', ANY, 2));
  else if (next.panzerRounds > prev.panzerRounds) out.push(event('panzerRunde', ANY, 1));
  if (next.schiffDone && !prev.schiffDone) out.push(event('schiffIndienst', ANY, 3));
  else if (next.schiffPhase >= 0 && prev.schiffPhase < 0) out.push(event('schiff', ANY, 2));
  else if (next.schiffPhase > prev.schiffPhase) out.push(event('schiffNachtrag', ANY, 1));
  return out;
}

// --- Regie --------------------------------------------------------------------------------

export type ChatterRequest =
  { readonly kind: 'idle' } | { readonly kind: 'reaction'; readonly event: ChatterEvent };

/** Wie viele Blasen gerade stehen (beiläufig und insgesamt). */
export interface BubbleCount {
  readonly idle: number;
  readonly total: number;
}

interface Pending {
  readonly event: ChatterEvent;
  readonly at: number;
}

/** Sprüche eines Themas: eigene plus die passenden Namensschild-Sprüche (nur, was in eine Blase passt). */
export function topicLines(topic: ChatterTopic): readonly string[] {
  const role = TOPIC_SAYINGS[topic];
  const extra = role ? SAYINGS[role].filter(fitsBubble) : [];
  return [...CHATTER_TOPICS[topic], ...extra.filter((l) => !CHATTER_TOPICS[topic].includes(l))];
}

/** Sprüche zu einer Reaktion (beim Kauf die des Kanals, beim ersten Kauf dazu die allgemeinen). */
export function reactionLines(e: Pick<ChatterEvent, 'reaction' | 'channel'>): readonly string[] {
  if (e.channel && (e.reaction === 'kauf' || e.reaction === 'kanalNeu')) {
    const own = CHATTER_PURCHASES[e.channel];
    return e.reaction === 'kanalNeu' ? [...CHATTER_REACTIONS.kanalNeu, ...own] : own;
  }
  return CHATTER_REACTIONS[e.reaction];
}

/**
 * Taktgeber und Spruchwahl. Zeit läuft über `next(delta)`; Zufall aus einem eigenen Strom (mulberry32).
 */
export class ChatterDirector {
  private rng: number;
  private clock = 0;
  private idleIn: number;
  private lastReaction = Number.NEGATIVE_INFINITY;
  private promotedUntil = Number.NEGATIVE_INFINITY;
  private pending: Pending[] = [];
  private readonly cooldowns = new Map<string, number>();
  private recent: string[] = [];
  /** Zuletzt gesagter Spruch je Pool (keine direkte Wiederholung, auch wenn alle anderen kürzlich dran waren). */
  private readonly lastOf = new Map<string, string>();

  constructor(seed: number) {
    this.rng = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) | 0;
    this.idleIn = this.between(FIRST_IDLE_MS);
  }

  /** Zufallszahl in [0, 1) aus dem eigenen Strom. */
  random(): number {
    this.rng = (this.rng + 0x6d2b79f5) | 0;
    let t = this.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private between([min, max]: readonly [number, number]): number {
    return min + this.random() * (max - min);
  }

  /** Tuschelt das Haus gerade über eine Beförderung? */
  get promoted(): boolean {
    return this.clock < this.promotedUntil;
  }

  /** Wartende Reaktionen (für Tests und die Anzeige). */
  get pendingCount(): number {
    return this.pending.length;
  }

  /** Erkannte Anlässe vormerken; was noch in der Sperrfrist liegt, fällt weg. */
  push(events: readonly ChatterEvent[]): void {
    for (const e of events) {
      if (e.reaction === 'befoerderung') this.promotedUntil = this.clock + PROMOTION_GOSSIP_MS;
      const until = this.cooldowns.get(e.key) ?? Number.NEGATIVE_INFINITY;
      if (this.clock < until) continue;
      this.cooldowns.set(
        e.key,
        this.clock + (e.priority <= 1 ? COOLDOWN_MS.purchase : COOLDOWN_MS.other),
      );
      this.pending = this.pending.filter((p) => p.event.key !== e.key);
      this.pending.push({ event: e, at: this.clock });
    }
    if (this.pending.length > MAX_PENDING) {
      // Wichtigstes und Neuestes behalten.
      this.pending = [...this.pending]
        .sort((a, b) => b.event.priority - a.event.priority || b.at - a.at)
        .slice(0, MAX_PENDING);
    }
  }

  /** Alles Wartende verwerfen (Flurfunk aus, neues Spiel). */
  clear(): void {
    this.pending = [];
  }

  /**
   * Taktschritt: Liefert, was jetzt gezeigt werden soll (eine Reaktion oder ein beiläufiger Spruch), oder null.
   * Reaktionen dürfen eine beiläufige Blase verdrängen; beiläufige Sprüche warten, bis Platz ist.
   */
  next(delta: number, s: ChatterSituation, shown: BubbleCount): ChatterRequest | null {
    this.clock += delta;
    this.pending = this.pending.filter((p) => this.clock - p.at <= REACTION_TTL_MS);
    if (this.pending.length > 0 && this.clock - this.lastReaction >= REACTION_GAP_MS) {
      let best = 0;
      this.pending.forEach((p, i) => {
        const b = this.pending[best]!;
        if (p.event.priority > b.event.priority) best = i;
      });
      const [p] = this.pending.splice(best, 1);
      this.lastReaction = this.clock;
      return { kind: 'reaction', event: p!.event };
    }
    if (s.paused) return null;
    this.idleIn -= delta;
    if (this.idleIn > 0) return null;
    const maxIdle = hectic(s) ? MAX_BUBBLES : 1;
    if (shown.total >= MAX_BUBBLES || shown.idle >= maxIdle) {
      this.idleIn = 500;
      return null;
    }
    this.idleIn = this.between(IDLE_MS) * (hectic(s) ? HECTIC_FACTOR : 1);
    return { kind: 'idle' };
  }

  /** Sprecher in zufälliger Reihenfolge (beiläufige Sprüche). */
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }

  /** Sprecher nach Nähe zum Ort (nächste zuerst); ohne Ort zufällig. Nur Stammpersonal kommentiert. */
  rankSpeakers<T extends { readonly info: ChatterSpeaker }>(
    list: readonly T[],
    near: { readonly x: number; readonly y: number } | null,
  ): T[] {
    const staff = list.filter((s) => isStaff(s.info.role));
    if (!near) return this.shuffle(staff);
    const dist = (s: T): number => (s.info.x - near.x) ** 2 + (s.info.y - near.y) ** 2;
    return this.shuffle(staff).sort((a, b) => dist(a) - dist(b));
  }

  /** Beiläufiger Spruch für einen Sprecher: Lage oder Thema. */
  idleLine(speaker: ChatterSpeaker, s: ChatterSituation): string {
    // Komet (Easter Egg): eigene, freundliche Sprüche, der Erkennungsspruch etwa jedes zweite Mal.
    const member = kometMember(speaker.id);
    if (member) {
      if (this.random() < 0.5) return member.signature;
      const lines = member.sayings.filter(fitsBubble);
      return this.pick(`komet:${member.id}`, lines.length > 0 ? lines : [kometSaying(member, 0)]);
    }
    const moods = activeMoods(speaker, s, this.promoted);
    const weight = moods.reduce((sum, [, w]) => sum + w, 0);
    if (moods.length > 0 && this.random() < Math.min(0.8, weight)) {
      let r = this.random() * weight;
      for (const [mood, w] of moods) {
        r -= w;
        if (r <= 0) return this.pick(`mood:${mood}`, CHATTER_MOODS[mood]);
      }
      const [mood] = moods[moods.length - 1]!;
      return this.pick(`mood:${mood}`, CHATTER_MOODS[mood]);
    }
    const topic = this.topicFor(speaker, s);
    return this.pick(`topic:${topic}`, topicLines(topic));
  }

  private topicFor(speaker: ChatterSpeaker, s: ChatterSituation): ChatterTopic {
    const own = speakerTopic(speaker.role, speaker.roomKind);
    if (!isStaff(speaker.role)) return own;
    const options: [ChatterTopic, number][] = [
      [own, 4],
      ['flur', 1],
    ];
    if (s.stoves) options.push(['ofen', 1]);
    if (s.it) options.push(['it', 1]);
    if (s.consultants) options.push(['berater', 1]);
    const total = options.reduce((sum, [, w]) => sum + w, 0);
    let r = this.random() * total;
    for (const [topic, w] of options) {
      r -= w;
      if (r <= 0) return topic;
    }
    return own;
  }

  /** Spruch zu einer Reaktion. */
  reactionLine(e: Pick<ChatterEvent, 'reaction' | 'channel'>): string {
    const key = e.channel ? `${e.reaction}:${e.channel}` : e.reaction;
    return this.pick(`reaction:${key}`, reactionLines(e));
  }

  /** Zufälliger Spruch aus dem Pool, nicht unter den zuletzt gesagten und nie direkt derselbe wie zuletzt. */
  private pick(poolKey: string, pool: readonly string[]): string {
    const last = this.lastOf.get(poolKey);
    let options = pool.filter((l) => !this.recent.includes(l));
    if (options.length === 0) options = pool.filter((l) => l !== last);
    if (options.length === 0) options = [...pool];
    const line = options[Math.floor(this.random() * options.length)] ?? '';
    this.lastOf.set(poolKey, line);
    this.recent = [line, ...this.recent.filter((l) => l !== line)].slice(0, RECENT);
    return line;
  }
}
