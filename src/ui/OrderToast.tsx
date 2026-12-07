import { useEffect } from 'preact/hooks';
import { ORDER_BY_ID, ORDER_TIER_NAMES } from '../content/achievements';
import { ORDER_BONUS } from '../content/balance';
import { formatPercent } from '../core/format';
import type { GameController } from '../game';
import { OrderMedal } from './medals';
import { Digits } from './Digits';

/** So lange bleibt ein Toast „Verliehen“ stehen. */
const TOAST_MS = 5000;

/** Kleine Verleihungsurkunde, sobald ein Verdienstorden verliehen wurde. */
export function OrderToast({ game }: { game: GameController }) {
  const queue = game.orderToasts.value;
  const id = queue[0];

  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => game.dismissOrderToast(), TOAST_MS);
    return () => clearTimeout(timer);
  }, [id, game]);

  if (id === undefined) return null;
  const order = ORDER_BY_ID[id];

  return (
    <div class="fixed top-24 right-4 z-40 w-80 max-w-[calc(100vw-2rem)]" role="status">
      <button
        type="button"
        class="paper relative flex w-full gap-3 p-3 text-left"
        onClick={() => game.dismissOrderToast()}
        title="Zur Kenntnis genommen"
      >
        <OrderMedal order={order} class="h-[75px] w-12 shrink-0" />
        <span class="min-w-0">
          <span class="block text-sm text-ink-blue">{ORDER_TIER_NAMES[order.tier]}</span>
          <span class="block font-display text-base leading-5">
            <Digits text={order.name} />
          </span>
          <span class="mt-1 block text-sm leading-4">{order.flavor}</span>
          <span class="mt-1 block font-pc text-base leading-4 text-stamp-green">
            +{formatPercent(ORDER_BONUS.ratePerOrder, 0)} auf alle Raten
          </span>
        </span>
        <span class="pointer-events-none absolute top-2 right-2 rotate-6 border-[3px] border-double border-stamp-green bg-paper/80 px-1 font-display text-base text-stamp-green uppercase">
          Verliehen
        </span>
        {queue.length > 1 && (
          <span class="absolute right-2 bottom-1 font-pc text-base text-pc-shadow">
            +{queue.length - 1}
          </span>
        )}
      </button>
    </div>
  );
}
