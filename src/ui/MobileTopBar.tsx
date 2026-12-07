import { useState } from 'preact/hooks';
import { daysLeft, dayOfMonth, isDecember, MONTH_NAMES, monthIndex } from '../core/calendar';
import { burnRate, quota } from '../core/economy';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { playerFullName, playerRankTitle } from '../core/names';
import { orgAvailable } from '../core/org';
import { rankDef } from '../content/ranks';
import type { GameController } from '../game';
import { SEEN_ENTRY, SEEN_TAB } from './attention';
import {
  AttentionDot,
  attentionSuffix,
  useAttention,
  useIsDesktop,
  useSeenWhile,
} from './AttentionDot';
import { appraisalView, seilschaftenWord } from './careerView';
import { SeilschaftIcon } from './NetworkDialog';
import { BlockBar, OrgChartIcon } from './TopBar';

/**
 * Kompakte Kopfzeile für die mobile Ansicht (GDD 12.2): Datum, Kassenbestand, Quote und ⚙.
 * Die übrigen Angaben der Desktop-Kopfzeile klappen auf Antippen auf.
 */
export function MobileTopBar({
  game,
  onOpenSettings,
}: {
  game: GameController;
  onOpenSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const s = game.state;
  const month = monthIndex(s.elapsedInYear);
  const q = quota(s.spentThisYear, s.budget);
  const december = isDecember(s.elapsedInYear);
  const def = rankDef(s.rank);
  const v = appraisalView(s);
  // Hinweis-Punkte: Organigramm und Netzwerk stecken mobil im aufklappbaren Bereich.
  const desktop = useIsDesktop();
  useSeenWhile(game, ['organigramm', 'netzwerk'], SEEN_TAB, open && !desktop);
  const folded = useAttention(game, ['organigramm', 'netzwerk'], SEEN_TAB);
  const networkNew = useAttention(game, ['netzwerk'], SEEN_ENTRY);
  const orgNew = useAttention(game, ['organigramm'], SEEN_ENTRY);

  return (
    <header class="bevel shrink-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:hidden">
      <div class="flex items-stretch gap-2 px-2 py-1">
        <div
          class={`flex shrink-0 items-center gap-1 border-2 border-ink px-2 text-white ${
            december ? 'animate-pulse bg-fire' : 'bg-stamp-red'
          }`}
          title={`${dayOfMonth(s.year, s.elapsedInYear)}. ${MONTH_NAMES[month]} ${s.year}`}
        >
          <span class="font-display text-base uppercase">{MONTH_NAMES[month]?.slice(0, 3)}</span>
          <span class="font-pc text-[32px] leading-7 tabular-nums">
            {dayOfMonth(s.year, s.elapsedInYear)}
          </span>
        </div>

        <button
          type="button"
          class="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
          aria-expanded={open}
          aria-controls="mobile-topbar-details"
          aria-label={`Haushaltsdaten ein- oder ausklappen${attentionSuffix(folded)}`}
          onClick={() => setOpen(!open)}
        >
          <span class="shrink-0 border-2 border-pc-dark bg-term-bg px-2 font-pc text-[32px] leading-7 text-money tabular-nums">
            {formatMoney(s.cash)}
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex justify-between gap-1 font-pc text-base leading-4">
              <span>Abfluss</span>
              <span class="tabular-nums">{formatPercent(q)}</span>
            </span>
            <BlockBar share={q} />
          </span>
          <span class="relative shrink-0 font-pc text-xl leading-5" aria-hidden="true">
            {open ? '▴' : '▾'}
            {folded.length > 0 && !open && <AttentionDot silent />}
          </span>
        </button>

        {/* Unter 480 px reicht der Platz neben Kasse und Quote nicht: dann steht „?“ in der aufgeklappten Zeile. */}
        <button
          type="button"
          class="bevel h-11 w-11 shrink-0 font-pc text-xl leading-6 active:translate-x-px active:translate-y-px max-[479px]:hidden"
          onClick={() => game.openHelp()}
          title="Dienstanweisung: Hilfe zu allen Spielsystemen und Glossar"
          aria-label="Dienstanweisung: Hilfe und Glossar"
        >
          ?
        </button>

        <button
          type="button"
          class="bevel h-11 w-11 shrink-0 font-pc text-xl leading-6 active:translate-x-px active:translate-y-px"
          onClick={onOpenSettings}
          title="Dienstvorschrift: Einstellungen und Spielstand"
          aria-label="Dienstvorschrift: Einstellungen und Spielstand"
        >
          ⚙
        </button>
      </div>

      {open && (
        <div
          id="mobile-topbar-details"
          class="grid grid-cols-2 gap-x-3 border-t-2 border-pc-shadow px-2 py-1 font-pc text-xl leading-6 tabular-nums"
        >
          <span>Haushaltsjahr {s.year}</span>
          <span class={december ? 'text-stamp-red' : 'text-ink-blue'}>
            {december ? 'Dezemberfieber! ×2' : `Noch ${daysLeft(s.year, s.elapsedInYear)} Tage`}
          </span>
          <span>📁 Vorgänge: {formatNumber(s.files)}</span>
          <span>🔥 {formatRate(burnRate(s))}</span>
          <span class="col-span-2">Mittelabfluss: {formatMoney(s.spentThisYear)}</span>
          <span class="col-span-2 mt-1 border-t-2 border-dotted border-pc-shadow pt-1">
            <span class="block truncate">{playerFullName(s)}</span>
            {playerRankTitle(s)}, {def.grade} · {def.areaShort}
          </span>
          <span class="col-span-2">
            Beurteilung: <span class="text-ink-blue">{v.short}</span>
            <BlockBar share={v.overall} label="Fortschritt zur nächsten Beurteilungsstufe" />
          </span>
          <div class="col-span-2 my-1 flex gap-2">
            <button
              type="button"
              class="bevel relative flex flex-1 items-center justify-center gap-2 px-2 active:translate-x-px active:translate-y-px"
              onClick={() => game.openNetwork()}
              aria-label={`Netzwerk öffnen: ${s.seilschaften} ${seilschaftenWord(s.seilschaften)} verfügbar${attentionSuffix(networkNew)}`}
            >
              {networkNew.length > 0 && <AttentionDot silent />}
              <SeilschaftIcon class="h-6 w-6" />
              <span>
                {s.seilschaften} {seilschaftenWord(s.seilschaften)}
              </span>
            </button>
            {orgAvailable(s) && (
              <button
                type="button"
                class="bevel relative flex flex-1 items-center justify-center gap-2 px-2 active:translate-x-px active:translate-y-px"
                onClick={() => game.openOrgPlan()}
                aria-label={`Organigramm öffnen${attentionSuffix(orgNew)}`}
              >
                {orgNew.length > 0 && <AttentionDot silent />}
                <OrgChartIcon class="h-6 w-6" />
                <span class="font-display text-base">Organigramm</span>
              </button>
            )}
          </div>
          <button
            type="button"
            class="bevel col-span-2 mb-1 flex items-center justify-center gap-2 px-2 active:translate-x-px active:translate-y-px"
            onClick={() => game.openHelp()}
            aria-label="Dienstanweisung: Hilfe und Glossar"
          >
            <span class="font-pc text-xl leading-6">?</span>
            <span class="font-display text-base">Dienstanweisung</span>
          </button>
        </div>
      )}
    </header>
  );
}
