import { gearForRank } from '../content/handwork';
import { formatMoney, formatNumber } from '../core/format';
import {
  canBuyGear,
  currentGear,
  gearPrice,
  goldenShovelFactor,
  headcount,
  nextGear,
  perHeadValue,
  type GearResult,
} from '../core/handwork';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/** Kleine Beträge je Kopf mit Cent, sonst wie üblich. */
function cents(value: number): string {
  return value > 0 && value < 10
    ? `${value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`
    : formatMoney(value);
}

const REASONS: Partial<Record<GearResult, string>> = {
  'too-expensive': 'Kassenbestand reicht nicht',
  frozen: 'Haushaltssperre oder vorläufige Haushaltsführung',
  'year-closed': 'Haushaltsjahr abgeschlossen',
};

/**
 * Ausrüstung der Belegschaft (GDD 5.2): Jede Stufe lässt alle Köpfe bei jedem Klick mitschaufeln. Der Betrag je Kopf
 * wächst mit dem Haushaltsansatz, die Stufen gibt es je Rang.
 */
export function HandworkCard({ game }: { game: GameController }) {
  const s = game.state;
  const tiers = gearForRank(s.rank);
  if (tiers.length === 0) return null;
  const owned = currentGear(s);
  const next = nextGear(s);
  const status = canBuyGear(s);
  const heads = headcount(s);
  const reason = REASONS[status];

  return (
    <article class="paper p-3" aria-labelledby="handwork-title">
      <header class="mb-2 flex items-end justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div class="min-w-0 flex-1">
          <p class="text-sm text-ink-blue">Beschaffungsstelle</p>
          <h2 id="handwork-title" class="font-display text-base uppercase">
            Ausrüstung
          </h2>
        </div>
        <span class="flex shrink-0 items-center gap-2">
          <span
            class="font-pc text-xl leading-5 text-ink-blue tabular-nums"
            title="Beschaffte Stufen"
          >
            {s.handwork.gear}/{tiers.length}
          </span>
          <HelpTip game={game} chapter="handarbeit" topic="Ausrüstung der Belegschaft" />
        </span>
      </header>
      <dl class="text-sm">
        <div class="flex justify-between gap-2 border-b border-paper-line py-1">
          <dt>Belegschaft</dt>
          <dd>
            <Digits text={`${formatNumber(heads)} ${heads === 1 ? 'Kopf' : 'Köpfe'}`} />
          </dd>
        </div>
        <div class="flex justify-between gap-2 border-b border-paper-line py-1">
          <dt class="whitespace-nowrap">Im Einsatz</dt>
          <dd class="text-right">{owned ? owned.name : 'bloße Hände'}</dd>
        </div>
        {owned && (
          <div class="flex justify-between gap-2 border-b border-paper-line py-1">
            <dt class="whitespace-nowrap">Je Klick zusätzlich</dt>
            <dd class="text-stamp-green">
              <Digits text={`+${cents(heads * perHeadValue(s))}`} />
            </dd>
          </div>
        )}
      </dl>
      {goldenShovelFactor(s) > 1 && owned && (
        <p class="mt-1 text-sm leading-5 text-ink-blue italic">
          Mit Goldener Schaufel am Revers:{' '}
          <Digits text={`+${Math.round((goldenShovelFactor(s) - 1) * 100)} %`} />
        </p>
      )}
      {next ? (
        <div class="mt-2">
          <p class="text-sm leading-5">
            <span class="font-display text-base">{next.name}</span>
            <br />
            <span class="opacity-80">{next.flavor}</span>
          </p>
          <div class="mt-2 flex items-end justify-between gap-2">
            <p class="text-sm leading-5">
              Je Kopf und Klick{' '}
              <span class="text-stamp-green">
                <Digits text={`+${cents(perHeadValue(s, next))}`} />
              </span>
              <br />
              Kosten{' '}
              <span class={status === 'too-expensive' ? 'text-stamp-red' : 'text-ink-blue'}>
                <Digits text={formatMoney(gearPrice(s, next))} />
              </span>
            </p>
            <button
              type="button"
              class="stamp stamp-green shrink-0 -rotate-2"
              disabled={status !== 'ok'}
              title={reason}
              onClick={() => game.buyGear()}
            >
              Beschaffen
            </button>
          </div>
          {reason && <p class="mt-1 text-sm text-stamp-red">{reason}</p>}
        </div>
      ) : (
        <p class="mt-2 text-sm leading-5 text-ink-blue italic">
          Vollständig ausgerüstet. Weitere Beschaffungen erst im nächsten Rang.
        </p>
      )}
    </article>
  );
}
