import { HELP_BY_ID, type HelpChapterId } from '../content/help';
import type { GameController } from '../game';

/**
 * Kontext-Hilfe: kleines „?“ an Kennzahlen und Knöpfen, öffnet die Dienstanweisung beim passenden Kapitel.
 * Sichtbar 20 × 20 px, die Tap-Fläche ist mobil per Pseudo-Element auf 44 × 44 px erweitert.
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
      ? 'border-pc-dark bg-pc-face text-ink hover:bg-pc-title hover:text-white'
      : 'border-ink-blue bg-paper text-ink-blue hover:bg-ink-blue hover:text-paper';
  return (
    <button
      type="button"
      class={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 font-pc text-lg leading-none normal-case before:absolute before:-inset-3 before:content-[''] lg:before:-inset-1 ${look} ${className}`}
      title={label}
      aria-label={label}
      data-help={chapter}
      onClick={(e) => {
        e.stopPropagation();
        game.openHelp(chapter);
      }}
    >
      ?
    </button>
  );
}
