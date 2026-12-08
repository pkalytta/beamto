import { OFFLINE } from '../content/balance';
import { formatMoney, formatNumber } from '../core/format';
import { offlineEfficiency } from '../core/offline';
import type { GameController } from '../game';
import { HelpTip } from './HelpTip';

/** Dauer in deutscher Kurzform: „2 Std. 5 Min.“, „45 Sek.“ */
function formatDuration(seconds: number): string {
  const total = Math.max(Math.floor(seconds), 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} Std. ${m} Min.` : `${h} Std.`;
  if (m > 0) return `${m} Min.`;
  return `${total} Sek.`;
}

/** Meldung bei Rückkehr nach dem Dienstschluss (GDD 9). */
export function WelcomeBackModal({ game }: { game: GameController }) {
  const r = game.offlineReport.value;
  if (!r) return null;

  const year = game.state.yearEnd?.year ?? game.state.year;
  const files = formatNumber(r.files);
  const rows: [string, string][] = [
    ['Abwesenheit', formatDuration(r.awaySeconds)],
    ['Angerechnete Dienstzeit', formatDuration(r.seconds)],
    ['Mittelabfluss im Homeoffice', formatMoney(r.spent)],
    ['Erzeugte Vorgänge', files],
    ['Nicht erreichbar', `${formatNumber(r.unreachable)} Mitarbeitende`],
  ];

  return (
    <div
      class="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-back-title"
    >
      <article class="paper sheet relative w-full max-w-lg p-6">
        <p class="text-sm text-ink-blue">Az.: DS-{year}/HOMEOFFICE</p>
        <h2
          id="welcome-back-title"
          class="flex items-center gap-2 font-display text-[24px] leading-7"
        >
          Dienstschluss-Bericht
          <HelpTip game={game} chapter="dienstschluss" />
        </h2>
        <p class="mb-4 text-sm">Bundesamt für Mittelabfluss · Referat Telearbeit</p>

        <p class="mb-4">
          Willkommen zurück. Während Ihrer Abwesenheit wurden im Homeoffice {files} Vorgänge
          erzeugt.{' '}
          {r.unreachable === 1
            ? '1 Mitarbeitende:r war nicht erreichbar.'
            : r.unreachable > 1
              ? `${formatNumber(r.unreachable)} Mitarbeitende waren nicht erreichbar.`
              : 'Alle Mitarbeitenden waren erreichbar. Angeblich.'}
        </p>

        <dl class="mb-4">
          {rows.map(([label, value]) => (
            <div class="flex items-baseline gap-2 py-1">
              <dt>{label}</dt>
              <span class="flex-1 border-b-2 border-dotted border-paper-line" />
              <dd class="font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        <p class="mb-4 text-sm text-ink-blue italic">
          Im Homeoffice arbeitet das Amt mit {Math.round(offlineEfficiency(game.state) * 100)} %
          Effizienz.
          {r.capped &&
            ` Angerechnet werden höchstens ${formatDuration(OFFLINE.maxSeconds)} (Vertrauensarbeitszeit noch nicht genehmigt).`}
        </p>

        {r.yearEnded && (
          <p class="mb-4 -rotate-2 border-[3px] border-double border-stamp-red p-1 text-center font-display text-base text-stamp-red uppercase">
            31.12. erreicht – Jahresabschluss liegt vor
          </p>
        )}

        <div class="flex justify-end">
          <button
            type="button"
            class="stamp stamp-blue -rotate-1"
            onClick={() => game.dismissOfflineReport()}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </div>
      </article>
    </div>
  );
}
