import { signal } from '@preact/signals';
import type { GameController } from '../game';
import { Digits } from './Digits';

/*
 * Kurze Begrüßung beim allerersten Spielstart: erklärt in fünf Punkten, worum es geht, bevor die Einarbeitungs-Mappe
 * übernimmt. Gemerkt je Gerät (wie Umlaufzettel und Flurfunk), nicht im Spielstand.
 */

export const INTRO_SEEN_KEY = 'amt-fuer-mittelabfluss/intro';

function readSeen(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return true; // ohne Speicher lieber nicht bei jedem Laden zeigen
  }
}

/** Offen, solange die Begrüßung auf diesem Gerät noch nicht abgezeichnet ist. */
export const introOpen = signal(!readSeen());

export function closeIntro(): void {
  introOpen.value = false;
  reopened = false;
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // privates Fenster: dann eben beim nächsten Mal wieder
  }
}

/** Über die Einstellungen erneut geöffnet: dann auch bei älterem Spielstand zeigen. */
let reopened = false;
/** Beim ersten Zeichnen einmal entschieden, ob der Spielstand frisch ist (danach läuft die Zeit weiter). */
let checkedFresh = false;

/** Begrüßung erneut zeigen (Einstellungen). */
export function reopenIntro(): void {
  reopened = true;
  introOpen.value = true;
}

const POINTS: readonly { icon: string; title: string; text: string }[] = [
  {
    icon: '📅',
    title: 'Ihr Auftrag',
    text: 'Geben Sie den Haushaltsansatz bis zum 31.12. vollständig aus: Mittelabflussquote 100 %. Wer Reste lässt, bekommt im nächsten Jahr weniger.',
  },
  {
    icon: '🔥',
    title: 'Geld loswerden',
    text: 'Anfangs per Klick auf den Ofen oder den großen Knopf. Kaufen Sie Ausgabenkanäle: Die geben ab dann jede Sekunde von selbst aus.',
  },
  {
    icon: '📁',
    title: 'Vorgänge',
    text: 'Jeder Kauf braucht einen Vergabevermerk und kostet Vorgänge. Die entstehen von selbst, später durch Personal im Organigramm.',
  },
  {
    icon: '⚖',
    title: 'Gegenkräfte',
    text: 'Rechnungshof, Presse und Lobby schauen genau hin. Reagieren Sie auf Prüfschreiben, sonst gibt es Rügen und Skandale.',
  },
  {
    icon: '🎖',
    title: 'Karriere',
    text: 'Viel Abfluss ergibt eine gute Beurteilung, die bringt die Beförderung: größere Budgets, neue Kanäle, eine ganze Behörde.',
  },
];

/** Wer schon spielt (Spielstand älter als eine Minute), bekommt die Begrüßung nicht nachträglich. */
const FRESH_SECONDS = 60;

export function IntroModal({ game }: { game: GameController }) {
  if (!introOpen.value) return null;
  if (!checkedFresh) {
    checkedFresh = true;
    if (game.state.playTime > FRESH_SECONDS && !reopened) {
      closeIntro();
      return null;
    }
  }
  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
    >
      <article class="paper sheet relative max-h-full w-full max-w-xl overflow-y-auto p-6 max-lg:p-4">
        <p class="text-sm text-ink-blue">
          Az.: <Digits text={`DA-${game.state.year}/0001`} class="font-pc text-lg leading-4" /> ·
          Dienstantritt
        </p>
        <h2 id="intro-title" class="font-display text-[24px] leading-7">
          Willkommen im Bundesamt für Mittelabfluss
        </h2>
        <p class="mb-4 text-sm">
          Kurz vorab, was hier von Ihnen erwartet wird. Die Einarbeitungs-Mappe führt danach Schritt
          für Schritt durch alles Weitere.
        </p>

        <ol class="mb-4 space-y-3">
          {POINTS.map((p) => (
            <li class="flex gap-3">
              <span class="w-6 shrink-0 text-center text-xl leading-6" aria-hidden="true">
                {p.icon}
              </span>
              <span>
                <span class="font-display text-base">{p.title}</span>
                <br />
                <span class="text-sm">
                  <Digits text={p.text} class="font-pc text-lg leading-4" />
                </span>
              </span>
            </li>
          ))}
        </ol>

        <p class="mb-4 text-sm text-ink-blue italic">
          Fragen? Jedes „?“ öffnet die passende Stelle der Dienstanweisung. Und: Die Zeit läuft
          auch, wenn Sie nicht hinsehen.
        </p>

        <div class="flex justify-end">
          <button type="button" class="stamp stamp-green -rotate-1" onClick={closeIntro}>
            <span>Dienst antreten</span>
          </button>
        </div>
      </article>
    </div>
  );
}
