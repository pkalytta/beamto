import { describe, expect, it } from 'vitest';
import { BALANCE, YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_BY_ID } from '../src/content/channels';
import {
  GLOBAL_PLACEHOLDERS,
  HEADLINE_TEMPLATES,
  HEADLINE_TRIGGERS,
  TRIGGER_PARAMS,
  type HeadlineTrigger,
} from '../src/content/headlines';
import { answerAudit, claimGrant, startAccident, startAudit } from '../src/core/events';
import {
  FILLER_COUNT,
  fillTemplate,
  HEADLINE_MEMORY,
  headline,
  tickHeadlines,
} from '../src/core/headlines';
import { deserialize, serialize } from '../src/core/save';
import { addScandal, commissionReport } from '../src/core/scandal';
import { advance, advanceTicks, buyChannel, startNextYear } from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import { quietState } from './helpers';

const PLACEHOLDER = /\{(\w+)\}/g;

function placeholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1] ?? '');
}

function idsFor(trigger: HeadlineTrigger): string[] {
  return HEADLINE_TEMPLATES.filter((t) => t.triggers.includes(trigger)).map((t) => t.id);
}

describe('Vorlagen für Eilmeldungen', () => {
  it('sind zahlreich und eindeutig benannt', () => {
    expect(HEADLINE_TEMPLATES.length).toBeGreaterThanOrEqual(120);
    const ids = HEADLINE_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('decken jeden Auslöser ab, Füllmeldungen jede Skandal-Stufe', () => {
    for (const trigger of HEADLINE_TRIGGERS) expect(idsFor(trigger).length).toBeGreaterThan(0);
    for (const level of [0, 1, 2, 3] as const) {
      const idle = HEADLINE_TEMPLATES.filter(
        (t) => t.triggers.includes('idle') && t.levels.includes(level),
      );
      expect(idle.length).toBeGreaterThanOrEqual(FILLER_COUNT * 2);
    }
  });

  it('verwenden nur Platzhalter, die ihr Auslöser liefern kann', () => {
    const global = new Set<string>(GLOBAL_PLACEHOLDERS);
    for (const t of HEADLINE_TEMPLATES) {
      expect(t.levels.length, t.id).toBeGreaterThan(0);
      for (const key of placeholders(t.text)) {
        for (const trigger of t.triggers) {
          const allowed = global.has(key) || (TRIGGER_PARAMS[trigger] as string[]).includes(key);
          expect(allowed, `${t.id}: {${key}} bei „${trigger}“`).toBe(true);
        }
      }
    }
  });

  it('lassen sich vollständig ausfüllen', () => {
    const s = createInitialState(3);
    s.spentThisYear = 12_345;
    for (const t of HEADLINE_TEMPLATES) {
      const text = fillTemplate(s, t.text, {
        kanal: 'fachtagung',
        anzahl: 25,
        betrag: 1_234_567,
        n: 3,
        projekt: 'Passwortrichtlinie 2.0',
        firma: 'McKonsult & Partner',
      });
      expect(text, t.id).not.toMatch(/[{}]/);
      expect(text.trim().length, t.id).toBeGreaterThan(10);
    }
  });

  it('formatieren Zahlen deutsch', () => {
    const s = createInitialState(3);
    const text = fillTemplate(s, '{betrag} · {anzahl} · {n}', {
      betrag: 1_234_567,
      anzahl: 1_000,
      n: 2,
    });
    expect(text).toBe('1,23 Mio. € · 1.000 · 2');
  });
});

describe('Generator für Eilmeldungen', () => {
  it('ist mit festem Seed deterministisch', () => {
    const run = (seed: number) => {
      const s = createInitialState(seed);
      const out: string[] = [...s.headlines.filler];
      for (let i = 0; i < 30; i++) out.push(headline(s, 'idle'));
      out.push(headline(s, 'purchase-first', { kanal: 'papierkorb', betrag: 50 }));
      return out;
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it('verändert den Zufall des Spielablaufs nicht', () => {
    const s = createInitialState(5);
    const rng = s.rng;
    for (let i = 0; i < 10; i++) headline(s, 'idle');
    expect(s.rng).toBe(rng);
  });

  it('sperrt kürzlich verwendete Vorlagen', () => {
    const s = createInitialState(11);
    s.headlines.recent = [];
    const pool = HEADLINE_TEMPLATES.filter((t) => t.triggers.includes('idle') && t.levels[0] === 0);
    const draws = Math.min(pool.length, HEADLINE_MEMORY);
    for (let i = 0; i < draws; i++) headline(s, 'idle');
    expect(s.headlines.recent).toHaveLength(draws);
    expect(new Set(s.headlines.recent).size).toBe(draws);
  });

  it('nimmt bei erschöpftem Vorrat die am längsten zurückliegende Vorlage', () => {
    const s = createInitialState(11);
    const ids = idsFor('memory-gap');
    s.headlines.recent = [...ids];
    headline(s, 'memory-gap');
    expect(s.headlines.recent[0]).toBe(ids[ids.length - 1]);
  });

  it('merkt sich höchstens HEADLINE_MEMORY Vorlagen', () => {
    const s = createInitialState(2);
    for (let round = 0; round < 3; round++) {
      for (const trigger of HEADLINE_TRIGGERS) headline(s, trigger);
    }
    expect(s.headlines.recent.length).toBe(HEADLINE_MEMORY);
  });

  it('wählt Füllmeldungen passend zur Skandal-Stufe', () => {
    const s = quietState();
    s.inquiry = { until: Number.POSITIVE_INFINITY, memoryGapUsed: false };
    tickHeadlines(s, { monthBefore: 0, offline: false });
    const level3 = new Set(
      HEADLINE_TEMPLATES.filter((t) => t.triggers.includes('idle') && t.levels.includes(3)).map(
        (t) => t.id,
      ),
    );
    expect(s.headlines.level).toBe(3);
    expect(s.headlines.recent.slice(0, FILLER_COUNT).every((id) => level3.has(id))).toBe(true);
    expect(s.headlines.filler.length).toBeGreaterThan(0);
  });
});

describe('Auslöser', () => {
  it('meldet den ersten Kauf eines Kanals mit Namen', () => {
    const s = quietState();
    s.files = 10;
    expect(buyChannel(s, 'papierkorb')).toBe('ok');
    expect(idsFor('purchase-first')).toContain(s.headlines.recent[0]);
    expect(s.news).toHaveLength(1);
    expect(s.news[0]).toContain(CHANNEL_BY_ID.papierkorb.name);
  });

  it('meldet runde Stückzahlen, aber nicht jeden Kauf', () => {
    const s = quietState();
    s.cash = s.budget = 1e9;
    s.files = 1e9;
    for (let i = 0; i < 9; i++) buyChannel(s, 'papierkorb');
    expect(s.news).toHaveLength(1);
    buyChannel(s, 'papierkorb');
    expect(idsFor('purchase-count')).toContain(s.headlines.recent[0]);
    expect(s.news[0]).toContain('10');
  });

  it('meldet Prüfungen mit dem geprüften Kanal und jede Antwort', () => {
    const s = quietState();
    s.owned.papierkorb = 1;
    s.files = 1e6;
    s.cash = s.budget = 1e9;
    const answers = [
      ['counter-report', 'audit-counter'],
      ['postpone', 'audit-postpone'],
      ['ignore', 'audit-reprimand'],
    ] as const;
    for (const [answer, trigger] of answers) {
      startAudit(s, 'papierkorb');
      expect(idsFor('audit-start')).toContain(s.headlines.recent[0]);
      expect(s.news[0]).toContain(CHANNEL_BY_ID.papierkorb.name);
      answerAudit(s, answer);
      expect(idsFor(trigger), answer).toContain(s.headlines.recent[0]);
    }
    startAudit(s, 'papierkorb');
    answerAudit(s, 'shred');
    expect([...idsFor('audit-shred'), ...idsFor('audit-leak')]).toContain(s.headlines.recent[0]);
  });

  it('meldet Unfall und Behebung', () => {
    const s = quietState();
    s.owned.dienstreise = 1;
    startAccident(s, 'dienstreise');
    expect(idsFor('accident-start')).toContain(s.headlines.recent[0]);
    advanceTicks(s, 61);
    expect(s.accident).toBeNull();
    expect(s.headlines.recent.some((id) => idsFor('accident-fix').includes(id))).toBe(true);
  });

  it('meldet Meilensteine beim Gesamtabfluss nur einmal', () => {
    const s = quietState();
    s.lifetimeSpent = 1_500;
    advance(s, BALANCE.tickSeconds);
    expect(idsFor('milestone-spent')).toContain(s.headlines.recent[0]);
    expect(s.news[0]).toContain('1.000');
    const news = s.news.length;
    advance(s, BALANCE.tickSeconds);
    expect(s.news.length).toBe(news);
    s.lifetimeSpent = 2_000_000;
    advance(s, BALANCE.tickSeconds);
    expect(s.news[0]).toContain('1,00 Mio.');
    expect(s.headlines.milestones).toEqual([1e3, 1e4, 1e5, 1e6]);
  });

  it('meldet 100 % Quote einmal je Haushaltsjahr', () => {
    const s = quietState();
    s.spentThisYear = s.budget;
    s.cash = 0;
    s.lifetimeSpent = 0;
    advance(s, BALANCE.tickSeconds);
    expect(s.headlines.recent.some((id) => idsFor('milestone-quota').includes(id))).toBe(true);
    expect(s.headlines.quotaYear).toBe(s.year);
  });

  it('meldet Skandal-Stufenwechsel und den U-Ausschuss', () => {
    const s = quietState();
    s.scandal = 0.65;
    advance(s, BALANCE.tickSeconds);
    expect(s.headlines.level).toBe(2);
    expect(s.headlines.recent.some((id) => idsFor('scandal-up').includes(id))).toBe(true);
    addScandal(s, 1);
    expect(s.inquiry).not.toBeNull();
    expect(idsFor('inquiry-start')).toContain(s.headlines.recent[0]);
    s.inquiry = { until: s.playTime, memoryGapUsed: false };
    advance(s, BALANCE.tickSeconds);
    expect(s.inquiry).toBeNull();
    expect(s.headlines.recent.some((id) => idsFor('inquiry-end').includes(id))).toBe(true);
  });

  it('meldet Dezemberbeginn und Jahresabschluss', () => {
    const s = quietState();
    s.elapsedInYear = 11 * BALANCE.monthSeconds - 0.05;
    advance(s, BALANCE.tickSeconds);
    expect(s.headlines.recent.some((id) => idsFor('december').includes(id))).toBe(true);
    s.elapsedInYear = YEAR_SECONDS - 0.05;
    advance(s, BALANCE.tickSeconds);
    expect(s.yearEnd).not.toBeNull();
    expect(idsFor('year-end-rest')).toContain(s.headlines.recent[0]);
    startNextYear(s);
    expect(s.headlines.filler.length).toBeGreaterThan(0);
  });

  it('meldet Fördermittel und Gegenmaßnahmen', () => {
    const s = quietState();
    s.grant = { expiresAt: 100 };
    claimGrant(s);
    const grantIds = [...idsFor('grant-rush'), ...idsFor('grant-funds'), ...idsFor('grant-files')];
    expect(grantIds).toContain(s.headlines.recent[0]);
    expect(commissionReport(s)).toBe('ok');
    expect(idsFor('report')).toContain(s.headlines.recent[0]);
  });
});

describe('Spielstand', () => {
  it('ergänzt die Redaktion für alte Spielstände ohne Meldungsflut', () => {
    const s = createInitialState(9);
    s.lifetimeSpent = 5_000_000;
    s.scandal = 0.4;
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.headlines;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.headlines.milestones).toEqual([1e3, 1e4, 1e5, 1e6]);
    expect(loaded.headlines.level).toBe(1);
    expect(loaded.headlines.filler.length).toBeGreaterThan(0);

    const news = loaded.news.length;
    advance(loaded, BALANCE.tickSeconds);
    expect(loaded.news.length).toBe(news);
  });
});
