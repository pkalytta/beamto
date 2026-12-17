import { GRANT } from '../content/balance';
import { CHANNEL_BY_ID } from '../content/channels';
import { isRushActive, savingsRate } from '../core/economy';
import { accidentText } from '../core/events';
import { formatRate } from '../core/format';
import type { GameController } from '../game';
import { HelpTip } from './HelpTip';

/** Störungsmeldung bei einem Effizienz-Unfall (GDD 6.3), im Stil eines AmtOS-Fehlerdialogs. */
export function AccidentToast({ game }: { game: GameController }) {
  const s = game.state;
  const a = s.accident;
  const text = accidentText(s);
  if (!a || !text || s.yearEnd) return null;
  const left = Math.max(Math.ceil(a.until - s.playTime), 0);

  return (
    <div class="bevel w-80 max-w-[calc(100vw-2rem)] shadow-hard max-lg:w-full" role="alert">
      <div class="flex items-center justify-between bg-pc-title px-2 py-0.5 font-pc text-base text-white">
        <span>Störungsmeldung</span>
        <HelpTip game={game} chapter="unfaelle" tone="pc" />
      </div>
      <div class="flex gap-3 p-3 max-lg:p-2">
        <svg
          class="h-8 w-8 shrink-0 max-lg:hidden"
          viewBox="0 0 16 16"
          shape-rendering="crispEdges"
          aria-hidden="true"
        >
          <rect x="7" y="1" width="2" height="2" fill="#2B2420" />
          <rect x="5" y="3" width="6" height="4" fill="#FFCF3F" />
          <rect x="3" y="7" width="10" height="4" fill="#FFCF3F" />
          <rect x="1" y="11" width="14" height="4" fill="#FFCF3F" />
          <rect x="7" y="5" width="2" height="6" fill="#2B2420" />
          <rect x="7" y="12" width="2" height="2" fill="#2B2420" />
        </svg>
        <div class="min-w-0 font-pc text-base leading-5">
          <p class="mb-1">{text.text}</p>
          <p class="max-lg:hidden">
            Betroffen: {CHANNEL_BY_ID[a.target].name}. Es werden jetzt{' '}
            <span class="text-stamp-red">{formatRate(-savingsRate(s))}</span> EINGESPART.
          </p>
          {/* Mobil kürzer, damit die Meldung den Verbrennen-Stempel nicht verdeckt. */}
          <p class="lg:hidden">
            Es werden jetzt <span class="text-stamp-red">{formatRate(-savingsRate(s))}</span>{' '}
            EINGESPART.
          </p>
          <p class="mt-1 text-pc-shadow max-lg:hidden">Erledigt sich in {left} s von selbst.</p>
        </div>
      </div>
      <div class="flex justify-end px-3 pb-3 max-lg:px-2 max-lg:pb-2">
        <button
          type="button"
          class="bevel px-3 py-1 font-pc text-base active:translate-x-px active:translate-y-px"
          onClick={() => game.fixAccident()}
        >
          {text.fix}
        </button>
      </div>
    </div>
  );
}

/** Fördermittelbescheid: flattert über die Szene und muss angeklickt werden. */
export function GrantFlyer({ game }: { game: GameController }) {
  const s = game.state;
  const g = s.grant;
  if (!g || s.yearEnd) return null;
  // Fortschritt 0 → 1 über die Sichtbarkeitsdauer, daraus Position und Flattern.
  const t = 1 - Math.max(g.expiresAt - s.playTime, 0) / GRANT.visibleSeconds;
  const left = 5 + t * 80;
  const top = 20 + Math.sin(t * Math.PI * 6) * 8;

  return (
    <button
      type="button"
      class="absolute z-10 w-44 border-2 border-ink bg-ember p-2 text-left text-ink shadow-hard transition-none"
      style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${Math.sin(t * 20) * 6}deg)` }}
      // Nicht bis zur Szene durchreichen (sonst trifft der Klick auch den Ofen darunter).
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={() => game.claimGrant()}
    >
      <span class="absolute -top-3 right-4 h-6 w-3 border-2 border-pc-shadow" aria-hidden="true" />
      <span class="block font-display text-base uppercase">Fördermittelbescheid!</span>
      <span class="block text-sm">Jetzt abrufen – bevor die Frist verstreicht</span>
    </button>
  );
}

/** Banner, solange der Mittelabfluss-Rausch läuft. */
export function RushBanner({ game }: { game: GameController }) {
  const s = game.state;
  if (!isRushActive(s) || s.yearEnd) return null;
  const left = Math.ceil(s.rushUntil - s.playTime);
  return (
    <div class="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 -rotate-2 border-[3px] border-double border-fire bg-night px-4 py-1 whitespace-nowrap text-ember max-lg:w-[calc(100%-32px)] max-lg:text-center max-lg:whitespace-normal">
      <span class="font-display text-[24px] leading-7 uppercase">Mittelabfluss-Rausch</span>{' '}
      <span class="font-pc text-[32px] leading-7">
        ×{GRANT.rushMultiplier} · {left} s
      </span>
    </div>
  );
}
