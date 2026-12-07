import { describe, expect, it } from 'vitest';
import { CHANNELS, type ChannelDef, type ChannelId } from '../src/content/channels';
import { ORG, ORG_UNIT_TYPES, OWN_UNIT, REFERAT_LEADS } from '../src/content/org';
import { PROJECTS } from '../src/content/projects';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { nextPurchaseFiles, orgRate } from '../src/core/economy';
import {
  attachUnit,
  canAttachUnit,
  childrenOf,
  leadRate,
  orgFilesRate,
  referate,
  unitFiles,
  unitPrice,
  unitRate,
} from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import { canBuy, closeYear, startNextYear } from '../src/core/simulation';
import { orgPlanModel } from '../src/ui/orgPlanModel';
import { quietState } from './helpers';

function rank2State() {
  const s = quietState();
  s.rankSpent = rankDef(1).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e12;
  return s;
}

/** Rang 3 mit zwei Sachgebieten aus Rang 2 (eins mit Zuständigkeit). */
function rank3State() {
  const s = rank2State();
  attachUnit(s, 'it');
  attachUnit(s, null);
  s.rankSpent = rankDef(2).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e12;
  return s;
}

describe('Rang 3: Abteilungsleitung', () => {
  it('ist spielbar, Rang 4 noch nicht', () => {
    expect(rankDef(3).playable).toBe(true);
    expect(rankDef(4).playable).toBe(false);
    expect(rankDef(3).startBudget).toBeGreaterThan(rankDef(2).appraisal[1]);
    expect(rankDef(3).appraisal[1]).toBeGreaterThan(rankDef(3).appraisal[0]);
  });

  it('schaltet die Kanäle und IT-Projekte des Rangs frei', () => {
    const r2 = rank2State();
    const rank3Channels = (CHANNELS as readonly ChannelDef[]).filter((c) => c.minRank === 3);
    expect(rank3Channels.length).toBeGreaterThanOrEqual(5);
    for (const c of rank3Channels) expect(canBuy(r2, c.id as ChannelId)).toBe('locked');
    const s = rank3State();
    s.files = 1e9;
    for (const c of rank3Channels) expect(canBuy(s, c.id as ChannelId)).not.toBe('locked');
    // Preisleiter: jeder Kanal deutlich teurer als der vorige.
    for (let i = 1; i < rank3Channels.length; i++) {
      const ratio = rank3Channels[i]!.basePrice / rank3Channels[i - 1]!.basePrice;
      expect(ratio).toBeGreaterThanOrEqual(3.5);
      expect(ratio).toBeLessThanOrEqual(5);
    }
    expect(PROJECTS.some((p) => p.minRank === 3)).toBe(true);
  });

  it('Zeichnungsbefugnis: ein Vorgang deckt in Rang 3 mehr Euro ab', () => {
    const s = rank3State();
    s.files = 1e9;
    const signing = rankDef(3).signing;
    expect(signing).toBeGreaterThan(rankDef(2).signing);
    const r3 = nextPurchaseFiles(s, 'papierkorb');
    s.rank = 2;
    const r2 = nextPurchaseFiles(s, 'papierkorb');
    expect(r3).toBeLessThanOrEqual(Math.ceil(r2 / signing) + 1);
  });

  it('macht aus Referat Z 4 ein Referat unter der Abteilung, Sachgebiete hängen darunter', () => {
    const s = rank3State();
    const [z4, ...rest] = referate(s);
    expect(rest).toHaveLength(0);
    expect(z4).toMatchObject({ type: 'referat', code: 'Ref. Z 4', lead: REFERAT_LEADS[0] });
    // Struktur bleibt, Besetzung geht (GDD 8.6); das alte Referat zählt als Erbhof.
    expect(z4!.staffed).toBe(false);
    expect(z4!.rank).toBeLessThan(3);
    const sgs = childrenOf(s, z4!.id, 'sachgebiet');
    expect(sgs).toHaveLength(2);
    expect(sgs.every((u) => !u.staffed)).toBe(true);
    expect(sgs[0]!.responsibility).toBe('it');
    // Eigener Knoten ist jetzt die Abteilung.
    expect(orgPlanModel(s).ownName).toBe(OWN_UNIT[3].name);
    expect(leadRate(s)).toBeCloseTo(OWN_UNIT[3].leadRate);
  });

  it('Referate kosten der Reihe nach mehr, Sachgebiete darunter nach Stufe', () => {
    const s = rank3State();
    const p1 = unitPrice(s, 'referat');
    expect(p1).toBe(ORG_UNIT_TYPES.referat.basePrice);
    expect(attachUnit(s, 'oeffentlichkeit', 'referat')).toBe('ok');
    expect(unitPrice(s, 'referat')).toBeGreaterThan(p1);
    const ref21 = referate(s)[1]!;
    expect(ref21.code).toBe('Ref. 21');
    // Sachgebiet unter Ref. 21 (Stufe 1) ist größer und teurer als eins unter Z 4 (Stufe 0).
    const z4 = referate(s)[0]!;
    expect(unitPrice(s, 'sachgebiet', z4.id)).toBe(
      Math.ceil(ORG_UNIT_TYPES.sachgebiet.basePrice * ORG_UNIT_TYPES.sachgebiet.priceGrowth ** 2),
    );
    expect(unitPrice(s, 'sachgebiet', ref21.id)).toBe(
      ORG_UNIT_TYPES.sachgebiet.basePrice * ORG.tierScale,
    );
    expect(attachUnit(s, null, 'sachgebiet', ref21.id)).toBe('ok');
    const sg = childrenOf(s, ref21.id, 'sachgebiet')[0]!;
    expect(sg.code).toBe('SG 21.1');
    expect(unitRate(s, sg)).toBeCloseTo(ORG_UNIT_TYPES.sachgebiet.rate * ORG.tierScale);
    // Mitzeichnung: unter einem besetzten Referat erzeugt das Sachgebiet mehr Vorgänge.
    expect(unitFiles(s, sg)).toBeCloseTo(
      ORG_UNIT_TYPES.sachgebiet.files * ORG.tierFilesScale * (1 + ORG.cosignBonus),
    );
    // Sachgebiete hängen ab Rang 3 nie direkt an der Abteilung.
    expect(canAttachUnit(s, 'sachgebiet', null)).toBe('not-available');
  });

  it('Referat mit Parkinson je besetztem Sachgebiet; Leitungsspanne begrenzt', () => {
    const s = rank3State();
    attachUnit(s, null, 'referat');
    const ref = referate(s)[1]!;
    const before = unitRate(s, ref);
    attachUnit(s, null, 'sachgebiet', ref.id);
    expect(unitRate(s, ref)).toBeCloseTo(before * (1 + ORG.parkinsonPerUnit));
    for (let i = 1; i < ORG_UNIT_TYPES.sachgebiet.slots; i++) {
      expect(attachUnit(s, null, 'sachgebiet', ref.id)).toBe('ok');
    }
    expect(canAttachUnit(s, 'sachgebiet', ref.id)).toBe('no-slot');
    while (canAttachUnit(s, 'referat') === 'ok') attachUnit(s, null, 'referat');
    expect(referate(s)).toHaveLength(ORG_UNIT_TYPES.referat.slots);
    expect(canAttachUnit(s, 'referat')).toBe('no-slot');
  });

  it('Arbeitsgruppen: billig, ohne Zuständigkeit, lösen sich zum Jahreswechsel auf', () => {
    const s = rank3State();
    const before = orgRate(s);
    const filesBefore = orgFilesRate(s);
    expect(unitPrice(s, 'arbeitsgruppe')).toBe(ORG_UNIT_TYPES.arbeitsgruppe.basePrice);
    expect(attachUnit(s, 'it', 'arbeitsgruppe')).toBe('ok');
    const ag = s.org.units.find((u) => u.type === 'arbeitsgruppe')!;
    expect(ag.code.startsWith('AG ')).toBe(true);
    expect(ag.responsibility).toBeNull();
    expect(orgRate(s)).toBeGreaterThan(before);
    expect(orgFilesRate(s)).toBeCloseTo(filesBefore + ORG_UNIT_TYPES.arbeitsgruppe.files);
    closeYear(s);
    startNextYear(s);
    expect(s.org.units.some((u) => u.type === 'arbeitsgruppe')).toBe(false);
    expect(s.news.some((n) => n.includes('Abschlussbericht'))).toBe(true);
  });

  it('Organigramm-Modell zeigt Referate mit Sachgebieten und Arbeitsgruppen', () => {
    const s = rank3State();
    attachUnit(s, null, 'referat');
    attachUnit(s, null, 'arbeitsgruppe');
    const m = orgPlanModel(s);
    expect(m.branches).toHaveLength(2);
    expect(m.branches[0]!.children).toHaveLength(2);
    expect(m.branches[1]!.slots[0]).toMatchObject({ next: true, type: 'sachgebiet' });
    expect(m.slots[0]).toMatchObject({ type: 'referat', next: true, check: 'ok' });
    expect(m.groups).toHaveLength(1);
    expect(m.groupSlots[0]).toMatchObject({ type: 'arbeitsgruppe', next: true });
    expect(m.totalRate).toBeCloseTo(orgRate(s));
  });

  it('Speichern und Laden erhält die Struktur; alte Rang-3-Stände ohne Referat werden umgebaut', () => {
    const s = rank3State();
    attachUnit(s, null, 'referat');
    attachUnit(s, null, 'arbeitsgruppe');
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.org.units).toEqual(s.org.units);

    // Stand ohne Eltern-Angaben (wie aus Rang 2) in Rang 3: Referat Z 4 wird ergänzt.
    const raw = JSON.parse(serialize(s, 0)) as {
      state: { org: { units: Record<string, unknown>[] } };
    };
    raw.state.org.units = raw.state.org.units
      .filter((u) => u.type === 'sachgebiet')
      .map(({ parent: _parent, ...u }) => u);
    const fixed = deserialize(JSON.stringify(raw)).state;
    const refs = referate(fixed);
    expect(refs).toHaveLength(1);
    expect(childrenOf(fixed, refs[0]!.id, 'sachgebiet')).toHaveLength(2);
  });

  it('Rang-2-Stände verlieren keine Sachgebiete und bekommen keine Referate', () => {
    const s = rank2State();
    attachUnit(s, 'it');
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.org.units).toHaveLength(1);
    expect(referate(loaded)).toHaveLength(0);
    expect(loaded.org.units[0]!.parent ?? null).toBeNull();
  });
});
