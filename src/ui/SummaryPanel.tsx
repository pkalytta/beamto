import { burnRate, filesRate, quota } from '../core/economy';
import { specialFundsAvailable } from '../core/events';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import type { GameController } from '../game';
import { PressPanel } from './PressPanel';
import { SpecialFundsButton } from './SpecialFundsButton';

/** Rechte Spalte: Haushaltsüberwachung, Presse/Skandal, später Upgrades (M7). */
export function SummaryPanel({ game }: { game: GameController }) {
  const s = game.state;
  const rows: [string, string][] = [
    ['Haushaltsansatz', formatMoney(s.budget)],
    ['Kassenbestand', formatMoney(s.cash)],
    ['Mittelabfluss', formatMoney(s.spentThisYear)],
    ['Mittelabflussquote', formatPercent(quota(s.spentThisYear, s.budget))],
    ['Verbrennung', formatRate(burnRate(s))],
    ['Vorgänge', formatRate(filesRate(s), 'Vorgänge/s')],
    ['Rügen in diesem Jahr', formatNumber(s.reprimandsThisYear)],
    ['Verbrannte Scheine', formatNumber(s.clicks)],
    ['Abfluss gesamt', formatMoney(s.lifetimeSpent)],
  ];

  return (
    <aside
      aria-label="Haushaltsüberwachung und Presse"
      class="flex min-w-0 flex-col gap-4 lg:col-start-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1"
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
        {specialFundsAvailable(s) && (
          <div class="mt-3 flex flex-col items-center gap-2">
            <p class="-rotate-2 border-[3px] border-double border-stamp-red px-2 py-1 text-center font-display text-base text-stamp-red uppercase">
              Haushaltssperre – Kasse leer
            </p>
            <SpecialFundsButton game={game} />
          </div>
        )}
      </article>

      <PressPanel game={game} />

      <article class="paper border-dashed p-3 text-sm opacity-80 shadow-none">
        <h2 class="font-display text-base uppercase">Anträge &amp; Upgrades</h2>
        <p class="mt-1">In Bearbeitung. Voraussichtliche Fertigstellung: Meilenstein M7.</p>
      </article>
    </aside>
  );
}
