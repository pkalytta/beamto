import { UPGRADE_BY_ID, UPGRADE_IDS, type UpgradeId } from '../content/upgrades';
import { formatMoney, formatNumber } from '../core/format';
import { canBuyUpgrade, describeEffect, listUpgrades, type UpgradeResult } from '../core/upgrades';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { AttentionDot, seenOnInteraction, useAttention } from './AttentionDot';
import { HelpTip } from './HelpTip';
import { Digits } from './Digits';

const REASONS: Partial<Record<UpgradeResult, string>> = {
  'too-expensive': 'Kassenbestand reicht nicht',
  'not-enough-files': 'Zu wenige Vorgänge',
  'year-closed': 'Haushaltsjahr abgeschlossen',
  frozen: 'Haushaltssperre oder vorläufige Haushaltsführung',
};

/** Formblatt-Nummer eines Antrags, z. B. „U 07“. */
function formNumber(id: UpgradeId): string {
  return `U ${String(UPGRADE_IDS.indexOf(id) + 1).padStart(2, '0')}`;
}

/**
 * Anträge & Upgrades (GDD 4.4) als Umlaufmappe: bezahlbare und die nächsten Anträge als Formulare
 * mit Stempel „Bewilligen“, darunter die bereits bewilligten.
 */
export function UpgradePanel({ game }: { game: GameController }) {
  const s = game.state;
  const { offers, granted } = listUpgrades(s);

  return (
    <section aria-label="Anträge und Upgrades" class="folder p-3">
      <div class="paper mb-3 flex items-center justify-between px-2 py-1 shadow-none">
        <h2 class="flex items-center gap-2 font-display text-base uppercase">
          Anträge &amp; Upgrades
          <HelpTip game={game} chapter="antraege" />
        </h2>
        <span
          class="font-pc text-xl leading-5 text-ink-blue tabular-nums"
          title="Bewilligte Anträge"
        >
          {granted.length}/{UPGRADE_IDS.length}
        </span>
      </div>

      {offers.length === 0 ? (
        <p class="paper p-2 text-sm shadow-none">
          Derzeit liegen keine bewilligungsfähigen Anträge vor. Neue Formblätter folgen mit weiteren
          Kanälen.
        </p>
      ) : (
        <ul class="flex flex-col gap-3">
          {offers.map((id, i) => (
            <UpgradeForm key={id} game={game} id={id} tilt={i % 2 === 0} />
          ))}
        </ul>
      )}

      {granted.length > 0 && (
        <div class="paper mt-3 p-2 shadow-none">
          <h3 class="border-b-2 border-paper-line pb-1 font-display text-base">
            Bewilligte Anträge
          </h3>
          <ul class="text-sm">
            {granted.map((id) => (
              <li
                key={id}
                class="flex items-center justify-between gap-2 border-b border-paper-line py-1"
                title={UPGRADE_BY_ID[id].flavor}
              >
                <span class="min-w-0">{UPGRADE_BY_ID[id].name}</span>
                <span class="shrink-0 -rotate-3 border-[3px] border-double border-stamp-green px-1 font-display text-base leading-5 text-stamp-green uppercase">
                  Bewilligt
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function UpgradeForm({ game, id, tilt }: { game: GameController; id: UpgradeId; tilt: boolean }) {
  const s = game.state;
  const def = UPGRADE_BY_ID[id];
  const status = canBuyUpgrade(s, id);
  const reason = REASONS[status];
  const fresh = useAttention(game, ['antraege'], SEEN_DETAIL, id);

  return (
    <li class="paper relative p-2" {...seenOnInteraction(game, ['antraege'], SEEN_DETAIL, id)}>
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <p class="flex justify-between border-b border-paper-line text-sm text-ink-blue">
        <span>Formblatt BAMA</span>
        <span class="font-pc text-xl leading-5">{formNumber(id)}</span>
      </p>
      <h3 class="mt-1 leading-5">
        <span class="block text-sm">Antrag auf</span>
        <span class="font-display text-base">
          <Digits text={def.name} />
        </span>
      </h3>
      <p class="mt-1 text-sm opacity-80">{def.flavor}</p>

      <dl class="mt-2 text-sm">
        {def.effects.map((effect, i) => {
          const text = describeEffect(effect);
          return (
            <div
              key={i}
              class="flex items-baseline justify-between gap-2 border-b border-dashed border-paper-line"
            >
              <dt>{text.label}</dt>
              <dd class="shrink-0 font-pc text-xl leading-5 text-stamp-green tabular-nums">
                {text.value}
              </dd>
            </div>
          );
        })}
      </dl>

      <div class="mt-2 flex items-end justify-between gap-2">
        <div class="text-sm">
          <p>
            Kosten{' '}
            <span
              class={`font-pc text-xl leading-5 tabular-nums ${
                status === 'too-expensive' ? 'text-stamp-red' : 'text-ink-blue'
              }`}
            >
              {formatMoney(def.euros)}
            </span>
          </p>
          {def.files > 0 && (
            <p>
              <span
                class={`font-pc text-xl leading-5 tabular-nums ${
                  status === 'not-enough-files' ? 'text-stamp-red' : 'text-ink'
                }`}
              >
                {formatNumber(def.files)}
              </span>{' '}
              Vorgänge
            </p>
          )}
          {reason && <p class="text-stamp-red">{reason}</p>}
        </div>
        <button
          type="button"
          class={`stamp stamp-green shrink-0 ${tilt ? 'rotate-1' : '-rotate-1'}`}
          disabled={status !== 'ok'}
          onClick={() => game.buyUpgrade(id)}
        >
          <span>Bewilligen</span>
        </button>
      </div>
    </li>
  );
}
