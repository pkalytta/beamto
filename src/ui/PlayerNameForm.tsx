import { useState } from 'preact/hooks';
import {
  NAME_FORM_LABELS,
  NAME_FORMS,
  PLAYER_NAME_LIMITS,
  PLAYER_TITLES,
  type NameForm,
} from '../content/names';
import { rankDef } from '../content/ranks';
import { genderize, rollPlayerName, validPlayerName } from '../core/names';
import type { GameController } from '../game';

/**
 * Personalbogen: Namen der Spielfigur eintragen oder würfeln (GDD 14, „Lustige Namen“). Beim Dienstantritt in der
 * Einarbeitungs-Mappe, später in der Personalakte. Würfeln verbraucht keinen Spiel-Zufall.
 */
export function PlayerNameForm({
  game,
  withTitle = false,
  submitLabel = 'Eintragen',
  onDone,
  onCancel,
}: {
  game: GameController;
  /** Auswahl eines (selbst verliehenen) Titels anbieten. */
  withTitle?: boolean;
  submitLabel?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const current = game.state.names.player;
  const [form, setForm] = useState<NameForm>(current.form);
  const [first, setFirst] = useState(current.first);
  const [last, setLast] = useState(current.last);
  const [title, setTitle] = useState(current.title);
  const [error, setError] = useState<string | null>(null);
  // Vorschläge laufen lokal weiter; erst „Eintragen“ ändert den Spielstand.
  const [roll, setRoll] = useState(game.state.names.rolls);

  const preview = validPlayerName({ form, first, last, title });
  const rankTitle = genderize(rankDef(game.state.rank).title, form);

  const reroll = (): void => {
    const next = roll + 1;
    const p = rollPlayerName(game.state.names.seed, next, form);
    setRoll(next);
    setFirst(p.first);
    setLast(p.last);
    setError(null);
  };

  const submit = (e: Event): void => {
    e.preventDefault();
    if (!game.setPlayerName({ form, first, last, title, roll })) {
      setError('Bitte Vor- und Nachnamen eintragen. Buchstaben genügen, Stempel nicht nötig.');
      return;
    }
    setError(null);
    onDone?.();
  };

  const field =
    'bevel-inset h-8 w-full min-w-0 bg-white px-1 font-pc text-xl leading-5 max-lg:h-11';

  return (
    <form class="flex flex-col gap-2 text-sm" onSubmit={submit} aria-label="Personalbogen">
      <fieldset class="flex flex-wrap items-center gap-1">
        <legend class="mb-1 text-sm text-ink-blue">Anrede (bestimmt die Amtsbezeichnung)</legend>
        {NAME_FORMS.map((f) => (
          <button
            type="button"
            class={`border-2 border-ink px-2 font-display text-base leading-6 ${
              f === form ? 'bg-ink-blue text-white' : 'bg-paper hover:bg-folder-beige'
            }`}
            aria-pressed={f === form}
            onClick={() => setForm(f)}
          >
            {NAME_FORM_LABELS[f]}
          </button>
        ))}
      </fieldset>
      <div class={`grid gap-2 ${withTitle ? 'sm:grid-cols-[auto_1fr_1fr]' : 'sm:grid-cols-2'}`}>
        {withTitle && (
          <label class="flex flex-col gap-0.5">
            <span>Titel</span>
            <select class={field} value={title} onChange={(e) => setTitle(e.currentTarget.value)}>
              {PLAYER_TITLES.map((t) => (
                <option value={t}>{t === '' ? 'ohne' : t}</option>
              ))}
            </select>
          </label>
        )}
        <label class="flex flex-col gap-0.5">
          <span>Vorname</span>
          <input
            class={field}
            value={first}
            maxLength={PLAYER_NAME_LIMITS.first}
            autoComplete="off"
            onInput={(e) => setFirst(e.currentTarget.value)}
          />
        </label>
        <label class="flex flex-col gap-0.5">
          <span>Nachname</span>
          <input
            class={field}
            value={last}
            maxLength={PLAYER_NAME_LIMITS.last}
            autoComplete="off"
            onInput={(e) => setLast(e.currentTarget.value)}
          />
        </label>
      </div>
      <p class="text-ink-blue" aria-live="polite">
        {preview ? (
          <>
            Amtsbezeichnung: {rankTitle}
            {withTitle && title && (
              <span class="text-pc-shadow"> · Promotionsurkunde wird nachgereicht</span>
            )}
          </>
        ) : (
          'Namensfeld unvollständig.'
        )}
      </p>
      {error && (
        <p class="text-stamp-red" role="alert">
          {error}
        </p>
      )}
      <div class="flex flex-wrap items-center justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            class="mr-auto text-sm text-stamp-red underline decoration-dotted"
            onClick={onCancel}
          >
            Abbrechen
          </button>
        )}
        <button
          type="button"
          class="bevel px-2 font-display text-base leading-6 active:translate-x-px active:translate-y-px max-lg:min-h-11"
          onClick={reroll}
          title="Neuen Namen aus dem Stellenplan würfeln"
        >
          Würfeln
        </button>
        <button type="submit" class="stamp stamp-green -rotate-1">
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  );
}
