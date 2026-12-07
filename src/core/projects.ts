import {
  DELAYS,
  IT_PHASES,
  PHASE_AUSSCHREIBUNG,
  PHASE_ENTWICKLUNG,
  PHASE_PILOT,
  PROJECT_BALANCE,
  PROJECT_BY_ID,
  PROJECTS,
  VENDOR_BY_ID,
  type DelayDef,
  type DelayId,
  type ProjectDef,
  type ProjectId,
  type VendorId,
} from '../content/projects';
import { announce } from './headlines';
import { tickIncidents } from './itIncidents';
import { spend } from './ledger';
import { networkCategoryPrice } from './network';
import { phaseDuration, projectDef, vendorOf } from './projectRates';
import type { ActiveProject, BauProject, ItProject } from './projectState';
import { chance } from './rng';
import { addScandal } from './scandal';
import type { GameState } from './state';

/*
 * Projekte (GDD 4.3, 4.3a): beauftragen, Phasen fortschreiben, Anbieter wählen, Change Requests, Abbruch,
 * Go-Live ins Altsystem, Bau-Verzögerungen und Einweihung. Alle Aktionen verändern `state` direkt, wie
 * simulation.ts. Die Raten stehen in projectRates.ts, die IT-Vorfälle in itIncidents.ts.
 */

export type ProjectCheck =
  'ok' | 'year-closed' | 'locked' | 'running' | 'too-expensive' | 'not-enough-files';

export type ProjectActionResult = 'ok' | 'not-possible' | 'too-expensive' | 'not-enough-files';

/** Projekte, die im aktuellen Rang beauftragt werden dürfen. */
export function availableProjects(state: GameState): ProjectDef[] {
  return (PROJECTS as readonly ProjectDef[]).filter((p) => p.minRank <= state.rank);
}

/** Projekte, die erst in höheren Rängen kommen (als Ausblick im Katalog). */
export function lockedProjects(state: GameState): ProjectDef[] {
  return (PROJECTS as readonly ProjectDef[]).filter((p) => p.minRank > state.rank);
}

export function findProject(state: GameState, uid: number): ActiveProject | undefined {
  return state.projects.active.find((p) => p.uid === uid);
}

export function runningProject(state: GameState, id: ProjectId): ActiveProject | undefined {
  return state.projects.active.find((p) => p.def === id);
}

/** Beauftragungskosten in €: Nachfolgeprojekte teurer, „Schwager im Bauamt“ macht Bau billiger. */
export function commissionCost(state: GameState, id: ProjectId): number {
  const def = PROJECT_BY_ID[id];
  const n = state.projects.commissioned[id] ?? 0;
  return Math.ceil(
    def.cost * PROJECT_BALANCE.repeatCostGrowth ** n * networkCategoryPrice(state, def.type),
  );
}

export function commissionFiles(_state: GameState, id: ProjectId): number {
  return PROJECT_BY_ID[id].files;
}

export function canCommission(state: GameState, id: ProjectId): ProjectCheck {
  if (state.yearEnd) return 'year-closed';
  if (PROJECT_BY_ID[id].minRank > state.rank) return 'locked';
  if (runningProject(state, id)) return 'running';
  if (commissionCost(state, id) > state.cash) return 'too-expensive';
  if (commissionFiles(state, id) > state.files) return 'not-enough-files';
  return 'ok';
}

/** Projekt beauftragen: kostet € (Abfluss) und Vorgänge, danach läuft es von selbst. */
export function commissionProject(state: GameState, id: ProjectId): ProjectCheck {
  const check = canCommission(state, id);
  if (check !== 'ok') return check;
  const cost = commissionCost(state, id);
  const pr = state.projects;
  state.files -= commissionFiles(state, id);
  spend(state, cost);
  pr.commissioned[id] = (pr.commissioned[id] ?? 0) + 1;
  const uid = pr.nextUid++;
  const def = PROJECT_BY_ID[id];
  if (def.type === 'it') {
    pr.active.push({
      uid,
      def: id,
      type: 'it',
      phase: 0,
      elapsed: 0,
      vendor: null,
      changeRequests: 0,
      queue: 0,
      startedYear: state.year,
    });
  } else {
    pr.active.push({
      uid,
      def: id,
      type: 'bau',
      progress: 0,
      delays: 0,
      rateBonus: 0,
      startedYear: state.year,
    });
  }
  announce(state, 'project-start', { projekt: def.name, betrag: cost });
  return 'ok';
}

function itProject(state: GameState, uid: number): ItProject | null {
  const p = findProject(state, uid);
  return p?.type === 'it' ? p : null;
}

function bauProject(state: GameState, uid: number): BauProject | null {
  const p = findProject(state, uid);
  return p?.type === 'bau' ? p : null;
}

// --- IT: Ausschreibung ----------------------------------------------------------

/** Darf jetzt ein Anbieter gewählt werden? (Ausschreibung läuft, noch kein Zuschlag) */
export function canChooseVendor(state: GameState, uid: number): boolean {
  const p = itProject(state, uid);
  return !!p && !state.yearEnd && p.phase === PHASE_AUSSCHREIBUNG && p.vendor === null;
}

function startDevelopment(p: ItProject): void {
  p.phase = PHASE_ENTWICKLUNG;
  p.elapsed = 0;
  if (p.vendor && VENDOR_BY_ID[p.vendor].inhouse) p.queue = PROJECT_BALANCE.inhouseQueueSeconds;
}

/**
 * Zuschlag erteilen. Hausintern braucht es keine Ausschreibung: Die Entwicklung beginnt sofort, aber mit
 * Warteschlange. Externe Anbieter beginnen nach Ablauf der Angebotsfrist.
 */
export function chooseVendor(state: GameState, uid: number, vendor: VendorId): ProjectActionResult {
  if (!canChooseVendor(state, uid)) return 'not-possible';
  const p = itProject(state, uid);
  if (!p) return 'not-possible';
  p.vendor = vendor;
  if (VENDOR_BY_ID[vendor].inhouse || p.elapsed >= phaseDuration(p)) startDevelopment(p);
  announce(state, 'project-vendor', { projekt: projectDef(p).name });
  return 'ok';
}

// --- IT: Pilotbetrieb, Change Request, Abbruch ------------------------------------

/** Restsekunden bis zum Go-Live (nur im Pilotbetrieb). */
export function pilotSecondsLeft(p: ActiveProject): number {
  if (p.type !== 'it' || p.phase !== PHASE_PILOT) return 0;
  return Math.max(phaseDuration(p) - p.elapsed, 0);
}

/** Vorgänge für den nächsten Change Request (wachsen je Projekt, Agile halbiert). */
export function changeRequestFiles(p: ItProject): number {
  const vendor = vendorOf(p)?.changeRequestFiles ?? 1;
  return Math.ceil(
    PROJECT_BALANCE.changeRequestFiles *
      PROJECT_BALANCE.changeRequestGrowth ** p.changeRequests *
      vendor,
  );
}

export function canChangeRequest(state: GameState, uid: number): ProjectActionResult {
  const p = itProject(state, uid);
  if (!p || state.yearEnd || p.phase !== PHASE_PILOT) return 'not-possible';
  if (state.files < changeRequestFiles(p)) return 'not-enough-files';
  return 'ok';
}

/** „Change Request einreichen“: Das Change Advisory Board tagt, der Go-Live-Countdown beginnt von vorn. */
export function fileChangeRequest(state: GameState, uid: number): ProjectActionResult {
  const check = canChangeRequest(state, uid);
  const p = itProject(state, uid);
  if (check !== 'ok' || !p) return check;
  state.files -= changeRequestFiles(p);
  p.changeRequests += 1;
  p.elapsed = 0;
  const stats = state.projects.stats;
  stats.changeRequests += 1;
  stats.maxChangeRequests = Math.max(stats.maxChangeRequests, p.changeRequests);
  addScandal(state, PROJECT_BALANCE.changeRequestScandal);
  announce(state, 'project-change', { projekt: projectDef(p).name, n: p.changeRequests });
  return 'ok';
}

/** Macht aus einem IT-Projekt ein Altsystem im Keller (Go-Live, Abbruch oder Insolvenz). */
function toLegacy(
  state: GameState,
  p: ItProject,
  how: { aborted: boolean; orphaned: boolean },
): void {
  const pr = state.projects;
  pr.active = pr.active.filter((a) => a !== p);
  const vendor = vendorOf(p);
  pr.legacy.push({
    uid: p.uid,
    def: p.def,
    vendor: p.vendor,
    since: state.year,
    aborted: how.aborted,
    orphaned: how.orphaned,
    rate:
      projectDef(p).rate *
      PROJECT_BALANCE.legacyShare *
      (vendor?.legacy ?? 1) *
      (how.orphaned ? PROJECT_BALANCE.orphanMaintenance : 1),
  });
}

/** Go-Live: Die Projektrate endet, es gibt eine Go-Live-Feier, und ein Altsystem zieht in den Keller. */
export function goLive(state: GameState, p: ItProject): void {
  const party = Math.ceil(projectDef(p).cost * PROJECT_BALANCE.goLiveShare);
  const paid = spend(state, party);
  toLegacy(state, p, { aborted: false, orphaned: false });
  state.projects.stats.goLives += 1;
  announce(state, 'project-golive', { projekt: projectDef(p).name, betrag: paid });
}

/** Abbruch: Auch ein abgebrochenes Projekt hinterlässt ein Altsystem (und Skandal). */
export function abortProject(state: GameState, uid: number): ProjectActionResult {
  const p = itProject(state, uid);
  if (!p || state.yearEnd) return 'not-possible';
  toLegacy(state, p, { aborted: true, orphaned: false });
  state.projects.stats.aborted += 1;
  addScandal(state, PROJECT_BALANCE.abortScandal);
  announce(state, 'project-abort', { projekt: projectDef(p).name });
  return 'ok';
}

function insolvency(state: GameState, p: ItProject): void {
  toLegacy(state, p, { aborted: false, orphaned: true });
  state.projects.stats.insolvencies += 1;
  announce(state, 'project-insolvency', { projekt: projectDef(p).name });
}

// --- Bau ----------------------------------------------------------------------

export function delayDef(id: DelayId): DelayDef {
  const def = DELAYS.find((d) => d.id === id);
  if (!def) throw new Error(`Unbekannte Verzögerung ${id}`);
  return def;
}

/** Kosten einer Verzögerung: Vorgänge (wachsen je Projekt) und ggf. € (Nachtrag, zählt als Abfluss). */
export function delayCost(p: BauProject, id: DelayId): { files: number; euros: number } {
  const def = delayDef(id);
  return {
    files: Math.ceil(def.files * PROJECT_BALANCE.delayGrowth ** p.delays),
    euros: Math.ceil(projectDef(p).cost * def.costShare),
  };
}

export function canDelay(state: GameState, uid: number, id: DelayId): ProjectActionResult {
  const p = bauProject(state, uid);
  if (!p || state.yearEnd) return 'not-possible';
  const cost = delayCost(p, id);
  if (state.files < cost.files) return 'not-enough-files';
  if (state.cash < cost.euros) return 'too-expensive';
  return 'ok';
}

/** Verzögern: Der Baufortschritt geht zurück, Rate und Skandal steigen. */
export function delayProject(state: GameState, uid: number, id: DelayId): ProjectActionResult {
  const check = canDelay(state, uid, id);
  const p = bauProject(state, uid);
  if (check !== 'ok' || !p) return check;
  const def = delayDef(id);
  const cost = delayCost(p, id);
  state.files -= cost.files;
  if (cost.euros > 0) spend(state, cost.euros);
  p.progress = Math.max(0, p.progress - def.setback);
  p.delays += 1;
  p.rateBonus += def.rate;
  state.projects.stats.delays += 1;
  addScandal(state, def.scandal);
  announce(state, 'bau-delay', { projekt: projectDef(p).name, n: p.delays });
  return 'ok';
}

/** Restliche Bauzeit in Sekunden ohne weitere Verzögerung. */
export function bauSecondsLeft(p: BauProject): number {
  return Math.max(1 - p.progress, 0) * projectDef(p).tempo;
}

/** Einweihung: Die Rate fällt weg, es gibt eine Feier. Der Orden kommt über die Verdienstorden. */
function inaugurate(state: GameState, p: BauProject): void {
  const party = Math.ceil(projectDef(p).cost * PROJECT_BALANCE.inaugurationShare);
  const paid = spend(state, party);
  const pr = state.projects;
  pr.active = pr.active.filter((a) => a !== p);
  pr.stats.inaugurated += 1;
  announce(state, 'bau-finish', { projekt: projectDef(p).name, betrag: paid });
}

// --- Fortschreibung -------------------------------------------------------------

function tickIt(state: GameState, p: ItProject, dt: number, offline: boolean): void {
  if (p.queue > 0) {
    p.queue = Math.max(p.queue - dt, 0);
    return;
  }
  p.elapsed += dt;
  const duration = phaseDuration(p);
  if (p.phase === PHASE_AUSSCHREIBUNG) {
    if (p.elapsed < duration) return;
    if (p.vendor) {
      startDevelopment(p);
    } else if (p.elapsed >= duration + PROJECT_BALANCE.vendorDeadlineSeconds) {
      // Zuschlag nach Aktenlage: das wirtschaftlichste, also billigste Angebot.
      p.vendor = PROJECT_BALANCE.defaultVendor;
      startDevelopment(p);
      announce(state, 'project-vendor', { projekt: projectDef(p).name });
    }
    return;
  }
  if (p.phase === PHASE_PILOT) {
    if (p.elapsed >= duration) {
      goLive(state, p);
      return;
    }
  } else if (p.elapsed >= duration) {
    p.phase = Math.min(p.phase + 1, IT_PHASES.length - 1);
    p.elapsed = 0;
  }
  // Behördly kann während Entwicklung und Pilotbetrieb pleitegehen (offline wird nicht gewürfelt).
  if (
    !offline &&
    p.phase >= PHASE_ENTWICKLUNG &&
    vendorOf(p)?.insolvency &&
    chance(state, PROJECT_BALANCE.insolvencyChancePerSecond, dt)
  ) {
    insolvency(state, p);
  }
}

function tickBau(state: GameState, p: BauProject, dt: number): void {
  p.progress = Math.min(p.progress + dt / projectDef(p).tempo, 1);
  if (p.progress >= 1) inaugurate(state, p);
}

/**
 * Wird in jedem Simulationsschritt aufgerufen: Phasen und Baufortschritt fortschreiben, Go-Live, Einweihung,
 * IT-Vorfälle. Ein Projekt mit IT-Vorfall steht still. Im Dienstschluss (offline) läuft alles weiter, aber es
 * wird nichts gewürfelt (keine Vorfälle, keine Insolvenz).
 */
export function tickProjects(state: GameState, dt: number, offline = false): void {
  const pr = state.projects;
  if (pr.active.length === 0 && pr.legacy.length === 0) return;
  for (const p of [...pr.active]) {
    if (pr.incident?.target === p.uid) continue;
    if (p.type === 'it') tickIt(state, p, dt, offline);
    else tickBau(state, p, dt);
  }
  tickIncidents(state, dt, offline);
}

// --- Anzeige -------------------------------------------------------------------

/** Fortschritt der aktuellen Phase (0 bis 1). Bau: Baufortschritt. */
export function phaseProgress(p: ActiveProject): number {
  if (p.type === 'bau') return p.progress;
  if (p.queue > 0) return 0;
  const d = phaseDuration(p);
  return d > 0 ? Math.min(p.elapsed / d, 1) : 1;
}

/** Restsekunden bis zur Vergabe nach Aktenlage (nur wenn die Ausschreibung abgelaufen ist). */
export function vendorDeadlineLeft(p: ActiveProject): number {
  if (p.type !== 'it' || p.phase !== PHASE_AUSSCHREIBUNG || p.vendor) return 0;
  return Math.max(phaseDuration(p) + PROJECT_BALANCE.vendorDeadlineSeconds - p.elapsed, 0);
}
