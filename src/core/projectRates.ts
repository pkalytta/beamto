import { SCANDAL } from '../content/balance';
import {
  IT_INCIDENTS,
  IT_PHASES,
  PHASE_AUSSCHREIBUNG,
  PHASE_ENTWICKLUNG,
  PROJECT_BALANCE,
  PROJECT_BY_ID,
  VENDOR_BY_ID,
  type ProjectDef,
  type ProjectType,
  type VendorDef,
} from '../content/projects';
import type { Visibility } from '../content/channels';
import { networkCategoryRate } from './network';
import { responsibilityFactor } from './org';
import type { ActiveProject, BauProject, ItProject, LegacySystem } from './projectState';
import type { GameState } from './state';

/*
 * Raten der Projekte und Altsysteme in €/s, ohne globale Multiplikatoren (Dezember, Skandal, Rausch, Laufbahn):
 * Die rechnet economy.ts dazu, genau wie beim Organigramm. Diese Datei importiert economy.ts nicht, damit es
 * keinen Importzyklus gibt.
 */

export function projectDef(p: { def: ActiveProject['def'] }): ProjectDef {
  return PROJECT_BY_ID[p.def];
}

export function vendorOf(p: { vendor: ItProject['vendor'] }): VendorDef | null {
  return p.vendor ? VENDOR_BY_ID[p.vendor] : null;
}

/** Zuständigkeit im Organigramm (GDD 8.4) und Netzwerk-Boni für eine Projektart. */
export function categoryFactor(state: GameState, type: ProjectType): number {
  return responsibilityFactor(state, type) * networkCategoryRate(state, type);
}

/** Dauer der aktuellen (oder angegebenen) Phase eines IT-Projekts in Sekunden. */
export function phaseDuration(p: ItProject, phase = p.phase): number {
  const def = IT_PHASES[phase];
  if (!def) return 0;
  const vendor = vendorOf(p);
  const vendorTempo = phase >= PHASE_ENTWICKLUNG && vendor ? vendor.tempo : 1;
  return def.seconds * projectDef(p).tempo * vendorTempo;
}

/** Wartet das Projekt auf den Zuschlag (Ausschreibung abgelaufen, kein Anbieter gewählt)? */
export function awaitingVendor(p: ActiveProject): boolean {
  return (
    p.type === 'it' &&
    p.phase === PHASE_AUSSCHREIBUNG &&
    p.vendor === null &&
    p.elapsed >= phaseDuration(p)
  );
}

/** Steht das Projekt oder Altsystem wegen eines IT-Vorfalls still? */
export function isHalted(state: GameState, uid: number): boolean {
  return state.projects.incident?.target === uid;
}

/** Grundrate eines IT-Projekts in €/s, ohne Vorfall. */
export function itBaseRate(p: ItProject): number {
  const def = projectDef(p);
  const vendor = vendorOf(p);
  if (p.queue > 0) return def.rate * PROJECT_BALANCE.inhouseQueueRate;
  const share = IT_PHASES[p.phase]?.rateShare ?? 0;
  const vendorRate = vendor && p.phase >= PHASE_ENTWICKLUNG ? vendor.rate : 1;
  const cr = 1 + PROJECT_BALANCE.changeRequestRate * p.changeRequests;
  return def.rate * share * vendorRate * cr;
}

/** Erreichter Bauabschnitt (0 bis sections − 1). */
export function bauSection(p: BauProject): number {
  return Math.min(PROJECT_BALANCE.sections - 1, Math.floor(p.progress * PROJECT_BALANCE.sections));
}

/** Grundrate einer Baustelle in €/s: jeder Bauabschnitt und jede Verzögerung erhöht sie. */
export function bauBaseRate(p: BauProject): number {
  return projectDef(p).rate * (1 + PROJECT_BALANCE.sectionRate * bauSection(p)) * (1 + p.rateBonus);
}

export function activeBaseRate(p: ActiveProject): number {
  return p.type === 'it' ? itBaseRate(p) : bauBaseRate(p);
}

/** Rate eines Projekts mit Zuständigkeit (ohne globale Faktoren), 0 bei IT-Vorfall. */
export function activeRate(state: GameState, p: ActiveProject): number {
  if (isHalted(state, p.uid)) return 0;
  return activeBaseRate(p) * categoryFactor(state, p.type);
}

/** Wartung eines Altsystems ohne Zuständigkeit: steigt mit jedem Haushaltsjahr im Keller. */
export function legacyAgedRate(state: GameState, l: LegacySystem): number {
  const years = Math.max(state.year - l.since, 0);
  return l.rate * (1 + PROJECT_BALANCE.legacyGrowth) ** years;
}

/** Wartung eines Altsystems mit Zuständigkeit (ohne globale Faktoren), 0 bei IT-Vorfall. */
export function legacyRate(state: GameState, l: LegacySystem): number {
  if (isHalted(state, l.uid)) return 0;
  return legacyAgedRate(state, l) * categoryFactor(state, 'it');
}

export function activeVisibility(p: ActiveProject): Visibility {
  if (p.type === 'bau') return PROJECT_BALANCE.visibility.bau;
  return vendorOf(p)?.visibility ?? PROJECT_BALANCE.visibility.it;
}

/** Verbrennung aller Projekte und Altsysteme in €/s ohne globale Multiplikatoren. */
export function projectsBaseRate(state: GameState): number {
  const pr = state.projects;
  return (
    pr.active.reduce((sum, p) => sum + activeRate(state, p), 0) +
    pr.legacy.reduce((sum, l) => sum + legacyRate(state, l), 0)
  );
}

/** Summe aller Wartungskosten der Altsysteme in €/s (ohne globale Faktoren). */
export function legacyBaseRate(state: GameState): number {
  return state.projects.legacy.reduce((sum, l) => sum + legacyRate(state, l), 0);
}

/** Sichtbare Verbrennung der Projekte (gewichtet wie die Kanäle), ohne globale Multiplikatoren. */
export function projectsVisibleBaseRate(state: GameState): number {
  const pr = state.projects;
  const w = SCANDAL.visibilityWeight;
  return (
    pr.active.reduce((sum, p) => sum + activeRate(state, p) * w[activeVisibility(p)], 0) +
    legacyBaseRate(state) * w[PROJECT_BALANCE.visibility.legacy]
  );
}

/** Rate des Ziels eines IT-Vorfalls, als liefe es (mit Zuständigkeit, ohne globale Faktoren). */
export function incidentTargetRate(state: GameState): number {
  const target = state.projects.incident?.target;
  if (target === undefined) return 0;
  const p = state.projects.active.find((a) => a.uid === target);
  if (p) return activeBaseRate(p) * categoryFactor(state, p.type);
  const l = state.projects.legacy.find((a) => a.uid === target);
  return l ? l.rate * categoryFactor(state, 'it') : 0;
}

/** Einsparung durch einen IT-Vorfall in €/s, ohne globale Multiplikatoren. */
export function projectsSavingsBaseRate(state: GameState): number {
  return incidentTargetRate(state) * IT_INCIDENTS.savingsShare;
}
