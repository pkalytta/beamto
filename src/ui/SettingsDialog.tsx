import { useEffect, useState } from 'preact/hooks';
import type { GameController } from '../game';

type Notice = { kind: 'ok' | 'error'; text: string } | null;

function formatTime(ms: number): string {
  return new Date(ms).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const BUTTON = 'bevel px-3 py-0.5 font-pc text-xl leading-6 text-ink disabled:text-pc-shadow';

/** Einstellungen und Spielstand als AmtOS-95-Fenster (STITCH.md 4.8). */
export function SettingsDialog({ game, onClose }: { game: GameController; onClose: () => void }) {
  const [exportCode, setExportCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const lastSaved = game.lastSavedAt.value;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = (): void => {
    setNotice(
      game.save()
        ? { kind: 'ok', text: 'Spielstand gesichert.' }
        : { kind: 'error', text: 'Sicherung fehlgeschlagen: Ablage nicht verfügbar oder voll.' },
    );
  };

  const doExport = (): void => {
    const code = game.exportSave();
    setExportCode(code);
    const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
    if (!clipboard) {
      setNotice({ kind: 'ok', text: 'Code erstellt. Bitte manuell kopieren.' });
      return;
    }
    clipboard.writeText(code).then(
      () => setNotice({ kind: 'ok', text: 'Code in die Zwischenablage kopiert.' }),
      () => setNotice({ kind: 'ok', text: 'Code erstellt. Bitte manuell kopieren.' }),
    );
  };

  const doImport = (): void => {
    const result = game.importSave(importCode);
    if (result.ok) {
      setImportCode('');
      setExportCode('');
      setNotice({ kind: 'ok', text: 'Spielstand übernommen. Der Vorgang ist abgeschlossen.' });
    } else {
      setNotice({ kind: 'error', text: result.error });
    }
  };

  const doReset = (): void => {
    game.reset();
    setConfirmReset(false);
    setExportCode('');
    setNotice({ kind: 'ok', text: 'Behörde aufgelöst und neu gegründet.' });
  };

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <section class="bevel flex max-h-full w-full max-w-xl flex-col shadow-hard">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <span aria-hidden="true" class="font-pc text-xl leading-5">
            ⚙
          </span>
          <h2 id="settings-title" class="flex-1 truncate font-display text-base">
            Systemsteuerung – Dienstvorschrift
          </h2>
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Schließen"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <nav class="flex gap-1 px-2 pt-2 font-pc text-xl" aria-label="Reiter">
          <span class="bevel border-b-0 bg-pc-face px-3">Spielstand</span>
        </nav>

        <div class="flex flex-col gap-3 overflow-y-auto border-t-2 border-pc-highlight p-3 font-pc text-xl leading-6">
          <fieldset class="bevel-inset p-2">
            <legend class="px-1">Sicherung</legend>
            <div class="flex flex-wrap items-center gap-3">
              <button type="button" class={BUTTON} onClick={save}>
                Jetzt speichern
              </button>
              <span>
                Letzte Sicherung: {lastSaved === null ? 'noch keine' : formatTime(lastSaved)}
              </span>
            </div>
            <p class="mt-1 text-base leading-5 text-pc-dark">
              Automatische Sicherung alle 30 Sekunden und beim Verlassen der Seite.
            </p>
          </fieldset>

          <fieldset class="bevel-inset p-2">
            <legend class="px-1">Export</legend>
            <button type="button" class={BUTTON} onClick={doExport}>
              Spielstand exportieren
            </button>
            {exportCode && (
              <textarea
                class="bevel-inset mt-2 block h-20 w-full resize-none bg-white p-1 font-pc text-base leading-5 break-all"
                readOnly
                aria-label="Export-Code"
                value={exportCode}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
          </fieldset>

          <fieldset class="bevel-inset p-2">
            <legend class="px-1">Import</legend>
            <textarea
              class="bevel-inset block h-20 w-full resize-none bg-white p-1 font-pc text-base leading-5 break-all"
              aria-label="Export-Code einfügen"
              placeholder="Export-Code hier einfügen …"
              value={importCode}
              onInput={(e) => setImportCode(e.currentTarget.value)}
            />
            <button
              type="button"
              class={`${BUTTON} mt-2`}
              disabled={importCode.trim() === ''}
              onClick={doImport}
            >
              Spielstand importieren
            </button>
          </fieldset>

          <fieldset class="bevel-inset p-2">
            <legend class="px-1">Einarbeitung</legend>
            <button
              type="button"
              class={BUTTON}
              onClick={() => {
                game.reopenTutorial();
                onClose();
              }}
            >
              Einarbeitungs-Mappe erneut aufrufen
            </button>
          </fieldset>

          <fieldset class="border-2 border-stamp-red p-2">
            <legend class="px-1 text-stamp-red">Behörde auflösen (Spielstand löschen)</legend>
            <label class="flex items-start gap-2">
              <input
                type="checkbox"
                class="mt-1 h-4 w-4 accent-stamp-red"
                checked={confirmReset}
                onChange={(e) => setConfirmReset(e.currentTarget.checked)}
              />
              <span>Ich bestätige die Auflösung in dreifacher Ausfertigung.</span>
            </label>
            <button
              type="button"
              class="stamp stamp-red mt-2 -rotate-1"
              disabled={!confirmReset}
              onClick={doReset}
            >
              <span>Behörde auflösen</span>
            </button>
          </fieldset>

          {notice && (
            <p
              role="status"
              class={`bevel-inset bg-term-bg px-2 ${
                notice.kind === 'ok' ? 'text-term-green' : 'text-scandal'
              }`}
            >
              {notice.kind === 'ok' ? '> ' : '! '}
              {notice.text}
            </p>
          )}
        </div>

        <footer class="flex justify-end gap-2 border-t-2 border-pc-shadow px-3 py-2">
          <button type="button" class={`${BUTTON} min-w-24`} onClick={onClose}>
            Schließen
          </button>
        </footer>
      </section>
    </div>
  );
}
