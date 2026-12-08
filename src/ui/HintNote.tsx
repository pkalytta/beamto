import { HINTS } from '../content/help';
import { playerFormalName, playerRankTitle } from '../core/names';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { KafkaPages } from './EasterEggs';

/**
 * Erstkontakt-Hinweis als „Umlaufzettel“: erscheint einmal beim ersten Kontakt mit Organigramm, Netzwerk-Baum,
 * Rang 2, Rechnungshof und U-Ausschuss. Blockiert nichts (die Zeit läuft weiter), liegt über allen Fenstern
 * außer der Dienstanweisung. Desktop oben rechts unter der Kopfzeile, mobil über der Szene (die Kopfzeile bleibt frei).
 */
export function HintNote({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung (Jahresabschluss).
  void game.version.value;
  const id = game.hintQueue.value[0];
  if (!id || game.helpOpen.value) return null;
  // Beim Jahresabschluss stört der Zettel nur (außer über Netzwerk oder Organigramm, die er erklärt).
  if (game.state.yearEnd && !game.networkOpen.value && !game.orgPlanOpen.value) return null;
  const hint = HINTS[id];
  const waiting = game.hintQueue.value.length - 1;

  return (
    <aside
      class="paper fixed inset-x-2 top-[calc(env(safe-area-inset-top)+64px)] z-[45] max-h-[60dvh] overflow-y-auto p-3 lg:inset-x-auto lg:top-24 lg:right-4 lg:w-96 lg:rotate-1"
      role="note"
      aria-labelledby="hint-title"
      data-hint={id}
    >
      <header class="mb-2 flex items-start justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div class="min-w-0">
          <p class="text-sm leading-4 text-ink-blue">
            Umlaufzettel · z. K. und Rückgabe
            {waiting > 0 && (
              <>
                {' '}
                · noch <span class="font-pc text-xl leading-4">{waiting}</span> im Umlauf
              </>
            )}
          </p>
          <p class="truncate text-sm leading-4" data-testid="hint-recipient">
            An: {playerFormalName(game.state)}, {playerRankTitle(game.state)}
          </p>
          <h2 id="hint-title" class="font-display text-base leading-5">
            <Digits text={hint.title} />
          </h2>
        </div>
        <span
          class="shrink-0 rotate-6 border-2 border-double border-stamp-red px-1 font-display text-base leading-5 text-stamp-red uppercase"
          aria-hidden="true"
        >
          Neu
        </span>
      </header>
      <KafkaPages
        key={id}
        game={game}
        onDone={() => game.dismissHint()}
        extra={
          <>
            <button
              type="button"
              class="mr-auto text-sm text-stamp-red underline decoration-dotted"
              onClick={() => game.setHintsEnabled(false)}
              title="Keine Umlaufzettel mehr. In der Dienstvorschrift wieder einschaltbar."
            >
              Keine Zettel mehr
            </button>
            <button
              type="button"
              class="stamp stamp-blue rotate-1"
              onClick={() => {
                game.dismissHint();
                game.openHelp(hint.chapter);
              }}
            >
              <span>Nachlesen</span>
            </button>
          </>
        }
      >
        <p class="text-sm leading-5">
          <Digits text={hint.text} />
        </p>
      </KafkaPages>
    </aside>
  );
}
