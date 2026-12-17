import { signal } from '@preact/signals';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { playerFullName } from '../core/names';
import { formatNumber } from '../core/format';
import type { GameController } from '../game';
import {
  CATEGORY_INFO,
  checkBehoerde,
  checkPseudonym,
  BEHOERDE_MAX,
  DEFAULT_BEHOERDE,
  hasAnyScore,
  PSEUDONYM_MAX,
  SCORE_CATEGORIES,
  suggestPseudonym,
  type BoardResponse,
  type BoardRow,
  type ScoreCategory,
  type SubmitResponse,
} from '../net/scoreRules';
import {
  deleteScores,
  fetchBoard,
  GAME_VERSION,
  loadRegistration,
  saveRegistration,
  ScoresError,
  scoresEnabled,
  submitScores,
  UNREACHABLE,
  type Registration,
} from '../net/scoresClient';
import { scoreValues } from '../net/scoreValues';
import { Digits } from './Digits';
import { rowText, submissionLines } from './scoreboardModel';

/*
 * Bestenliste (GDD 14, M10) als AmtOS-Fenster, mobil als Vollbild-Blatt. Erreichbar aus der Personalakte.
 * Gesendet wird nur nach ausdrücklichem Klick auf „Zur Bestenliste melden“.
 */

/** Bestenliste geöffnet? */
export const scoreboardOpen = signal(false);
/** Zuletzt angezeigte Kategorie. */
const scoreboardCategory = signal<ScoreCategory>('abfluss');

export function openScoreboard(): void {
  scoreboardOpen.value = true;
}

function closeScoreboard(): void {
  scoreboardOpen.value = false;
}

const BUTTON =
  'bevel px-3 py-0.5 font-pc text-xl leading-6 text-ink disabled:text-pc-shadow active:translate-x-px active:translate-y-px';

/** Kennung des laufenden Spiels für die gemerkte Meldung (wie die Hinweis-Punkte: der Namens-Seed). */
function gameIdOf(game: GameController): string {
  return String(game.state.names.seed);
}

type BoardState =
  | { status: 'loading' }
  | { status: 'ok'; data: BoardResponse }
  | { status: 'error'; message: string };

const messageOf = (err: unknown): string =>
  err instanceof ScoresError ? err.message : UNREACHABLE;

export function Scoreboard({ game }: { game: GameController }) {
  const open = scoreboardOpen.value;

  useEffect(() => {
    if (!open) return;
    // Vor der Personalakte darunter: Escape schließt nur die Bestenliste.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      closeScoreboard();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!open || !scoresEnabled()) return null;
  return <ScoreboardWindow game={game} />;
}

function ScoreboardWindow({ game }: { game: GameController }) {
  void game.version.value;
  const category = scoreboardCategory.value;
  const gameId = gameIdOf(game);
  const [registration, setRegistration] = useState<Registration>(() => loadRegistration(gameId));
  const [board, setBoard] = useState<BoardState>({ status: 'loading' });
  const [reload, setReload] = useState(0);
  const [lastResult, setLastResult] = useState<SubmitResponse | null>(null);

  // Anderes Spiel (Behörde aufgelöst, Import): eigene Meldung neu laden.
  useEffect(() => {
    setRegistration(loadRegistration(gameId));
    setLastResult(null);
  }, [gameId]);

  useEffect(() => {
    let cancelled = false;
    setBoard({ status: 'loading' });
    fetchBoard(category, registration.id)
      .then((data) => !cancelled && setBoard({ status: 'ok', data }))
      .catch(
        (err: unknown) => !cancelled && setBoard({ status: 'error', message: messageOf(err) }),
      );
    return () => {
      cancelled = true;
    };
  }, [category, registration.id, reload]);

  const remember = (next: Registration): void => {
    setRegistration(next);
    saveRegistration(gameId, next);
  };

  return (
    <div
      class="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scoreboard-title"
    >
      <section class="bevel sheet flex max-h-full w-full max-w-6xl flex-col shadow-hard lg:h-[min(88vh,840px)]">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <PodiumIcon class="h-4 w-4" />
          <h2 id="scoreboard-title" class="flex-1 truncate font-display text-base">
            Bestenliste – Bundesweiter Abflussvergleich
          </h2>
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Bestenliste schließen"
            onClick={closeScoreboard}
          >
            ×
          </button>
        </header>

        <nav
          class="flex gap-1 overflow-x-auto px-2 pt-2 font-pc text-xl"
          role="tablist"
          aria-label="Kategorien der Bestenliste"
        >
          {SCORE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={category === c}
              class={`bevel shrink-0 border-b-0 px-3 whitespace-nowrap ${
                category === c ? 'bg-pc-face' : 'text-pc-dark'
              }`}
              onClick={() => {
                scoreboardCategory.value = c;
              }}
            >
              {CATEGORY_INFO[c].short}
            </button>
          ))}
        </nav>

        <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-t-2 border-pc-highlight bg-desk-wood p-3 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <BoardPanel
            category={category}
            board={board}
            ownId={registration.id}
            onRetry={() => setReload((n) => n + 1)}
          />
          <ReportForm
            key={gameId}
            game={game}
            registration={registration}
            lastResult={lastResult}
            onSubmitted={(next, result) => {
              remember(next);
              setLastResult(result);
              setReload((n) => n + 1);
            }}
            onDeleted={(next) => {
              remember(next);
              setLastResult(null);
              setReload((n) => n + 1);
            }}
          />
        </div>

        <p class="px-2 py-1 font-pc text-base leading-5 text-pc-dark max-lg:hidden">
          Freiwillige Fun-Bestenliste ohne Gewähr. Geprüft wird nur auf Plausibilität, Schummeln
          wird hingenommen. Pseudonyme bitte mit Anstand.
        </p>
      </section>
    </div>
  );
}

// --- Liste -------------------------------------------------------------------------

const TH =
  'border-b-2 border-ink px-1 sm:px-2 py-1 text-left text-sm font-normal whitespace-nowrap';
const TD_NUM =
  'border-b border-paper-line px-1 sm:px-2 py-0.5 font-pc text-xl leading-6 tabular-nums';

function BoardPanel({
  category,
  board,
  ownId,
  onRetry,
}: {
  category: ScoreCategory;
  board: BoardState;
  ownId: string | null;
  onRetry: () => void;
}) {
  const info = CATEGORY_INFO[category];
  return (
    <section class="paper min-w-0 p-3" aria-labelledby="scoreboard-category">
      <p class="text-sm text-ink-blue">{info.subject}</p>
      <h3 id="scoreboard-category" class="font-display text-[24px] leading-7">
        {info.title}
      </h3>
      <p class="mb-3 text-sm">{info.description}</p>

      {board.status === 'loading' && (
        <p class="font-pc text-xl leading-6 text-ink-blue" role="status">
          Wird aus der Registratur geholt …
        </p>
      )}
      {board.status === 'error' && (
        <div class="flex flex-wrap items-center gap-3" role="alert">
          <p class="-rotate-1 border-[3px] border-double border-stamp-red px-2 text-sm text-stamp-red">
            {board.message}
          </p>
          <button type="button" class={BUTTON} onClick={onRetry}>
            Erneut versuchen
          </button>
        </div>
      )}
      {board.status === 'ok' && <BoardTable category={category} data={board.data} ownId={ownId} />}
    </section>
  );
}

function BoardTable({
  category,
  data,
  ownId,
}: {
  category: ScoreCategory;
  data: BoardResponse;
  ownId: string | null;
}) {
  if (data.rows.length === 0) {
    return (
      <p class="text-sm text-ink-blue italic">
        Noch keine Meldungen. Der erste Platz ist so frei wie eine Planstelle im Dezember.
      </p>
    );
  }
  const ownListed = data.rows.some((r) => r.id === ownId);
  const own = data.own && !ownListed ? data.own : null;
  return (
    <>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse" data-testid="scoreboard-table">
          <thead>
            <tr>
              <th class={TH}>Platz</th>
              <th class={TH}>Pseudonym</th>
              <th class={TH}>Wert</th>
              <th class={`${TH} max-sm:hidden`}>Vermerk</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <BoardLine category={category} row={r} own={r.id === ownId} />
            ))}
            {own && (
              <>
                <tr aria-hidden="true">
                  <td colSpan={4} class="px-2 text-center font-pc text-xl leading-5 text-pc-shadow">
                    ⋮
                  </td>
                </tr>
                <BoardLine category={category} row={own} own />
              </>
            )}
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-sm">
        <Digits text={`${formatNumber(data.total)}`} /> {data.total === 1 ? 'Meldung' : 'Meldungen'}{' '}
        in dieser Kategorie. Bei Gleichstand zählt, wer zuerst gemeldet hat.
      </p>
    </>
  );
}

function BoardLine({
  category,
  row,
  own,
}: {
  category: ScoreCategory;
  row: BoardRow;
  own: boolean;
}) {
  const text = rowText(category, row);
  const medal = row.place <= 3 ? ['bg-ember', 'bg-pc-face', 'bg-fire'][row.place - 1] : null;
  return (
    <tr
      class={own ? 'bg-ember/40 outline-2 -outline-offset-2 outline-ink-blue' : ''}
      data-own={own ? 'true' : undefined}
      aria-current={own ? 'true' : undefined}
    >
      <td class={`${TD_NUM} w-10 text-right sm:w-16`}>
        <span class={`inline-block min-w-8 px-1 text-center ${medal ?? ''}`}>{row.place}</span>
      </td>
      <td class="border-b border-paper-line px-1 sm:px-2 py-0.5 text-sm break-words">
        <Digits text={row.pseudonym} class="font-pc text-xl leading-4" />
        {own && <span class="ml-1 text-ink-blue">(Sie)</span>}
        {row.behoerde && (
          <span class="block text-xs leading-4 text-ink-blue" data-testid="board-behoerde">
            <Digits text={row.behoerde} />
          </span>
        )}
        <span class="block text-ink-blue sm:hidden">
          <Digits text={text.extra} class="font-pc text-xl leading-4" />
        </span>
      </td>
      <td class="border-b border-paper-line px-1 sm:px-2 py-0.5 text-sm sm:whitespace-nowrap">
        <Digits text={text.value} class="font-pc text-xl leading-6 tabular-nums" />
      </td>
      <td class="border-b border-paper-line px-1 sm:px-2 py-0.5 text-sm whitespace-nowrap max-sm:hidden">
        <Digits text={text.extra} class="font-pc text-xl leading-4" />
      </td>
    </tr>
  );
}

// --- Meldebogen ---------------------------------------------------------------------

function ReportForm({
  game,
  registration,
  lastResult,
  onSubmitted,
  onDeleted,
}: {
  game: GameController;
  registration: Registration;
  lastResult: SubmitResponse | null;
  onSubmitted: (next: Registration, result: SubmitResponse) => void;
  onDeleted: (next: Registration) => void;
}) {
  const state = game.state;
  const values = scoreValues(state);
  const suggestion = useMemo(
    () => suggestPseudonym(playerFullName(state), state.names.player.last),
    [state],
  );
  const [name, setName] = useState(registration.pseudonym ?? suggestion);
  const [agency, setAgency] = useState(registration.behoerde ?? DEFAULT_BEHOERDE);
  const agencyCheck = checkBehoerde(agency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const check = checkPseudonym(name);
  const reportable = hasAnyScore(values);
  const registered = registration.id !== null;

  const submit = async (): Promise<void> => {
    if (!check.ok || !agencyCheck.ok || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await submitScores({
        key: registration.key,
        pseudonym: check.value,
        behoerde: agencyCheck.value,
        version: GAME_VERSION,
        values,
      });
      onSubmitted(
        {
          key: registration.key,
          id: result.id,
          pseudonym: check.value,
          behoerde: agencyCheck.value,
          at: Date.now(),
        },
        result,
      );
      setName(check.value);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await deleteScores(registration.key);
      onDeleted({ ...registration, id: null, at: null });
      setConfirmDelete(false);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside class="folder p-2 text-paper" aria-labelledby="report-title">
      <div class="paper p-3 text-ink shadow-none">
        <p class="text-sm text-ink-blue">Formblatt BL-1 · freiwillig</p>
        <h3 id="report-title" class="font-display text-base uppercase">
          Meldung zur Bestenliste
        </h3>

        {registered && (
          <p class="mt-1 text-sm text-stamp-green" data-testid="scoreboard-registered">
            Gemeldet als <Digits text={registration.pseudonym ?? ''} />
            {registration.at !== null && (
              <>
                {' '}
                am <Digits text={new Date(registration.at).toLocaleDateString('de-DE')} />
              </>
            )}
            . Erneut melden aktualisiert den Eintrag.
          </p>
        )}
        {lastResult && <Placements result={lastResult} />}

        {!reportable ? (
          <p class="mt-2 text-sm text-ink-blue italic">
            Noch nichts zu melden. Meldungen nimmt die Bestenliste nach dem ersten Jahresabschluss
            an.
          </p>
        ) : (
          <>
            <label class="mt-2 flex flex-col gap-0.5">
              <span class="text-sm">Pseudonym</span>
              <div class="flex gap-2">
                <input
                  class="bevel-inset h-8 w-full min-w-0 bg-white px-1 font-pc text-xl leading-5 max-lg:h-11"
                  value={name}
                  maxLength={PSEUDONYM_MAX + 8}
                  autoComplete="off"
                  spellcheck={false}
                  aria-invalid={!check.ok}
                  aria-describedby="pseudonym-hint"
                  onInput={(e) => setName(e.currentTarget.value)}
                />
                <button
                  type="button"
                  class={`${BUTTON} shrink-0`}
                  title="Vorschlag aus dem Namen in der Personalakte"
                  onClick={() => setName(suggestion)}
                >
                  Vorschlag
                </button>
              </div>
            </label>
            <p
              id="pseudonym-hint"
              class={`mt-1 text-sm ${check.ok ? 'text-ink-blue' : 'text-stamp-red'}`}
            >
              {check.ok ? (
                <>
                  <Digits text={`3–${PSEUDONYM_MAX}`} /> Zeichen. Muss nicht Ihr echter Name sein,
                  sollte es sogar nicht.
                </>
              ) : (
                check.error
              )}
            </p>

            <label class="mt-2 flex flex-col gap-0.5">
              <span class="text-sm">Name Ihrer Behörde</span>
              <input
                class="bevel-inset h-8 w-full min-w-0 bg-white px-1 font-pc text-xl leading-5 max-lg:h-11"
                value={agency}
                maxLength={BEHOERDE_MAX + 8}
                autoComplete="off"
                spellcheck={false}
                aria-invalid={!agencyCheck.ok}
                aria-describedby="behoerde-hint"
                data-testid="scoreboard-behoerde"
                onInput={(e) => setAgency(e.currentTarget.value)}
              />
            </label>
            <p
              id="behoerde-hint"
              class={`mt-1 text-sm ${agencyCheck.ok ? 'text-ink-blue' : 'text-stamp-red'}`}
            >
              {agencyCheck.ok ? (
                <>
                  Steht auf der Bestenliste unter dem Pseudonym. Umbenennen ist hier ausnahmsweise
                  ohne Organisationserlass möglich; leer lassen für keine Angabe.
                </>
              ) : (
                agencyCheck.error
              )}
            </p>

            <h4 class="mt-3 border-b-2 border-paper-line text-sm">Übermittelt werden:</h4>
            <dl class="text-sm" data-testid="scoreboard-values">
              <Line label="Pseudonym" value={check.ok ? check.value : '–'} />
              <Line label="Behörde" value={agencyCheck.ok ? (agencyCheck.value ?? '–') : '–'} />
              {submissionLines(values).map(([label, value]) => (
                <Line label={label} value={value} />
              ))}
              <Line label="Spielversion" value={GAME_VERSION} />
            </dl>
            <p class="mt-1 text-sm leading-4 text-ink-blue">
              Dazu ein zufälliger Schlüssel dieses Spielstands, damit eine neue Meldung den alten
              Eintrag aktualisiert. Sonst nichts: kein Konto, kein Spielstand, keine Gerätedaten.
            </p>
            <p class="mt-2 text-sm leading-4" data-testid="scoreboard-privacy">
              <span class="font-display">Datenschutz:</span> Gespeichert werden nur Pseudonym,
              Behördenname, Kennzahlen und Spielversion. Die IP-Adresse wird nur gehasht und
              kurzzeitig gegen Missbrauch gezählt, nie gespeichert. Den Eintrag können Sie jederzeit
              hier löschen.
            </p>

            <div class="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                class="stamp stamp-red -rotate-1 px-4 py-2 shadow-hard"
                disabled={!check.ok || !agencyCheck.ok || busy}
                onClick={() => void submit()}
              >
                <span>
                  {busy
                    ? 'Wird gemeldet …'
                    : registered
                      ? 'Meldung aktualisieren'
                      : 'Zur Bestenliste melden'}
                </span>
              </button>
            </div>
          </>
        )}

        {error && (
          <p
            class="mt-3 -rotate-1 border-[3px] border-double border-stamp-red px-2 text-sm text-stamp-red"
            role="alert"
          >
            {error}
          </p>
        )}

        {registered && (
          <div class="mt-3 border-t-2 border-dotted border-paper-line pt-2 text-sm">
            {confirmDelete ? (
              <div class="flex flex-wrap items-center gap-2">
                <span>Eintrag wirklich löschen?</span>
                <button type="button" class={BUTTON} disabled={busy} onClick={() => void remove()}>
                  Löschen
                </button>
                <button type="button" class={BUTTON} onClick={() => setConfirmDelete(false)}>
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                class="text-ink-blue underline"
                onClick={() => setConfirmDelete(true)}
              >
                Eigenen Eintrag löschen
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div class="flex items-baseline gap-2 py-0.5">
      <dt class="shrink-0">{label}</dt>
      <span class="min-w-2 flex-1 border-b-2 border-dotted border-paper-line" />
      <dd class="text-right">
        <Digits text={value} />
      </dd>
    </div>
  );
}

function Placements({ result }: { result: SubmitResponse }) {
  const list = SCORE_CATEGORIES.filter((c) => result.places[c] !== undefined);
  if (list.length === 0) return null;
  return (
    <ul class="mt-2 border-2 border-stamp-green p-2 text-sm" data-testid="scoreboard-places">
      {list.map((c) => (
        <li class="flex items-baseline gap-2">
          <span>{CATEGORY_INFO[c].short}</span>
          <span class="flex-1 border-b-2 border-dotted border-paper-line" />
          <span>
            Platz <Digits text={`${result.places[c]} von ${result.totals[c] ?? '?'}`} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Siegertreppchen (Pixel-Art, 16 × 16). */
export function PodiumIcon({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="6" y="1" width="4" height="4" fill="#FFCF3F" />
      <rect x="7" y="2" width="2" height="2" fill="#F07A22" />
      <rect x="5" y="6" width="6" height="9" fill="#F3EBD8" />
      <rect x="1" y="9" width="4" height="6" fill="#C3C3C3" />
      <rect x="11" y="11" width="4" height="4" fill="#C9A227" />
      <rect x="7" y="8" width="2" height="1" fill="#2B2420" />
      <rect x="0" y="15" width="16" height="1" fill="#2B2420" />
    </svg>
  );
}
