import { useEffect, useRef } from 'preact/hooks';
import {
  CHANNEL_BY_ID,
  channelsForRank,
  type ChannelDef,
  type ChannelId,
} from '../content/channels';
import { STAFFING } from '../content/balance';
import {
  approvalFiles,
  channelRate,
  filesRate,
  nextPrice,
  nextPurchaseFiles,
} from '../core/economy';
import { formatMoney, formatNumber, formatRate } from '../core/format';
import { canBuy, needsApproval, type BuyResult } from '../core/simulation';
import { LobbyChannelBadge } from './Lobby';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { AttentionDot, seenOnInteraction, useAttention } from './AttentionDot';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/**
 * Warum „Kaufen“ gerade nicht geht: steht unter der Zeile und als Tooltip am Knopf.
 * Nach dem 31.12. steht der Jahresabschluss ohnehin im Vordergrund, dafür keine Zeile.
 */
const BUY_REASONS: Partial<Record<BuyResult, string>> = {
  'too-expensive': 'Zu wenig Geld',
  'not-enough-files': 'Zu wenige Vorgänge',
  blocked: 'Vergabesperre nach Lobbyaffäre',
  frozen: 'Haushaltssperre oder vorläufige Haushaltsführung',
};

/** So lange bleibt ein in der Szene angeklickter Kanal hervorgehoben. */
const SELECTION_MS = 4000;

/**
 * In der Szene angeklickten Kanal in der Liste zeigen: Zeile ins Bild holen, nach ein paar Sekunden
 * oder bei einem Klick woanders die Auswahl aufheben. Klicks in die Szene behandelt die Szene selbst.
 */
function useSelectedChannel(game: GameController, list: { current: HTMLElement | null }) {
  const selected = game.selectedChannel.value;
  useEffect(() => {
    if (!selected) return;
    const row = () => list.current?.querySelector<HTMLElement>(`[data-channel="${selected}"]`);
    // Erst nach dem nächsten Frame: Mobil wird der Reiter „Kanäle“ eventuell gerade erst sichtbar.
    const frame = requestAnimationFrame(() =>
      row()?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    );
    const timer = window.setTimeout(() => game.selectChannel(null), SELECTION_MS);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('canvas') || (target && row()?.contains(target))) return;
      game.selectChannel(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [game, selected, list]);
  return selected;
}

export function ChannelPanel({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung: Wer ein Signal liest (Auswahl), rendert @preact/signals sonst nicht neu.
  void game.version.value;
  const list = useRef<HTMLUListElement>(null);
  const selected = useSelectedChannel(game, list);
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
        <div class="paper mb-3 flex items-center justify-between gap-2 px-2 py-1 shadow-none">
          <h2 class="font-display text-base uppercase">Ausgabenkanäle</h2>
          <span class="ml-auto text-sm text-ink-blue">Umlaufmappe I</span>
          <HelpTip game={game} chapter="kanaele" />
        </div>
        <ul ref={list} class="space-y-2">
          {game.state.rank >= STAFFING.minRank && <StaffingPointer game={game} />}
          {channelsForRank(game.state.rank)
            .map((id) => CHANNEL_BY_ID[id])
            .map((c) => (
              <ChannelRow key={c.id} game={game} def={c} selected={c.id === selected} />
            ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Ab Rang 2 gibt es keine Bürosachbearbeitung mehr als Kanal: Vorgänge kommen aus Sachgebieten und Planstellen
 * im Organigramm. Die Karte zeigt, wo.
 */
function StaffingPointer({ game }: { game: GameController }) {
  return (
    <li class="paper flex items-center gap-2 border-2 border-dashed border-pc-shadow px-2 py-1 shadow-none">
      <p class="min-w-0 flex-1 text-sm">
        <span class="font-display text-base">Vorgänge</span>{' '}
        <span class="whitespace-nowrap">
          📁{' '}
          <Digits
            text={formatRate(filesRate(game.state), 'Vorgänge/s')}
            class="font-pc text-lg leading-4"
          />
        </span>
        <br />
        Mehr Vorgänge: Sachgebiete einrichten und Planstellen besetzen (Sachbearbeitung,
        Geschäftszimmer, Poststelle).
      </p>
      <button
        type="button"
        class="bevel shrink-0 px-2 py-0.5 font-display text-sm text-ink"
        onClick={() => game.openOrgPlan()}
      >
        Orga-Plan
      </button>
    </li>
  );
}

function ChannelRow({
  game,
  def,
  selected,
}: {
  game: GameController;
  def: ChannelDef;
  selected: boolean;
}) {
  const s = game.state;
  const id = def.id as ChannelId;
  const owned = s.owned[id];
  const locked = needsApproval(s, id);
  const approvalCost = approvalFiles(s, id);
  const price = nextPrice(s, id);
  const status = canBuy(s, id);
  const buyable = status === 'ok';
  const files = nextPurchaseFiles(s, id);
  const reason = BUY_REASONS[status];
  const approvalReason =
    s.yearEnd === null && s.files < approvalCost ? BUY_REASONS['not-enough-files'] : undefined;
  const fresh = useAttention(game, ['kanaele'], SEEN_DETAIL, id);

  return (
    <li
      data-channel={id}
      {...seenOnInteraction(game, ['kanaele'], SEEN_DETAIL, id)}
      class={`paper relative flex scroll-my-3 items-center justify-between gap-2 border-folder-green-dark p-2 ${
        locked ? 'bg-folder-beige' : ''
      } ${selected ? 'outline-4 outline-offset-0 outline-ember' : ''}`}
      title={def.flavor}
      aria-current={selected ? 'true' : undefined}
    >
      {selected && <SelectedMarker />}
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-1">
          <span class="font-display text-base leading-5">
            <Digits text={def.name} />
          </span>
          {owned > 0 && (
            <span class="border border-ink bg-folder-beige px-1 font-pc text-xl leading-5 tabular-nums">
              ×{owned}
            </span>
          )}
          <LobbyChannelBadge game={game} id={id} />
        </div>
        {locked ? (
          <p class="flex items-center gap-2 text-sm">
            <span>
              <Digits text={`Genehmigung erforderlich: ${formatNumber(approvalCost)} Vorgänge`} />
            </span>
            <HelpTip game={game} chapter="vorgaenge" topic="Genehmigung und Vorgänge" />
          </p>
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
        {(locked ? approvalReason : reason) && (
          <p class="mt-1 text-sm leading-4 text-stamp-red" data-testid="buy-reason">
            {locked ? approvalReason : reason}
          </p>
        )}
      </div>
      {locked ? (
        <button
          type="button"
          class="stamp stamp-green shrink-0 rotate-1"
          disabled={s.files < approvalCost || s.yearEnd !== null}
          title={approvalReason}
          onClick={() => game.approve(id)}
        >
          <span>Genehmigen</span>
        </button>
      ) : (
        <button
          type="button"
          class="stamp stamp-blue shrink-0 -rotate-1"
          disabled={!buyable}
          title={reason}
          onClick={() => game.buy(id)}
        >
          <span>Kaufen</span>
        </button>
      )}
    </li>
  );
}

/** Pixel-Pfeil links an der Zeile: Dieser Kanal wurde in der Szene angeklickt. */
function SelectedMarker() {
  return (
    <>
      <svg
        class="absolute top-1/2 -left-3 h-3 w-2 -translate-y-1/2"
        viewBox="0 0 4 6"
        shape-rendering="crispEdges"
        aria-hidden="true"
      >
        <rect x="0" y="0" width="2" height="6" fill="#2B2420" />
        <rect x="2" y="1" width="1" height="4" fill="#2B2420" />
        <rect x="3" y="2" width="1" height="2" fill="#2B2420" />
        <rect x="1" y="1" width="1" height="4" fill="#FFCF3F" />
        <rect x="2" y="2" width="1" height="2" fill="#FFCF3F" />
      </svg>
      <span class="sr-only">In der Szene ausgewählt.</span>
    </>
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
