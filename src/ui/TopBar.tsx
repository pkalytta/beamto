import { daysLeft, dayOfMonth, MONTH_NAMES, monthIndex, isDecember } from '../core/calendar';
import { orderCount } from '../core/achievements';
import { burnRate, quota } from '../core/economy';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { currentTutorialStep } from '../core/tutorial';
import type { GameController } from '../game';
import { CoatOfArms, FolderIcon } from './icons';

export function TopBar({
  game,
  onOpenSettings,
}: {
  game: GameController;
  onOpenSettings: () => void;
}) {
  const s = game.state;
  const month = monthIndex(s.elapsedInYear);
  const q = quota(s.spentThisYear, s.budget);
  const december = isDecember(s.elapsedInYear);
  // Einarbeitung, Schritt „Mittelabflussquote“: Die Leiste wird hervorgehoben.
  const explainQuota = s.tutorial.open && currentTutorialStep(s)?.id === 'quota';

  return (
    <header class="bevel flex flex-wrap items-center gap-2 px-3 py-2">
      <div class="flex items-center gap-2">
        <div class="border-2 border-pc-dark bg-pc-title p-1">
          <CoatOfArms class="h-8 w-8" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <span class="font-display text-base">Bundesamt für Mittelabfluss</span>
            <span class="border border-pc-dark bg-pc-title px-1 font-display text-base text-white">
              A13
            </span>
          </div>
          <p class="font-pc text-base leading-5">Referent:in · Titel 526 01 · Dienstsitz Bonn</p>
        </div>
      </div>

      <div class="paper flex items-stretch">
        <div
          class={`flex min-w-16 flex-col items-center justify-center border-r-2 border-ink px-2 text-white ${
            december ? 'animate-pulse bg-fire' : 'bg-stamp-red'
          }`}
        >
          <span class="font-display text-base uppercase">{MONTH_NAMES[month]}</span>
          <span class="font-pc text-[40px] leading-8 tabular-nums">
            {dayOfMonth(s.year, s.elapsedInYear)}
          </span>
        </div>
        <div class="flex flex-col justify-center px-2 text-sm">
          <span>Haushaltsjahr {s.year}</span>
          <span class="text-ink-blue">
            {december ? 'Dezemberfieber! ×2' : `Noch ${daysLeft(s.year, s.elapsedInYear)} Tage`}
          </span>
        </div>
      </div>

      <div class="border-2 border-pc-dark bg-term-bg px-3 py-1">
        <div class="font-pc text-base text-term-green">HAUSHALTSMITTEL</div>
        <div class="font-pc text-[32px] leading-7 text-money tabular-nums">
          {formatMoney(s.cash)}
        </div>
      </div>

      <div
        class={`bevel-inset min-w-56 bg-pc-face px-3 py-1 ${
          explainQuota ? 'animate-pulse outline-4 outline-offset-2 outline-ember' : ''
        }`}
      >
        <div class="flex justify-between gap-2 font-pc text-lg leading-6">
          <span>Mittelabfluss:</span>
          <span class="tabular-nums">
            {formatMoney(s.spentThisYear)} ({formatPercent(q)})
          </span>
        </div>
        <BlockBar share={q} />
      </div>

      <div class="flex flex-col gap-1 font-pc text-xl leading-5">
        <span class="paper px-2 py-0.5 tabular-nums">📁 Vorgänge: {formatNumber(s.files)}</span>
        <span class="border-2 border-pc-dark bg-night px-2 py-0.5 text-ember tabular-nums">
          🔥 Verbrennung: {formatRate(burnRate(s))}
        </span>
      </div>

      <button
        type="button"
        class="bevel ml-auto flex items-center gap-1 px-2 py-1 active:translate-x-px active:translate-y-px"
        onClick={() => game.openPersonalakte()}
        title="Personalakte: Lebenslauf, Vermerke, Verdienstorden, Rekorde"
        aria-label="Personalakte öffnen"
      >
        <span class="relative">
          <FolderIcon class="h-6 w-6" />
          {orderCount(s) > 0 && (
            <span
              class="absolute -top-2 -right-2 border border-ink bg-ember px-0.5 font-pc text-base leading-3 tabular-nums"
              title="Verdienstorden"
            >
              {orderCount(s)}
            </span>
          )}
        </span>
        <span class="hidden pl-1 font-display text-base 2xl:inline">Personalakte</span>
        <span class="pl-1 font-display text-base 2xl:hidden">Akte</span>
      </button>

      <button
        type="button"
        class="bevel px-2 py-1 font-pc text-xl leading-6 active:translate-x-px active:translate-y-px"
        onClick={onOpenSettings}
        title="Dienstvorschrift: Einstellungen und Spielstand"
        aria-label="Dienstvorschrift: Einstellungen und Spielstand"
      >
        ⚙
      </button>
    </header>
  );
}

/** Klötzchen-Fortschrittsbalken im AmtOS-Stil. */
export function BlockBar({ share, blocks = 10 }: { share: number; blocks?: number }) {
  const filled = Math.min(blocks, Math.floor(share * blocks));
  return (
    <div
      class="mt-1 grid gap-1 border border-pc-dark bg-term-bg p-1"
      style={{ gridTemplateColumns: `repeat(${blocks}, 1fr)` }}
      role="progressbar"
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Mittelabflussquote"
    >
      {Array.from({ length: blocks }, (_, i) => (
        <div class={`h-3 ${i < filled ? 'bg-term-green' : 'bg-pc-dark'}`} />
      ))}
    </div>
  );
}
