import { BALANCE } from '../content/balance';
import { IT_INCIDENT_TEXTS, IT_INCIDENTS, PROJECT_BALANCE } from '../content/projects';
import { globalMultiplier } from './economy';
import { announce } from './headlines';
import { spend } from './ledger';
import { incidentTargetRate, projectDef, vendorOf } from './projectRates';
import { chance, random } from './rng';
import type { GameState } from './state';

/*
 * IT-Vorfälle (GDD 4.3a): Zufallsereignisse wie die Effizienz-Unfälle. Ein IT-Projekt oder Altsystem steht,
 * und statt zu verbrennen wird gespart, bis jemand es behebt (Vorgänge oder Geld) oder das Ticket nach SLA
 * von selbst geschlossen wird. Jedes Altsystem macht Vorfälle wahrscheinlicher.
 * Gewürfelt wird nur, wenn es überhaupt IT-Projekte oder Altsysteme gibt: Ohne sie bleibt der Zufall unberührt.
 */

export interface IncidentCandidate {
  readonly uid: number;
  readonly weight: number;
}

/** Mögliche Ziele mit Gewicht: laufende IT-Projekte und Altsysteme (mal Anbieter, ohne Support mehr). */
export function incidentCandidates(state: GameState): IncidentCandidate[] {
  const out: IncidentCandidate[] = [];
  for (const p of state.projects.active) {
    if (p.type !== 'it') continue;
    out.push({ uid: p.uid, weight: vendorOf(p)?.incidents ?? 1 });
  }
  for (const l of state.projects.legacy) {
    const vendor = vendorOf(l)?.incidents ?? 1;
    const orphan = l.orphaned ? PROJECT_BALANCE.orphanIncidents : 1;
    out.push({ uid: l.uid, weight: IT_INCIDENTS.legacyWeight * vendor * orphan });
  }
  return out;
}

/** Summe der Gewichte (gekappt): Faktor auf die Grundwahrscheinlichkeit je Sekunde. */
export function incidentWeight(state: GameState): number {
  const total = incidentCandidates(state).reduce((sum, c) => sum + c.weight, 0);
  return Math.min(total, IT_INCIDENTS.maxWeight);
}

/** Erwartete Vorfälle je Sekunde (für Anzeige und Hilfe). */
export function incidentChancePerSecond(state: GameState): number {
  return IT_INCIDENTS.chancePerSecond * incidentWeight(state);
}

/** Wird je Simulationsschritt aufgerufen: Ticket nach SLA schließen, offline nichts Neues würfeln. */
export function tickIncidents(state: GameState, dt: number, offline: boolean): void {
  const pr = state.projects;
  if (pr.incident && state.playTime >= pr.incident.until) fixIncident(state, 'auto');
  if (offline || pr.incident) return;
  if (state.playTime < BALANCE.eventGraceSeconds || state.playTime < pr.incidentCooldownUntil) {
    return;
  }
  const candidates = incidentCandidates(state);
  const total = candidates.reduce((sum, c) => sum + c.weight, 0);
  if (total <= 0) return;
  if (!chance(state, IT_INCIDENTS.chancePerSecond * Math.min(total, IT_INCIDENTS.maxWeight), dt)) {
    return;
  }
  let roll = random(state) * total;
  const target =
    candidates.find((c) => (roll -= c.weight) < 0) ?? candidates[candidates.length - 1];
  if (target) startIncident(state, target.uid);
}

/** Name des Projekts oder Altsystems mit dieser uid (leer, wenn es das nicht gibt). */
export function systemName(state: GameState, uid: number): string {
  const p =
    state.projects.active.find((a) => a.uid === uid) ??
    state.projects.legacy.find((l) => l.uid === uid);
  return p ? projectDef(p).name : '';
}

export function startIncident(state: GameState, uid: number): void {
  const pr = state.projects;
  pr.incident = {
    target: uid,
    variant: Math.floor(random(state) * IT_INCIDENT_TEXTS.length),
    until: state.playTime + IT_INCIDENTS.autoFixSeconds,
  };
  pr.stats.incidents += 1;
  announce(state, 'it-incident', { projekt: systemName(state, uid) });
}

/** Text und Knopf des laufenden Vorfalls. */
export function incidentText(state: GameState): { text: string; fix: string } | null {
  const inc = state.projects.incident;
  if (!inc) return null;
  return IT_INCIDENT_TEXTS[inc.variant] ?? IT_INCIDENT_TEXTS[0] ?? null;
}

/** Ist das Ziel ein Altsystem (sonst ein laufendes Projekt)? */
export function incidentOnLegacy(state: GameState): boolean {
  const target = state.projects.incident?.target;
  return target !== undefined && state.projects.legacy.some((l) => l.uid === target);
}

/** Kosten der Behebung: Vorgänge oder Geld (Geld zählt als Mittelabfluss). */
export function incidentFixCost(state: GameState): { files: number; euros: number } {
  const rate = incidentTargetRate(state) * globalMultiplier(state);
  return {
    files: IT_INCIDENTS.fixFiles,
    euros: Math.ceil(Math.max(IT_INCIDENTS.fixEuroMin, rate * IT_INCIDENTS.fixEuroSeconds)),
  };
}

export type IncidentFix = 'files' | 'euros' | 'auto';
export type IncidentResult = 'ok' | 'no-incident' | 'too-expensive';

/** Behebt den Vorfall: mit Vorgängen, mit Geld (externer Dienstleister) oder von selbst nach SLA. */
export function fixIncident(state: GameState, how: IncidentFix): IncidentResult {
  const pr = state.projects;
  const inc = pr.incident;
  if (!inc) return 'no-incident';
  if (how !== 'auto' && state.yearEnd) return 'no-incident';
  const cost = incidentFixCost(state);
  if (how === 'files') {
    if (state.files < cost.files) return 'too-expensive';
    state.files -= cost.files;
  } else if (how === 'euros') {
    if (state.cash < cost.euros) return 'too-expensive';
    spend(state, cost.euros);
  }
  const name = systemName(state, inc.target);
  pr.incident = null;
  pr.incidentCooldownUntil = Math.max(
    pr.incidentCooldownUntil,
    state.playTime + IT_INCIDENTS.cooldownSeconds,
  );
  announce(state, 'it-incident-fix', { projekt: name });
  return 'ok';
}
