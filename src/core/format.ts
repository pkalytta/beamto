/**
 * Deutsche Zahlenformatierung (TECH.md Abschnitt 5).
 * Unter 1 Mio. werden Beträge ausgeschrieben, darüber mit Kurzformen.
 */

const NBSP = '\u00a0';

const integer = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const twoDecimals = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SUFFIXES: readonly [number, string][] = [
  [1e18, 'Trio.'],
  [1e15, 'Brd.'],
  [1e12, 'Bio.'],
  [1e9, 'Mrd.'],
  [1e6, 'Mio.'],
];

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

/** Formatiert eine Zahl ohne Einheit: 18.420 · 4,56 Mio. · 1,23 × 10²¹ */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);

  if (abs >= 1e21) {
    const [mantissa = '0', exponent = '0'] = abs.toExponential(2).split('e');
    const exp = String(Number(exponent))
      .split('')
      .map((ch) => SUPERSCRIPT[ch] ?? ch)
      .join('');
    return `${sign}${mantissa.replace('.', ',')}${NBSP}×${NBSP}10${exp}`;
  }

  for (const [threshold, suffix] of SUFFIXES) {
    if (abs >= threshold) {
      // Abrunden statt runden, damit 999.999.999 nicht als „1.000,00 Mio.“ erscheint.
      // Das kleine Epsilon fängt Fließkommafehler ab (4,56 × 100 = 455,999…).
      const scaled = Math.floor((abs / threshold) * 100 + 1e-6) / 100;
      return `${sign}${twoDecimals.format(scaled)}${NBSP}${suffix}`;
    }
  }

  return `${sign}${integer.format(Math.floor(abs))}`;
}

/** Geldbetrag: 18.420 € · 4,56 Mio. € */
export function formatMoney(value: number): string {
  return `${formatNumber(value)}${NBSP}€`;
}

/** Rate pro Sekunde. Kleine Raten mit einer Nachkommastelle: 0,2 €/s · 312 €/s */
export function formatRate(value: number, unit = '€/s'): string {
  const abs = Math.abs(value);
  const body = abs > 0 && abs < 10 ? oneDecimal.format(value) : formatNumber(value);
  return `${body}${NBSP}${unit}`;
}

const factorFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

/** Multiplikator: ×2 · ×1,25 */
export function formatFactor(factor: number): string {
  return `×${factorFormat.format(factor)}`;
}

/** Faktor als prozentuale Änderung: 0,7 → −30 % · 1,15 → +15 % */
export function formatChange(factor: number): string {
  const pct = Math.round((factor - 1) * 100);
  const sign = pct < 0 ? '−' : '+';
  return `${sign}${integer.format(Math.abs(pct))}${NBSP}%`;
}

/** Quote als Prozent: 26,3 % (Anteil 0,263). */
export function formatPercent(share: number, decimals: 0 | 1 | 2 = 1): string {
  const fmt = decimals === 2 ? twoDecimals : decimals === 1 ? oneDecimal : integer;
  return `${fmt.format(share * 100)}${NBSP}%`;
}
