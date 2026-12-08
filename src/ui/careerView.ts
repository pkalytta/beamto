import {
  NETWORK_BY_ID,
  NETWORK_CARE,
  NETWORK_NODES,
  nodeFromRank,
  type NetworkNodeId,
} from '../content/network';
import {
  APPRAISAL_LABELS,
  rankDef,
  SEILSCHAFTEN,
  type AppraisalLevel,
  type RankDef,
} from '../content/ranks';
import {
  appraisal,
  appraisalProgress,
  canPromote,
  promotionBudget,
  seilschaftenForPromotion,
} from '../core/career';
import {
  canTendNetwork,
  canUnlockNode,
  keepsStaffOnPromotion,
  networkCareCost,
  networkCareMultiplier,
  seilschaftMultiplier,
} from '../core/network';
import type { GameState } from '../core/state';

/*
 * Reine Anzeige-Helfer für Laufbahn, Beförderung und Netzwerk-Baum (M8). Kein DOM, damit sie in Tests laufen.
 */

/** Kurzformen der Beurteilungsstufen für die Kopfzeile. */
export const APPRAISAL_SHORT = ['entspricht', 'übertrifft', 'herausragend'] as const;

/** „Referatsleiter:in, A16“ */
export function rankLabel(rank: number): string {
  const def = rankDef(rank);
  return `${def.title}, ${def.grade}`;
}

// --- Beurteilung ------------------------------------------------------------

export interface AppraisalStep {
  readonly level: AppraisalLevel;
  readonly label: string;
  /** Ab diesem Abfluss im Rang gilt die Stufe. */
  readonly from: number;
}

export interface AppraisalView {
  readonly level: AppraisalLevel;
  readonly label: string;
  readonly short: string;
  /** Fortschritt bis zur nächsten Stufe (0 bis 1). */
  readonly progress: number;
  /**
   * Durchgehender Fortschritt von 0 bis „herausragend“ (0 bis 1). Springt bei „übertrifft“ nicht zurück, damit der
   * Balken in der Personalakte und der Kopfzeile immer weiter steigt.
   */
  readonly overall: number;
  /** Lage der Schwelle „übertrifft“ auf dem durchgehenden Balken (0 bis 1). */
  readonly goodMark: number;
  /** Abfluss im aktuellen Rang. */
  readonly rankSpent: number;
  /** Nächste Stufe und was bis dahin fehlt; null bei „herausragend“. */
  readonly next: { readonly short: string; readonly from: number; readonly missing: number } | null;
  readonly steps: readonly AppraisalStep[];
}

export function appraisalView(state: GameState): AppraisalView {
  const level = appraisal(state);
  const [good, outstanding] = rankDef(state.rank).appraisal;
  const steps: AppraisalStep[] = [
    { level: 0, label: APPRAISAL_LABELS[0], from: 0 },
    { level: 1, label: APPRAISAL_LABELS[1], from: good },
    { level: 2, label: APPRAISAL_LABELS[2], from: outstanding },
  ];
  const nextStep = steps[level + 1];
  return {
    level,
    label: APPRAISAL_LABELS[level],
    short: APPRAISAL_SHORT[level],
    progress: appraisalProgress(state),
    overall: Math.min(Math.max(state.rankSpent / outstanding, 0), 1),
    goodMark: good / outstanding,
    rankSpent: state.rankSpent,
    next: nextStep
      ? {
          short: APPRAISAL_SHORT[nextStep.level],
          from: nextStep.from,
          missing: Math.max(nextStep.from - state.rankSpent, 0),
        }
      : null,
    steps,
  };
}

// --- Beförderung ------------------------------------------------------------

export type PromotionOffer =
  | {
      readonly kind: 'offer';
      readonly appraisal: AppraisalLevel;
      /** Nur „übertrifft“: Wegloben mit weniger Seilschaften. */
      readonly early: boolean;
      readonly from: RankDef;
      readonly to: RankDef;
      readonly seilschaften: number;
      /** So viele Seilschaften gäbe es mindestens bei „herausragend“ (nur bei `early`). */
      readonly seilschaftenIfOutstanding: number | null;
      readonly budget: number;
      /** „Vetternwirtschaft“: Stellen bleiben besetzt. */
      readonly keepsStaff: boolean;
      /** Erhaltene Organisationseinheiten. */
      readonly units: number;
    }
  | { readonly kind: 'max-rank'; readonly appraisal: AppraisalLevel };

/**
 * Was der Jahresabschluss zur Laufbahn anbietet: eine Beförderung, den Hinweis auf den fehlenden Stellenplan
 * (höchster spielbarer Rang, Beurteilung mindestens „übertrifft“) oder nichts.
 */
export function promotionOffer(state: GameState): PromotionOffer | null {
  if (!state.yearEnd) return null;
  const level = appraisal(state);
  const check = canPromote(state);
  if (check === 'max-rank') return level >= 1 ? { kind: 'max-rank', appraisal: level } : null;
  if (check !== 'ok') return null;
  const early = level < 2;
  const outstanding = rankDef(state.rank).appraisal[1];
  return {
    kind: 'offer',
    appraisal: level,
    early,
    from: rankDef(state.rank),
    to: rankDef(state.rank + 1),
    seilschaften: seilschaftenForPromotion(state),
    seilschaftenIfOutstanding: early
      ? seilschaftenForPromotion({ ...state, rankSpent: outstanding })
      : null,
    budget: promotionBudget(state),
    keepsStaff: keepsStaffOnPromotion(state),
    units: state.org.units.length,
  };
}

// --- Netzwerk-Baum ----------------------------------------------------------

export interface TreeNode {
  readonly id: NetworkNodeId;
  /** Ebene im Baum (0 = Wurzel). */
  readonly depth: number;
  /** Mittlere Spalte (Vielfache von 0,25), 0 = ganz links. */
  readonly col: number;
  /** Erster Vorgänger, an dem der Knoten im Baum hängt. */
  readonly parent: NetworkNodeId | null;
}

export interface NetworkTree {
  /** Knoten in Tiefensuche-Reihenfolge (Eltern vor Kindern). */
  readonly nodes: readonly TreeNode[];
  readonly columns: number;
  readonly levels: number;
  /** Alle Vorgänger-Beziehungen. */
  readonly edges: readonly { readonly from: NetworkNodeId; readonly to: NetworkNodeId }[];
}

/** Ränge, ab denen eine Ebene des Netzwerks beginnt, aufsteigend (1 = Grundbaum, dann 3, 4). */
export const NETWORK_TIERS: readonly number[] = [
  ...new Set(NETWORK_NODES.map((n) => nodeFromRank(n))),
].sort((a, b) => a - b);

/**
 * Legt eine Ebene des Netzwerk-Baums (alle Knoten mit `fromRank` = `tier`) aus den Vorgängern aus: Blätter
 * bekommen je eine Spalte (in der Reihenfolge von NETWORK_NODES), Eltern stehen mittig über ihren Kindern.
 */
export function networkTree(tier = 1): NetworkTree {
  const ids = NETWORK_NODES.filter((n) => nodeFromRank(n) === tier).map(
    (n) => n.id as NetworkNodeId,
  );
  const parentOf = (id: NetworkNodeId): NetworkNodeId | null =>
    (NETWORK_BY_ID[id].requires[0] as NetworkNodeId | undefined) ?? null;
  const children = (id: NetworkNodeId | null): NetworkNodeId[] =>
    ids.filter((c) => parentOf(c) === id);

  const nodes: TreeNode[] = [];
  let nextLeaf = 0;
  let levels = 0;
  const place = (id: NetworkNodeId, depth: number): number => {
    levels = Math.max(levels, depth + 1);
    const slot = nodes.length;
    nodes.push({ id, depth, col: 0, parent: parentOf(id) });
    const cols = children(id).map((c) => place(c, depth + 1));
    // Mittig über dem ersten und letzten Kind, auf Viertelspalten gerundet (Raster der Pinnwand).
    const col =
      cols.length > 0 ? Math.round(((cols[0]! + cols[cols.length - 1]!) / 2) * 4) / 4 : nextLeaf++;
    nodes[slot] = { ...nodes[slot]!, col };
    return col;
  };
  for (const root of children(null)) place(root, 0);

  const edges = ids.flatMap((to) =>
    NETWORK_BY_ID[to].requires.map((from) => ({ from: from as NetworkNodeId, to })),
  );
  return { nodes, columns: nextLeaf, levels, edges };
}

export type NodeStatus = 'owned' | 'ok' | 'rank' | 'locked' | 'too-expensive';

export interface NodeView {
  readonly status: NodeStatus;
  /** Ab diesem Rang knüpfbar (bei `rank`). */
  readonly fromRank: number;
  /** Namen der fehlenden Vorgänger (bei `locked`). */
  readonly missing: readonly string[];
  /** Wie viele Seilschaften fehlen (bei `too-expensive`). */
  readonly shortfall: number;
}

export function nodeView(state: GameState, id: NetworkNodeId): NodeView {
  const def = NETWORK_BY_ID[id];
  return {
    status: canUnlockNode(state, id),
    fromRank: nodeFromRank(def),
    missing: def.requires
      .filter((r) => !state.network[r as NetworkNodeId])
      .map((r) => NETWORK_BY_ID[r as NetworkNodeId].name),
    shortfall: Math.max(def.cost - state.seilschaften, 0),
  };
}

export function seilschaftenWord(n: number): string {
  return n === 1 ? 'Seilschaft' : 'Seilschaften';
}

/** Passiver Bonus aller je erhaltenen Seilschaften als Anteil (0,08 = +8 %). */
export function seilschaftBonus(state: GameState): number {
  return seilschaftMultiplier(state) - 1;
}

/** Bonus je erhaltener Seilschaft (0,02). */
export const BONUS_PER_SEILSCHAFT = SEILSCHAFTEN.ratePerSeilschaft;

// --- Dauerknoten „Netzwerkpflege“ ---------------------------------------------

export interface CareView {
  readonly status: 'ok' | 'rank' | 'too-expensive';
  readonly level: number;
  /** Kosten der nächsten Stufe. */
  readonly cost: number;
  readonly shortfall: number;
  /** Bonus aller bisherigen Stufen als Anteil (0,06 = +6 %). */
  readonly bonus: number;
  /** Bonus je Stufe als Anteil. */
  readonly perLevel: number;
  readonly fromRank: number;
}

export function careView(state: GameState): CareView {
  const cost = networkCareCost(state.networkCare);
  return {
    status: canTendNetwork(state),
    level: state.networkCare,
    cost,
    shortfall: Math.max(cost - state.seilschaften, 0),
    bonus: networkCareMultiplier(state) - 1,
    perLevel: NETWORK_CARE.ratePerLevel,
    fromRank: NETWORK_CARE.fromRank,
  };
}
