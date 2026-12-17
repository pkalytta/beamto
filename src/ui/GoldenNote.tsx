import { useEffect, useState } from 'preact/hooks';
import { HANDWORK } from '../content/balance';
import { GOLDEN_NOTES } from '../content/handwork';
import { formatMoney } from '../core/format';
import type { GoldenEffect } from '../core/handwork';
import type { GameController } from '../game';
import { Digits } from './Digits';

/** Bewegung reduzieren: Der Schein steht dann still in der Mitte seiner Bahn. */
function useReducedMotion(): boolean {
  const [reduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );
  return reduced;
}

/**
 * Sonderschein (der „goldene Schein“, GDD 5.2): flattert ein paar Sekunden quer durch die Szene. Ein Klick bringt
 * Klickrausch oder Sofortabfluss. Als großer Knopf über der Szene, damit er auch mobil gut zu treffen ist.
 */
export function GoldenNoteFlyer({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung: Die Szenen-Hülle rendert mit gleichen Props sonst nicht neu.
  void game.version.value;
  const s = game.state;
  const note = s.handwork.golden;
  const reduced = useReducedMotion();
  const [result, setResult] = useState<GoldenEffect | null>(null);

  // Ergebnis kurz als Stempel zeigen.
  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setResult(null), 2500);
    return () => window.clearTimeout(timer);
  }, [result]);

  if (result) {
    return (
      <p
        class="pointer-events-none absolute top-1/3 left-1/2 z-10 -translate-x-1/2 -rotate-3 border-[3px] border-double border-ember bg-night px-3 py-1 text-center whitespace-nowrap text-ember"
        role="status"
      >
        <span class="block font-display text-base uppercase">{result.name}</span>
        {result.kind === 'frenzy' ? (
          <span class="block font-display text-sm uppercase">
            Klickrausch{' '}
            <Digits
              class="font-pc text-xl leading-5"
              text={`×${HANDWORK.frenzyMultiplier} für ${HANDWORK.frenzySeconds} s`}
            />
          </span>
        ) : (
          <span class="block font-display text-sm uppercase">
            Sofortabfluss{' '}
            <Digits class="font-pc text-xl leading-5" text={`−${formatMoney(result.amount)}`} />
          </span>
        )}
      </p>
    );
  }

  if (!note || s.yearEnd || s.playTime >= note.expiresAt) return null;
  const t = Math.min(
    Math.max((s.playTime - note.appearedAt) / HANDWORK.goldenVisibleSeconds, 0),
    1,
  );
  const left = reduced ? 45 : 4 + t * 78;
  const top = 8 + note.lane * 44 + (reduced ? 0 : Math.round(Math.sin(t * Math.PI * 8) * 4));
  const tilt = reduced ? -4 : Math.round(Math.sin(t * 24) * 3) * 4;
  const name = GOLDEN_NOTES[note.kind] ?? GOLDEN_NOTES[0];

  return (
    <button
      type="button"
      class="absolute z-20 flex min-h-12 min-w-28 flex-col items-center justify-center border-2 border-ink bg-ember px-2 py-1 text-ink shadow-hard transition-none outline-dashed outline-2 -outline-offset-6 outline-files"
      style={{ left: `${left}%`, top: `${top}%`, transform: `rotate(${tilt}deg)` }}
      aria-label={`Sonderschein ${name} einlösen`}
      // Nicht bis zur Szene durchreichen (sonst trifft der Klick auch den Ofen darunter).
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={() => setResult(game.claimGoldenNote())}
    >
      <span class="font-display text-sm leading-4 uppercase">Sonderschein</span>
      <span class="font-display text-base leading-5">{name}</span>
    </button>
  );
}
