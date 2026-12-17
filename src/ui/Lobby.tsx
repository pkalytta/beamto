import type { JSX } from 'preact';
import { CHANNEL_BY_ID, type ChannelId } from '../content/channels';
import {
  LOBBY,
  LOBBY_LEVELS,
  LOBBY_OFFER_BY_ID,
  type LobbyEffect,
  type LobbyForm,
} from '../content/lobby';
import { MONTH_NAMES } from '../core/calendar';
import { formatMoney, formatNumber, formatPercent } from '../core/format';
import {
  affairTarget,
  blockSecondsLeft,
  boostSecondsLeft,
  channelBlocked,
  durationText,
  effectShort,
  effectText,
  lobbyLevel,
  offerSecondsLeft,
  registerCost,
  trainingCost,
} from '../core/lobby';
import type { FileNote } from '../core/state';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { AttentionDot, seenOnInteraction, useAttention } from './AttentionDot';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/*
 * Lobby (GDD 6.4) im UI: Lobby-Meter „Besucherliste am Empfang“ unter dem Skandal-Meter, Angebote als
 * Visitenkarte über der Szene, Umlauf zur Lobbyaffäre und Abzeichen an den Kanälen.
 */

const LEVEL_NOTES = [
  'ab und zu ein Präsentkorb',
  'man kennt sich',
  'die Presse liest mit!',
] as const;

/** Bezeichnung einer Vergünstigung in der Liste: der Kanal oder die Wirkung. */
function boostLabel(effect: LobbyEffect): string {
  switch (effect.kind) {
    case 'files':
      return 'Vorgänge';
    case 'scandal':
      return 'Skandal-Anstieg';
    case 'direktvergabe':
      return 'Schutzausrüstung';
    default:
      return CHANNEL_BY_ID[effect.channel].name;
  }
}

/** Lobby-Meter mit Gegenmaßnahmen. Kompakt, steht direkt unter dem Skandal-Meter (Desktop und Reiter „Presse“). */
export function LobbyPanel({ game }: { game: GameController }) {
  const s = game.state;
  const lobby = s.lobby;
  const level = lobbyLevel(s);
  const busy = s.yearEnd !== null;
  const register = registerCost(s);
  const training = trainingCost(s);
  const target = affairTarget(s);
  const fresh = useAttention(game, ['lobby'], SEEN_DETAIL);

  return (
    <article
      class="paper relative p-3"
      aria-label="Lobby-Meter"
      data-lobby-panel
      {...seenOnInteraction(game, ['lobby'], SEEN_DETAIL)}
    >
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <header class="mb-2 flex items-center justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div class="min-w-0">
          <h2 class="flex items-center gap-2 font-display text-base uppercase">
            Lobby-Meter
            <HelpTip game={game} chapter="lobby" topic="Lobby und Lobbyaffäre" />
          </h2>
          <p class="text-sm leading-4 text-ink-blue">Besucherliste am Empfang</p>
        </div>
        <span
          class={`px-1 font-pc text-xl leading-6 tabular-nums text-white ${
            level === 2 ? 'bg-stamp-red' : 'bg-ink-blue'
          }`}
        >
          {formatPercent(lobby.meter, 1)}
        </span>
      </header>

      <VisitorBar value={lobby.meter} />
      <p class="mt-1 truncate text-sm">
        <span class={level === 2 ? 'text-stamp-red' : 'font-bold'}>→ {LOBBY_LEVELS[level]}</span>
        <span class="opacity-70"> · {LEVEL_NOTES[level]}</span>
      </p>

      {lobby.block && (
        <p class="mt-2 border-2 border-stamp-red px-1 text-sm text-stamp-red">
          Vergabesperre: {CHANNEL_BY_ID[lobby.block.channel].name}, noch{' '}
          <span class="font-pc text-xl leading-4">{Math.ceil(blockSecondsLeft(s))}</span> s
        </p>
      )}

      {lobby.boosts.length > 0 && (
        <ul class="mt-2 text-sm" aria-label="Laufende Vergünstigungen">
          {lobby.boosts.map((b) => {
            const def = LOBBY_OFFER_BY_ID[b.offer];
            return (
              <li class="flex justify-between gap-2 border-b border-paper-line">
                <span class="min-w-0 truncate" title={`${def.sender}: ${effectText(def.effect)}`}>
                  {boostLabel(def.effect)}
                </span>
                <span class="shrink-0 whitespace-nowrap">
                  <Digits text={effectShort(def.effect)} /> ·{' '}
                  <span class="font-pc text-xl leading-4">
                    {Math.ceil(boostSecondsLeft(s, b.offer))}
                  </span>{' '}
                  s
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {lobby.meter >= LOBBY.levelThresholds[0] && target && (
        <p
          class="mt-1 truncate text-sm text-ink-blue italic"
          title={`Bei einer Lobbyaffäre droht die Vergabesperre für ${CHANNEL_BY_ID[target].name}.`}
        >
          Affäre → Sperre: {CHANNEL_BY_ID[target].name}
        </p>
      )}

      <div class="mt-2 flex flex-col gap-2">
        <button
          type="button"
          class="stamp stamp-blue -rotate-1 text-left"
          disabled={busy || lobby.meter <= 0 || s.files < register}
          onClick={() => game.fileLobbyRegister()}
        >
          <span class="block">Lobbyregister-Eintrag</span>
          <span class="block font-body text-sm normal-case tracking-normal">
            <Digits
              text={`Lobby −${formatPercent(LOBBY.registerEffect, 0)} · ${formatNumber(register)} Vorgänge`}
            />
          </span>
        </button>
        <button
          type="button"
          class="stamp stamp-blue rotate-1 text-left"
          disabled={busy || lobby.meter <= 0 || s.cash < training}
          onClick={() => game.holdComplianceTraining()}
        >
          <span class="block">Compliance-Schulung</span>
          <span class="block font-body text-sm normal-case tracking-normal">
            <Digits
              text={`Lobby −${formatPercent(LOBBY.trainingEffect, 0)} · ${formatMoney(training)}`}
            />
          </span>
        </button>
      </div>
    </article>
  );
}

/** Besucherliste als waagerechte Zeile aus 20 Unterschriftsfeldern, mit Markierungen an den Stufengrenzen. */
function VisitorBar({ value }: { value: number }) {
  const slots = 20;
  const filled = Math.round(Math.min(Math.max(value, 0), 1) * slots);
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div
      class="relative flex h-4 gap-px border-2 border-ink bg-night p-px"
      role="meter"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Lobby"
    >
      {Array.from({ length: slots }, (_, i) => (
        <span
          class={`flex-1 ${
            i < filled
              ? i / slots >= LOBBY.levelThresholds[1]
                ? 'bg-stamp-red'
                : i / slots >= LOBBY.levelThresholds[0]
                  ? 'bg-fire'
                  : 'bg-ink-blue'
              : 'bg-pc-dark'
          }`}
        />
      ))}
      {LOBBY.levelThresholds.map((t) => (
        <span
          class="absolute inset-y-0 border-l-2 border-dashed border-paper-line"
          style={{ left: `${t * 100}%` }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

const FORM_LABEL: Readonly<Record<LobbyForm, string>> = {
  visitenkarte: 'Visitenkarte',
  praesentkorb: 'Präsentkorb',
  einladung: 'Einladung',
};

/**
 * Angebot am Empfang als Visitenkarte oben links über der Szene. Mobil kompakt (ohne Begleittext), damit der
 * Verbrennen-Stempel frei bleibt; solange mobil eine Störungsmeldung oben liegt, wartet die Karte.
 */
export function LobbyOfferCard({ game }: { game: GameController }) {
  const s = game.state;
  const offer = s.lobby.offer;
  if (!offer || s.yearEnd) return null;
  const def = LOBBY_OFFER_BY_ID[offer.id];
  const left = Math.ceil(offerSecondsLeft(s));
  const files = LOBBY.declineFiles;
  const after = Math.min(s.lobby.meter + def.lobby, 1);
  const risky = after >= 1 - 1e-9;

  return (
    <aside
      class={`paper absolute top-16 left-3 z-10 w-80 -rotate-1 border-ink p-2 max-lg:top-2 max-lg:right-2 max-lg:left-2 max-lg:w-auto max-lg:rotate-0 ${
        s.accident ? 'max-lg:hidden' : ''
      }`}
      role="note"
      aria-labelledby="lobby-offer-sender"
      data-lobby-offer={offer.id}
    >
      <header class="flex items-start gap-2 border-b-2 border-paper-line pb-1">
        <FormIcon form={def.form} />
        <div class="min-w-0 flex-1">
          <p class="text-sm leading-4 text-ink-blue">
            {FORM_LABEL[def.form]} am Empfang · noch{' '}
            <span class="font-pc text-xl leading-4">{left}</span> s
          </p>
          <h2 id="lobby-offer-sender" class="font-display text-base leading-5">
            {def.sender}
          </h2>
        </div>
        <HelpTip game={game} chapter="lobby" topic="Lobby und Lobbyaffäre" />
      </header>
      <p class="mt-1 text-sm leading-4 italic max-lg:hidden" title={`Beigefügt: ${def.gift}`}>
        „{def.pitch}“
      </p>
      <p class="mt-1 text-sm leading-5 font-bold">
        <Digits text={effectText(def.effect)} />
      </p>
      <div class="mt-1 flex items-end justify-between gap-2">
        <p class={`text-sm leading-4 ${risky ? 'text-stamp-red' : 'text-ink-blue'}`}>
          <Digits text={`Lobby ${formatPercent(s.lobby.meter, 0)} → ${formatPercent(after, 0)}`} />
          {risky && <span class="block font-bold">Lobbyaffäre!</span>}
        </p>
        <div class="flex shrink-0 gap-2">
          <button
            type="button"
            class="stamp stamp-red rotate-1 px-2"
            disabled={s.files < files}
            onClick={() => game.declineLobbyOffer()}
            title={`Absage-Schreiben: ${formatNumber(files)} Vorgänge, Lobby −${formatPercent(LOBBY.declineEffect, 0)}`}
          >
            <span>Absage</span>
          </button>
          <button
            type="button"
            class="stamp stamp-green -rotate-1 px-2"
            onClick={() => game.acceptLobbyOffer()}
          >
            <span>Annehmen</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

/** Pixel-Symbol 12 × 12 für Visitenkarte, Präsentkorb oder Einladung (doppelt skaliert). */
function FormIcon({ form }: { form: LobbyForm }) {
  const shapes: Record<LobbyForm, JSX.Element[]> = {
    visitenkarte: [
      <rect x="0" y="2" width="12" height="8" fill="#2B2420" />,
      <rect x="1" y="3" width="10" height="6" fill="#F3EBD8" />,
      <rect x="2" y="4" width="4" height="1" fill="#24408E" />,
      <rect x="2" y="6" width="7" height="1" fill="#2B2420" />,
      <rect x="2" y="7" width="5" height="1" fill="#2B2420" />,
    ],
    praesentkorb: [
      <rect x="2" y="1" width="8" height="1" fill="#6B4A2F" />,
      <rect x="1" y="2" width="1" height="4" fill="#6B4A2F" />,
      <rect x="10" y="2" width="1" height="4" fill="#6B4A2F" />,
      <rect x="2" y="4" width="3" height="2" fill="#B8322A" />,
      <rect x="5" y="3" width="2" height="3" fill="#FFCF3F" />,
      <rect x="7" y="4" width="3" height="2" fill="#7FAF5A" />,
      <rect x="0" y="6" width="12" height="5" fill="#6B4A2F" />,
      <rect x="1" y="7" width="10" height="1" fill="#D9C49A" />,
      <rect x="1" y="9" width="10" height="1" fill="#D9C49A" />,
    ],
    einladung: [
      <rect x="0" y="2" width="12" height="9" fill="#2B2420" />,
      <rect x="1" y="3" width="10" height="7" fill="#D9C49A" />,
      <rect x="1" y="3" width="2" height="1" fill="#2B2420" />,
      <rect x="3" y="4" width="2" height="1" fill="#2B2420" />,
      <rect x="5" y="5" width="2" height="1" fill="#2B2420" />,
      <rect x="7" y="4" width="2" height="1" fill="#2B2420" />,
      <rect x="9" y="3" width="2" height="1" fill="#2B2420" />,
      <rect x="5" y="6" width="2" height="2" fill="#B8322A" />,
    ],
  };
  return (
    <svg
      class="h-6 w-6 shrink-0"
      viewBox="0 0 12 12"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      {shapes[form]}
    </svg>
  );
}

/** Umlauf zur Lobbyaffäre: erscheint, bis er abgezeichnet ist. Die Zeit läuft weiter. */
export function LobbyAffairModal({ game }: { game: GameController }) {
  const s = game.state;
  const notice = s.lobby.notice;
  if (!notice || s.yearEnd) return null;
  const channel = notice.channel;

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-affair-title"
    >
      <article class="paper sheet relative w-full max-w-lg p-6 max-lg:h-full max-lg:overflow-y-auto">
        <div
          class="absolute -top-3 left-8 h-8 w-4 border-2 border-pc-shadow max-lg:hidden"
          aria-hidden="true"
        />
        <div class="mb-3 flex items-start justify-between gap-4">
          <div class="text-sm">
            <p class="font-bold">Pressestelle des BAMA – Umlauf</p>
            <p>
              {MONTH_NAMES[notice.month]} {notice.year} · z. K. Amtsleitung
            </p>
          </div>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-[24px] leading-7 text-stamp-red uppercase">
            Lobbyaffäre
          </p>
        </div>
        <h2 id="lobby-affair-title" class="mb-2 flex items-start gap-2 font-display text-base">
          <span>Besucherliste am Empfang an die Presse gelangt</span>
          <HelpTip game={game} chapter="lobby" topic="Lobbyaffäre" />
        </h2>
        <p class="mb-3 text-sm">
          Die Hauptstadtpresse zählt Präsentkörbe. Pressesprecher Jens Glattzunge: „Wir sprechen mit
          allen. Die Häppchen waren rein dienstlich.“ Mit sofortiger Wirkung gilt:
        </p>
        <ul class="mb-4 space-y-1 text-sm">
          <li>
            <Digits text={`· Skandal +${formatPercent(LOBBY.affairScandal, 0)}`} />
          </li>
          <li>· Alle Vergünstigungen der Verbände entfallen.</li>
          <li>
            {channel ? (
              <>
                · Vergabesperre für <span class="font-bold">{CHANNEL_BY_ID[channel].name}</span>:{' '}
                <Digits text={durationText(LOBBY.blockSeconds)} /> kein Abfluss, kein Kauf.
              </>
            ) : (
              '· Eine Vergabesperre war mangels Kanälen nicht möglich.'
            )}
          </li>
          <li>
            <Digits
              text={`· Besucherliste neu angelegt bei ${formatPercent(LOBBY.afterAffair, 0)}, Verbände meiden das Haus eine Weile.`}
            />
          </li>
          <li>· Vermerk in der Personalakte.</li>
        </ul>
        <div class="flex justify-end">
          <button
            type="button"
            class="stamp stamp-red -rotate-1"
            onClick={() => game.acknowledgeLobbyAffair()}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </div>
      </article>
    </div>
  );
}

/** Abzeichen in der Kanal-Liste: Vergabesperre oder laufende Lobby-Vergünstigung. */
export function LobbyChannelBadge({ game, id }: { game: GameController; id: ChannelId }) {
  const s = game.state;
  if (channelBlocked(s, id)) {
    return (
      <span
        class="border-2 border-stamp-red px-1 font-display text-base leading-5 text-stamp-red uppercase"
        title="Vergabesperre nach einer Lobbyaffäre"
      >
        Gesperrt
      </span>
    );
  }
  const boost = s.lobby.boosts.find((b) => {
    const e = LOBBY_OFFER_BY_ID[b.offer].effect;
    return (e.kind === 'rate' || e.kind === 'price') && e.channel === id && b.until > s.playTime;
  });
  if (!boost) return null;
  const def = LOBBY_OFFER_BY_ID[boost.offer];
  return (
    <span
      class="border border-ink-blue bg-paper px-1 text-sm leading-5 text-ink-blue"
      title={`${def.sender}: ${effectText(def.effect)}`}
    >
      Lobby <Digits text={effectShort(def.effect)} />
    </span>
  );
}

/** Text des Vermerks „Lobbyaffäre“ in der Personalakte. */
export function lobbyNoteText(note: FileNote): string {
  const block = note.channel ? ` Vergabesperre für ${CHANNEL_BY_ID[note.channel].name}.` : '';
  return `Lobbyaffäre: Besucherliste geleakt, Präsentkörbe gezählt.${block} Die Amtsleitung war nur wegen der Garderobe dort.`;
}
