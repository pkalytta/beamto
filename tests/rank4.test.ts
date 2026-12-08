import { describe, expect, it } from 'vitest';
import { CHANNEL_IDS, CHANNELS, type ChannelDef, type ChannelId } from '../src/content/channels';
import { ABTEILUNGEN, duplicateBonus, ORG, STABSSTELLEN } from '../src/content/org';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { consultingCategoryFactor } from '../src/core/consultingState';
import { orgRate } from '../src/core/economy';
import {
  abteilungen,
  attachUnit,
  canAttachUnit,
  childrenOf,
  referate,
  responsibilityFactor,
  stabsstellen,
  unitPrice,
} from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import { buyChannel, closeYear } from '../src/core/simulation';
import { computeLayout, LEVEL_SHIFT, type OwnedCounts } from '../src/scene/layout';
import { doorTitle, nameContext } from '../src/scene/nameTexts';
import { occupiedRects } from '../src/scene/surroundingsLayout';
import { orgPlanModel } from '../src/ui/orgPlanModel';
import { quietState } from './helpers';

function promoteNow(s: ReturnType<typeof quietState>, from: number) {
  s.rankSpent = rankDef(from).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e15;
}

/** Rang 4 nach regulärem Weg: Rang 2 mit Sachgebiet, Rang 3 mit zweitem Referat. */
function rank4State() {
  const s = quietState();
  promoteNow(s, 1);
  attachUnit(s, 'it');
  promoteNow(s, 2);
  attachUnit(s, null, 'referat');
  promoteNow(s, 3);
  return s;
}

function owned(partial: Partial<Record<ChannelId, number>> = {}): OwnedCounts {
  return Object.fromEntries(CHANNEL_IDS.map((id) => [id, partial[id] ?? 0])) as OwnedCounts;
}

function layoutOf(s: ReturnType<typeof quietState>, counts: OwnedCounts = owned()) {
  return computeLayout(counts, {
    rank: s.rank,
    units: s.org.units.map((u) => ({
      code: u.code,
      staffed: u.staffed,
      type: u.type,
      id: u.id,
      parent: u.parent ?? null,
    })),
  });
}

describe('Rang 4: Vizepräsidium', () => {
  it('ist spielbar, Rang 5 noch nicht', () => {
    expect(rankDef(4).playable).toBe(true);
    expect(rankDef(4).appointment).toBeTruthy();
    expect(rankDef(5).playable).toBe(false);
  });

  it('schaltet sechs Kanäle frei, Preise etwa ×4 je Stufe ab rund 2 Mio. €', () => {
    const r4 = (CHANNELS as readonly ChannelDef[]).filter((c) => c.minRank === 4);
    expect(r4).toHaveLength(6);
    expect(r4[0]!.basePrice).toBe(2_000_000);
    for (let i = 1; i < r4.length; i++) {
      const step = r4[i]!.basePrice / r4[i - 1]!.basePrice;
      expect(step).toBeGreaterThan(3.5);
      expect(step).toBeLessThan(4.5);
    }
  });

  it('macht aus der alten Abteilung die Abteilung 2 mit allen Referaten', () => {
    const s = rank4State();
    expect(s.rank).toBe(4);
    const abts = abteilungen(s);
    expect(abts).toHaveLength(1);
    expect(abts[0]!.code).toBe(ABTEILUNGEN[0].code);
    expect(abts[0]!.staffed).toBe(false);
    const refs = referate(s);
    expect(refs).toHaveLength(2);
    expect(refs.every((r) => r.parent === abts[0]!.id)).toBe(true);
  });

  it('Abteilungen bringen eigene Referate, Stabsstellen feste Zuständigkeiten', () => {
    const s = rank4State();
    expect(canAttachUnit(s, 'abteilung', null)).toBe('ok');
    const price2 = unitPrice(s, 'abteilung', null);
    expect(attachUnit(s, null, 'abteilung')).toBe('ok');
    expect(unitPrice(s, 'abteilung', null)).toBeGreaterThan(price2);
    const abt1 = abteilungen(s)[1]!;
    expect(abt1.code).toBe(ABTEILUNGEN[1].code);
    expect(attachUnit(s, 'bau', 'referat', abt1.id)).toBe('ok');
    const ref = childrenOf(s, abt1.id, 'referat')[0]!;
    expect(ref.code).toBe(`Ref. ${ABTEILUNGEN[1].referate[0]}`);
    // Sachgebiete hängen weiter an Referaten, nicht an Abteilungen.
    expect(canAttachUnit(s, 'sachgebiet', abt1.id)).toBe('not-available');
    expect(attachUnit(s, null, 'sachgebiet', ref.id)).toBe('ok');

    expect(attachUnit(s, 'oeffentlichkeit', 'stabsstelle')).toBe('ok');
    const stab = stabsstellen(s)[0]!;
    expect(stab.code).toBe(STABSSTELLEN[0].code);
    expect(stab.responsibility).toBe(STABSSTELLEN[0].responsibility);
  });

  it('Organigramm-Modell zeigt Abteilungen und Stabsstellen', () => {
    const s = rank4State();
    attachUnit(s, null, 'abteilung');
    attachUnit(s, null, 'stabsstelle');
    const m = orgPlanModel(s);
    expect(m.divisions).toHaveLength(2);
    expect(m.divisions[0]!.branches).toHaveLength(2);
    expect(m.divisions[1]!.slots[0]).toMatchObject({ type: 'referat', next: true });
    expect(m.staffs).toHaveLength(1);
    expect(m.staffSlots[0]).toMatchObject({ type: 'stabsstelle', next: true });
    expect(m.branches).toHaveLength(0);
    expect(m.totalRate).toBeCloseTo(orgRate(s));
  });

  it('Rechenzentrum kostet beim Kauf Vorgänge, Digitalisierungsoffensive stärkt die Beratung', () => {
    const s = rank4State();
    s.files = 1e9;
    const before = s.files;
    s.approved.rechenzentrum = true;
    expect(buyChannel(s, 'rechenzentrum')).toBe('ok');
    expect(s.files).toBeLessThan(before * 0.96);
    const factor = consultingCategoryFactor(s);
    s.files = 1e12;
    s.approved.digitaloffensive = true;
    expect(buyChannel(s, 'digitaloffensive')).toBe('ok');
    expect(consultingCategoryFactor(s)).toBeGreaterThan(factor);
  });

  it('Doppelzuständigkeit bringt ab Rang 4 nur noch wenig, Vorgänge decken mehr ab', () => {
    expect(ORG.duplicateBonus).toBeLessThan(ORG.duplicateBonusEarly);
    expect(duplicateBonus(3)).toBe(ORG.duplicateBonusEarly);
    expect(duplicateBonus(4)).toBe(ORG.duplicateBonus);
    const s = rank4State();
    expect(attachUnit(s, 'it', 'referat')).toBe('ok');
    expect(attachUnit(s, 'it', 'referat')).toBe('ok');
    const n = s.org.units.filter((u) => u.staffed && u.responsibility === 'it').length;
    expect(n).toBeGreaterThanOrEqual(2);
    expect(responsibilityFactor(s, 'it')).toBeCloseTo(
      1 + ORG.responsibilityBonus + ORG.duplicateBonus * (n - 1),
    );
    expect(rankDef(4).signing).toBeGreaterThan(rankDef(3).signing * 10);
    expect(rankDef(4).appraisal[0]).toBeLessThan(rankDef(4).appraisal[1]);
  });

  it('Speichern und Laden erhält Abteilungen; ältere Ränge verlieren Rang-4-OEs', () => {
    const s = rank4State();
    attachUnit(s, null, 'abteilung');
    attachUnit(s, null, 'stabsstelle');
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.org.units).toEqual(s.org.units);

    const raw = JSON.parse(serialize(s, 0)) as { state: { rank: number } };
    raw.state.rank = 3;
    const r3 = deserialize(JSON.stringify(raw)).state;
    expect(r3.org.units.some((u) => u.type === 'abteilung' || u.type === 'stabsstelle')).toBe(
      false,
    );
    expect(referate(r3).every((r) => r.parent == null)).toBe(true);
  });
});

describe('Rang 4: Gebäudeflügel in der Szene', () => {
  it('stapelt zwei Obergeschosse über dem Erdgeschoss, Abteilung 2 bleibt unten', () => {
    const s = rank4State();
    attachUnit(s, null, 'abteilung');
    attachUnit(s, null, 'abteilung');
    for (const abt of abteilungen(s).slice(1)) attachUnit(s, null, 'referat', abt.id);
    attachUnit(s, null, 'stabsstelle');
    const layout = layoutOf(s, owned({ kantine: 3, efuhrpark: 2, rechenzentrum: 1 }));
    expect(layout.floors.map((f) => f.level)).toEqual([0, 1, 2]);
    const al = layout.rooms.filter((r) => r.kind === 'abteilungsleitung');
    expect(al.map((r) => [r.sign, r.level])).toEqual([
      ['AL 2', 0],
      ['AL 1', 1],
      ['AL 3', 2],
    ]);
    const vp = layout.rooms.find((r) => r.kind === 'vizepraesidium')!;
    expect(vp.level).toBe(2);
    expect(vp.x).toBe(-2 * LEVEL_SHIFT);
    expect(layout.rooms.filter((r) => r.kind === 'kantine').every((r) => r.level === 0)).toBe(true);
    expect(layout.rooms.find((r) => r.kind === 'rechenzentrum')!.level).toBe(1);
    expect(layout.rooms.find((r) => r.kind === 'stabsflur')!.sign).toBe(STABSSTELLEN[0].code);
    // Referate der Abteilung 2 im Erdgeschoss, die der übrigen oben
    const refRooms = layout.rooms.filter((r) => r.kind === 'referatsleitung');
    expect(refRooms.filter((r) => r.level === 0)).toHaveLength(1);
    expect(refRooms.filter((r) => r.level > 0)).toHaveLength(2);
    // Stabile, eindeutige Kennungen
    const ids = [...layout.rooms, ...layout.vacant].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    const objIds = layout.objects.map((o) => o.id);
    expect(new Set(objIds).size).toBe(objIds.length);
    // Erster Leerstand (Beratung) liegt im Erdgeschoss
    expect(layout.vacant.find((r) => r.kind === 'leerstand')!.level).toBe(0);
    // Obergeschosse decken keinen Boden der Liegenschaft
    expect(occupiedRects(layout).every((r) => r.x >= 0 && r.y >= 0)).toBe(true);
  });

  it('Türschilder: Abteilungsleitungen nennen ihre Leitung, das Vizepräsidium die Spielfigur', () => {
    const s = rank4State();
    attachUnit(s, null, 'abteilung');
    const ctx = nameContext(s);
    const al1 = doorTitle({ kind: 'abteilungsleitung', sign: 'AL 1' }, ctx)!;
    expect(al1.person).toBe(ABTEILUNGEN[1].lead);
    expect(al1.title).toBe(ABTEILUNGEN[1].long);
    const vp = doorTitle({ kind: 'vizepraesidium', sign: 'VP' }, ctx)!;
    expect(vp.person).toContain(ctx.player);
  });

  it('lässt Rang 3 unverändert (keine Stockwerke)', () => {
    const r3 = computeLayout(owned({ kantine: 5 }), { rank: 3, units: [] });
    expect(r3.floors).toHaveLength(0);
    expect(r3.rooms.some((r) => r.kind === 'kantine')).toBe(false);
    expect([...r3.rooms, ...r3.vacant].every((r) => r.level === 0)).toBe(true);
  });
});
