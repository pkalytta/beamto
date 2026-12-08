import type { ComponentChild, VNode } from 'preact';
import { describe, expect, it } from 'vitest';
import { NETWORK_IDS } from '../src/content/network';
import { rankDef } from '../src/content/ranks';
import { promotionBudget, seilschaftenForPromotion } from '../src/core/career';
import { closeYear } from '../src/core/simulation';
import { GameController } from '../src/game';
import {
  appraisalView,
  NETWORK_TIERS,
  networkTree,
  nodeView,
  promotionOffer,
  rankLabel,
} from '../src/ui/careerView';
import { NodeCard } from '../src/ui/NetworkDialog';
import { Ernennungsurkunde, YearEndModal } from '../src/ui/YearEndModal';
import { quietState } from './helpers';

/*
 * UI-Tests ohne DOM: Die Komponenten werden als Funktionen aufgerufen und der VNode-Baum durchsucht
 * (Unterkomponenten erscheinen dabei als Knoten mit ihrer Funktion als `type`).
 */

function vnodes(node: ComponentChild): VNode[] {
  if (Array.isArray(node)) return node.flatMap((n: ComponentChild) => vnodes(n));
  if (node === null || typeof node !== 'object' || !('props' in node)) return [];
  const v = node as VNode<{ children?: ComponentChild }>;
  return [v, ...vnodes(v.props.children)];
}

function text(node: ComponentChild): string {
  if (Array.isArray(node)) return node.map((n: ComponentChild) => text(n)).join('');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (node === null || typeof node !== 'object' || !('props' in node)) return '';
  return text((node as VNode<{ children?: ComponentChild }>).props.children);
}

function button(tree: ComponentChild, label: string): VNode<{ onClick?: () => void }> {
  const found = vnodes(tree).find((v) => v.type === 'button' && text(v).includes(label));
  if (!found) throw new Error(`Knopf „${label}“ fehlt`);
  return found as VNode<{ onClick?: () => void }>;
}

function yearEndGame(rankSpent: number): GameController {
  const game = new GameController({ storage: null, seed: () => 1 });
  game.state = quietState();
  game.state.rankSpent = rankSpent;
  closeYear(game.state);
  return game;
}

describe('Netzwerk-Baum: Auslegung', () => {
  const tree = networkTree();
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));

  const all = NETWORK_TIERS.map((tier) => networkTree(tier));

  it('enthält jeden Knoten genau einmal, Eltern vor Kindern', () => {
    expect(NETWORK_TIERS).toEqual([1, 3, 4]);
    expect(all.flatMap((t) => t.nodes.map((n) => n.id)).sort()).toEqual([...NETWORK_IDS].sort());
    tree.nodes.forEach((n, i) => {
      if (n.parent) {
        expect(tree.nodes.findIndex((p) => p.id === n.parent)).toBeLessThan(i);
        expect(byId.get(n.parent)!.depth).toBe(n.depth - 1);
      } else {
        expect(n.depth).toBe(0);
      }
    });
    expect(byId.get('parteibuch')!.depth).toBe(0);
    expect(byId.get('ausgabereste')!.depth).toBe(3);
    expect(tree.levels).toBe(4);
  });

  it('stellt Knoten einer Ebene überschneidungsfrei auf Viertelspalten, Eltern über ihren Kindern', () => {
    for (let level = 0; level < tree.levels; level++) {
      const cols = tree.nodes
        .filter((n) => n.depth === level)
        .map((n) => n.col)
        .sort((a, b) => a - b);
      for (let i = 1; i < cols.length; i++)
        expect(cols[i]! - cols[i - 1]!).toBeGreaterThanOrEqual(1);
    }
    for (const n of tree.nodes) {
      expect(n.col * 4).toBe(Math.round(n.col * 4));
      expect(n.col).toBeGreaterThanOrEqual(0);
      expect(n.col).toBeLessThanOrEqual(tree.columns - 1);
      const kids = tree.nodes.filter((c) => c.parent === n.id).map((c) => c.col);
      if (kids.length > 0) {
        expect(n.col).toBeGreaterThanOrEqual(Math.min(...kids));
        expect(n.col).toBeLessThanOrEqual(Math.max(...kids));
      }
    }
  });

  it('kennt alle Vorgänger-Beziehungen als Fäden', () => {
    expect(tree.edges).toContainEqual({ from: 'parteibuch', to: 'stammtisch' });
    expect(tree.edges).toContainEqual({ from: 'fraktionsdisziplin', to: 'ausgabereste' });
    // Jede Ebene ist ein eigener Baum mit genau einer Wurzel.
    for (const t of all) {
      expect(t.nodes.filter((n) => n.parent === null)).toHaveLength(1);
      expect(t.edges).toHaveLength(t.nodes.length - 1);
    }
  });
});

describe('Netzwerk-Baum: Zustand der Karten', () => {
  it('unterscheidet gesperrt, zu teuer, verfügbar und freigeschaltet', () => {
    const s = quietState();
    expect(nodeView(s, 'parteibuch')).toMatchObject({ status: 'too-expensive', shortfall: 1 });
    expect(nodeView(s, 'stammtisch')).toMatchObject({ status: 'locked', missing: ['Parteibuch'] });
    s.seilschaften = 1;
    expect(nodeView(s, 'parteibuch').status).toBe('ok');
    s.network.parteibuch = true;
    s.seilschaften = 0;
    expect(nodeView(s, 'parteibuch').status).toBe('owned');
    expect(nodeView(s, 'golfclub')).toMatchObject({ status: 'too-expensive', shortfall: 2 });
  });

  it('Karte: „Kontakt knüpfen“ schaltet frei, gesperrte Karten nennen den Vorgänger', () => {
    const game = new GameController({ storage: null, seed: () => 1 });
    game.state = quietState();
    game.state.seilschaften = 3;
    const tree = networkTree();
    const node = (id: string) => tree.nodes.find((n) => n.id === id)!;

    const unlocked: string[] = [];
    const onUnlock = (id: Parameters<GameController['unlockNode']>[0]): void => {
      unlocked.push(id);
      game.unlockNode(id);
    };
    const card = NodeCard({ state: game.state, node: node('parteibuch'), onUnlock });
    button(card, 'Kontakt knüpfen').props.onClick!();
    expect(unlocked).toEqual(['parteibuch']);
    expect(game.state.network.parteibuch).toBe(true);
    expect(game.state.seilschaften).toBe(2);

    const owned = NodeCard({ state: game.state, node: node('parteibuch'), onUnlock });
    expect(text(owned)).toContain('Freigeschaltet');
    expect(vnodes(owned).some((v) => v.type === 'button')).toBe(false);

    const locked = NodeCard({ state: game.state, node: node('ausgabereste'), onUnlock });
    expect(text(locked)).toContain('Vorgänger fehlt (Fraktionsdisziplin)');
    expect(vnodes(locked).some((v) => v.type === 'button')).toBe(false);
  });
});

describe('Beurteilung', () => {
  it('zeigt Stufe, Schwellen und den Rest bis zur nächsten Stufe', () => {
    const s = quietState();
    const [good, outstanding] = rankDef(1).appraisal;
    s.rankSpent = good / 2;
    const v = appraisalView(s);
    expect(v).toMatchObject({ level: 0, short: 'entspricht', progress: 0.5 });
    expect(v.next).toEqual({ short: 'übertrifft', from: good, missing: good / 2 });
    expect(v.steps.map((x) => x.from)).toEqual([0, good, outstanding]);
    s.rankSpent = outstanding;
    expect(appraisalView(s).next).toBeNull();
    expect(rankLabel(2)).toBe('Referatsleiter:in, A16');
  });
});

describe('Beförderung im Jahresabschluss', () => {
  it('bietet nichts an, solange das Jahr läuft oder die Beurteilung nicht reicht', () => {
    const s = quietState();
    s.rankSpent = rankDef(1).appraisal[1];
    expect(promotionOffer(s)).toBeNull();
    expect(promotionOffer(yearEndGame(0).state)).toBeNull();
  });

  it('„übertrifft“: Wegloben mit Hinweis auf weniger Seilschaften', () => {
    const game = yearEndGame(rankDef(1).appraisal[0]);
    const offer = promotionOffer(game.state);
    expect(offer).toMatchObject({ kind: 'offer', appraisal: 1, early: true });
    if (offer?.kind !== 'offer') throw new Error('Angebot erwartet');
    expect(offer.to.title).toBe('Referatsleiter:in');
    expect(offer.seilschaften).toBe(seilschaftenForPromotion(game.state));
    expect(offer.seilschaftenIfOutstanding).toBeGreaterThan(offer.seilschaften);
    expect(offer.budget).toBe(promotionBudget(game.state));
  });

  it('„herausragend“: reguläre Beförderung, kein Hinweis', () => {
    const offer = promotionOffer(yearEndGame(rankDef(1).appraisal[1]).state);
    expect(offer).toMatchObject({ kind: 'offer', appraisal: 2, early: false });
    expect(offer?.kind === 'offer' && offer.seilschaftenIfOutstanding).toBeNull();
  });

  it('meldet im höchsten spielbaren Rang den fehlenden Stellenplan', () => {
    const game = yearEndGame(rankDef(1).appraisal[1]);
    game.promote();
    game.state.rankSpent = rankDef(2).appraisal[0];
    closeYear(game.state);
    game.promote();
    expect(game.state.rank).toBe(3);
    game.state.rankSpent = rankDef(3).appraisal[0];
    closeYear(game.state);
    game.promote();
    expect(game.state.rank).toBe(4);
    game.state.rankSpent = rankDef(4).appraisal[0];
    closeYear(game.state);
    expect(promotionOffer(game.state)).toEqual({ kind: 'max-rank', appraisal: 1 });
    expect(text(YearEndModal({ game }))).toContain('noch nicht genehmigt');
    game.state.rankSpent = 0;
    expect(promotionOffer(game.state)).toBeNull();
  });

  it('zeigt die Ernennungsurkunde nur, wenn befördert werden kann', () => {
    const plain = yearEndGame(0);
    const tree = YearEndModal({ game: plain });
    expect(vnodes(tree).some((v) => v.type === Ernennungsurkunde)).toBe(false);
    expect(text(tree)).toContain('Neues Haushaltsjahr beginnen');

    const game = yearEndGame(rankDef(1).appraisal[1]);
    const withOffer = vnodes(YearEndModal({ game })).find((v) => v.type === Ernennungsurkunde);
    expect(withOffer).toBeDefined();
  });

  it('„Beförderung annehmen“ befördert, „Im Amt bleiben“ beginnt das Jahr im alten Rang', () => {
    const urkunde = (game: GameController) => {
      const offer = promotionOffer(game.state);
      if (offer?.kind !== 'offer') throw new Error('Angebot erwartet');
      return Ernennungsurkunde({ game, offer, year: game.state.yearEnd!.year });
    };

    const promoted = yearEndGame(rankDef(1).appraisal[0]);
    const doc = urkunde(promoted);
    expect(text(doc)).toContain('Wegloben');
    expect(text(doc)).toContain('Kanäle, Anträge und Budget übernimmt die Nachfolge');
    button(doc, 'Beförderung annehmen').props.onClick!();
    expect(promoted.state.rank).toBe(2);
    expect(promoted.state.yearEnd).toBeNull();
    expect(promoted.state.promotions).toHaveLength(1);

    const stays = yearEndGame(rankDef(1).appraisal[1]);
    const doc2 = urkunde(stays);
    expect(text(doc2)).not.toContain('Wegloben');
    button(doc2, 'Im Amt bleiben').props.onClick!();
    expect(stays.state.rank).toBe(1);
    expect(stays.state.yearEnd).toBeNull();
    expect(stays.state.rankSpent).toBe(rankDef(1).appraisal[1]);
  });
});
