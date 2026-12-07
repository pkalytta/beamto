import { SCANDAL } from '../content/balance';
import { scandalLevel } from '../core/economy';
import { formatMoney, formatNumber, formatPercent } from '../core/format';
import { isHandyInquiry } from '../core/consulting';
import { inquirySecondsLeft, reportCost, workingGroupCost } from '../core/scandal';
import type { GameController } from '../game';
import { HelpTip } from './HelpTip';

const LEVELS = ['Ruhig', 'Lokalpresse', 'Hauptstadtpresse', 'Untersuchungsausschuss'] as const;
const EFFECTS = ['', 'Kanäle −10 %', 'Kanäle −25 %', 'Kanäle −50 %'] as const;

/** Skandal-Meter als Presse-Thermometer mit Gegenmaßnahmen (GDD 6.1). */
export function PressPanel({ game }: { game: GameController }) {
  const s = game.state;
  const level = scandalLevel(s);
  const frozen = s.playTime < s.scandalFrozenUntil;
  const report = reportCost(s);
  const group = workingGroupCost(s);
  const busy = s.yearEnd !== null;

  return (
    <article class="paper p-3" aria-label="Skandal-Meter" data-tab="presse">
      <header class="mb-3 flex items-center justify-between border-b-2 border-paper-line pb-1">
        <h2 class="flex items-center gap-2 font-display text-base uppercase">
          Skandal-Meter
          <HelpTip game={game} chapter="skandal" topic="Skandal, Presse und U-Ausschuss" />
        </h2>
        <span class="bg-scandal px-1 font-pc text-xl leading-6 text-white tabular-nums">
          {formatPercent(s.scandal, 1)}
        </span>
      </header>

      <div class="flex items-stretch gap-3">
        <Thermometer value={s.scandal} />
        <ol class="flex flex-1 flex-col-reverse justify-between text-sm">
          {LEVELS.map((name, i) => (
            <li
              class={
                i === level
                  ? 'border border-ink bg-folder-beige px-1 font-bold'
                  : i === 3
                    ? 'text-stamp-red'
                    : 'opacity-70'
              }
            >
              {i === level && '→ '}
              {name}
              {i === level && EFFECTS[i] && <span class="block font-normal">{EFFECTS[i]}</span>}
            </li>
          ))}
        </ol>
      </div>

      {frozen && (
        <p class="mt-2 text-sm text-ink-blue">
          Arbeitskreis tagt: kein Anstieg für {Math.ceil(s.scandalFrozenUntil - s.playTime)} s.
        </p>
      )}

      {s.inquiry ? (
        <div class="mt-3 border-2 border-stamp-red p-2">
          <p class="font-display text-base text-stamp-red uppercase">
            {isHandyInquiry(s) ? 'U-Ausschuss „Diensthandy“ tagt' : 'Untersuchungsausschuss tagt'}
          </p>
          <p class="text-sm">
            Noch {Math.ceil(inquirySecondsLeft(s))} s. Danach sinkt der Skandal auf{' '}
            {formatPercent(SCANDAL.afterInquiry)}.
          </p>
          <button
            type="button"
            class="stamp stamp-red mt-2 -rotate-1"
            disabled={s.inquiry.memoryGapUsed || s.files < SCANDAL.memoryGapFiles || busy}
            onClick={() => game.claimMemoryGap()}
          >
            <span class="block">
              {isHandyInquiry(s) ? 'Handydaten leider gelöscht' : 'Erinnerungslücke geltend machen'}
            </span>
            <span class="block font-body text-sm normal-case tracking-normal">
              {s.inquiry.memoryGapUsed
                ? 'bereits geltend gemacht'
                : `halbiert die Restdauer · ${formatNumber(SCANDAL.memoryGapFiles)} Vorgänge`}
            </span>
          </button>
        </div>
      ) : (
        <div class="mt-3 flex flex-col gap-2">
          <button
            type="button"
            class="stamp stamp-blue -rotate-1 text-left"
            disabled={s.cash < report || busy}
            onClick={() => game.commissionReport()}
          >
            <span class="block">Gutachten beauftragen</span>
            <span class="block font-body text-sm normal-case tracking-normal">
              „Wirtschaftlichkeit bestätigt“ · Skandal −20 % · {formatMoney(report)}
            </span>
          </button>
          <button
            type="button"
            class="stamp stamp-blue rotate-1 text-left"
            disabled={s.files < group || busy}
            onClick={() => game.foundWorkingGroup()}
          >
            <span class="block">Arbeitskreis gründen</span>
            <span class="block font-body text-sm normal-case tracking-normal">
              Skandal steigt 60 s nicht · {formatNumber(group)} Vorgänge
            </span>
          </button>
        </div>
      )}
    </article>
  );
}

/** Senkrechtes Thermometer, von unten gefüllt, mit Markierungen an den Stufengrenzen. */
function Thermometer({ value }: { value: number }) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  const color = value >= 0.6 ? 'bg-scandal' : value >= 0.3 ? 'bg-fire' : 'bg-ember';
  return (
    <div
      class="relative h-36 w-8 shrink-0 border-2 border-ink bg-night"
      role="meter"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Skandal"
    >
      <div class={`absolute inset-x-0 bottom-0 ${color}`} style={{ height: `${pct}%` }} />
      {SCANDAL.levelThresholds.map((t) => (
        <div
          class="absolute inset-x-0 border-t-2 border-dashed border-paper-line"
          style={{ bottom: `${t * 100}%` }}
        />
      ))}
    </div>
  );
}
