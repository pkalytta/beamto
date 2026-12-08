import { useEffect, useRef, useState } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import {
  HELP_BY_ID,
  HELP_CHAPTERS,
  type HelpChapter,
  type HelpChapterId,
  type HelpFact,
} from '../content/help';
import type { GameState } from '../core/state';
import type { GameController } from '../game';
import { Digits } from './Digits';

/*
 * „Dienstanweisung“ (GDD 14, Hilfe und Erklärungstexte) als AmtOS-Fenster: links das Inhaltsverzeichnis,
 * rechts das aufgeschlagene Kapitel. Mobil (unter 1024 px) als Vollbild-Blatt: erst das Verzeichnis, dann das
 * Kapitel mit Rücksprung. Texte und Zahlen kommen aus src/content/help.ts.
 */

const BUTTON = 'bevel px-3 py-0.5 font-pc text-xl leading-6 text-ink disabled:text-pc-shadow';

export function HelpDialog({
  game,
  audio = defaultAudio,
}: {
  game: GameController;
  audio?: AudioController;
}) {
  if (!game.helpOpen.value) return null;
  return <HelpWindow game={game} audio={audio} />;
}

function HelpWindow({ game, audio }: { game: GameController; audio: AudioController }) {
  // Abonniert die UI-Aktualisierung für den Abschnitt „Ihr Stand“.
  void game.version.value;
  const chapterId = game.helpChapter.value;
  const chapter = HELP_BY_ID[chapterId];
  const index = HELP_CHAPTERS.indexOf(chapter);
  // Mobil: Verzeichnis oder Kapitel. Über die Kontext-Hilfe geht es gleich zum Kapitel.
  const [detail, setDetail] = useState(() => game.helpDeepLink.value);
  const content = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    // Abfangen, bevor andere Fenster (Organigramm, Netzwerk) Escape als „schließen“ verstehen.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      game.closeHelp();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [game]);

  useEffect(() => audio.openDialog(), [audio]);
  useEffect(() => dialog.current?.focus(), []);

  // Neues Kapitel: oben anfangen.
  useEffect(() => {
    content.current?.scrollTo?.({ top: 0 });
    if (detail) dialog.current?.scrollTo?.({ top: 0 });
  }, [chapterId, detail]);

  const select = (id: HelpChapterId): void => {
    game.helpChapter.value = id;
    setDetail(true);
  };
  const prev = HELP_CHAPTERS[index - 1];
  const next = HELP_CHAPTERS[index + 1];

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) game.closeHelp();
      }}
    >
      <section
        ref={dialog}
        tabIndex={-1}
        class="bevel sheet flex max-h-full w-full max-w-6xl flex-col shadow-hard outline-none lg:h-[min(90vh,880px)]"
      >
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <span
            class="flex h-4 w-4 items-center justify-center bg-paper font-pc text-base leading-none text-pc-title"
            aria-hidden="true"
          >
            ?
          </span>
          <h2 id="help-title" class="min-w-0 flex-1 truncate font-display text-base">
            Dienstanweisung – Hilfe und Glossar
          </h2>
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Dienstanweisung schließen"
            onClick={() => game.closeHelp()}
          >
            ×
          </button>
        </header>

        <div
          class="flex gap-4 px-2 py-0.5 font-pc text-lg leading-5 text-pc-dark max-lg:hidden"
          aria-hidden="true"
        >
          <span>Datei</span>
          <span>Bearbeiten</span>
          <span>Ansicht</span>
          <span>Lesebestätigung (entfällt)</span>
        </div>

        <div class="flex min-h-0 flex-1 gap-2 px-2 pb-2 max-lg:flex-col max-lg:px-0 max-lg:pt-2">
          <nav
            aria-label="Inhaltsverzeichnis"
            class={`bevel-inset flex shrink-0 flex-col bg-white lg:w-72 lg:overflow-y-auto ${
              detail ? 'max-lg:hidden' : ''
            }`}
          >
            <p class="border-b-2 border-pc-face px-2 py-1 font-display text-base">
              Inhaltsverzeichnis
            </p>
            <ol class="font-pc text-xl leading-6">
              {HELP_CHAPTERS.map((c) => {
                const active = c.id === chapterId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      class={`flex w-full items-baseline gap-2 px-2 py-0.5 text-left max-lg:min-h-11 max-lg:items-center ${
                        active ? 'bg-pc-title text-white' : 'text-ink hover:bg-pc-face'
                      }`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => select(c.id)}
                      data-chapter={c.id}
                    >
                      <span class="w-7 shrink-0 text-right tabular-nums">{c.number}</span>
                      <span class="min-w-0 flex-1">{c.title}</span>
                      {c.fromRank !== undefined && c.fromRank > game.state.rank && (
                        <span class={active ? 'text-ember' : 'text-pc-shadow'}>R{c.fromRank}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div
            ref={content}
            class={`bevel-inset min-w-0 flex-1 bg-white lg:overflow-y-auto ${
              detail ? '' : 'max-lg:hidden'
            }`}
          >
            <div class="sticky top-0 z-10 border-b-2 border-pc-face bg-white p-2 lg:hidden">
              <button type="button" class={BUTTON} onClick={() => setDetail(false)}>
                ‹ Inhaltsverzeichnis
              </button>
            </div>
            <ChapterView
              chapter={chapter}
              state={game.state}
              onFootnotesRead={() => game.awardSecretOrder('fussnoten')}
            />
            <nav
              aria-label="Blättern"
              class="flex flex-wrap justify-between gap-2 border-t-2 border-pc-face px-4 py-3"
            >
              {prev ? (
                <button type="button" class={BUTTON} onClick={() => select(prev.id)}>
                  ‹ {prev.title}
                </button>
              ) : (
                <span />
              )}
              {next && (
                <button type="button" class={`${BUTTON} ml-auto`} onClick={() => select(next.id)}>
                  {next.title} ›
                </button>
              )}
            </nav>
          </div>
        </div>

        <footer class="flex gap-1 px-2 pb-1 font-pc text-base leading-5 text-ink max-lg:hidden">
          <p class="bevel-inset min-w-0 flex-1 truncate px-2">
            Abschnitt {chapter.number} von {HELP_CHAPTERS.length} · Zahlen tagesaktuell aus dem
            Fachverfahren
          </p>
          <p class="bevel-inset shrink-0 px-2">Esc = Schließen</p>
        </footer>
      </section>
    </div>
  );
}

/** Ein Kapitel als Dokument: Kopf, Einleitung, Abschnitte, Kennzahlen, Randvermerke, „Ihr Stand“. */
export function ChapterView({
  chapter,
  state,
  onFootnotesRead,
}: {
  chapter: HelpChapter;
  state: GameState;
  /** Letzte Fußnote der Kaskade aufgeklappt (Easter Egg „Sie lesen das wirklich?“). */
  onFootnotesRead?: () => void;
}) {
  const live = chapter.live?.(state) ?? [];
  return (
    <article class="px-4 py-3 text-ink lg:px-6 lg:py-4" data-testid="help-chapter">
      <p class="text-sm text-ink-blue">
        Dienstanweisung BAMA · Abschnitt{' '}
        <span class="font-pc text-xl leading-4">{chapter.number}</span>
      </p>
      <h3 class="flex flex-wrap items-baseline gap-x-3 font-display text-[24px] leading-8">
        <span>{chapter.title}</span>
        {chapter.fromRank !== undefined && (
          <span class="-rotate-2 border-[3px] border-double border-stamp-red px-1 font-display text-base leading-5 text-stamp-red uppercase">
            ab Rang <span class="font-pc text-xl leading-4">{chapter.fromRank}</span>
          </span>
        )}
      </h3>
      <p class="mt-1 mb-4 max-w-3xl border-l-4 border-paper-line pl-3 text-sm italic">
        <Digits text={chapter.intro} class="font-pc text-xl leading-4 not-italic" />
      </p>

      {chapter.sections.map((section) => (
        <section key={section.title} class="mb-5 max-w-3xl">
          <h4 class="mb-1 border-b-2 border-paper-line font-display text-base">
            <Digits text={section.title} />
          </h4>
          {section.text.map((paragraph) => (
            <p class="mb-2 text-sm leading-5">
              <Digits text={paragraph} />
            </p>
          ))}
          {section.footnotes && section.footnotes.length > 0 && (
            <Footnotes
              key={`${chapter.id}:${section.title}`}
              notes={section.footnotes}
              onRead={onFootnotesRead}
            />
          )}
          {section.facts && section.facts.length > 0 && <Facts facts={section.facts} />}
          {section.note && (
            <p class="mt-2 -rotate-1 text-sm text-ink-blue italic">
              Randvermerk:{' '}
              <Digits text={section.note} class="font-pc text-xl leading-4 not-italic" />
            </p>
          )}
        </section>
      ))}

      {live.length > 0 && (
        <section
          class="max-w-3xl border-2 border-pc-dark bg-term-bg px-3 py-2 font-pc text-xl leading-6 text-term-green"
          aria-label="Ihr Stand laut Fachverfahren"
        >
          <p class="mb-1 text-ember">&gt; Ihr Stand laut Fachverfahren HAUSHALT-PRO</p>
          <dl>
            {live.map((f) => (
              <div class="flex flex-wrap items-baseline justify-between gap-x-4">
                <dt>{f.label}</dt>
                <dd class="tabular-nums">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}

/**
 * Fußnoten-Kaskade: Ein Verweis klappt die nächste Fußnote auf, die wieder auf die nächste verweist. Bei der
 * letzten meldet sie `onRead` (versteckter Orden).
 */
function Footnotes({
  notes,
  onRead,
}: {
  notes: readonly string[];
  onRead?: (() => void) | undefined;
}) {
  const [open, setOpen] = useState(0);
  const more = (): void => {
    const next = Math.min(open + 1, notes.length);
    setOpen(next);
    if (next === notes.length) onRead?.();
  };
  const marker = (n: number) => (
    <button
      type="button"
      class="ml-1 align-super font-pc text-base leading-3 text-ink-blue underline decoration-dotted"
      onClick={more}
      aria-label={`Fußnote ${n} aufklappen`}
      data-footnote={n}
    >
      {n}
    </button>
  );
  return (
    <div class="mb-2 text-sm leading-5">
      <p>Zu den Fußnoten.{open === 0 && marker(1)}</p>
      {open > 0 && (
        <ol class="mt-2 border-t-2 border-paper-line pt-1 text-sm leading-4">
          {notes.slice(0, open).map((note, i) => (
            <li class="py-0.5" data-footnote-text={i + 1}>
              <span class="mr-1 align-super font-pc text-base leading-3">{i + 1}</span>
              <Digits text={note} class="font-pc text-base leading-3" />
              {i === open - 1 && open < notes.length && marker(open + 1)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Facts({ facts }: { facts: readonly HelpFact[] }) {
  return (
    <dl class="my-2 border-y-2 border-paper-line bg-paper px-2 py-1">
      {facts.map((f) => (
        <div class="flex flex-wrap items-baseline gap-x-2 py-0.5">
          <dt class="text-sm leading-5">
            <Digits text={f.label} />
          </dt>
          <span class="min-w-4 flex-1 border-b-2 border-dotted border-paper-line" />
          <dd class="ml-auto font-pc text-xl leading-5 tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
