import { STAFFING } from '../content/balance';
import type { ChannelCategory, ChannelId } from '../content/channels';
import { ORG } from '../content/org';
import {
  OWN_POSTS,
  POST_BY_ID,
  UNIT_POSTS,
  type Brake,
  type Laufbahn,
  type PostDef,
  type PostId,
} from '../content/staffing';
import { pushNews } from './headlines';
import { networkPostPriceFactor } from './network';
import { spend } from './ledger';
import { formalName, genderize, personAt } from './names';
import { unitTier, type OrgUnit, type Post, type PostMode } from './org';
import { isFrozen } from './politicsEffects';
import type { GameState } from './state';

/*
 * Stellenplan (GDD 14, „Verschiedene Stellen“): Planstellen im Organigramm ab Rang 2. Ersetzt dort den Kanal
 * „Bürosachbearbeitung (A6)“; Rang 1 bleibt unverändert (hier ist alles neutral, solange es keine Planstellen gibt).
 *
 * - Jede Planstelle hängt an einer OE (oder am eigenen Knoten, `unit` = 0) und kostet einmalig ihren Preis
 *   (Mittelabfluss), danach Besoldung je Sekunde. Sie arbeitet nur, wenn ihre OE besetzt ist.
 * - Beamtenstelle: Ausschreibung, besetzt nach der Bewerbungsfrist, bleibt bis zur Beförderung. Während einer
 *   Haushaltssperre gilt die Stellenbesetzungssperre: keine Ausschreibungen, befristete Verträge gehen.
 * - Tarif (E-Gruppe): sofort besetzt, nach der Befristung wieder frei. Wer dieselbe Person erneut befristet
 *   einstellt, zählt die Kettenbefristung hoch.
 * - Einfacher Dienst am eigenen Knoten löst die weiche Bremse (Hausmeisterei, Botendienst, Poststelle).
 */

/** Kennung des eigenen Knotens bei Planstellen. */
export const OWN_NODE = 0;

/** Gibt es im aktuellen Rang einen Stellenplan? */
export function staffingAvailable(state: GameState): boolean {
  return state.rank >= STAFFING.minRank;
}

function findUnit(state: GameState, unitId: number): OrgUnit | undefined {
  return state.org.units.find((u) => u.id === unitId);
}

/** Planstellen einer OE (0 = eigener Knoten) im aktuellen Rang, in fester Reihenfolge. */
export function postPlan(state: GameState, unitId: number): readonly PostId[] {
  if (!staffingAvailable(state)) return [];
  if (unitId === OWN_NODE) return OWN_POSTS[state.rank >= 4 ? 4 : state.rank >= 3 ? 3 : 2];
  const unit = findUnit(state, unitId);
  return unit ? UNIT_POSTS[unit.type] : [];
}

/** Größe der Stellen einer OE: wie ihre Sachgebiete je Stufe (Referat Z 4 = 1, Referat 21 = ×4 …). */
export function postScale(state: GameState, unitId: number): number {
  const unit = unitId === OWN_NODE ? undefined : findUnit(state, unitId);
  return unit ? ORG.tierScale ** unitTier(state, unit) : 1;
}

export function postPrice(state: GameState, unitId: number, id: PostId): number {
  return Math.ceil(POST_BY_ID[id].price * postScale(state, unitId) * networkPostPriceFactor(state));
}

/** Besoldung einer besetzten Stelle in €/s (Grundrate ohne globale Multiplikatoren). */
export function postBaseRate(state: GameState, unitId: number, id: PostId): number {
  return POST_BY_ID[id].rate * postScale(state, unitId);
}

export function postAt(state: GameState, unitId: number, id: PostId): Post | undefined {
  return state.org.posts.find((p) => p.unit === unitId && p.post === id);
}

/** Zustand einer Planstelle: frei, ausgeschrieben (Bewerbungsfrist läuft), besetzt, Befristung ausgelaufen. */
export type PostStatus = 'vacant' | 'advertised' | 'filled' | 'expired';

export function postStatus(state: GameState, post: Post | undefined): PostStatus {
  if (!post) return 'vacant';
  if (post.until !== null && state.playTime >= post.until) return 'expired';
  if (state.playTime < post.from) return 'advertised';
  return 'filled';
}

/** Arbeitet die OE (eigener Knoten immer, sonst nur besetzte OEs)? */
function unitWorking(state: GameState, unitId: number): boolean {
  if (unitId === OWN_NODE) return true;
  return findUnit(state, unitId)?.staffed === true;
}

/** Besetzt und im Dienst (OE besetzt, Stelle im aktuellen Stellenplan). */
export function postWorking(state: GameState, post: Post): boolean {
  return (
    postStatus(state, post) === 'filled' &&
    unitWorking(state, post.unit) &&
    postPlan(state, post.unit).includes(post.post)
  );
}

export function workingPosts(state: GameState): Post[] {
  if (!staffingAvailable(state)) return [];
  return state.org.posts.filter((p) => postWorking(state, p));
}

export function workingCount(state: GameState, laufbahn?: Laufbahn): number {
  return workingPosts(state).filter((p) => !laufbahn || POST_BY_ID[p.post].laufbahn === laufbahn)
    .length;
}

export type PostCheck =
  | 'ok'
  | 'year-closed'
  | 'not-available'
  /** Schon besetzt oder ausgeschrieben. */
  | 'occupied'
  /** Die OE selbst ist unbesetzt (Wiederbesetzungssperre). */
  | 'unit-vacant'
  /** Stellenbesetzungssperre während der Haushaltssperre (nur Beamtenstellen). */
  | 'frozen'
  /** Für diese Stelle gibt es keinen Tarifvertrag (B-Besoldung). */
  | 'no-tarif'
  | 'not-enough-cash';

export function canFillPost(
  state: GameState,
  unitId: number,
  id: PostId,
  mode: PostMode = 'beamte',
): PostCheck {
  const check = canFillPostIgnoringCash(state, unitId, id, mode);
  if (check !== 'ok') return check;
  return state.cash < postPrice(state, unitId, id) ? 'not-enough-cash' : 'ok';
}

/** Wie `canFillPost`, nur ohne Blick in die Kasse (für Sammelbesetzungen). */
function canFillPostIgnoringCash(
  state: GameState,
  unitId: number,
  id: PostId,
  mode: PostMode = 'beamte',
): PostCheck {
  if (state.yearEnd) return 'year-closed';
  if (!postPlan(state, unitId).includes(id)) return 'not-available';
  const status = postStatus(state, postAt(state, unitId, id));
  if (status === 'filled' || status === 'advertised') return 'occupied';
  if (!unitWorking(state, unitId)) return 'unit-vacant';
  if (mode === 'tarif' && POST_BY_ID[id].tarif === null) return 'no-tarif';
  if (mode === 'beamte' && isFrozen(state)) return 'frozen';
  return 'ok';
}

/** Name der nächsten neuen Inhaber:in (Namensgenerator, verbraucht keinen Spiel-Zufall). */
function nextHolder(state: GameState): string {
  const name = formalName(personAt(state.names.seed, 'stelle', state.org.hires));
  state.org.hires += 1;
  return name;
}

/** Funktion mit aufgelöstem `:in`, passend zur Anrede der Inhaber:in („Referentin“, „Referent“). */
export function postTitle(def: PostDef, holder?: string): string {
  const form = holder?.startsWith('Frau ')
    ? 'frau'
    : holder?.startsWith('Herr ')
      ? 'herr'
      : 'divers';
  const title = genderize(def.title, form);
  // „Beauftragte:r“: Beauftragte, Beauftragter oder unverändert.
  return form === 'divers' ? title : title.replace(/e:r\b/g, form === 'frau' ? 'e' : 'er');
}

/**
 * Planstelle besetzen: Beamtenstelle ausschreiben (besetzt nach der Bewerbungsfrist) oder befristet nach Tarif
 * (sofort). Der Preis zählt als Mittelabfluss. Wer nach einer ausgelaufenen Befristung wieder befristet, bekommt
 * dieselbe Person zurück (Kettenbefristung).
 */
export function fillPost(
  state: GameState,
  unitId: number,
  id: PostId,
  mode: PostMode = 'beamte',
): PostCheck {
  const check = canFillPost(state, unitId, id, mode);
  if (check !== 'ok') return check;
  spend(state, postPrice(state, unitId, id));
  const old = postAt(state, unitId, id);
  const chained = mode === 'tarif' && old?.mode === 'tarif';
  const holder = chained ? old.holder : nextHolder(state);
  const post: Post = {
    unit: unitId,
    post: id,
    holder,
    mode,
    from: mode === 'beamte' ? state.playTime + STAFFING.advertSeconds : state.playTime,
    until: mode === 'tarif' ? state.playTime + STAFFING.contractSeconds : null,
    chain: mode === 'tarif' ? (chained ? old.chain + 1 : 1) : 0,
    expired: false,
  };
  state.org.posts = [...state.org.posts.filter((p) => p !== old), post];
  if (chained && post.chain >= 3) {
    pushNews(
      state,
      `Kettenbefristung: ${holder} unterschreibt den ${post.chain}. befristeten Vertrag in Folge. Sachgrund: „vorübergehender Mehrbedarf“`,
    );
  }
  return 'ok';
}

/**
 * Eine OE und alle OEs darunter (Abteilung → Referate → Sachgebiete), in Baumreihenfolge. Der eigene Knoten
 * (`OWN_NODE`) steht über allem: mit ihm das ganze Haus.
 */
export function unitSubtree(state: GameState, rootId: number): number[] {
  const out: number[] = [];
  const visit = (id: number) => {
    out.push(id);
    for (const u of state.org.units) if ((u.parent ?? null) === id) visit(u.id);
  };
  if (rootId === OWN_NODE) {
    out.push(OWN_NODE);
    for (const u of state.org.units) if ((u.parent ?? null) === null) visit(u.id);
  } else if (findUnit(state, rootId)) {
    visit(rootId);
  }
  return out;
}

/** Welche Stellen eine Sammelbesetzung umfasst: nur die OE selbst oder auch alles darunter. */
export type FillScope = 'unit' | 'tree';

export interface FillAllPlan {
  /** Stellen, die mit der aktuellen Kasse besetzt würden. */
  readonly posts: readonly { unit: number; post: PostId; mode: PostMode }[];
  readonly cost: number;
  /** Freie Stellen insgesamt (auch die, für die das Geld nicht reicht). */
  readonly open: number;
}

/**
 * Alle freien Planstellen einer OE und der OEs darunter: ausgeschrieben, wo es geht, sonst befristet (etwa während
 * der Stellenbesetzungssperre). In Baumreihenfolge, solange die Kasse reicht.
 */
export function planFillAll(
  state: GameState,
  rootId: number,
  scope: FillScope = 'tree',
): FillAllPlan {
  const posts: { unit: number; post: PostId; mode: PostMode }[] = [];
  let cash = state.cash;
  let cost = 0;
  let open = 0;
  for (const unitId of scope === 'unit' ? [rootId] : unitSubtree(state, rootId)) {
    for (const id of postPlan(state, unitId)) {
      const status = postStatus(state, postAt(state, unitId, id));
      if (status === 'filled' || status === 'advertised') continue;
      const mode: PostMode | null =
        canFillPostIgnoringCash(state, unitId, id, 'beamte') === 'ok'
          ? 'beamte'
          : canFillPostIgnoringCash(state, unitId, id, 'tarif') === 'ok'
            ? 'tarif'
            : null;
      if (!mode) continue;
      open += 1;
      const price = postPrice(state, unitId, id);
      if (price > cash) continue;
      cash -= price;
      cost += price;
      posts.push({ unit: unitId, post: id, mode });
    }
  }
  return { posts, cost, open };
}

/** Besetzt alle Stellen aus `planFillAll`. Liefert die Zahl der besetzten Stellen. */
export function fillAllPosts(state: GameState, rootId: number, scope: FillScope = 'tree'): number {
  let n = 0;
  for (const p of planFillAll(state, rootId, scope).posts) {
    if (fillPost(state, p.unit, p.post, p.mode) === 'ok') n += 1;
  }
  return n;
}

/** Zum Takt: ausgelaufene Befristungen melden (die Stelle ist ab `until` von selbst wieder frei). */
export function tickStaffing(state: GameState): void {
  for (const p of state.org.posts) {
    if (p.expired || p.until === null || state.playTime < p.until) continue;
    p.expired = true;
    state.org.expiredContracts += 1;
    pushNews(
      state,
      `Befristung ausgelaufen: ${postTitle(POST_BY_ID[p.post], p.holder)} ${p.holder} räumt den Schreibtisch. Die Stelle ist wieder frei.`,
    );
  }
}

/** Gibt es eine freie Planstelle, die sich jetzt besetzen lässt (Ausschreibung oder befristet)? */
export function openPostsAffordable(state: GameState): boolean {
  if (!staffingAvailable(state) || state.yearEnd) return false;
  const nodes = [OWN_NODE, ...state.org.units.map((u) => u.id)];
  return nodes.some((unitId) =>
    postPlan(state, unitId).some(
      (id) =>
        canFillPost(state, unitId, id, 'beamte') === 'ok' ||
        canFillPost(state, unitId, id, 'tarif') === 'ok',
    ),
  );
}

// --- Wirkungen ----------------------------------------------------------------

/** Besoldung aller Planstellen in €/s (Grundrate, ohne globale Multiplikatoren). */
export function staffBaseRate(state: GameState): number {
  return workingPosts(state).reduce((sum, p) => sum + postBaseRate(state, p.unit, p.post), 0);
}

/** Vorgänge/s aller Planstellen (Sachbearbeitung). */
export function staffFilesRate(state: GameState): number {
  return workingPosts(state).reduce((sum, p) => sum + POST_BY_ID[p.post].files, 0);
}

/** Wirkt die weiche Bremse? (ab Rang 2, solange die Stelle des einfachen Dienstes am eigenen Knoten fehlt) */
export function brakeActive(state: GameState, brake: Brake): boolean {
  if (!staffingAvailable(state)) return false;
  return !workingPosts(state).some(
    (p) => p.unit === OWN_NODE && POST_BY_ID[p.post].brake === brake,
  );
}

/** Kategorie der Öfen und Papierkörbe: ohne Hausmeisterei langsamer. */
export const FURNACE_CATEGORY: ChannelCategory = 'buero';

/** Faktor auf die Kanäle einer Kategorie (Hausmeisterei). 1 in Rang 1. */
export function staffChannelFactor(state: GameState, category: ChannelCategory): number {
  return category === FURNACE_CATEGORY && brakeActive(state, 'hausmeisterei')
    ? 1 - STAFFING.brake
    : 1;
}

/** Faktor auf die Vorgänge (Poststelle). 1 in Rang 1. */
export function staffFilesFactor(state: GameState): number {
  return brakeActive(state, 'poststelle') ? 1 - STAFFING.brake : 1;
}

/** Nachlass auf Genehmigungen durch Zeichnungsbefugnis (0 bis `signingMax`). */
export function signingDiscount(state: GameState): number {
  const n = workingPosts(state).filter((p) => POST_BY_ID[p.post].signing).length;
  return Math.min(STAFFING.signingMax, STAFFING.signingDiscount * n);
}

/** Faktor auf die Vorgänge einer Genehmigung: Botendienst (Bremse) und Zeichnungsbefugnis. 1 in Rang 1. */
export function approvalFactor(state: GameState): number {
  if (!staffingAvailable(state)) return 1;
  const brake = brakeActive(state, 'botendienst') ? 1 + STAFFING.brake : 1;
  return brake * (1 - signingDiscount(state));
}

/** Köpfe der Sachbearbeitung (Kanal in Rang 1, besetzte Planstellen ab Rang 2), z. B. für den Dienstschluss. */
export function staffCount(state: GameState): number {
  return state.owned.sachbearbeitung + workingPosts(state).length;
}

/**
 * Einheiten je Kanal für die Szene: Ab Rang 2 sitzen die besetzten Stellen des mittleren Dienstes an den
 * Schreibtischen der Büros, die früher die Bürosachbearbeitung belegte.
 */
export function sceneOwned(state: GameState): Record<ChannelId, number> {
  const owned = { ...state.owned };
  owned.sachbearbeitung += workingCount(state, 'mittel');
  return owned;
}

// --- Beförderung, Spielstand ------------------------------------------------------

/**
 * Beförderung (GDD 8.6): Die Besetzung geht. Mit „Vetternwirtschaft“ bleiben besetzte Stellen, die es im neuen Rang
 * noch gibt; ausgeschriebene und ausgelaufene verfallen.
 */
export function vacatePostsOnPromotion(state: GameState, keep: boolean): void {
  state.org.posts = keep
    ? state.org.posts.filter(
        (p) =>
          postStatus(state, p) === 'filled' &&
          p.until === null &&
          postPlan(state, p.unit).includes(p.post),
      )
    : [];
}

/** Planstellen, die zur OE und zum Rang passen (alles andere fällt beim Laden weg). */
export function dropInvalidPosts(state: GameState): void {
  const seen = new Set<string>();
  state.org.posts = state.org.posts.filter((p) => {
    const key = `${p.unit}:${p.post}`;
    if (seen.has(key) || !postPlan(state, p.unit).includes(p.post)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Alte Spielstände ab Rang 2: Gekaufte Einheiten „Bürosachbearbeitung (A6)“ werden in besetzte Planstellen des
 * mittleren Dienstes übergeleitet (je `STAFFING.unitsPerPost` Einheiten eine Stelle, erst am eigenen Knoten, dann in
 * den besetzten OEs der Reihe nach). Was nicht passt, geht in den Personalüberhang. Liefert die Zahl der Stellen.
 */
export function migrateSachbearbeitung(state: GameState): number {
  const units = state.owned.sachbearbeitung;
  if (!staffingAvailable(state) || units <= 0) return 0;
  state.owned.sachbearbeitung = 0;
  let wanted = Math.ceil(units / STAFFING.unitsPerPost);
  let filled = 0;
  const nodes = [OWN_NODE, ...state.org.units.filter((u) => u.staffed).map((u) => u.id)];
  for (const unitId of nodes) {
    for (const id of postPlan(state, unitId)) {
      if (wanted <= 0) break;
      if (POST_BY_ID[id].laufbahn !== 'mittel') continue;
      const status = postStatus(state, postAt(state, unitId, id));
      if (status === 'filled' || status === 'advertised') continue;
      const old = postAt(state, unitId, id);
      state.org.posts = [
        ...state.org.posts.filter((p) => p !== old),
        {
          unit: unitId,
          post: id,
          holder: nextHolder(state),
          mode: 'beamte',
          from: state.playTime,
          until: null,
          chain: 0,
          expired: false,
        },
      ];
      wanted -= 1;
      filled += 1;
    }
  }
  const surplus = units - filled * STAFFING.unitsPerPost;
  pushNews(
    state,
    `Stellenplan eingeführt: ${units} Bürosachbearbeitungen auf ${filled} Planstellen übergeleitet` +
      (surplus > 0 ? `, ${surplus} in den Personalüberhang versetzt.` : '.'),
  );
  return filled;
}
