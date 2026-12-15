import { XMAS_TICKER } from '../content/xmas';

/*
 * Weihnachts-Gimmicks (GDD 14): Alles Kosmetische (Baum, Mützen, Flurfunk, Ticker, Lametta-Easter-Egg) hängt am
 * echten Datum der Geräteuhr, unabhängig vom Spielkalender und ohne Wirkung auf den Spielkern. Reine Funktionen
 * mit dem Datum als Parameter, damit sie testbar bleiben. Im Dev-Server schaltet `?xmas=1` die Zeit außerhalb des
 * Advents ein und `?xmas=0` aus; im Produktions-Build zählt nur das Datum.
 */

/** Zeitraum: 1. bis 26. Dezember (Monat 11, Tage einschließlich). */
export const XMAS_SEASON = { month: 11, firstDay: 1, lastDay: 26 } as const;

/** Liegt `date` im Zeitraum der Weihnachts-Gimmicks? */
export function isXmasSeason(date: Date): boolean {
  const day = date.getDate();
  return (
    date.getMonth() === XMAS_SEASON.month &&
    day >= XMAS_SEASON.firstDay &&
    day <= XMAS_SEASON.lastDay
  );
}

/** Schalter aus der Adresszeile: `xmas=1` an, `xmas=0` aus, sonst null (Datum entscheidet). */
export function parseXmasOverride(search: string): boolean | null {
  const value = new URLSearchParams(search).get('xmas');
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return null;
}

/** Schalter nur im Dev-Server (im Produktions-Build immer null). */
function devOverride(): boolean | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  return parseXmasOverride(location.search);
}

/** Weihnachtszeit nach Geräteuhr, im Dev-Server mit `?xmas=…` übersteuerbar. */
export function xmasActive(date: Date = new Date(), override = devOverride()): boolean {
  return override ?? isXmasSeason(date);
}

/** So viele Advents-Meldungen zeigt der Ticker je Tag. */
export const XMAS_TICKER_PER_DAY = 2;

/** Advents-Meldungen für den Ticker: je Tag eine andere Auswahl, nur im Zeitraum. */
export function xmasGags(date: Date, active = xmasActive(date)): string[] {
  if (!active) return [];
  const start = ((date.getDate() - 1) * XMAS_TICKER_PER_DAY) % XMAS_TICKER.length;
  return Array.from(
    { length: XMAS_TICKER_PER_DAY },
    (_, i) => XMAS_TICKER[(start + i) % XMAS_TICKER.length]!,
  );
}

/** Klicks auf den Weihnachtsbaum bis zum Lametta-Regen (Easter Egg) und höchster Abstand dazwischen (ms). */
export const TREE_TAPS = 24;
export const TREE_TAP_GAP_MS = 2000;

/** Zählt Klicks auf den Baum: liefert true beim 24. Klick in Folge (danach beginnt die Zählung neu). */
export class TapCounter {
  private taps = 0;
  private last = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly needed = TREE_TAPS,
    private readonly gapMs = TREE_TAP_GAP_MS,
  ) {}

  get count(): number {
    return this.taps;
  }

  tap(now: number): boolean {
    this.taps = now - this.last <= this.gapMs ? this.taps + 1 : 1;
    this.last = now;
    if (this.taps < this.needed) return false;
    this.taps = 0;
    return true;
  }
}

/** Wuchsstufe des Weihnachtsbaums nach Rang: 1 Topfpflanze mit Lametta … 4 Riesenbaum. */
export function treeStage(rank: number): 1 | 2 | 3 | 4 {
  return Math.min(Math.max(Math.floor(rank), 1), 4) as 1 | 2 | 3 | 4;
}
