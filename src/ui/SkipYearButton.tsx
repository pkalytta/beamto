import { useEffect, useState } from 'preact/hooks';
import type { GameController } from '../game';

/** Zweiter Stempel bei leerer Kasse: statt Sondermitteln Dienstschluss bis zum 31.12. (mit Rückfrage). */
export function SkipYearButton({ game, large = false }: { game: GameController; large?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const timer = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirm]);

  return (
    <button
      type="button"
      class={`stamp -rotate-1 ${confirm ? 'stamp-red' : 'stamp-blue'} ${large ? 'px-6 py-3 shadow-hard max-lg:px-4 max-lg:py-2' : ''}`}
      onClick={() => {
        if (!confirm) {
          setConfirm(true);
          return;
        }
        setConfirm(false);
        game.skipToYearEnd();
      }}
      title="Der Rest des Jahres läuft ohne Zufallsereignisse und Presse durch. Kommt unterwegs wieder Geld, endet der Dienstschluss vorher."
    >
      <span class={`block ${large ? 'text-[24px] leading-7' : ''}`}>
        {confirm ? 'Wirklich Dienstschluss?' : 'Dienstschluss bis 31.12.'}
      </span>
      <span class="block font-body text-sm normal-case tracking-normal">
        {confirm
          ? 'Nochmal klicken: Rest des Jahres überspringen'
          : 'Rest des Jahres überspringen · kostet nichts'}
      </span>
    </button>
  );
}
