import { CHANNEL_BY_ID } from '../src/content/channels';
import { describe, expect, it } from 'vitest';
import { BALANCE, OFFLINE, YEAR_SECONDS } from '../src/content/balance';
import { burnRate, filesRate } from '../src/core/economy';
import { startAudit } from '../src/core/events';
import {
  applyOffline,
  canSkipToYearEnd,
  combineReports,
  isDienstschluss,
  skipToYearEnd,
} from '../src/core/offline';
import { createInitialState } from '../src/core/state';
import { quietState } from './helpers';

const HOUR = 60 * 60;

describe('Dienstschluss', () => {
  it('beginnt erst ab der Schwelle', () => {
    expect(isDienstschluss(OFFLINE.thresholdSeconds - 1)).toBe(false);
    expect(isDienstschluss(OFFLINE.thresholdSeconds)).toBe(true);
    expect(isDienstschluss(Number.NaN)).toBe(false);
  });

  it('rechnet die Abwesenheit mit gedrosselter Effizienz an', () => {
    const s = quietState();
    s.owned.sachbearbeitung = 2; // 30 €/s, 0,5 Vorgänge/s
    const rate = burnRate(s);
    const files = filesRate(s);
    const away = 400; // → 100 s Spielzeit, noch im Januar

    const r = applyOffline(s, away);
    expect(r.awaySeconds).toBe(away);
    expect(r.seconds).toBe(away);
    expect(r.capped).toBe(false);
    expect(r.gameSeconds).toBeCloseTo(away * OFFLINE.efficiency, 6);
    expect(r.files).toBeCloseTo(files * away * OFFLINE.efficiency, 6);
    // Ohne Dezember, Presse und Rausch ist die Rate konstant.
    expect(r.spent).toBeCloseTo(rate * away * OFFLINE.efficiency, 6);
    expect(s.elapsedInYear).toBeCloseTo(away * OFFLINE.efficiency, 6);
    expect(r.yearEnded).toBe(false);
    expect(s.yearEnd).toBeNull();
  });

  it('deckelt die angerechnete Zeit auf das Offline-Maximum', () => {
    const a = quietState(3);
    const b = quietState(3);
    a.owned.papierkorb = 1;
    b.owned.papierkorb = 1;

    const ra = applyOffline(a, OFFLINE.maxSeconds + HOUR);
    const rb = applyOffline(b, 3 * 24 * HOUR);
    expect(ra.seconds).toBe(OFFLINE.maxSeconds);
    expect(rb.seconds).toBe(OFFLINE.maxSeconds);
    expect(ra.capped).toBe(true);
    expect(rb.awaySeconds).toBe(3 * 24 * HOUR);
    expect(b).toEqual(a);
    expect(rb.files).toBe(ra.files);
  });

  it('stoppt am 31.12. und lässt den Jahresabschluss offen', () => {
    const s = quietState();
    s.owned.papierkorb = 5;
    s.elapsedInYear = YEAR_SECONDS - 30;

    const r = applyOffline(s, 8 * HOUR);
    expect(r.yearEnded).toBe(true);
    expect(r.gameSeconds).toBeCloseTo(30, 6);
    expect(s.elapsedInYear).toBe(YEAR_SECONDS);
    expect(s.yearEnd).not.toBeNull();
    expect(s.yearEnd?.year).toBe(BALANCE.firstYear);
    // Dezemberfieber gilt auch im Homeoffice.
    expect(r.spent).toBeCloseTo(
      5 * CHANNEL_BY_ID.papierkorb.ratePerUnit * BALANCE.decemberMultiplier * 30,
      6,
    );

    // Solange der Abschluss offen ist, passiert offline nichts mehr.
    const before = structuredClone(s);
    const again = applyOffline(s, 8 * HOUR);
    expect(again.gameSeconds).toBe(0);
    expect(again.yearEnded).toBe(false);
    expect(again.spent).toBe(0);
    expect(again.files).toBe(0);
    expect(s).toEqual(before);
  });

  it('läuft ein ganzes Jahr in wenigen Schritten durch', () => {
    const s = quietState();
    s.owned.kanonenofen = 3;
    const t0 = performance.now();
    const r = applyOffline(s, OFFLINE.maxSeconds);
    expect(performance.now() - t0).toBeLessThan(500);
    expect(r.yearEnded).toBe(true);
    expect(r.gameSeconds).toBeCloseTo(YEAR_SECONDS, 6);
  });

  it('erzeugt keine Ereignisse und lässt Prüfungsfristen ruhen', () => {
    const s = createInitialState(11);
    s.owned.papierkorb = 30;
    s.owned.sachbearbeitung = 3;
    s.playTime = 1_000;
    s.elapsedInYear = 60;
    s.scandal = 0.5;
    startAudit(s, 'papierkorb');
    const left = s.audit!.deadline - s.playTime;

    const r = applyOffline(s, 2_000);
    expect(r.gameSeconds).toBeGreaterThan(400);
    expect(s.accident).toBeNull();
    expect(s.grant).toBeNull();
    expect(s.inquiry).toBeNull();
    expect(s.reprimandsThisYear).toBe(0);
    expect(s.audit?.target).toBe('papierkorb');
    expect(s.audit!.deadline - s.playTime).toBeCloseTo(left, 6);
    // Die Presse hat Feierabend: Der Skandal klingt nur ab.
    expect(s.scandal).toBeLessThan(0.5);
  });

  it('beendet laufende Ereignisse planmäßig', () => {
    const s = quietState();
    s.owned.papierkorb = 2;
    s.rushUntil = 10;
    s.accident = { target: 'papierkorb', variant: 0, until: 20 };
    applyOffline(s, 400);
    expect(s.accident).toBeNull();
    expect(burnRate(s)).toBeCloseTo(2 * CHANNEL_BY_ID.papierkorb.ratePerUnit);
  });

  it('ist deterministisch', () => {
    const make = () => {
      const s = createInitialState(1234);
      s.owned.papierkorb = 10;
      s.owned.sachbearbeitung = 4;
      s.playTime = 500;
      s.elapsedInYear = 200;
      return s;
    };
    const a = make();
    const b = make();
    const ra = applyOffline(a, 3 * HOUR + 17.3);
    const rb = applyOffline(b, 3 * HOUR + 17.3);
    expect(rb).toEqual(ra);
    expect(b).toEqual(a);
  });

  it('ignoriert ungültige Zeiten', () => {
    const s = quietState();
    const before = structuredClone(s);
    for (const t of [-5, 0, Number.NaN, Number.NEGATIVE_INFINITY]) {
      const r = applyOffline(s, t);
      expect(r.gameSeconds).toBe(0);
    }
    expect(s).toEqual(before);
  });

  it('fasst unquittierte Berichte zusammen', () => {
    const a = applyOffline(quietState(), 100);
    const s = quietState();
    s.elapsedInYear = YEAR_SECONDS - 1;
    const b = applyOffline(s, 100);
    const c = combineReports(a, b);
    expect(c.seconds).toBe(200);
    expect(c.yearEnded).toBe(true);
    expect(c.files).toBeCloseTo(a.files + b.files, 9);
  });
});

describe('Vorzeitiger Dienstschluss bei leerer Kasse', () => {
  it('geht nur bei leerer Kasse und springt dann zum 31.12.', () => {
    const s = quietState(5);
    s.owned.sachbearbeitung = 2;
    s.elapsedInYear = YEAR_SECONDS / 2;
    expect(canSkipToYearEnd(s)).toBe(false);
    expect(skipToYearEnd(s)).toBeNull();

    s.cash = 0;
    const filesBefore = s.files;
    expect(canSkipToYearEnd(s)).toBe(true);
    const r = skipToYearEnd(s);
    expect(r?.yearEnded).toBe(true);
    expect(r?.gameSeconds).toBeCloseTo(YEAR_SECONDS / 2, 6);
    expect(s.yearEnd).not.toBeNull();
    // Ungedrosselt: Die Sachbearbeitung erzeugt weiter Vorgänge.
    expect(s.files).toBeGreaterThan(filesBefore);
    expect(canSkipToYearEnd(s)).toBe(false);
  });
});
