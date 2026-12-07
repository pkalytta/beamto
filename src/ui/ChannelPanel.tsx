import {
  CHANNEL_BY_ID,
  channelsForRank,
  type ChannelDef,
  type ChannelId,
} from '../content/channels';
import { channelRate, nextPrice, nextPurchaseFiles } from '../core/economy';
import { formatMoney, formatNumber, formatRate } from '../core/format';
import { canBuy, needsApproval } from '../core/simulation';
import type { GameController } from '../game';

export function ChannelPanel({ game }: { game: GameController }) {
  return (
    <section
      aria-label="Ausgabenkanäle"
      class="flex min-w-0 flex-col lg:col-start-1 lg:row-start-1 lg:min-h-0"
    >
      <div class="flex items-end gap-1 px-2">
        <span class="border-2 border-b-0 border-folder-green-dark bg-folder-green px-3 py-1 font-display text-base text-paper">
          Kanäle
        </span>
      </div>
      <div class="folder flex-1 p-3 lg:min-h-0 lg:overflow-y-auto">
        <div class="paper mb-3 flex items-center justify-between px-2 py-1 shadow-none">
          <h2 class="font-display text-base uppercase">Ausgabenkanäle</h2>
          <span class="text-sm text-ink-blue">Umlaufmappe I</span>
        </div>
        <ul class="space-y-2">
          {channelsForRank(game.state.rank)
            .map((id) => CHANNEL_BY_ID[id])
            .map((c) => (
              <ChannelRow key={c.id} game={game} def={c} />
            ))}
        </ul>
      </div>
    </section>
  );
}

function ChannelRow({ game, def }: { game: GameController; def: ChannelDef }) {
  const s = game.state;
  const id = def.id as ChannelId;
  const owned = s.owned[id];
  const locked = needsApproval(s, id);
  const approvalCost = def.approvalFiles ?? 0;
  const price = nextPrice(s, id);
  const status = canBuy(s, id);
  const buyable = status === 'ok';
  const files = nextPurchaseFiles(s, id);

  return (
    <li
      class={`paper flex items-center justify-between gap-2 border-folder-green-dark p-2 ${
        locked ? 'bg-folder-beige' : ''
      }`}
      title={def.flavor}
    >
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1">
          <span class="font-display text-base leading-5">{def.name}</span>
          {owned > 0 && (
            <span class="border border-ink bg-folder-beige px-1 font-pc text-xl leading-5 tabular-nums">
              ×{owned}
            </span>
          )}
        </div>
        {locked ? (
          <p class="text-sm">Genehmigung erforderlich: {formatNumber(approvalCost)} Vorgänge</p>
        ) : (
          <div class="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold tabular-nums">
            <span class="bg-night px-1 text-ember">
              {formatRate(owned > 0 ? channelRate(s, id) : def.ratePerUnit)}
              {owned === 0 && ' je Stück'}
            </span>
            <span class="text-ink-blue">{formatMoney(price)}</span>
            <span
              class={status === 'not-enough-files' ? 'text-stamp-red' : 'text-ink'}
              title="Vergabevermerk: Vorgänge für diesen Kauf"
            >
              📁{formatNumber(files)}
            </span>
            <Visibility level={def.visibility} />
          </div>
        )}
      </div>
      {locked ? (
        <button
          type="button"
          class="stamp stamp-green shrink-0 rotate-1"
          disabled={s.files < approvalCost || s.yearEnd !== null}
          onClick={() => game.approve(id)}
        >
          <span>Genehmigen</span>
        </button>
      ) : (
        <button
          type="button"
          class="stamp stamp-blue shrink-0 -rotate-1"
          disabled={!buyable}
          onClick={() => game.buy(id)}
        >
          <span>Kaufen</span>
        </button>
      )}
    </li>
  );
}

/** Sichtbarkeit 1–3 als rote Augen (später relevant fürs Skandal-Meter). */
function Visibility({ level }: { level: number }) {
  return (
    <span
      class="inline-flex gap-0.5"
      aria-label={`Sichtbarkeit ${level} von 3`}
      title="Sichtbarkeit"
    >
      {Array.from({ length: level }, () => (
        <svg
          class="h-2 w-3 text-scandal"
          viewBox="0 0 12 8"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="2" y="1" width="8" height="6" fill="currentColor" />
          <rect x="4" y="2" width="4" height="4" fill="#F3EBD8" />
          <rect x="5" y="3" width="2" height="2" fill="#2B2420" />
        </svg>
      ))}
    </span>
  );
}
