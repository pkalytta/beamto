import { scandalLevel } from '../core/economy';
import { HEADLINES } from '../content/texts';
import type { GameController } from '../game';

/** Nachrichtenticker: aktuelle Meldungen zuerst, dann Schlagzeilen passend zur Skandal-Stufe. */
export function Ticker({ game }: { game: GameController }) {
  const s = game.state;
  const level = scandalLevel(s);
  const items = [...s.news, ...(HEADLINES[level] ?? [])];
  const line = `+++ ${items.join(' +++ ')} +++`;
  const label = ['Meldungen', 'Lokalpresse', 'Eilmeldung', 'U-Ausschuss'][level];

  return (
    <footer class="flex items-center gap-3 overflow-hidden border-t-2 border-pc-dark bg-term-bg px-3 py-2 text-term-green">
      <span
        class={`shrink-0 px-2 py-0.5 font-display text-base text-white uppercase ${
          level >= 2 ? 'bg-scandal' : 'bg-pc-title'
        }`}
      >
        {label}
      </span>
      <div class="relative min-w-0 flex-1 overflow-hidden">
        {/* Zweimal hintereinander, damit die Laufschrift nahtlos weiterläuft. */}
        <p class="ticker font-pc text-xl whitespace-nowrap" key={line}>
          <span class="pr-8">{line}</span>
          <span class="pr-8" aria-hidden="true">
            {line}
          </span>
        </p>
      </div>
    </footer>
  );
}
