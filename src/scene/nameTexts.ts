/**
 * Texte für Namensschilder und Türschild-Langnamen in der Szene (GDD 14, „Lustige Namen“ und „Lustigere
 * Abteilungsnamen“). Rein funktional (ohne Phaser), damit testbar; gezeichnet wird in nameplates.ts.
 */
import { KOMET_TEAM, kometName, type KometMember } from '../content/consulting';
import { QUOTES } from '../content/headlines';
import {
  ENSEMBLE,
  ENSEMBLE_FIGURES,
  ensembleShort,
  FIGURE_FORMS,
  FIGURE_FUNCTIONS,
  SAYINGS,
  type NamedRole,
} from '../content/names';
import { BOILER_TITLES, OFFICE_TITLES, ROOM_TITLES } from '../content/org';
import {
  ensemblePerson,
  formalName,
  fullName,
  nameHash,
  personAt,
  playerFormalName,
  playerRankTitle,
  unitLongName,
} from '../core/names';
import type { GameState } from '../core/state';
import type { FigureRole } from './figures';
import type { ObjectKind } from './layout';
import { toPixelSafe } from './pixelFont';

/** Höchstens so viele Zeichen je Zeile auf Schildern (danach wird umbrochen). */
export const TAG_LINE = 28;

/** Was die Szene über Spielfigur und OEs wissen muss. */
export interface NameContext {
  readonly seed: number;
  readonly rank: number;
  /** „Frau Stempelmann“ */
  readonly player: string;
  /** „Referatsleiterin“ */
  readonly playerTitle: string;
  /** OEs nach Kürzel. */
  readonly units: ReadonlyMap<
    string,
    { readonly longName: string; readonly lead: string; readonly staffed: boolean }
  >;
}

export function nameContext(state: GameState): NameContext {
  return {
    seed: state.names.seed,
    rank: state.rank,
    player: playerFormalName(state),
    playerTitle: playerRankTitle(state),
    units: new Map(
      state.org.units.map((u) => [
        u.code,
        { longName: unitLongName(state, u), lead: u.lead, staffed: u.staffed },
      ]),
    ),
  };
}

/** Stabiler Schlüssel für den Vergleich, ob sich Schilder geändert haben. */
export function nameContextKey(ctx: NameContext): string {
  const units = [...ctx.units].map(([code, u]) => `${code}=${u.longName}/${u.lead}/${u.staffed}`);
  return [ctx.rank, ctx.player, ctx.playerTitle, ...units].join('|');
}

/** Bricht an Leerzeichen um, sodass keine Zeile länger als `max` Zeichen wird (lange Wörter bleiben ganz). */
export function wrapText(text: string, max: number = TAG_LINE): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// --- Türschilder ------------------------------------------------------------------

export interface DoorTitle {
  /** Langname unter dem Kürzel. */
  readonly title: string;
  /** Wer drinsitzt (Leitung), oder null. */
  readonly person: string | null;
}

/** Raumart aus der Raum-Kennung (`sachgebiet-3` → `sachgebiet`). */
export function roomKindOf(roomId: string): string {
  return roomId.replace(/(-\d+)+$/, '');
}

/** Langname eines Raums für das Türschild. null = kein Schild (Leerstand, Freifläche). */
export function doorTitle(
  room: { kind: string; sign: string },
  ctx: NameContext,
): DoorTitle | null {
  if (!room.sign) return null;
  const unit = (code: string): DoorTitle | null => {
    const u = ctx.units.get(code);
    return u ? { title: u.longName, person: u.staffed ? u.lead : 'Stelle unbesetzt' } : null;
  };
  switch (room.kind) {
    case 'sachgebiet':
    case 'referatsleitung':
    case 'stabsflur':
      return unit(room.sign) ?? { title: ROOM_TITLES[room.kind] ?? room.sign, person: null };
    case 'dienstzimmer':
      // Ab Rang 3 sitzt im alten Dienstzimmer die Leitung des Referats Z 4.
      if (ctx.rank >= 3) {
        const z4 = unit('Ref. Z 4');
        if (z4) return z4;
      }
      return { title: ROOM_TITLES.dienstzimmer!, person: `${ctx.player}, ${ctx.playerTitle}` };
    case 'abteilungsleitung':
      // Ab Rang 4 leiten andere die Abteilungen („AL 2“ → Abt. 2).
      if (ctx.rank >= 4) {
        const abt = unit(room.sign.replace(/^AL /, 'Abt. '));
        if (abt) return abt;
      }
      return { title: ROOM_TITLES.abteilungsleitung!, person: `${ctx.player}, ${ctx.playerTitle}` };
    case 'vizepraesidium':
      return { title: ROOM_TITLES.vizepraesidium!, person: `${ctx.player}, ${ctx.playerTitle}` };
    case 'buero':
    case 'heizraum': {
      // Mehrfach vorhandene Räume (Büros Z 5, Z 6 …, Heizräume HR 1, HR 2 …) heißen je Nummer verschieden.
      const pool: readonly string[] = room.kind === 'buero' ? OFFICE_TITLES : BOILER_TITLES;
      const n = Number.parseInt(room.sign.replace(/\D+/g, ''), 10) || 0;
      const at = (((n + ctx.seed) % pool.length) + pool.length) % pool.length;
      return { title: pool[at]!, person: formalName(personAt(ctx.seed, room.kind, n)) };
    }
    case 'vorzimmer':
      return {
        title: ROOM_TITLES.vorzimmer!,
        person: formalName(personAt(ctx.seed, 'vorzimmer', 0)),
      };
    default: {
      const title = ROOM_TITLES[room.kind];
      return title ? { title, person: null } : null;
    }
  }
}

/** Text für das Langnamen-Schild: umbrochener Titel, darunter die Person. */
export function doorLabelText(t: DoorTitle): string {
  const lines = wrapText(t.title);
  if (t.person) lines.push(...wrapText(t.person));
  return toPixelSafe(lines.join('\n'));
}

// --- Namensschilder ------------------------------------------------------------

export interface NameTag {
  readonly name: string;
  readonly role: string;
  readonly saying: string;
}

/** Text des Namensschilds: Name, Funktion, Spruch in Anführungszeichen (umbrochen, setzbar). */
export function nameTagText(tag: NameTag): string {
  return toPixelSafe(
    [...wrapText(tag.name), ...wrapText(tag.role), ...wrapText(`„${tag.saying}“`)].join('\n'),
  );
}

function sayingFor(role: NamedRole, ctx: NameContext, key: string, tap: number): string {
  const pool = SAYINGS[role];
  return pool[(nameHash(ctx.seed, `spruch:${key}`) + tap) % pool.length]!;
}

/** Namensschild einer stehenden Figur (figures.ts). `tap` = wie oft schon angetippt (Spruch wechselt). */
export function figureTag(
  place: { readonly id: string; readonly role: FigureRole; readonly room: string },
  ctx: NameContext,
  tap = 0,
): NameTag {
  const kind = roomKindOf(place.room);
  const key = `${kind}:${place.role}`;
  const ensemble = ENSEMBLE_FIGURES[key];
  if (ensemble) {
    const who = ensembleShort(ensemble);
    const quotes = QUOTES.filter((q) => q.who === who);
    const quote = quotes[(nameHash(ctx.seed, place.id) + tap) % Math.max(quotes.length, 1)];
    return {
      name: fullName(ensemblePerson(ensemble)),
      role: ENSEMBLE[ensemble].role,
      saying: quote?.text ?? sayingFor(place.role, ctx, place.id, tap),
    };
  }
  const index = nameHash(ctx.seed, place.id) % 997;
  const person = personAt(ctx.seed, 'szene', index, FIGURE_FORMS[place.role]);
  return {
    name: formalName(person),
    role: FIGURE_FUNCTIONS[key] ?? 'Bedienstete:r',
    saying: sayingFor(place.role, ctx, place.id, tap),
  };
}

/** Objekte, an denen jemand sitzt (Schreibtische). */
const SEATED: ReadonlySet<ObjectKind> = new Set<ObjectKind>(['desk', 'emptydesk', 'chefdesk']);

export function hasNameTag(kind: ObjectKind): boolean {
  return SEATED.has(kind);
}

/**
 * Namensschild für einen Schreibtisch. `room` = Raum des Objekts (Art und Türschild), `unit` = Nummer im Kanal.
 * null = niemand zu sehen.
 */
export function deskTag(
  obj: { readonly id: string; readonly kind: ObjectKind; readonly unit: number },
  room: { readonly kind: string; readonly sign: string },
  ctx: NameContext,
  tap = 0,
): NameTag | null {
  if (!hasNameTag(obj.kind)) return null;
  const you = (): NameTag => ({
    name: `${ctx.player} (Sie)`,
    role: ctx.playerTitle,
    saying: sayingFor('chef', ctx, obj.id, tap),
  });
  if (obj.kind === 'chefdesk') {
    if (room.kind === 'vizepraesidium') return you();
    if (room.kind === 'abteilungsleitung' && ctx.rank < 4) return you();
    if (room.kind === 'dienstzimmer' && ctx.rank < 3) return you();
    const code =
      room.kind === 'dienstzimmer'
        ? 'Ref. Z 4'
        : room.kind === 'abteilungsleitung'
          ? room.sign.replace(/^AL /, 'Abt. ')
          : room.sign;
    const u = ctx.units.get(code);
    if (!u) return null;
    return { name: u.lead, role: `Leitung ${code}`, saying: sayingFor('chef', ctx, obj.id, tap) };
  }
  if (obj.kind === 'emptydesk') {
    return {
      name: 'N. N.',
      role: room.kind === 'sachgebiet' ? `Sachgebiet ${room.sign}` : room.sign,
      saying: 'Wiederbesetzungssperre. Bitte später wieder vorsprechen.',
    };
  }
  if (room.kind === 'vorzimmer') {
    // Vorzimmer „VZ“ (Rang 3), „VZ 1“, „VZ 3“, „VZ VP“ (ab Rang 4): je Vorzimmer eine andere Person.
    const which = room.sign.replace(/^VZ\s*/, '');
    return {
      name: formalName(
        personAt(ctx.seed, 'vorzimmer', which ? which.length + which.charCodeAt(0) : 0),
      ),
      role: which === 'VP' ? 'Vorzimmer des Vizepräsidiums' : 'Vorzimmer der Abteilungsleitung',
      saying: sayingFor('vorzimmer', ctx, obj.id, tap),
    };
  }
  if (room.kind === 'stabsflur') {
    const u = ctx.units.get(room.sign);
    return {
      name: u?.lead ?? formalName(personAt(ctx.seed, `stab:${room.sign}`, 0)),
      role: room.sign,
      saying: sayingFor('desk', ctx, obj.id, tap),
    };
  }
  if (room.kind === 'sachgebiet') {
    // Erster Schreibtisch: die Leitung, zweiter: die Sachbearbeitung.
    const u = ctx.units.get(room.sign);
    const second = obj.id.endsWith(':1');
    if (u && !second) {
      return {
        name: u.lead,
        role: `Leitung ${room.sign}`,
        saying: sayingFor('desk', ctx, obj.id, tap),
      };
    }
    return {
      name: formalName(personAt(ctx.seed, `sg:${room.sign}`, 1)),
      role: `Sachbearbeitung ${room.sign}`,
      saying: sayingFor('desk', ctx, obj.id, tap),
    };
  }
  // Büros der Sachbearbeitung (Rang 1): jede Einheit ein eigener Kopf.
  const index = obj.unit >= 0 ? obj.unit : nameHash(ctx.seed, obj.id) % 997;
  return {
    name: formalName(personAt(ctx.seed, 'sachbearbeitung', index)),
    role: `Sachbearbeitung, Büro ${room.sign}`,
    saying: sayingFor('desk', ctx, obj.id, tap),
  };
}

// --- Komet (Easter Egg, GDD 14) --------------------------------------------------

/** Mitglied des Komet-Teams zur Figuren-Kennung `komet:<id>`, sonst null. */
export function kometMember(figureId: string): KometMember | null {
  if (!figureId.startsWith('komet:')) return null;
  const id = figureId.slice('komet:'.length);
  return KOMET_TEAM.find((m) => m.id === id) ?? null;
}

/**
 * Spruch Nummer `tap` eines Komet-Mitglieds: Der Erkennungsspruch kommt zuerst und danach jedes zweite Mal,
 * dazwischen die übrigen Sprüche der Reihe nach.
 */
export function kometSaying(member: KometMember, tap: number): string {
  if (tap % 2 === 0 || member.sayings.length === 0) return member.signature;
  return member.sayings[Math.floor(tap / 2) % member.sayings.length]!;
}

/** Namensschild einer Komet-Figur: fester Name, Rolle bei Komet, freundlicher Spruch. */
export function kometTag(figureId: string, tap = 0): NameTag | null {
  const member = kometMember(figureId);
  if (!member) return null;
  return { name: kometName(member), role: member.role, saying: kometSaying(member, tap) };
}
