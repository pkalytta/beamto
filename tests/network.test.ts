import { describe, expect, it } from 'vitest';
import { AUDIT, OFFLINE } from '../src/content/balance';
import {
  NETWORK_BY_ID,
  NETWORK_CARE,
  NETWORK_IDS,
  NETWORK_NODES,
  nodeFromRank,
  type NetworkNodeId,
} from '../src/content/network';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { approvalFiles, careerMultiplier, channelRate } from '../src/core/economy';
import { counterReportRisk, specialFundsCost } from '../src/core/events';
import {
  canTendNetwork,
  canUnlockNode,
  networkAuditFactor,
  networkCareCost,
  networkCareMultiplier,
  networkCarryOver,
  networkSomethingAffordable,
  seilschaftMultiplier,
  tendNetwork,
  unlockNode,
} from '../src/core/network';
import { offlineEfficiency } from '../src/core/offline';
import { attachUnit, unitPrice } from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import { scandalForSpending } from '../src/core/scandal';
import { closeYear } from '../src/core/simulation';
import { OWN_NODE, postPlan, postPrice } from '../src/core/staffing';
import type { GameState } from '../src/core/state';
import { attentionItems } from '../src/ui/attention';
import { careView, nodeView } from '../src/ui/careerView';
import { CareCard } from '../src/ui/NetworkDialog';
import { botAfterPromotion, createBot } from '../scripts/sim/bot';
import { quietState } from './helpers';

const TIER3 = NETWORK_NODES.filter((n) => nodeFromRank(n) === 3).map((n) => n.id);
const TIER4 = NETWORK_NODES.filter((n) => nodeFromRank(n) === 4).map((n) => n.id);

function atRank(rank: number): GameState {
  const s = quietState();
  s.rank = rank;
  return s;
}

/** Zustand mit dem Knoten `id` (und allen Vorgängern) einmal ohne, einmal mit. */
function withAndWithout(rank: number, id: NetworkNodeId): [GameState, GameState] {
  const without = atRank(rank);
  const withNode = atRank(rank);
  withNode.network[id] = true;
  return [without, withNode];
}

function promoteNow(s: GameState, from: number): void {
  s.rankSpent = rankDef(from).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e15;
}

describe('Netzwerk: neue Ebenen ab Rang 3 und 4', () => {
  it('hat je fünf Knoten mit 8 bis 40 Seilschaften, teurer als der Grundbaum', () => {
    expect(TIER3).toHaveLength(5);
    expect(TIER4).toHaveLength(5);
    for (const id of [...TIER3, ...TIER4]) {
      const cost = NETWORK_BY_ID[id].cost;
      expect(cost).toBeGreaterThanOrEqual(8);
      expect(cost).toBeLessThanOrEqual(40);
    }
    const sum = (ids: readonly NetworkNodeId[]) =>
      ids.reduce((n, id) => n + NETWORK_BY_ID[id].cost, 0);
    expect(sum(TIER3)).toBe(80);
    expect(sum(TIER4)).toBe(150);
  });

  it('Vorgänger bleiben in der eigenen Ebene', () => {
    for (const node of NETWORK_NODES) {
      for (const r of node.requires) {
        expect(nodeFromRank(NETWORK_BY_ID[r as NetworkNodeId])).toBe(nodeFromRank(node));
      }
    }
  });

  it('sperrt Knoten bis zu ihrem Rang („ab Rang n“), auch mit genug Seilschaften', () => {
    const s = atRank(2);
    s.seilschaften = 1000;
    expect(canUnlockNode(s, 'kaminabend')).toBe('rank');
    expect(unlockNode(s, 'kaminabend')).toBe('rank');
    expect(s.seilschaften).toBe(1000);
    expect(nodeView(s, 'kaminabend')).toMatchObject({ status: 'rank', fromRank: 3 });
    s.rank = 3;
    expect(unlockNode(s, 'kaminabend')).toBe('ok');
    expect(s.seilschaften).toBe(1000 - NETWORK_BY_ID.kaminabend.cost);
    expect(canUnlockNode(s, 'aufsichtsrat')).toBe('rank');
    expect(canUnlockNode(s, 'pate')).toBe('locked');
    s.rank = 4;
    expect(unlockNode(s, 'aufsichtsrat')).toBe('ok');
  });

  it('Rang 3: Sondermittel, Rechnungshof, Genehmigungen, Skandal, Gegengutachten', () => {
    let [a, b] = withAndWithout(3, 'kaminabend');
    expect(specialFundsCost(b)).toBe(Math.ceil(specialFundsCost(a) * 0.75));
    [a, b] = withAndWithout(3, 'foerderverein');
    expect(networkAuditFactor(b)).toBeCloseTo(networkAuditFactor(a) * 0.75, 12);
    [a, b] = withAndWithout(3, 'beirat');
    // Ohne Botendienst kostet die Genehmigung in Rang 3 mehr (Faktor des Stellenplans), der Beirat zieht 25 % ab.
    const factor = approvalFiles(a, 'lizenzen') / 500;
    expect(approvalFiles(b, 'lizenzen')).toBe(Math.ceil(500 * factor * 0.75));
    [a, b] = withAndWithout(3, 'hintergrundkreis');
    expect(scandalForSpending(b, 1000, 1)).toBeCloseTo(scandalForSpending(a, 1000, 1) * 0.8, 12);
    [a, b] = withAndWithout(3, 'pate');
    expect(counterReportRisk(b)).toBeCloseTo(counterReportRisk(a) * 0.5, 12);
    expect(counterReportRisk(a)).toBeCloseTo(AUDIT.counterReportRisk, 12);
  });

  it('Rang 4: IT, Organigramm, Stellenplan, Homeoffice, Ausgabereste', () => {
    let [a, b] = withAndWithout(4, 'aufsichtsrat');
    a.owned.lizenzen = 3;
    b.owned.lizenzen = 3;
    expect(channelRate(b, 'lizenzen')).toBeCloseTo(channelRate(a, 'lizenzen') * 1.4, 6);
    [a, b] = withAndWithout(4, 'kuratorium');
    expect(unitPrice(b, 'sachgebiet', null)).toBe(
      Math.ceil(unitPrice(a, 'sachgebiet', null) * 0.75),
    );
    [a, b] = withAndWithout(4, 'parlamentarischerAbend');
    expect(offlineEfficiency(b)).toBeCloseTo(offlineEfficiency(a) + 0.15, 12);
    expect(offlineEfficiency(a)).toBeCloseTo(OFFLINE.efficiency, 12);
    [a, b] = withAndWithout(4, 'haushaltsausschuss');
    expect(networkCarryOver(a)).toBe(0);
    expect(networkCarryOver(b)).toBe(0.5);
    b.network.ausgabereste = true;
    expect(networkCarryOver(b)).toBe(0.5);
  });

  it('Rang 4: Planstellen günstiger', () => {
    const s = quietState();
    promoteNow(s, 1);
    attachUnit(s, 'it');
    promoteNow(s, 2);
    promoteNow(s, 3);
    expect(s.rank).toBe(4);
    const post = postPlan(s, OWN_NODE)[0]!;
    const before = postPrice(s, OWN_NODE, post);
    s.network.verdienstnetz = true;
    expect(postPrice(s, OWN_NODE, post)).toBe(Math.ceil(before * 0.75));
  });

  it('gespeicherte Knoten über dem Rang wirken nicht', () => {
    const [a, b] = withAndWithout(2, 'foerderverein');
    expect(networkAuditFactor(b)).toBe(networkAuditFactor(a));
  });
});

describe('Netzwerk: Dauerknoten „Netzwerkpflege“', () => {
  it('Kosten steigen geometrisch: ceil(Grundkosten × Wachstum^Stufe)', () => {
    expect(networkCareCost(0)).toBe(NETWORK_CARE.baseCost);
    for (let level = 0; level < 30; level++) {
      expect(networkCareCost(level)).toBe(
        Math.ceil(NETWORK_CARE.baseCost * NETWORK_CARE.costGrowth ** level),
      );
      expect(networkCareCost(level + 1)).toBeGreaterThanOrEqual(networkCareCost(level));
    }
    expect([0, 1, 2, 3, 4].map(networkCareCost)).toEqual([5, 6, 8, 9, 11]);
  });

  it('erst ab Rang 3, dann beliebig oft; jede Stufe +2 % auf alle Raten', () => {
    const s = atRank(2);
    s.seilschaften = 100;
    expect(canTendNetwork(s)).toBe('rank');
    expect(tendNetwork(s)).toBe('rank');
    s.rank = 3;
    const before = careerMultiplier(s);
    let spent = 0;
    for (let i = 0; i < 5; i++) {
      spent += networkCareCost(s.networkCare);
      expect(tendNetwork(s)).toBe('ok');
    }
    expect(s.networkCare).toBe(5);
    expect(s.seilschaften).toBe(100 - spent);
    expect(networkCareMultiplier(s)).toBeCloseTo(1 + 5 * NETWORK_CARE.ratePerLevel, 12);
    expect(careerMultiplier(s)).toBeCloseTo(before * networkCareMultiplier(s), 9);
    s.seilschaften = networkCareCost(5) - 1;
    expect(tendNetwork(s)).toBe('too-expensive');
    expect(careView(s)).toMatchObject({ status: 'too-expensive', level: 5, shortfall: 1 });
  });

  it('Ausgeben schmälert den passiven Bonus nicht (zählt je erhaltene Seilschaften)', () => {
    const s = atRank(3);
    s.seilschaften = 50;
    s.seilschaftenEarned = 50;
    const passive = seilschaftMultiplier(s);
    unlockNode(s, 'kaminabend');
    tendNetwork(s);
    expect(seilschaftMultiplier(s)).toBe(passive);
    expect(passive).toBeCloseTo(2, 12);
  });

  it('Karte zeigt Stufe und kauft per „Kontakt pflegen“', () => {
    const s = atRank(3);
    s.seilschaften = 5;
    const card = CareCard({ state: s, onTend: () => undefined });
    const json = JSON.stringify(card, (_k, v: unknown) => (typeof v === 'function' ? 'fn' : v));
    expect(json).toContain('Stufe');
    expect(json).toContain('Kontakt pflegen');
  });
});

describe('Netzwerk: Hinweis-Punkt', () => {
  it('meldet sich, wenn ab Rang 3 nur noch die Netzwerkpflege bezahlbar ist', () => {
    const s = atRank(3);
    for (const id of NETWORK_IDS) if (nodeFromRank(NETWORK_BY_ID[id]) <= 3) s.network[id] = true;
    s.seilschaften = NETWORK_CARE.baseCost;
    s.seilschaftenEarned = 99;
    expect(networkSomethingAffordable(s)).toBe(true);
    expect(attentionItems(s).some((i) => i.area === 'netzwerk')).toBe(true);
    s.seilschaften = NETWORK_CARE.baseCost - 1;
    expect(networkSomethingAffordable(s)).toBe(false);
  });
});

describe('Netzwerk: Spielstand', () => {
  it('speichert neue Knoten und Stufen', () => {
    const s = atRank(4);
    s.network.kaminabend = true;
    s.network.aufsichtsrat = true;
    s.networkCare = 7;
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.network.kaminabend).toBe(true);
    expect(loaded.network.aufsichtsrat).toBe(true);
    expect(loaded.networkCare).toBe(7);
  });

  it('lädt alte Spielstände ohne Netzwerkpflege', () => {
    const s = atRank(3);
    s.network.parteibuch = true;
    const raw = JSON.parse(serialize(s, 0));
    delete raw.state.networkCare;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.networkCare).toBe(0);
    expect(loaded.network.parteibuch).toBe(true);
  });

  it('verwirft Unsinn und Knoten über dem Rang', () => {
    const s = atRank(2);
    const raw = JSON.parse(serialize(s, 0));
    raw.state.network = { parteibuch: true, kaminabend: true, aufsichtsrat: true, foo: true };
    raw.state.networkCare = 4;
    let loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.network).toEqual({ parteibuch: true });
    expect(loaded.networkCare).toBe(0);
    raw.state.rank = 3;
    raw.state.networkCare = -3.7;
    loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.network).toEqual({ parteibuch: true, kaminabend: true });
    expect(loaded.networkCare).toBe(0);
    raw.state.networkCare = 'viel';
    expect(deserialize(JSON.stringify(raw)).state.networkCare).toBe(0);
  });
});

describe('Netzwerk: Bot', () => {
  it('kauft nach der Beförderung neue Knoten und steckt den Rest in die Netzwerkpflege', () => {
    const s = atRank(3);
    for (const id of NETWORK_IDS) if (nodeFromRank(NETWORK_BY_ID[id]) === 1) s.network[id] = true;
    s.seilschaften = 100;
    botAfterPromotion(createBot('greedy'), s);
    for (const id of TIER3) expect(s.network[id]).toBe(true);
    expect(s.network.aufsichtsrat).toBeUndefined();
    expect(s.networkCare).toBeGreaterThan(0);
    expect(s.seilschaften).toBeLessThan(networkCareCost(s.networkCare));
  });
});
