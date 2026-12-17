import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/content/balance';
import { MAX_RANK as GAME_MAX_RANK } from '../src/content/ranks';
import { PROJECT_IDS } from '../src/content/projects';
import { playerFullName, rollPlayerName } from '../src/core/names';
import { createInitialState, type GameState, type YearRecord } from '../src/core/state';
import {
  checkPseudonym,
  checkBehoerde,
  checkSubmission,
  checkValues,
  FIRST_YEAR,
  hasAnyScore,
  isBlockedPseudonym,
  MAX_RANK,
  PSEUDONYM_MAX,
  suggestPseudonym,
  type ScoreValues,
} from '../src/net/scoreRules';
import { scoreValues } from '../src/net/scoreValues';
import {
  errorMessage,
  fetchBoard,
  newSaveKey,
  parseRegistrations,
  ScoresError,
  scoresUrl,
  submitScores,
  UNREACHABLE,
  withRegistration,
} from '../src/net/scoresClient';
import { projectName, rowText, submissionLines } from '../src/ui/scoreboardModel';
import { runCampaign } from '../scripts/sim/run';

function year(y: number, over: Partial<YearRecord> = {}): YearRecord {
  return {
    year: y,
    budget: 1000,
    spent: 1000,
    quota: 1,
    rest: 0,
    reprimands: 0,
    peakScandal: 0,
    nextBudget: 1000,
    decemberSpent: 100,
    clicks: 0,
    specialFunds: 0,
    inquiries: 0,
    emptiedAt: null,
    ...over,
  };
}

function values(over: Partial<ScoreValues> = {}): ScoreValues {
  return {
    dienstjahre: 3,
    gesamt: null,
    abfluss: null,
    abflussJahr: null,
    dezember: null,
    dezemberJahr: null,
    rang: null,
    rangJahre: null,
    ruegen: 0,
    projektJahre: null,
    projekt: null,
    ...over,
  };
}

describe('Bestenliste: Kennzahlen aus dem Spielstand', () => {
  it('neues Spiel: nichts zu melden', () => {
    const v = scoreValues(createInitialState(1));
    expect(v).toEqual(values({ dienstjahre: 0 }));
    expect(hasAnyScore(v)).toBe(false);
    expect(checkValues(v).ok).toBe(true);
  });

  it('nimmt Rekorde, Beförderung, Rügen und das älteste laufende Projekt', () => {
    const s: GameState = createInitialState(1);
    s.history = [
      year(2027, { spent: 40_000, decemberSpent: 9_000, reprimands: 2 }),
      year(2028, { spent: 80_000, decemberSpent: 30_000, reprimands: 1 }),
      year(2029, { spent: 70_000, decemberSpent: 31_000 }),
    ];
    s.year = 2030;
    s.lifetimeSpent = 205_000;
    s.reprimandsThisYear = 3;
    s.promotions = [
      { year: 2028, fromRank: 1, toRank: 2, appraisal: 1, rankSpent: 1, seilschaften: 1 },
    ];
    s.projects.active = [
      {
        uid: 4,
        def: 'opendata',
        type: 'it',
        phase: 0,
        elapsed: 0,
        vendor: null,
        changeRequests: 0,
        queue: 0,
        startedYear: 2029,
      },
      {
        uid: 2,
        def: 'passwort',
        type: 'it',
        phase: 1,
        elapsed: 0,
        vendor: null,
        changeRequests: 0,
        queue: 0,
        startedYear: 2028,
      },
    ];
    const v = scoreValues(s);
    expect(v).toEqual({
      dienstjahre: 3,
      gesamt: 205_000,
      abfluss: 80_000,
      abflussJahr: 2028,
      dezember: 31_000,
      dezemberJahr: 2029,
      rang: 2,
      rangJahre: 2,
      ruegen: 6,
      projektJahre: 3,
      projekt: 'passwort',
    });
    expect(checkValues(v)).toEqual({ ok: true, value: v });

    // Zum Jahresabschluss stehen die Rügen schon im Lebenslauf und zählen nicht doppelt.
    s.history.push(year(2030, { reprimands: 3 }));
    s.yearEnd = s.history[3]!;
    expect(scoreValues(s).ruegen).toBe(6);
  });

  it('bleibt über einen echten Spielverlauf plausibel (Balancing-Bot)', () => {
    const problems = new Set<string>();
    let ticks = 0;
    let last: ScoreValues | null = null;
    runCampaign({
      strategy: 'active',
      seed: 1,
      years: 6,
      onTick: (state) => {
        if (++ticks % 500 !== 0 && !state.yearEnd) return;
        const v = scoreValues(state);
        const check = checkValues(v);
        if (!check.ok) problems.add(`${check.error} ${JSON.stringify(v)}`);
        last = v;
      },
    });
    expect([...problems]).toEqual([]);
    expect(last).not.toBeNull();
    expect(last!.abfluss).toBeGreaterThan(0);
  }, 30_000);
});

describe('Bestenliste: Prüfung im Spiel und auf dem Server', () => {
  it('Grenzwerte passen zum Spiel', () => {
    expect(FIRST_YEAR).toBe(BALANCE.firstYear);
    expect(MAX_RANK).toBe(GAME_MAX_RANK);
    for (const id of PROJECT_IDS) expect(id).toMatch(/^[a-z0-9-]{1,32}$/);
  });

  it('Pseudonym: Länge, Zeichen, Adressen, Anstand', () => {
    expect(checkPseudonym('  Kim   Fristlos ')).toEqual({ ok: true, value: 'Kim Fristlos' });
    expect(checkPseudonym('Dr. Jürgen Weiß-Öztürk')).toMatchObject({ ok: true });
    expect(checkPseudonym('Referent:in 4711')).toMatchObject({ ok: true });
    expect(checkPseudonym('ab').ok).toBe(false);
    expect(checkPseudonym('x'.repeat(PSEUDONYM_MAX + 1)).ok).toBe(false);
    expect(checkPseudonym('12345').ok).toBe(false);
    expect(checkPseudonym('<script>').ok).toBe(false);
    expect(checkPseudonym('Kim@Amt').ok).toBe(false);
    expect(checkPseudonym('www.amt-shop').ok).toBe(false);
    expect(checkPseudonym('meinshop.com').ok).toBe(false);
    expect(checkPseudonym('Arschgeige').ok).toBe(false);
    expect(checkPseudonym('F1CK dich').ok).toBe(false);
    expect(checkPseudonym('Admin').ok).toBe(false);
    expect(checkPseudonym(42).ok).toBe(false);
    // Kein Fehlalarm bei erfundenen Beamtennamen.
    expect(isBlockedPseudonym('Marschall Schussel')).toBe(false);
    expect(isBlockedPseudonym('Ignazio Hurtig')).toBe(false);
  });

  it('Vorschläge aus erfundenen Spielernamen sind gültig', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const p = rollPlayerName(seed * 7919, seed);
      const full = [seed % 3 === 0 ? 'Prof. Dr.' : '', p.first, p.last].filter(Boolean).join(' ');
      const suggestion = suggestPseudonym(full, p.last);
      expect(checkPseudonym(suggestion), `${full} → ${suggestion}`).toMatchObject({ ok: true });
    }
    const s = createInitialState(5);
    expect(suggestPseudonym(playerFullName(s))).toBe(playerFullName(s));
    expect(suggestPseudonym('Prof. Dr. Annegret Stempelmann-Überbürokratisch')).toBe('Annegret');
    expect(suggestPseudonym('!!')).toBe('Amtsperson');
  });

  it('Kennzahlen: Zusammenhänge werden geprüft', () => {
    expect(checkValues(values({ abfluss: 100, abflussJahr: 2028 })).ok).toBe(true);
    expect(checkValues(values({ abfluss: 100, abflussJahr: 2030 })).ok).toBe(false);
    expect(checkValues(values({ abfluss: 100, abflussJahr: null })).ok).toBe(false);
    expect(checkValues(values({ abfluss: Number.NaN, abflussJahr: 2027 })).ok).toBe(false);
    expect(
      checkValues(values({ abfluss: 10, abflussJahr: 2027, dezember: 11, dezemberJahr: 2027 })).ok,
    ).toBe(false);
    expect(checkValues(values({ dezember: 11, dezemberJahr: 2027 })).ok).toBe(false);
    expect(checkValues(values({ rang: 2, rangJahre: 1 })).ok).toBe(true);
    expect(checkValues(values({ rang: 3, rangJahre: 1 })).ok).toBe(false);
    expect(checkValues(values({ rang: 1, rangJahre: 1 })).ok).toBe(false);
    expect(checkValues(values({ rang: 2, rangJahre: 4 })).ok).toBe(false);
    expect(checkValues(values({ ruegen: 400 })).ok).toBe(true);
    expect(checkValues(values({ ruegen: 401 })).ok).toBe(false);
    expect(checkValues(values({ ruegen: 1.5 })).ok).toBe(false);
    expect(checkValues(values({ projektJahre: 4, projekt: 'flughafen' })).ok).toBe(true);
    expect(checkValues(values({ projektJahre: 5, projekt: 'flughafen' })).ok).toBe(false);
    expect(checkValues(values({ projektJahre: 2, projekt: 'DROP TABLE' })).ok).toBe(false);
    expect(checkValues(null).ok).toBe(false);
  });

  it('Meldebogen: Schlüssel, Version und etwas zu melden', () => {
    const ok = {
      key: 'a'.repeat(32),
      pseudonym: 'Kim Fristlos',
      version: '0.0.1',
      values: values({ ruegen: 1 }),
    };
    expect(checkSubmission(ok)).toMatchObject({ ok: true });
    expect(checkSubmission({ ...ok, key: 'A'.repeat(32) }).ok).toBe(false);
    expect(checkSubmission({ ...ok, version: 'x y' }).ok).toBe(false);
    const empty = checkSubmission({ ...ok, values: values() });
    expect(empty).toMatchObject({ ok: false });
  });
});

describe('Bestenliste: Verbindung', () => {
  it('Server-Adresse aus der Umgebung, ohne Adresse keine Bestenliste', () => {
    expect(scoresUrl({})).toBe('');
    expect(scoresUrl({ VITE_SCORES_URL: '  ' })).toBe('');
    expect(scoresUrl({ VITE_SCORES_URL: 'javascript:alert(1)' })).toBe('');
    expect(scoresUrl({ VITE_SCORES_URL: 'https://scores.amt.ky6.dev/' })).toBe(
      'https://scores.amt.ky6.dev',
    );
  });

  it('Schlüssel und gemerkte Meldungen', () => {
    expect(newSaveKey()).toMatch(/^[0-9a-f]{32}$/);
    expect(newSaveKey()).not.toBe(newSaveKey());
    expect(newSaveKey((b) => b.fill(255))).toBe('f'.repeat(32));

    expect(parseRegistrations(null)).toEqual({ games: {} });
    expect(parseRegistrations('{kaputt')).toEqual({ games: {} });
    const raw = JSON.stringify({
      games: {
        '1': { key: 'b'.repeat(32), id: 'c'.repeat(20), pseudonym: 'Kim', at: 5 },
        '2': { key: 'zu kurz' },
        '3': { key: 'd'.repeat(32), id: 'falsch' },
      },
    });
    expect(parseRegistrations(raw)).toEqual({
      games: {
        '1': { key: 'b'.repeat(32), id: 'c'.repeat(20), pseudonym: 'Kim', at: 5 },
        '3': { key: 'd'.repeat(32), id: null, pseudonym: null, at: null },
      },
    });
    let all = { games: {} };
    for (let i = 0; i < 25; i++) {
      all = withRegistration(all, String(i), {
        key: 'e'.repeat(32),
        id: null,
        pseudonym: null,
        at: i,
      });
    }
    expect(Object.keys(all.games)).toHaveLength(20);
    expect(Object.keys(all.games)[0]).toBe('5');
  });

  const okSubmission = {
    key: 'a'.repeat(32),
    pseudonym: 'Kim Fristlos',
    version: '0.0.1',
    values: values({ ruegen: 2 }),
  };

  it('sendet nur geprüfte Meldebögen', async () => {
    let calls = 0;
    const fetchFn = async (): Promise<Response> => {
      calls++;
      return new Response('{}');
    };
    await expect(
      submitScores({ ...okSubmission, pseudonym: 'x' }, { base: 'http://s', fetchFn }),
    ).rejects.toThrow(/mindestens/);
    expect(calls).toBe(0);
    let sent: { url: string; init: RequestInit | undefined } | null = null;
    const ok = await submitScores(okSubmission, {
      base: 'http://s',
      fetchFn: async (url, init) => {
        sent = { url, init };
        return new Response(
          JSON.stringify({ id: 'f'.repeat(20), places: { ruegen: 1 }, totals: {} }),
        );
      },
    });
    expect(ok.places.ruegen).toBe(1);
    expect(sent!.url).toBe('http://s/scores');
    expect(sent!.init?.method).toBe('POST');
    expect(JSON.parse(String(sent!.init?.body))).toEqual(okSubmission);
  });

  it('übersetzt Fehler in freundliche Meldungen', async () => {
    await expect(fetchBoard('abfluss', null, { base: '' })).rejects.toThrow(UNREACHABLE);
    await expect(
      fetchBoard('abfluss', null, {
        base: 'http://s',
        fetchFn: () => Promise.reject(new TypeError('Failed to fetch')),
      }),
    ).rejects.toThrow(UNREACHABLE);
    const rejected = submitScores(okSubmission, {
      base: 'http://s',
      fetchFn: async () =>
        new Response(JSON.stringify({ error: 'Rügen nicht plausibel.' }), { status: 400 }),
    });
    await expect(rejected).rejects.toThrow('Rügen nicht plausibel.');
    await expect(rejected).rejects.toBeInstanceOf(ScoresError);
    expect(errorMessage(429, null)).toMatch(/zehn Minuten/);
    expect(errorMessage(500, 'Stacktrace')).toBe(UNREACHABLE);
  });

  it('bricht nach dem Zeitlimit ab', async () => {
    const hanging = (_url: string, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('abgebrochen')));
      });
    await expect(
      fetchBoard('ruegen', 'c'.repeat(20), { base: 'http://s', fetchFn: hanging, timeoutMs: 10 }),
    ).rejects.toThrow(UNREACHABLE);
  });
});

describe('Bestenliste: Anzeige', () => {
  const row = (value: number, extra: number | string | null) => ({
    place: 1,
    id: 'a'.repeat(20),
    pseudonym: 'Kim',
    value,
    extra,
  });

  it('beschriftet Werte je Kategorie', () => {
    expect(rowText('abfluss', row(1_000_000, 2031)).extra).toBe('HJ 2031');
    expect(rowText('befoerderung', row(3, 6))).toEqual({
      value: 'Abteilungsleiter:in (Rang 3)',
      extra: 'nach 6 Dienstjahren',
    });
    expect(rowText('ruegen', row(1, 1))).toEqual({ value: '1 Rüge', extra: 'in 1 Dienstjahr' });
    expect(rowText('grossprojekt', row(2, 'passwort'))).toEqual({
      value: '2 Haushaltsjahre',
      extra: 'Passwortrichtlinie 2.0',
    });
    expect(projectName('aus-der-zukunft')).toBe('Vorhaben ohne Aktenzeichen');
  });

  it('Behördenname: frei wählbar, leer heißt keiner', () => {
    const sub = {
      key: 'a'.repeat(32),
      pseudonym: 'Kim Fristlos',
      version: '0.0.1',
      values: values({ ruegen: 2 }),
    };
    expect(checkBehoerde(undefined)).toEqual({ ok: true, value: null });
    expect(checkBehoerde('   ')).toEqual({ ok: true, value: null });
    expect(checkBehoerde('  Landesamt  für Restmittel ')).toEqual({
      ok: true,
      value: 'Landesamt für Restmittel',
    });
    expect(checkBehoerde('Amt').ok).toBe(true);
    expect(checkBehoerde('A').ok).toBe(false);
    expect(checkBehoerde('x'.repeat(41)).ok).toBe(false);
    expect(checkBehoerde('Amt www.beispiel.de').ok).toBe(false);
    expect(checkSubmission({ ...sub, behoerde: 'Amt <script>' }).ok).toBe(false);
    const ok = checkSubmission({ ...sub, behoerde: 'Oberste Abflussbehörde' });
    expect(ok.ok && ok.value.behoerde).toBe('Oberste Abflussbehörde');
  });

  it('Gesamtverbrennung: nicht kleiner als das beste Jahr', () => {
    expect(checkValues(values({ gesamt: 5_000, abfluss: 4_000, abflussJahr: 2027 })).ok).toBe(true);
    expect(checkValues(values({ gesamt: 3_000, abfluss: 4_000, abflussJahr: 2027 })).ok).toBe(
      false,
    );
    expect(checkValues({ ...values(), gesamt: undefined }).ok).toBe(true);
  });

  it('listet alles, was übermittelt wird', () => {
    const lines = submissionLines(values({ rang: 2, rangJahre: 4, ruegen: 3 }));
    expect(lines.map(([label]) => label)).toEqual([
      'Gesamtverbrennung',
      'Höchster Jahresabfluss',
      'Bester Dezember',
      'Höchster Rang',
      'Rügen insgesamt',
      'Ältestes laufendes Projekt',
      'Abgeschlossene Haushaltsjahre',
    ]);
    expect(lines[3]?.[1]).toBe('Rang\u00a02 nach 4 Dienstjahren');
  });
});
