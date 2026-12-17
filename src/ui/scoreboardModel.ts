import { PROJECT_BY_ID } from '../content/projects';
import { rankDef } from '../content/ranks';
import { formatMoney, formatNumber } from '../core/format';
import type { BoardRow, ScoreCategory, ScoreValues } from '../net/scoreRules';

/*
 * Anzeige der Bestenliste (M10): Werte und Zusätze je Kategorie als Text. Rein, ohne DOM.
 */

/** Name eines Projekts aus seiner Kennung (unbekannte Kennungen aus neueren Versionen bleiben lesbar). */
export function projectName(id: string | null): string {
  if (!id) return '–';
  const def = (PROJECT_BY_ID as Readonly<Record<string, { name: string } | undefined>>)[id];
  return def?.name ?? 'Vorhaben ohne Aktenzeichen';
}

/** „1 Haushaltsjahr“, „3 Haushaltsjahre“; nach „nach“ und „in“ im Dativ: „3 Dienstjahren“. */
function years(n: number, word = 'Haushaltsjahr', dative = false): string {
  return `${formatNumber(n)} ${n === 1 ? word : `${word}e${dative ? 'n' : ''}`}`;
}

/** Wert und Zusatz einer Zeile. */
export function rowText(category: ScoreCategory, row: BoardRow): { value: string; extra: string } {
  const extra = row.extra;
  switch (category) {
    case 'gesamt':
      return {
        value: formatMoney(row.value),
        extra: typeof extra === 'number' ? `in ${years(extra, 'Dienstjahr', true)}` : '',
      };
    case 'abfluss':
    case 'dezember':
      return {
        value: formatMoney(row.value),
        extra: typeof extra === 'number' ? `HJ ${extra}` : '',
      };
    case 'befoerderung':
      return {
        value: `${rankDef(row.value).title} (Rang ${row.value})`,
        extra: typeof extra === 'number' ? `nach ${years(extra, 'Dienstjahr', true)}` : '',
      };
    case 'ruegen':
      return {
        value: `${formatNumber(row.value)} ${row.value === 1 ? 'Rüge' : 'Rügen'}`,
        extra: typeof extra === 'number' ? `in ${years(extra, 'Dienstjahr', true)}` : '',
      };
    case 'grossprojekt':
      return {
        value: years(row.value),
        extra: projectName(typeof extra === 'string' ? extra : null),
      };
  }
}

/** Eigene Werte als Zeilen für den Meldebogen („Übermittelt werden …“). */
export function submissionLines(v: ScoreValues): [string, string][] {
  return [
    ['Gesamtverbrennung', v.gesamt === null ? '–' : formatMoney(v.gesamt)],
    [
      'Höchster Jahresabfluss',
      v.abfluss === null ? '–' : `${formatMoney(v.abfluss)} (HJ\u00a0${v.abflussJahr})`,
    ],
    [
      'Bester Dezember',
      v.dezember === null ? '–' : `${formatMoney(v.dezember)} (HJ\u00a0${v.dezemberJahr})`,
    ],
    [
      'Höchster Rang',
      v.rang === null
        ? '–'
        : `Rang\u00a0${v.rang} nach ${years(v.rangJahre ?? 0, 'Dienstjahr', true)}`,
    ],
    ['Rügen insgesamt', formatNumber(v.ruegen)],
    [
      'Ältestes laufendes Projekt',
      v.projektJahre === null ? '–' : `${projectName(v.projekt)}, ${years(v.projektJahre)}`,
    ],
    ['Abgeschlossene Haushaltsjahre', formatNumber(v.dienstjahre)],
  ];
}
