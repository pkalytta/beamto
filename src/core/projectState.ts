import { BALANCE } from '../content/balance';
import {
  IT_PHASES,
  PROJECT_BY_ID,
  PROJECT_IDS,
  VENDOR_IDS,
  type ProjectId,
  type VendorId,
} from '../content/projects';

/*
 * Zustand der Projekte (GDD 4.3, 4.3a) als eigenes Unterobjekt `state.projects`: laufende Projekte, Altsysteme
 * im Keller, der laufende IT-Vorfall und Zähler für Personalakte und Orden. Bleibt über Jahre und Beförderungen
 * erhalten („Erblast“). Hier nur Typen, Anfangszustand und die Prüfung beim Laden.
 */

/** Laufendes IT-Projekt im „V-Modell XXL“. */
export interface ItProject {
  /** Fortlaufende Nummer, eindeutig im Spielstand (bleibt als Altsystem erhalten). */
  readonly uid: number;
  readonly def: ProjectId;
  readonly type: 'it';
  /** Index in IT_PHASES. */
  phase: number;
  /** Sekunden in der aktuellen Phase. */
  elapsed: number;
  /** Zuschlag bei der Ausschreibung (null = noch offen). */
  vendor: VendorId | null;
  changeRequests: number;
  /** Restliche Warteschlange beim hausinternen Dienstleister (Sekunden). */
  queue: number;
  readonly startedYear: number;
}

/** Laufendes Bau-Großprojekt. */
export interface BauProject {
  readonly uid: number;
  readonly def: ProjectId;
  readonly type: 'bau';
  /** Baufortschritt 0 bis 1. Bei 1 ist Einweihung. */
  progress: number;
  delays: number;
  /** Zuschlag auf die Rate aus Verzögerungen (additiv). */
  rateBonus: number;
  readonly startedYear: number;
}

export type ActiveProject = ItProject | BauProject;

/** Altsystem im Keller: verbrennt für immer Wartung. */
export interface LegacySystem {
  readonly uid: number;
  readonly def: ProjectId;
  readonly vendor: VendorId | null;
  /** Haushaltsjahr, seit dem es Altsystem ist. */
  readonly since: number;
  /** Abgebrochen statt live gegangen. */
  readonly aborted: boolean;
  /** Anbieter insolvent: kein Support mehr. */
  readonly orphaned: boolean;
  /** Wartung in €/s vor Zuständigkeit und globalen Faktoren. */
  readonly rate: number;
}

/** Laufender IT-Vorfall: Ein Projekt oder Altsystem steht und spart. */
export interface ItIncident {
  /** uid des betroffenen Projekts oder Altsystems. */
  readonly target: number;
  readonly variant: number;
  /** Spielzeit, zu der das Ticket nach SLA von selbst geschlossen wird. */
  readonly until: number;
}

export interface ProjectStats {
  goLives: number;
  aborted: number;
  inaugurated: number;
  changeRequests: number;
  delays: number;
  insolvencies: number;
  incidents: number;
  /** Meiste Change Requests eines einzelnen Projekts („Ewiger Pilot“). */
  maxChangeRequests: number;
}

export interface ProjectsState {
  active: ActiveProject[];
  legacy: LegacySystem[];
  incident: ItIncident | null;
  incidentCooldownUntil: number;
  nextUid: number;
  /** Wie oft jedes Projekt schon beauftragt wurde (Nachfolgeprojekte werden teurer). */
  commissioned: Partial<Record<ProjectId, number>>;
  stats: ProjectStats;
}

export function createProjectStats(): ProjectStats {
  return {
    goLives: 0,
    aborted: 0,
    inaugurated: 0,
    changeRequests: 0,
    delays: 0,
    insolvencies: 0,
    incidents: 0,
    maxChangeRequests: 0,
  };
}

export function createProjectsState(): ProjectsState {
  return {
    active: [],
    legacy: [],
    incident: null,
    incidentCooldownUntil: 0,
    nextUid: 1,
    commissioned: {},
    stats: createProjectStats(),
  };
}

// --- Prüfung beim Laden ----------------------------------------------------------

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = 0, max = Number.POSITIVE_INFINITY): number {
  if (value === 'Infinity') return max;
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, min), max)
    : fallback;
}

function int(value: unknown, fallback = 0, min = 0, max = Number.POSITIVE_INFINITY): number {
  return Math.floor(num(value, fallback, min, max));
}

function projectId(value: unknown): ProjectId | null {
  return typeof value === 'string' && (PROJECT_IDS as readonly string[]).includes(value)
    ? (value as ProjectId)
    : null;
}

function vendorId(value: unknown): VendorId | null {
  return typeof value === 'string' && (VENDOR_IDS as readonly string[]).includes(value)
    ? (value as VendorId)
    : null;
}

const FIRST_YEAR = BALANCE.firstYear;

function activeProject(value: unknown): ActiveProject | null {
  if (!isRecord(value)) return null;
  const def = projectId(value.def);
  const uid = int(value.uid, 0);
  if (!def || uid < 1) return null;
  const type = PROJECT_BY_ID[def].type;
  const startedYear = int(value.startedYear, FIRST_YEAR, FIRST_YEAR);
  if (type === 'it') {
    return {
      uid,
      def,
      type,
      phase: int(value.phase, 0, 0, IT_PHASES.length - 1),
      elapsed: num(value.elapsed, 0),
      vendor: vendorId(value.vendor),
      changeRequests: int(value.changeRequests),
      queue: num(value.queue, 0),
      startedYear,
    };
  }
  return {
    uid,
    def,
    type,
    progress: num(value.progress, 0, 0, 1),
    delays: int(value.delays),
    rateBonus: num(value.rateBonus, 0),
    startedYear,
  };
}

function legacySystem(value: unknown): LegacySystem | null {
  if (!isRecord(value)) return null;
  const def = projectId(value.def);
  const uid = int(value.uid, 0);
  if (!def || uid < 1) return null;
  return {
    uid,
    def,
    vendor: vendorId(value.vendor),
    since: int(value.since, FIRST_YEAR, FIRST_YEAR),
    aborted: value.aborted === true,
    orphaned: value.orphaned === true,
    rate: num(value.rate, 0),
  };
}

/**
 * Baut aus rohen Daten einen gültigen Projektzustand. Fehlt er (Spielstand von vor den Projekten), gibt es
 * einfach noch keine. Unbekannte Projekte und Anbieter fallen weg, doppelte Nummern ebenso.
 */
export function sanitizeProjects(value: unknown): ProjectsState {
  const base = createProjectsState();
  if (!isRecord(value)) return base;
  const seen = new Set<number>();
  const unique = <T extends { uid: number }>(item: T | null): item is T => {
    if (!item || seen.has(item.uid)) return false;
    seen.add(item.uid);
    return true;
  };
  const active = (Array.isArray(value.active) ? value.active.map(activeProject) : []).filter(
    unique,
  );
  // Jedes Projekt läuft höchstens einmal gleichzeitig.
  const running = new Set<ProjectId>();
  const activeOnce = active.filter((p) => !running.has(p.def) && running.add(p.def));
  const legacy = (Array.isArray(value.legacy) ? value.legacy.map(legacySystem) : []).filter(unique);
  const maxUid = Math.max(0, ...seen);

  const incidentRaw = isRecord(value.incident) ? value.incident : null;
  const target = incidentRaw ? int(incidentRaw.target, 0) : 0;
  const incident =
    incidentRaw &&
    (activeOnce.some((p) => p.uid === target) || legacy.some((l) => l.uid === target))
      ? {
          target,
          variant: int(incidentRaw.variant),
          until: num(incidentRaw.until, 0),
        }
      : null;

  const commissioned: Partial<Record<ProjectId, number>> = {};
  if (isRecord(value.commissioned)) {
    for (const id of PROJECT_IDS) {
      const n = int(value.commissioned[id], 0);
      if (n > 0) commissioned[id] = n;
    }
  }
  const stats = isRecord(value.stats) ? value.stats : {};
  const s = base.stats;
  return {
    active: activeOnce,
    legacy,
    incident,
    incidentCooldownUntil: num(value.incidentCooldownUntil, 0),
    nextUid: Math.max(int(value.nextUid, 1, 1), maxUid + 1),
    commissioned,
    stats: {
      goLives: int(stats.goLives, s.goLives),
      aborted: int(stats.aborted, s.aborted),
      inaugurated: int(stats.inaugurated, s.inaugurated),
      changeRequests: int(stats.changeRequests, s.changeRequests),
      delays: int(stats.delays, s.delays),
      insolvencies: int(stats.insolvencies, s.insolvencies),
      incidents: int(stats.incidents, s.incidents),
      maxChangeRequests: int(stats.maxChangeRequests, s.maxChangeRequests),
    },
  };
}
