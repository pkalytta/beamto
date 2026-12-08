import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ENSEMBLE } from '../content/names';
import { isKafka, personnelFileNumber, reversedFileNumber } from '../core/eggs';
import { playerFormalName, playerRankTitle } from '../core/names';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { KeyTrail, KONAMI, PRESENCE_IDLE_MS } from './eggs';

/*
 * Easter Eggs im UI (GDD 14, „Easter Eggs“). Alles ohne Wirkung auf die Spielwirtschaft:
 *  - eigenes Aktenzeichen rückwärts eintippen: Stempel „Vorgang erledigt“ und versteckter Orden,
 *  - Konami-Code: Hausmeister:in-Modus (nur Optik, 30 s),
 *  - lange keine Eingabe: Umlaufzettel „Sind Sie noch da?“.
 * Die Spielfigur „Kafka“ bekommt auf Umlaufzetteln eine Seite mehr (KafkaPages, auch in HintNote.tsx).
 */

/** So lange steht der Stempel (ms). */
const STAMP_MS = 2600;
/** So lange dauert der Hausmeister:in-Modus (ms). */
const HAUSMEISTER_MS = 30_000;
/** So oft wird nachgesehen, ob noch jemand da ist (ms). */
const PRESENCE_CHECK_MS = 10_000;

/** Tasten in Eingabefeldern zählen nicht (Namen, Pseudonym, Import). */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export function EasterEggs({ game }: { game: GameController }) {
  const [stamp, setStamp] = useState<string | null>(null);
  const [hausmeister, setHausmeister] = useState(false);
  const trail = useRef(new KeyTrail());

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      const t = trail.current;
      t.push(e.key);
      if (t.endsWith(KONAMI)) {
        t.clear();
        setHausmeister(true);
        return;
      }
      if (t.chars().endsWith(reversedFileNumber(game.state))) {
        t.clear();
        setStamp(personnelFileNumber(game.state));
        game.awardSecretOrder('erledigt');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  useEffect(() => {
    if (stamp === null) return;
    const timer = setTimeout(() => setStamp(null), STAMP_MS);
    return () => clearTimeout(timer);
  }, [stamp]);

  useEffect(() => {
    if (!hausmeister) return;
    const root = document.documentElement;
    root.classList.add('hausmeister');
    const timer = setTimeout(() => setHausmeister(false), HAUSMEISTER_MS);
    return () => {
      clearTimeout(timer);
      root.classList.remove('hausmeister');
    };
  }, [hausmeister]);

  return (
    <>
      {stamp !== null && (
        <div
          class="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center"
          role="status"
          data-egg="erledigt"
        >
          <div class="egg-stamp border-[6px] border-double border-stamp-red bg-paper/90 px-6 py-3 text-center text-stamp-red shadow-hard">
            <p class="font-display text-[40px] leading-10 uppercase">Vorgang erledigt</p>
            <p class="text-sm">
              Az.: <Digits text={stamp} /> · z. d. A.
            </p>
          </div>
        </div>
      )}
      {hausmeister && (
        <div
          class="paper fixed inset-x-2 top-[calc(env(safe-area-inset-top)+64px)] z-[46] p-2 lg:inset-x-auto lg:top-24 lg:left-4 lg:w-80 lg:-rotate-1"
          role="status"
          data-egg="hausmeister"
        >
          <p class="font-display text-base leading-5 text-stamp-red uppercase">
            Hausmeister:in-Modus
          </p>
          <p class="text-sm leading-5">
            Neonröhre gewechselt, Heizung entlüftet, Schlüsselbund klimpert. Repariert wurde nichts.
          </p>
          <p class="text-sm leading-5 text-ink-blue italic">
            {ENSEMBLE.kowalski.role} {ENSEMBLE.kowalski.last}: „Da müssen Sie einen Auftrag
            schreiben.“
          </p>
        </div>
      )}
      <PresenceNote game={game} />
    </>
  );
}

/**
 * Umlaufzettel „Sind Sie noch da?“: erscheint nach langer Zeit ohne Eingabe bei sichtbarem Tab. Abzeichnen
 * genügt; im Spielstand ändert sich nichts. Wer Umlaufzettel abgeschaltet hat, wird nicht gefragt.
 */
function PresenceNote({ game }: { game: GameController }) {
  const [open, setOpen] = useState(false);
  const last = useRef(Date.now());

  useEffect(() => {
    const seen = (): void => {
      last.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    for (const e of events) window.addEventListener(e, seen, { passive: true, capture: true });
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        last.current = Date.now();
        return;
      }
      if (Date.now() - last.current >= PRESENCE_IDLE_MS && game.hintSettings.value.enabled) {
        setOpen(true);
      }
    }, PRESENCE_CHECK_MS);
    return () => {
      for (const e of events) window.removeEventListener(e, seen, { capture: true });
      window.clearInterval(timer);
    };
  }, [game]);

  if (!open) return null;
  const sign = (): void => {
    last.current = Date.now();
    setOpen(false);
  };
  return (
    <aside
      class="paper fixed inset-x-2 bottom-24 z-[45] p-3 lg:inset-x-auto lg:right-4 lg:bottom-20 lg:w-96 lg:-rotate-1"
      role="note"
      aria-labelledby="presence-title"
      data-egg="anwesenheit"
    >
      <p class="text-sm leading-4 text-ink-blue">Umlaufzettel · z. K. und Rückgabe</p>
      <p class="truncate text-sm leading-4">
        An: {playerFormalName(game.state)}, {playerRankTitle(game.state)}
      </p>
      <h2 id="presence-title" class="mt-1 font-display text-base leading-5">
        Sind Sie noch da?
      </h2>
      <KafkaPages game={game} onDone={sign} doneLabel="Anwesend">
        <p class="text-sm leading-5">
          Bitte Anwesenheit abzeichnen. Die Zeiterfassung hat seit geraumer Zeit keine Bewegung
          festgestellt. Das ist kein Vorwurf, nur ein Vermerk.
        </p>
      </KafkaPages>
    </aside>
  );
}

/**
 * Inhalt eines Umlaufzettels mit Abzeichnen-Knopf. Heißt die Spielfigur Kafka, hat jeder Zettel eine Seite
 * mehr: Erst nach dem Umblättern lässt er sich abzeichnen.
 */
export function KafkaPages({
  game,
  children,
  onDone,
  doneLabel = 'Abgezeichnet',
  extra,
}: {
  game: GameController;
  children: ComponentChildren;
  onDone: () => void;
  doneLabel?: string;
  /** Weitere Knöpfe links neben dem Abzeichnen. */
  extra?: ComponentChildren;
}) {
  const [page, setPage] = useState(1);
  const kafka = isKafka(game.state);
  const last = !kafka || page === 2;
  return (
    <>
      {page === 1 ? (
        children
      ) : (
        <p class="text-sm leading-5" data-egg="kafka">
          Anlage zum Umlaufzettel: Diese Seite ist nicht leer. Bitte bestätigen Sie durch
          Abzeichnen, dass Sie Seite <Digits text="1" /> gelesen haben, bevor Sie Seite{' '}
          <Digits text="1" /> abzeichnen. Rückfragen bitte an die Stelle, die für Rückfragen
          zuständig ist. Diese wird noch bestimmt.
        </p>
      )}
      <footer class="mt-3 flex flex-wrap items-center justify-end gap-2">
        {kafka && (
          <span class="mr-auto text-sm text-pc-dark">
            Seite <Digits text={`${page} von 2`} />
          </span>
        )}
        {extra}
        {last ? (
          <button type="button" class="stamp stamp-green -rotate-1" onClick={onDone}>
            <span>{doneLabel}</span>
          </button>
        ) : (
          <button
            type="button"
            class="stamp stamp-blue rotate-1"
            onClick={() => setPage(2)}
            data-egg-next
          >
            <span>Umblättern</span>
          </button>
        )}
      </footer>
    </>
  );
}
