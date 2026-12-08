import { HELP_BY_ID, type HelpChapterId } from '../content/help';
import type { GameController } from '../game';

/**
 * Kontext-Hilfe: kleines „?“ an Kennzahlen und Knöpfen, öffnet die Dienstanweisung beim passenden Kapitel.
 * Sichtbar 20 × 20 px. Mobil ist der Knopf selbst 40 × 40 px groß (negativer Rand, das Layout bleibt gleich),
 * per Pseudo-Element zusätzlich auf 44 × 44 px erweitert.
 */
export function HelpTip({
  game,
  chapter,
  topic,
  tone = 'paper',
  class: className = '',
}: {
  game: GameController;
  chapter: HelpChapterId;
  /** Worum es geht, für Tooltip und Screenreader (Standard: Kapitelname). */
  topic?: string;
  /** paper: auf Formularen; pc: in AmtOS-Fenstern und Titelleisten. */
  tone?: 'paper' | 'pc';
  class?: string;
}) {
  const label = `Dienstanweisung: ${topic ?? HELP_BY_ID[chapter].title}`;
  const look =
    tone === 'pc'
      ? 'border-pc-dark bg-pc-face text-ink group-hover/help:bg-pc-title group-hover/help:text-white'
      : 'border-ink-blue bg-paper text-ink-blue group-hover/help:bg-ink-blue group-hover/help:text-paper';
  return (
    <button
      type="button"
      class={`group/help relative -m-2.5 inline-flex h-10 w-10 shrink-0 items-center justify-center normal-case before:absolute before:-inset-0.5 before:content-[''] lg:m-0 lg:h-5 lg:w-5 lg:before:-inset-1 ${className}`}
      title={label}
      aria-label={label}
      data-help={chapter}
      onClick={(e) => {
        e.stopPropagation();
        game.openHelp(chapter);
      }}
    >
      <span
        class={`inline-flex h-5 w-5 items-center justify-center border-2 font-pc text-lg leading-none ${look}`}
        aria-hidden="true"
      >
        ?
      </span>
    </button>
  );
}
