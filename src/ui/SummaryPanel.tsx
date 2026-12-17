import { burnRate, filesRate, quota } from '../core/economy';
import { specialFundsAvailable } from '../core/events';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import type { HelpChapterId } from '../content/help';
import type { GameController } from '../game';
import { ConsultingCard } from './ConsultingPortal';
import { HelpTip } from './HelpTip';
import { LobbyPanel } from './Lobby';
import { PoliticsCard } from './PoliticsCard';
import { PressPanel } from './PressPanel';
import { ProjectCard } from './ProjectPortal';
import { SpecialFundsButton } from './SpecialFundsButton';
import { SkipYearButton } from './SkipYearButton';
import { canSkipToYearEnd } from '../core/offline';
import { UpgradePanel } from './UpgradePanel';
import { XmasPartyCard } from './XmasParty';
import { HandworkCard } from './HandworkCard';

/** Rechte Spalte: Haushaltsüberwachung, Presse/Skandal, Anträge & Upgrades. */
export function SummaryPanel({ game }: { game: GameController }) {
  const s = game.state;
  const rows: [string, string, HelpChapterId?][] = [
    ['Haushaltsansatz', formatMoney(s.budget), 'haushalt'],
    ['Kassenbestand', formatMoney(s.cash)],
    ['Mittelabfluss', formatMoney(s.spentThisYear)],
    ['Mittelabflussquote', formatPercent(quota(s.spentThisYear, s.budget)), 'haushalt'],
    ['Verbrennung', formatRate(burnRate(s))],
    ['Vorgänge', formatRate(filesRate(s), 'Vorgänge/s'), 'vorgaenge'],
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
        <header class="mb-2 flex items-end justify-between gap-2 border-b-2 border-paper-line pb-1">
          <div>
            <p class="text-sm text-ink-blue">
              Az.: MA-<span class="font-pc text-xl leading-4">{s.year}/0815</span>
            </p>
            <h2 class="font-display text-base uppercase">Haushaltsüberwachung</h2>
          </div>
          <HelpTip game={game} chapter="glossar" topic="Glossar der Haushaltsbegriffe" />
        </header>
        <dl class="text-sm">
          {rows.map(([label, value, help]) => (
            <div class="flex justify-between gap-2 border-b border-paper-line py-1">
              <dt class="flex items-center gap-1">
                {label}
                {help && <HelpTip game={game} chapter={help} topic={label} />}
              </dt>
              <dd class="font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {canSkipToYearEnd(s) && (
          <div class="mt-3 flex flex-col items-center gap-2">
            <p class="-rotate-2 border-[3px] border-double border-stamp-red px-2 py-1 text-center font-display text-base text-stamp-red uppercase">
              Haushaltssperre – Kasse leer
            </p>
            {specialFundsAvailable(s) && <SpecialFundsButton game={game} />}
            <SkipYearButton game={game} />
          </div>
        )}
      </article>

      <XmasPartyCard game={game} />
      <HandworkCard game={game} />
      <PoliticsCard game={game} />
      <ProjectCard game={game} />
      <ConsultingCard game={game} />

      <PressPanel game={game} />
      <LobbyPanel game={game} />

      <UpgradePanel game={game} />
    </aside>
  );
}
