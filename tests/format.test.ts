import { describe, expect, it } from 'vitest';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../src/core/format';

/** Ersetzt geschützte Leerzeichen durch normale, damit die Erwartungen lesbar bleiben. */
const plain = (s: string) => s.replace(/\u00a0/g, ' ');

describe('Zahlenformat', () => {
  it('schreibt Beträge unter 1 Mio. aus', () => {
    expect(plain(formatMoney(0))).toBe('0 €');
    expect(plain(formatMoney(18_420))).toBe('18.420 €');
    expect(plain(formatMoney(999_999.9))).toBe('999.999 €');
  });

  it('kürzt große Beträge deutsch ab', () => {
    expect(plain(formatMoney(4_560_000))).toBe('4,56 Mio. €');
    expect(plain(formatMoney(7_809_000_000))).toBe('7,80 Mrd. €');
    expect(plain(formatMoney(1.2e12))).toBe('1,20 Bio. €');
    expect(plain(formatMoney(3.4e15))).toBe('3,40 Brd. €');
    expect(plain(formatMoney(5.6e18))).toBe('5,60 Trio. €');
  });

  it('nutzt ab 10²¹ die wissenschaftliche Schreibweise', () => {
    expect(plain(formatNumber(1.23e21))).toBe('1,23 × 10²¹');
    expect(plain(formatNumber(4.5e42))).toBe('4,50 × 10⁴²');
  });

  it('formatiert Raten und Prozente', () => {
    expect(plain(formatRate(0.2, 'Vorgänge/s'))).toBe('0,2 Vorgänge/s');
    expect(plain(formatRate(312))).toBe('312 €/s');
    expect(plain(formatPercent(0.263))).toBe('26,3 %');
    expect(plain(formatPercent(1, 2))).toBe('100,00 %');
  });

  it('zeigt negative Werte mit echtem Minuszeichen', () => {
    expect(plain(formatMoney(-120))).toBe('−120 €');
  });
});
