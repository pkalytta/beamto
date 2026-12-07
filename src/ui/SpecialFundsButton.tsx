import { specialFundsAmount, specialFundsCost } from '../core/events';
import { formatMoney, formatNumber } from '../core/format';
import type { GameController } from '../game';

/** Stempel „Sondermittel beantragen“ – erscheint, wenn die Kasse leer ist. */
export function SpecialFundsButton({
  game,
  large = false,
}: {
  game: GameController;
  large?: boolean;
}) {
  const s = game.state;
  const cost = specialFundsCost(s);
  const enough = s.files >= cost;

  return (
    <button
      type="button"
      class={`stamp stamp-green rotate-1 ${large ? 'px-8 py-3 shadow-hard max-lg:px-4 max-lg:py-2' : ''}`}
      disabled={!enough}
      onClick={() => game.requestSpecialFunds()}
      title="Erhöht den Haushaltsansatz. Der Haushaltsausschuss merkt sich das (Skandal)."
    >
      <span class={`block ${large ? 'text-[24px] leading-7' : ''}`}>Sondermittel beantragen</span>
      <span class="block font-body text-sm normal-case tracking-normal">
        +{formatMoney(specialFundsAmount(s))} · kostet {formatNumber(cost)} Vorgänge
        {!enough && ` (vorhanden: ${formatNumber(s.files)})`}
      </span>
    </button>
  );
}
