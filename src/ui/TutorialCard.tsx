import { useState } from 'preact/hooks';
import { TUTORIAL_STEP_COUNT, TUTORIAL_STEPS } from '../content/tutorial';
import { NAME_FORM_LABELS } from '../content/names';
import { playerFullName, playerRankTitle } from '../core/names';
import { isTutorialComplete } from '../core/tutorial';
import type { GameController } from '../game';
import { useIsDesktop } from './AttentionDot';
import { PlayerNameForm } from './PlayerNameForm';

/**
 * Einarbeitungs-Mappe (GDD 5.1): Umlaufschreiben mit Abzeichnungsfeldern.
 * Desktop: liegt in der Szene oben über dem Verbrennen-Knopf, damit Kanalliste und Kaufen-Knöpfe frei bleiben.
 * Mobil: kleiner Reiter direkt über der Reiterleiste (im Fluss, verdeckt nichts); aufgeklappt darüber.
 */
export function TutorialCard({
  game,
  placement,
}: {
  game: GameController;
  /** scene: in der Desktop-Szene; mobile: Leiste über der mobilen Reiterleiste. */
  placement: 'scene' | 'mobile';
}) {
  // Abonniert die UI-Aktualisierung: Komponenten mit Hook-Zustand rendert @preact/signals sonst nicht neu.
  void game.version.value;
  const desktop = useIsDesktop();
  // Auf dem Handy startet die Mappe eingeklappt, sonst verdeckt sie Szene und Verbrennen-Knopf.
  const [collapsed, setCollapsed] = useState(() => placement === 'mobile');
  const t = game.state.tutorial;
  if (!t.open || desktop !== (placement === 'scene')) return null;

  const complete = isTutorialComplete(game.state);
  const done = Math.min(t.step, TUTORIAL_STEP_COUNT);
  const mobile = placement === 'mobile';

  const tab = (
    <button
      type="button"
      class={`paper flex h-8 items-center gap-2 px-2 text-left shadow-none ${
        mobile ? '' : '-rotate-1 shadow-hard'
      }`}
      onClick={() => setCollapsed(!collapsed)}
      aria-expanded={!collapsed}
      aria-controls="tutorial-card"
      aria-label={collapsed ? 'Einarbeitungs-Mappe aufklappen' : 'Einarbeitungs-Mappe einklappen'}
    >
      <span class="font-display text-base leading-5">Einarbeitung</span>
      <span class="font-pc text-xl leading-5 tabular-nums">
        {done}/{TUTORIAL_STEP_COUNT}
      </span>
      {mobile && (
        <span class="font-pc text-xl leading-5" aria-hidden="true">
          {collapsed ? '▴' : '▾'}
        </span>
      )}
    </button>
  );

  if (mobile) {
    return (
      <div class="relative flex shrink-0 px-2 pt-1 lg:hidden">
        {tab}
        {!collapsed && (
          <div class="absolute inset-x-2 bottom-full z-20 flex max-h-[55dvh] flex-col">
            <Card
              game={game}
              done={done}
              complete={complete}
              onCollapse={() => setCollapsed(true)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div class="absolute bottom-28 left-3 z-10 flex max-h-[calc(100%-124px)] w-72 max-w-[calc(100%-24px)] flex-col items-start">
      {collapsed ? (
        tab
      ) : (
        <Card game={game} done={done} complete={complete} onCollapse={() => setCollapsed(true)} />
      )}
    </div>
  );
}

function Card({
  game,
  done,
  complete,
  onCollapse,
}: {
  game: GameController;
  done: number;
  complete: boolean;
  onCollapse: () => void;
}) {
  return (
    <aside
      id="tutorial-card"
      class="paper min-h-0 w-full overflow-y-auto p-3"
      aria-labelledby="tutorial-title"
    >
      <header class="mb-2 flex items-start justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div class="min-w-0">
          <p class="text-sm leading-4 text-ink-blue">Umlaufschreiben · bitte abzeichnen</p>
          <h2 id="tutorial-title" class="font-display text-base leading-5">
            Einarbeitung neuer Bediensteter
          </h2>
        </div>
        <button
          type="button"
          class="bevel h-6 w-6 shrink-0 font-pc text-xl leading-4"
          onClick={onCollapse}
          aria-label="Einarbeitungs-Mappe einklappen"
          title="Einklappen"
        >
          _
        </button>
      </header>

      {!game.state.names.chosen && <Personalbogen game={game} />}

      <ol class="space-y-0.5">
        {TUTORIAL_STEPS.map((step, i) => {
          const isDone = i < done;
          const isCurrent = i === done;
          return (
            <li class={`flex gap-2 ${isDone || isCurrent ? '' : 'opacity-50'}`}>
              <CheckBox checked={isDone} />
              <div class="min-w-0 flex-1">
                <p class="flex items-baseline gap-1 text-sm leading-5">
                  <span class="font-pc text-base leading-4">{i + 1}.</span>
                  <span class={isDone ? 'line-through decoration-ink-blue' : 'font-bold'}>
                    {step.title}
                  </span>
                  {isDone && (
                    <span class="ml-auto -rotate-6 border-2 border-double border-stamp-green px-0.5 font-display text-[16px] leading-4 text-stamp-green uppercase">
                      erl.
                    </span>
                  )}
                </p>
                {isCurrent && (
                  <div class="mb-1 text-sm leading-4">
                    <p>{step.task}</p>
                    {step.id === 'quota' && (
                      <button
                        type="button"
                        class="stamp stamp-blue mt-1 -rotate-1"
                        onClick={() => game.acknowledgeQuota()}
                      >
                        <span>Zur Kenntnis genommen</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <footer class="mt-2 flex items-center justify-end gap-2 border-t-2 border-paper-line pt-2">
        {complete ? (
          <>
            <p class="mr-auto -rotate-3 border-[3px] border-double border-stamp-green px-1 font-display text-base leading-5 text-stamp-green uppercase">
              Eingearbeitet
            </p>
            <button
              type="button"
              class="stamp stamp-green rotate-1"
              onClick={() => game.closeTutorial()}
            >
              <span>Zu den Akten</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            class="text-sm text-stamp-red underline decoration-dotted"
            onClick={() => game.skipTutorial()}
            title="Mappe zuklappen. Über die Dienstvorschrift jederzeit wieder aufrufbar."
          >
            Kenntnisnahme ohne Lektüre
          </button>
        )}
      </footer>
    </aside>
  );
}

/**
 * Dienstantritt: Die Personalstelle schlägt einen Namen vor. Übernehmen, neu würfeln oder selbst eintragen;
 * später jederzeit in der Personalakte änderbar.
 */
function Personalbogen({ game }: { game: GameController }) {
  const [editing, setEditing] = useState(false);
  const s = game.state;
  return (
    <section
      class="mb-2 border-b-2 border-paper-line pb-2"
      aria-labelledby="personalbogen-title"
      data-testid="personalbogen"
    >
      <p id="personalbogen-title" class="text-sm leading-4">
        <span class="font-bold">Personalbogen:</span> Wie heißen Sie in Umlaufschreiben, Urkunden
        und Schlagzeilen?
      </p>
      {editing ? (
        <div class="mt-1">
          <PlayerNameForm game={game} onCancel={() => setEditing(false)} />
        </div>
      ) : (
        <>
          <p class="mt-1 text-sm leading-4 text-ink-blue">Vorschlag der Personalstelle:</p>
          <p class="font-display text-base leading-5">{playerFullName(s)}</p>
          <p class="text-sm leading-4">
            {NAME_FORM_LABELS[s.names.player.form]} · {playerRankTitle(s)}
          </p>
          <div class="mt-1 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              class="mr-auto text-sm text-ink-blue underline decoration-dotted"
              onClick={() => setEditing(true)}
            >
              Selbst eintragen
            </button>
            <button
              type="button"
              class="bevel px-2 font-display text-base leading-6 active:translate-x-px active:translate-y-px"
              onClick={() => game.rerollPlayerName()}
              title="Neuen Namen aus dem Stellenplan würfeln"
            >
              Würfeln
            </button>
            <button
              type="button"
              class="stamp stamp-green -rotate-1"
              onClick={() => game.confirmPlayerName()}
            >
              <span>Übernehmen</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Abzeichnungsfeld: leeres Kästchen oder abgestempeltes Häkchen. */
function CheckBox({ checked }: { checked: boolean }) {
  return (
    <svg
      class="mt-0.5 h-4 w-4 shrink-0"
      viewBox="0 0 8 8"
      shape-rendering="crispEdges"
      aria-label={checked ? 'erledigt' : 'offen'}
      role="img"
    >
      <rect x="0" y="0" width="8" height="8" fill="#2B2420" />
      <rect x="1" y="1" width="6" height="6" fill="#F3EBD8" />
      {checked && (
        <>
          <rect x="1" y="4" width="1" height="1" fill="#2F7A44" />
          <rect x="2" y="5" width="1" height="1" fill="#2F7A44" />
          <rect x="3" y="4" width="1" height="2" fill="#2F7A44" />
          <rect x="4" y="3" width="1" height="2" fill="#2F7A44" />
          <rect x="5" y="2" width="1" height="2" fill="#2F7A44" />
          <rect x="6" y="1" width="1" height="2" fill="#2F7A44" />
          <rect x="7" y="0" width="1" height="1" fill="#2F7A44" />
        </>
      )}
    </svg>
  );
}
