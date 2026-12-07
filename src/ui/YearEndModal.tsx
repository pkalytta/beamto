import { SCANDAL } from '../content/balance';
import { formatMoney, formatPercent } from '../core/format';
import type { GameController } from '../game';

/** Haushaltsabschlussbericht am 31.12. (Vorab-Version; die Stitch-Gestaltung folgt in M6). */
export function YearEndModal({ game }: { game: GameController }) {
  const r = game.state.yearEnd;
  if (!r) return null;

  const complete = r.quota >= 1 - 1e-9;
  const change = r.budget > 0 ? r.nextBudget / r.budget - 1 : 0;
  const rows: [string, string][] = [
    ['Haushaltsansatz', formatMoney(r.budget)],
    ['Mittelabfluss', formatMoney(r.spent)],
    ['Mittelabflussquote', formatPercent(Math.min(r.quota, 9.99), 2)],
    ['Haushaltsrest', formatMoney(r.rest)],
    ['Rügen des Rechnungshofs', String(r.reprimands)],
    ['Höchster Skandalstand', formatPercent(r.peakScandal, 0)],
  ];
  const graubuch = r.peakScandal >= SCANDAL.levelThresholds[1];

  return (
    <div
      class="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="year-end-title"
    >
      <article class="paper sheet relative w-full max-w-lg p-6">
        <p class="text-sm text-ink-blue">Az.: HH-{r.year}/ABSCHLUSS</p>
        <h2 id="year-end-title" class="font-display text-[24px] leading-7">
          Haushaltsabschlussbericht <span class="font-pc text-[32px]">{r.year}</span>
        </h2>
        <p class="mb-4 text-sm">Bundesamt für Mittelabfluss · Titel 526 01</p>

        <dl class="relative mb-4">
          {rows.map(([label, value]) => (
            <div class="flex items-baseline gap-2 py-1">
              <dt>{label}</dt>
              <span class="flex-1 border-b-2 border-dotted border-paper-line" />
              <dd class="font-bold tabular-nums">{value}</dd>
            </div>
          ))}
          <p
            class={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 border-[3px] border-double bg-paper/70 px-3 py-1 text-center font-display text-[24px] leading-7 whitespace-nowrap uppercase ${
              complete ? 'border-stamp-green text-stamp-green' : 'border-stamp-red text-stamp-red'
            }`}
          >
            {complete ? 'Vollständig abgeflossen' : 'Haushaltsrest – Kürzung'}
          </p>
        </dl>

        {graubuch && (
          <p class="mb-4 border-2 border-ink bg-pc-face p-2 text-sm">
            <span class="mr-2 bg-ink px-1 font-display text-base text-paper uppercase">
              Graubuch
            </span>
            Sie wurden im „Graubuch der Steuerverschwendung“ des Steuerzahlervereins erwähnt.
            Glückwunsch zur Sichtbarkeit.
          </p>
        )}

        <div class="mb-4 border-2 border-ink bg-folder-beige p-3">
          <p class="text-sm">Neuer Haushaltsansatz {r.year + 1}:</p>
          <p class="font-pc text-[32px] leading-8 tabular-nums">
            {formatMoney(r.nextBudget)}{' '}
            <span class={change >= 0 ? 'text-stamp-green' : 'text-stamp-red'}>
              ({change >= 0 ? '+' : '−'}
              {formatPercent(Math.abs(change), 1)})
            </span>
          </p>
          <p class="mt-1 text-sm text-ink-blue italic">
            {complete
              ? 'Bemerkung des Rechnungshofs: Keine Beanstandungen. Bedauerlicherweise.'
              : 'Bemerkung des Finanzministeriums: Wir danken für Ihre vorbildliche Sparsamkeit.'}
          </p>
        </div>

        <div class="flex justify-end">
          <button
            type="button"
            class="stamp stamp-green -rotate-1"
            onClick={() => game.startNextYear()}
          >
            <span>Neues Haushaltsjahr beginnen</span>
          </button>
        </div>
      </article>
    </div>
  );
}
