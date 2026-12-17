import {
  IT_PHASES,
  PHASE_AUSSCHREIBUNG,
  PHASE_PILOT,
  PROJECT_BALANCE,
  VENDOR_BY_ID,
  type ProjectDef,
  type ProjectId,
  type ProjectType,
  type VendorDef,
} from '../content/projects';
import { globalMultiplier } from '../core/economy';
import { formatNumber } from '../core/format';
import {
  bauSecondsLeft,
  canCommission,
  commissionCost,
  commissionFiles,
  lockedProjects,
  availableProjects,
  phaseProgress,
  pilotSecondsLeft,
  vendorDeadlineLeft,
  type ProjectCheck,
} from '../core/projects';
import {
  activeRate,
  awaitingVendor,
  bauSection,
  isHalted,
  legacyBaseRate,
  legacyRate,
  phaseDuration,
  projectDef,
  vendorOf,
} from '../core/projectRates';
import type { ActiveProject, LegacySystem } from '../core/projectState';
import type { GameState } from '../core/state';

/*
 * Anzeige-Modell des PROJEKT-PORTALS (GDD 4.3, 4.3a): rein, ohne Preact, damit es testbar bleibt.
 * Raten werden wie in der Kopfzeile mit allen globalen Faktoren angezeigt.
 */

export type PortalTab = 'laufend' | 'katalog' | 'keller' | 'sonder';

export const PORTAL_TABS: readonly { id: PortalTab; label: string; short: string }[] = [
  { id: 'laufend', label: 'Laufende Projekte', short: 'Laufend' },
  { id: 'katalog', label: 'Projektkatalog', short: 'Katalog' },
  { id: 'keller', label: 'Keller-Inventar', short: 'Keller' },
  { id: 'sonder', label: 'Sondervorhaben', short: 'Sonder' },
];

export const TYPE_LABEL: Readonly<Record<ProjectType, string>> = {
  it: 'IT-Projekt',
  bau: 'Bau-Großprojekt',
};

/** Warum der Knopf „Beauftragen“ nicht geht (null = geht). */
export function commissionReason(check: ProjectCheck, def: ProjectDef): string | null {
  switch (check) {
    case 'ok':
      return null;
    case 'year-closed':
      return 'Haushaltsjahr abgeschlossen';
    case 'locked':
      return `ab Rang ${def.minRank}`;
    case 'running':
      return 'läuft bereits';
    case 'too-expensive':
      return 'Kasse reicht nicht';
    case 'not-enough-files':
      return 'zu wenig Vorgänge';
  }
}

export interface CatalogRow {
  readonly def: ProjectDef;
  readonly cost: number;
  readonly files: number;
  /** Grundrate mit allen Faktoren in €/s (IT: volle Entwicklungsrate ohne Anbieter). */
  readonly rate: number;
  readonly check: ProjectCheck;
  readonly reason: string | null;
  /** Wie oft schon beauftragt (Nachfolgeprojekte werden teurer). */
  readonly commissioned: number;
}

export function catalogRows(state: GameState): CatalogRow[] {
  const gm = globalMultiplier(state);
  return availableProjects(state).map((def) => {
    const check = canCommission(state, def.id as ProjectId);
    return {
      def,
      cost: commissionCost(state, def.id as ProjectId),
      files: commissionFiles(state, def.id as ProjectId),
      rate: def.rate * gm,
      check,
      reason: commissionReason(check, def),
      commissioned: state.projects.commissioned[def.id as ProjectId] ?? 0,
    };
  });
}

export function lockedRows(state: GameState): ProjectDef[] {
  return lockedProjects(state);
}

export interface PhaseCell {
  readonly name: string;
  readonly short: string;
  /** 0 = noch nicht, 1 = erledigt, dazwischen läuft. */
  readonly fill: number;
  readonly current: boolean;
}

/** Zeitstrahl V-Modell XXL: erledigte Phasen voll, aktuelle anteilig. */
export function phaseCells(p: ActiveProject): PhaseCell[] {
  if (p.type !== 'it') return [];
  return IT_PHASES.map((ph, i) => ({
    name: ph.name,
    short: ph.short,
    fill: i < p.phase ? 1 : i === p.phase ? phaseProgress(p) : 0,
    current: i === p.phase,
  }));
}

export interface ActiveRow {
  readonly p: ActiveProject;
  readonly def: ProjectDef;
  readonly rate: number;
  readonly halted: boolean;
  readonly vendor: VendorDef | null;
  /** Statuszeile (ohne Ziffern im Pixelfont, also nur für Fließtext). */
  readonly status: string;
  /** Sekunden bis zum nächsten Ereignis (Phasenende, Go-Live, Einweihung, Vergabe). */
  readonly secondsLeft: number;
  readonly needsVendor: boolean;
  readonly pilot: boolean;
  /** Bau: Bauabschnitt (0 bis sections − 1). */
  readonly section: number;
}

export function activeRows(state: GameState): ActiveRow[] {
  const gm = globalMultiplier(state);
  return state.projects.active.map((p) => {
    const def = projectDef(p);
    const halted = isHalted(state, p.uid);
    const base = {
      p,
      def,
      rate: activeRate(state, p) * gm,
      halted,
      vendor: p.type === 'it' ? vendorOf(p) : null,
    };
    if (p.type === 'bau') {
      return {
        ...base,
        status: halted ? 'Baustopp (Störung)' : 'Im Bau',
        secondsLeft: Math.ceil(bauSecondsLeft(p)),
        needsVendor: false,
        pilot: false,
        section: bauSection(p),
      };
    }
    const phase = IT_PHASES[p.phase];
    const pilot = p.phase === PHASE_PILOT;
    const needsVendor = p.vendor === null && p.phase === PHASE_AUSSCHREIBUNG;
    let status = phase?.name ?? '';
    let secondsLeft = Math.ceil(Math.max(phaseDuration(p) - p.elapsed, 0));
    if (p.queue > 0) {
      status = 'Warteschlange beim IT-Dienstleister';
      secondsLeft = Math.ceil(p.queue);
    } else if (awaitingVendor(p)) {
      status = 'Angebotsfrist abgelaufen: Zuschlag nach Aktenlage droht';
      secondsLeft = Math.ceil(vendorDeadlineLeft(p));
    } else if (pilot) {
      status = 'Pilotbetrieb: Go-Live-Countdown';
      secondsLeft = Math.ceil(pilotSecondsLeft(p));
    }
    if (halted) status = 'Störung: steht still';
    return { ...base, status, secondsLeft, needsVendor, pilot, section: 0 };
  });
}

export interface LegacyRow {
  readonly l: LegacySystem;
  readonly name: string;
  readonly vendor: string;
  readonly state: string;
  readonly rate: number;
  readonly halted: boolean;
}

export function legacyRows(state: GameState): LegacyRow[] {
  const gm = globalMultiplier(state);
  return state.projects.legacy.map((l) => ({
    l,
    name: projectDef(l).name,
    vendor: l.vendor ? VENDOR_BY_ID[l.vendor].name : 'unbekannt',
    state: l.orphaned ? 'ohne Support' : l.aborted ? 'abgebrochen, läuft trotzdem' : 'produktiv',
    rate: legacyRate(state, l) * gm,
    halted: isHalted(state, l.uid),
  }));
}

/** Wartung aller Altsysteme in €/s mit allen Faktoren. */
export function totalMaintenance(state: GameState): number {
  return legacyBaseRate(state) * globalMultiplier(state);
}

export interface VendorStat {
  readonly label: string;
  readonly value: string;
  /** Aus Sicht des Mittelabflusses gut (true), schlecht (false) oder neutral (null). */
  readonly good: boolean | null;
}

const factor = (v: number): string => `×${String(v).replace('.', ',')}`;
const VIS = ['', 'niedrig', 'mittel', 'hoch'] as const;

/** Kennzahlen einer Anbieter-Karte, aus den Feldern des Anbieters abgeleitet. */
export function vendorStats(v: VendorDef): VendorStat[] {
  return [
    {
      label: 'Rate ab Entwicklung',
      value: factor(v.rate),
      good: v.rate > 1 ? true : v.rate < 1 ? false : null,
    },
    {
      label: 'Dauer Entwicklung und Pilot',
      value: factor(v.tempo),
      good: v.tempo > 1 ? true : v.tempo < 1 ? false : null,
    },
    {
      label: 'Wartung als Altsystem',
      value: factor(v.legacy),
      good: v.legacy > 1 ? true : v.legacy < 1 ? false : null,
    },
    {
      label: 'IT-Vorfälle',
      value: factor(v.incidents),
      good: v.incidents > 1 ? false : v.incidents < 1 ? true : null,
    },
    {
      label: 'Change Request (Vorgänge)',
      value: factor(v.changeRequestFiles),
      good: v.changeRequestFiles < 1 ? true : v.changeRequestFiles > 1 ? false : null,
    },
    {
      label: 'Sichtbarkeit',
      value: VIS[v.visibility],
      good: v.visibility === 1 ? true : v.visibility === 3 ? false : null,
    },
  ];
}

/** Hinweistext zum Zuschlag nach Aktenlage. */
export const DEFAULT_VENDOR_NOTE = `Ohne Entscheidung erteilt die Vergabestelle ${PROJECT_BALANCE.vendorDeadlineSeconds} s nach Fristende den Zuschlag nach Aktenlage: ${VENDOR_BY_ID[PROJECT_BALANCE.defaultVendor].name}.`;

/** Zeilen für die Rekorde der Personalakte (Projekte über die ganze Dienstzeit). */
export function projectRecords(state: GameState): [string, [string, null]][] {
  const st = state.projects.stats;
  return [
    ['IT-Projekte live gegangen', [formatNumber(st.goLives), null]],
    ['IT-Projekte abgebrochen', [formatNumber(st.aborted), null]],
    ['Anbieter insolvent', [formatNumber(st.insolvencies), null]],
    [
      'Change Requests (Rekord je Projekt)',
      [`${formatNumber(st.changeRequests)} (${formatNumber(st.maxChangeRequests)})`, null],
    ],
    ['Bauprojekte eingeweiht', [formatNumber(st.inaugurated), null]],
    ['Altsysteme im Keller', [formatNumber(state.projects.legacy.length), null]],
  ];
}
