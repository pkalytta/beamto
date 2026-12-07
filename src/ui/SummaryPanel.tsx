import { burnRate, filesRate, quota } from '../core/economy';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import type { GameController } from '../game';

/** Rechte Spalte: Jahresübersicht als Formular. Upgrades und Skandal-Meter folgen in M4/M7. */
export function SummaryPanel({ game }: { game: GameController }) {
  const s = game.state;
  const rows: [string, string][] = [
    ['Haushaltsansatz', formatMoney(s.budget)],
    ['Kassenbestand', formatMoney(s.cash)],
    ['Mittelabfluss', formatMoney(s.spentThisYear)],
    ['Mittelabflussquote', formatPercent(quota(s.spentThisYear, s.budget))],
    ['Verbrennung', formatRate(burnRate(s))],
    ['Vorgänge', formatRate(filesRate(s), 'Vorgänge/s')],
    ['Verbrannte Scheine', formatNumber(s.clicks)],
    ['Abfluss gesamt', formatMoney(s.lifetimeSpent)],
  ];
  const empty = s.cash <= 0 && !s.yearEnd;

  return (
    <aside
      aria-label="Jahresübersicht"
      class="flex min-w-0 flex-col gap-4 lg:col-start-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto"
    >
      <article class="paper p-3">
        <header class="mb-2 border-b-2 border-paper-line pb-1">
          <p class="text-sm text-ink-blue">Az.: MA-{s.year}/0815</p>
          <h2 class="font-display text-base uppercase">Haushaltsüberwachung</h2>
        </header>
        <dl class="text-sm">
          {rows.map(([label, value]) => (
            <div class="flex justify-between gap-2 border-b border-paper-line py-1">
              <dt>{label}</dt>
              <dd class="font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {empty && (
          <p class="mt-3 -rotate-2 border-[3px] border-double border-stamp-red p-1 text-center font-display text-base text-stamp-red uppercase">
            Haushaltssperre – Kasse leer
          </p>
        )}
      </article>

      <article class="paper border-dashed p-3 text-sm opacity-80 shadow-none">
        <h2 class="font-display text-base uppercase">Anträge &amp; Upgrades</h2>
        <p class="mt-1">In Bearbeitung. Voraussichtliche Fertigstellung: Meilenstein M7.</p>
      </article>
    </aside>
  );
}
