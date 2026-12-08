import { describe, expect, it } from 'vitest';
import { STAFFING } from '../src/content/balance';
import { CHANNEL_BY_ID, channelsForRank } from '../src/content/channels';
import { OWN_POSTS, POST_BY_ID, POSTS, UNIT_POSTS } from '../src/content/staffing';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { approvalFiles, channelRate, filesRate, orgRate } from '../src/core/economy';
import { attachUnit } from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import {
  advance,
  approveChannel,
  canBuy,
  channelUnlocked,
  closeYear,
} from '../src/core/simulation';
import {
  brakeActive,
  canFillPost,
  fillAllPosts,
  fillPost,
  OWN_NODE,
  planFillAll,
  postAt,
  postPlan,
  postPrice,
  postStatus,
  signingDiscount,
  staffFilesRate,
  staffingAvailable,
  workingCount,
} from '../src/core/staffing';
import { orgPlanModel } from '../src/ui/orgPlanModel';
import { runCampaign } from '../scripts/sim/run';
import { quietState } from './helpers';

function rank2State() {
  const s = quietState();
  s.rankSpent = rankDef(1).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e12;
  s.budget = 1e12;
  return s;
}

/** Alle Planstellen des eigenen Knotens sofort besetzen (befristet, damit ohne Bewerbungsfrist). */
function fillOwn(s: ReturnType<typeof rank2State>) {
  for (const id of postPlan(s, OWN_NODE)) expect(fillPost(s, OWN_NODE, id, 'tarif')).toBe('ok');
}

describe('Stellenplan: Inhalte', () => {
  it('hat eindeutige Planstellen mit Laufbahn, Preis und Wirkung', () => {
    const ids = POSTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of POSTS) {
      expect(p.price).toBeGreaterThan(0);
      expect(p.rate).toBeGreaterThan(0);
      expect(p.grade).toMatch(/^[AB]\d+$/);
      if (p.tarif) expect(p.tarif).toMatch(/^E\d+$/);
      else expect(p.laufbahn).toBe('b');
    }
    // Der einfache Dienst löst je eine Bremse; B-Stellen erst in Rang 3.
    const brakes = POSTS.filter((p) => 'brake' in p).map((p) => p.laufbahn);
    expect(brakes).toEqual(['einfach', 'einfach', 'einfach']);
    expect(OWN_POSTS[2].some((id) => POST_BY_ID[id].laufbahn === 'b')).toBe(false);
    expect(OWN_POSTS[3].some((id) => POST_BY_ID[id].laufbahn === 'b')).toBe(true);
    expect(UNIT_POSTS.arbeitsgruppe).toEqual([]);
  });
});

describe('Stellenplan: Rang 1 bleibt, ab Rang 2 ersetzt er die Bürosachbearbeitung', () => {
  it('Rang 1: Kanal kaufbar, keine Planstellen, keine Bremse', () => {
    const s = quietState();
    s.cash = 1e9;
    s.files = 100;
    expect(staffingAvailable(s)).toBe(false);
    expect(channelsForRank(1)).toContain('sachbearbeitung');
    expect(canBuy(s, 'sachbearbeitung')).toBe('ok');
    expect(postPlan(s, OWN_NODE)).toEqual([]);
    expect(brakeActive(s, 'hausmeisterei')).toBe(false);
    expect(approvalFiles(s, 'gutachten')).toBe(CHANNEL_BY_ID.gutachten.approvalFiles);
  });

  it('ab Rang 2: Kanal weg, Planstellen da', () => {
    const s = rank2State();
    expect(channelsForRank(2)).not.toContain('sachbearbeitung');
    expect(channelsForRank(3)).not.toContain('sachbearbeitung');
    expect(channelUnlocked(s, 'sachbearbeitung')).toBe(false);
    expect(canBuy(s, 'sachbearbeitung')).toBe('locked');
    expect(postPlan(s, OWN_NODE)).toEqual(OWN_POSTS[2]);
  });
});

describe('Stellenplan: besetzen', () => {
  it('Ausschreibung: zahlt sofort, besetzt nach der Bewerbungsfrist, dann Vorgänge', () => {
    const s = rank2State();
    fillOwn(s); // Poststelle: keine Bremse auf Vorgänge
    s.org.posts = s.org.posts.filter((p) => p.post !== 'geschaeftszimmer');
    const cash = s.cash;
    const filesBefore = filesRate(s);
    expect(fillPost(s, OWN_NODE, 'geschaeftszimmer')).toBe('ok');
    expect(s.cash).toBe(cash - postPrice(s, OWN_NODE, 'geschaeftszimmer'));
    const post = postAt(s, OWN_NODE, 'geschaeftszimmer');
    expect(postStatus(s, post)).toBe('advertised');
    expect(post?.holder).toMatch(/\S/);
    expect(filesRate(s)).toBe(filesBefore);
    expect(canFillPost(s, OWN_NODE, 'geschaeftszimmer')).toBe('occupied');
    s.playTime += STAFFING.advertSeconds;
    expect(postStatus(s, post)).toBe('filled');
    expect(filesRate(s)).toBeCloseTo(filesBefore + POST_BY_ID.geschaeftszimmer.files);
  });

  it('Tarif: sofort besetzt, läuft ab, Kettenbefristung mit derselben Person', () => {
    const s = rank2State();
    expect(fillPost(s, OWN_NODE, 'grundsatz', 'tarif')).toBe('ok');
    const first = postAt(s, OWN_NODE, 'grundsatz')!;
    expect(postStatus(s, first)).toBe('filled');
    expect(first.chain).toBe(1);
    const rate = orgRate(s);
    s.playTime += STAFFING.contractSeconds;
    advance(s, 0.1);
    expect(postStatus(s, postAt(s, OWN_NODE, 'grundsatz'))).toBe('expired');
    expect(s.org.expiredContracts).toBe(1);
    expect(s.news.some((n) => n.includes('Befristung ausgelaufen'))).toBe(true);
    expect(orgRate(s)).toBeLessThan(rate);
    for (let n = 2; n <= 3; n++) {
      expect(fillPost(s, OWN_NODE, 'grundsatz', 'tarif')).toBe('ok');
      const again = postAt(s, OWN_NODE, 'grundsatz')!;
      expect(again.holder).toBe(first.holder);
      expect(again.chain).toBe(n);
      s.playTime += STAFFING.contractSeconds;
    }
    expect(s.news.some((n) => n.includes('Kettenbefristung'))).toBe(true);
    // B-Stellen gibt es nicht befristet.
    expect(canFillPost(s, OWN_NODE, 'stabsstelle', 'tarif')).toBe('not-available');
  });

  it('Stellenbesetzungssperre: in der Haushaltssperre nur befristet', () => {
    const s = rank2State();
    s.politics.freezeUntil = s.playTime + 100;
    expect(canFillPost(s, OWN_NODE, 'hausmeisterei', 'beamte')).toBe('frozen');
    expect(canFillPost(s, OWN_NODE, 'hausmeisterei', 'tarif')).toBe('ok');
  });

  it('Stellen arbeiten nur in besetzten OEs, Preise wachsen mit der Stufe', () => {
    const s = rank2State();
    attachUnit(s, null);
    const sg = s.org.units[0]!;
    expect(postPlan(s, sg.id)).toEqual(UNIT_POSTS.sachgebiet);
    expect(postPrice(s, sg.id, 'sb-a6')).toBe(POST_BY_ID['sb-a6'].price);
    fillPost(s, sg.id, 'sb-a6', 'tarif');
    expect(staffFilesRate(s)).toBeCloseTo(POST_BY_ID['sb-a6'].files);
    sg.staffed = false;
    expect(staffFilesRate(s)).toBe(0);
    expect(canFillPost(s, sg.id, 'sb-a8')).toBe('unit-vacant');
  });

  it('ohne Geld oder im Jahresabschluss geht nichts', () => {
    const s = rank2State();
    s.cash = 0;
    expect(canFillPost(s, OWN_NODE, 'botendienst')).toBe('not-enough-cash');
    s.cash = 1e9;
    closeYear(s);
    expect(canFillPost(s, OWN_NODE, 'botendienst')).toBe('year-closed');
  });
});

describe('Stellenplan: weiche Bremse und Zeichnungsbefugnis', () => {
  it('ohne Hausmeisterei laufen Öfen langsamer, andere Kanäle nicht', () => {
    const s = rank2State();
    s.owned.kanonenofen = 3;
    s.owned.dienstreise = 3;
    const oven = channelRate(s, 'kanonenofen');
    const travel = channelRate(s, 'dienstreise');
    fillPost(s, OWN_NODE, 'hausmeisterei', 'tarif');
    expect(channelRate(s, 'kanonenofen')).toBeCloseTo(oven / (1 - STAFFING.brake));
    expect(channelRate(s, 'dienstreise')).toBeCloseTo(travel);
  });

  it('ohne Poststelle weniger Vorgänge', () => {
    const s = rank2State();
    const before = filesRate(s);
    fillPost(s, OWN_NODE, 'poststelle', 'tarif');
    const withPost = filesRate(s);
    // Bremse weg (÷ 0,8) und dazu die eigenen Vorgänge der Poststelle.
    expect(withPost).toBeGreaterThan(before / (1 - STAFFING.brake));
    expect(brakeActive(s, 'poststelle')).toBe(false);
  });

  it('Genehmigungen: Botendienst fehlt teurer, Zeichnungsbefugnis billiger', () => {
    const s = rank2State();
    const base = CHANNEL_BY_ID.imagefilm.approvalFiles!;
    expect(approvalFiles(s, 'imagefilm')).toBe(Math.ceil(base * (1 + STAFFING.brake)));
    fillPost(s, OWN_NODE, 'botendienst', 'tarif');
    expect(approvalFiles(s, 'imagefilm')).toBe(base);
    attachUnit(s, null);
    const sg = s.org.units[0]!;
    fillPost(s, sg.id, 'sb-a11', 'tarif');
    expect(signingDiscount(s)).toBe(STAFFING.signingDiscount);
    const cost = Math.ceil(base * (1 - STAFFING.signingDiscount));
    expect(approvalFiles(s, 'imagefilm')).toBe(cost);
    s.files = cost;
    expect(approveChannel(s, 'imagefilm')).toBe('ok');
    expect(s.files).toBe(0);
  });
});

describe('Stellenplan: Beförderung und Spielstand', () => {
  it('Beförderung: Besetzung geht, mit Vetternwirtschaft bleiben Beamtenstellen', () => {
    for (const keep of [false, true]) {
      const s = rank2State();
      if (keep) s.network.vetternwirtschaft = true;
      fillOwn(s);
      fillPost(s, OWN_NODE, 'hausmeisterei'); // ersetzt nichts: schon besetzt
      s.org.posts = s.org.posts.filter((p) => p.post !== 'hausmeisterei');
      fillPost(s, OWN_NODE, 'hausmeisterei');
      s.playTime += STAFFING.advertSeconds;
      s.rankSpent = rankDef(2).appraisal[1];
      closeYear(s);
      promote(s);
      expect(s.rank).toBe(3);
      expect(s.org.posts.map((p) => p.post)).toEqual(keep ? ['hausmeisterei'] : []);
    }
  });

  it('Speichern und Laden behält Planstellen, Unsinn fällt weg', () => {
    const s = rank2State();
    fillOwn(s);
    const raw = JSON.parse(serialize(s, 0));
    raw.state.org.posts.push(
      { unit: 99, post: 'sb-a6', holder: 'X', mode: 'beamte', from: 0 },
      { unit: 0, post: 'gibtsnicht' },
      { unit: 0, post: 'stabsstelle', holder: 'Y', mode: 'beamte', from: 0 },
    );
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.org.posts).toEqual(s.org.posts);
    expect(loaded.org.hires).toBe(s.org.hires);
  });

  it('alter Spielstand ab Rang 2: Bürosachbearbeitung wird in Planstellen übergeleitet', () => {
    const s = rank2State();
    attachUnit(s, null);
    const raw = JSON.parse(serialize(s, 0));
    delete raw.state.org.posts;
    delete raw.state.org.hires;
    raw.state.owned.sachbearbeitung = 13;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.owned.sachbearbeitung).toBe(0);
    // 13 Einheiten wollen vier Stellen; im mittleren Dienst gibt es hier drei (Geschäftszimmer, A6, A8).
    expect(Math.ceil(13 / STAFFING.unitsPerPost)).toBe(4);
    expect(workingCount(loaded, 'mittel')).toBe(3);
    expect(loaded.org.posts.map((p) => `${p.unit}:${p.post}`)).toEqual([
      '0:geschaeftszimmer',
      `${s.org.units[0]!.id}:sb-a6`,
      `${s.org.units[0]!.id}:sb-a8`,
    ]);
    expect(loaded.news[0]).toContain(
      '13 Bürosachbearbeitungen auf 3 Planstellen übergeleitet, 1 in den',
    );
  });

  it('Überhang: mehr Einheiten als Stellen', () => {
    const s = rank2State();
    const raw = JSON.parse(serialize(s, 0));
    raw.state.owned.sachbearbeitung = 40;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(workingCount(loaded)).toBe(1);
    expect(loaded.news[0]).toContain('Personalüberhang');
  });

  it('Rang 1 bleibt beim Laden unverändert', () => {
    const s = quietState();
    s.owned.sachbearbeitung = 7;
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.owned.sachbearbeitung).toBe(7);
    expect(loaded.org.posts).toEqual([]);
  });
});

describe('Stellenplan: Organigramm und Bot', () => {
  it('ORGA-PLAN zeigt Planstellen mit Besoldungsgruppe, Inhaber:in und Bremsen', () => {
    const s = rank2State();
    attachUnit(s, null);
    fillPost(s, OWN_NODE, 'grundsatz', 'tarif');
    const m = orgPlanModel(s);
    expect(m.ownPosts.map((p) => p.id)).toEqual(OWN_POSTS[2]);
    const ref = m.ownPosts.find((p) => p.id === 'grundsatz')!;
    expect(ref.grade).toBe('E13');
    expect(ref.holder).toMatch(/\S/);
    expect(ref.title).toMatch(/^Referent(in|:in)? für Grundsatzfragen$/);
    expect(ref.until).toMatch(/^\d\d\.\d\d\.\d{4}$/);
    expect(m.units[0]!.posts.map((p) => p.grade)).toEqual(['A6', 'A8', 'A11']);
    expect(m.brakes.filter((b) => b.active)).toHaveLength(3);
    expect(m.postFilled).toBe(1);
    expect(m.postCount).toBe(OWN_POSTS[2].length + UNIT_POSTS.sachgebiet.length);
  });

  it('der Bot besetzt ab Rang 2 Planstellen statt Bürosachbearbeitung zu kaufen', () => {
    let maxPosts = 0;
    runCampaign({
      strategy: 'active',
      seed: 1,
      years: 2,
      startRank: 2,
      onTick: (s) => {
        expect(s.owned.sachbearbeitung).toBe(0);
        maxPosts = Math.max(maxPosts, workingCount(s));
      },
    });
    expect(maxPosts).toBeGreaterThan(OWN_POSTS[2].length);
  });
});

describe('Stellenplan: alle Stellen einer OE besetzen', () => {
  function rank3WithReferat() {
    const s = rank2State();
    s.rankSpent = rankDef(2).appraisal[1];
    closeYear(s);
    promote(s);
    s.cash = 1e12;
    s.budget = 1e12;
    expect(attachUnit(s, null, 'referat', null)).toBe('ok');
    // Das neue (besetzte) Referat; Referat Z 4 aus Rang 2 ist nach der Beförderung neu ausgeschrieben.
    const ref = s.org.units.filter((u) => u.type === 'referat' && u.staffed).at(-1)!;
    expect(attachUnit(s, null, 'sachgebiet', ref.id)).toBe('ok');
    expect(attachUnit(s, null, 'sachgebiet', ref.id)).toBe('ok');
    return { s, ref };
  }

  it('besetzt die Stellen des Referats und seiner Sachgebiete', () => {
    const { s, ref } = rank3WithReferat();
    const plan = planFillAll(s, ref.id);
    const sgs = s.org.units.filter((u) => u.parent === ref.id);
    const expected =
      postPlan(s, ref.id).length + sgs.reduce((n, u) => n + postPlan(s, u.id).length, 0);
    expect(plan.open).toBe(expected);
    expect(plan.posts).toHaveLength(expected);
    const cash = s.cash;
    expect(fillAllPosts(s, ref.id)).toBe(expected);
    expect(cash - s.cash).toBeCloseTo(plan.cost);
    expect(planFillAll(s, ref.id).open).toBe(0);
  });

  it('eigener Knoten: nur seine Stellen oder das ganze Haus', () => {
    const { s, ref } = rank3WithReferat();
    const own = planFillAll(s, OWN_NODE, 'unit');
    expect(own.open).toBe(postPlan(s, OWN_NODE).length);
    expect(own.posts.every((p) => p.unit === OWN_NODE)).toBe(true);
    const house = planFillAll(s, OWN_NODE);
    expect(house.open).toBe(own.open + planFillAll(s, ref.id).open);
    fillAllPosts(s, OWN_NODE);
    expect(planFillAll(s, OWN_NODE).open).toBe(0);
  });

  it('besetzt nur so viel, wie die Kasse hergibt', () => {
    const { s, ref } = rank3WithReferat();
    const first = planFillAll(s, ref.id).posts[0]!;
    s.cash = postPrice(s, first.unit, first.post);
    const plan = planFillAll(s, ref.id);
    expect(plan.posts.length).toBeGreaterThanOrEqual(1);
    expect(plan.posts.length).toBeLessThan(plan.open);
    expect(plan.cost).toBeLessThanOrEqual(postPrice(s, first.unit, first.post));
  });
});
