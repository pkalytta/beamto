import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import { MUSIC_SHUFFLE, MUSIC_TRACKS, musicTrack, type MusicChoice } from '../audio/music';
import { HINT_IDS } from '../content/help';
import type { GameController } from '../game';
import { attention } from './attentionStore';
import { flurfunk } from './flurfunkStore';
import { Digits } from './Digits';
import { versionLine } from '../version';
import { reopenIntro } from './IntroModal';

type Notice = { kind: 'ok' | 'error'; text: string } | null;
type Tab = 'spielstand' | 'audio' | 'mitwirkende';

const TABS: readonly { id: Tab; label: string }[] = [
  { id: 'spielstand', label: 'Spielstand' },
  { id: 'audio', label: 'Audio' },
  { id: 'mitwirkende', label: 'Mitwirkende' },
];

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
export function SettingsDialog({
  game,
  onClose,
  audio = defaultAudio,
}: {
  game: GameController;
  onClose: () => void;
  audio?: AudioController;
}) {
  const [tab, setTab] = useState<Tab>('spielstand');
  const [exportCode, setExportCode] = useState('');
  const [importCode, setImportCode] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const lastSaved = game.lastSavedAt.value;
  const hints = game.hintSettings.value;
  const dots = attention.settings.value;
  const chatter = flurfunk.settings.value;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Papierrascheln beim Öffnen, Musik leiser, solange das Fenster offen ist.
  useEffect(() => audio.openDialog(), [audio]);
  const muted = audio.settings.value.muted;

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
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <section class="bevel sheet flex max-h-full w-full max-w-xl flex-col shadow-hard">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <span aria-hidden="true" class="font-pc text-xl leading-5">
            ⚙
          </span>
          <h2 id="settings-title" class="flex-1 truncate font-display text-base">
            Systemsteuerung – Dienstvorschrift
          </h2>
          <button
            type="button"
            class="bevel h-5 w-6 text-xs leading-3"
            aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
            aria-pressed={muted}
            title={muted ? 'Ton einschalten' : 'Ton ausschalten'}
            onClick={() => audio.toggleMuted()}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Schließen"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <nav class="flex gap-1 px-2 pt-2 font-pc text-xl" role="tablist" aria-label="Reiter">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              class={`bevel border-b-0 px-3 ${tab === t.id ? 'bg-pc-face' : 'text-pc-dark'}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div class="flex flex-col gap-3 overflow-y-auto border-t-2 border-pc-highlight p-3 font-pc text-xl leading-6">
          {tab === 'audio' && <AudioTab audio={audio} />}
          {tab === 'mitwirkende' && <CreditsTab audio={audio} />}
          {tab === 'spielstand' && (
            <>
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
                <button
                  type="button"
                  class={BUTTON}
                  onClick={() => {
                    reopenIntro();
                    onClose();
                  }}
                >
                  Begrüßung erneut zeigen
                </button>
              </fieldset>

              <fieldset class="bevel-inset flex flex-col gap-2 p-2">
                <legend class="px-1">Hilfe, Hinweise und Flurfunk</legend>
                <div>
                  <button
                    type="button"
                    class={BUTTON}
                    onClick={() => {
                      onClose();
                      game.openHelp();
                    }}
                  >
                    Dienstanweisung öffnen
                  </button>
                </div>
                <label class="flex items-start gap-2">
                  <input
                    type="checkbox"
                    class="mt-1 h-4 w-4 shrink-0"
                    checked={hints.enabled}
                    onChange={(e) => game.setHintsEnabled(e.currentTarget.checked)}
                  />
                  <span>
                    Umlaufzettel beim ersten Kontakt mit neuen Systemen (Organigramm, Netzwerk, Rang
                    2, Rechnungshof, U-Ausschuss)
                  </span>
                </label>
                <label class="flex items-start gap-2">
                  <input
                    type="checkbox"
                    class="mt-1 h-4 w-4 shrink-0"
                    checked={dots.enabled}
                    onChange={(e) => attention.setEnabled(game, e.currentTarget.checked)}
                    data-setting="hinweis-punkte"
                  />
                  <span>
                    Hinweis-Punkte an Knöpfen, Karten und Reitern, wo es Neues gibt (Projekt fertig,
                    Seilschaften ausgebbar, neuer Kanal …)
                  </span>
                </label>
                <label class="flex items-start gap-2">
                  <input
                    type="checkbox"
                    class="mt-1 h-4 w-4 shrink-0"
                    checked={chatter.enabled}
                    onChange={(e) => flurfunk.setEnabled(e.currentTarget.checked)}
                    data-setting="flurfunk"
                  />
                  <span>
                    Flurfunk: Das Personal sagt ab und zu etwas in kleinen Sprechblasen und
                    kommentiert, was Sie kaufen und beschließen
                  </span>
                </label>
                <div class="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    class={BUTTON}
                    disabled={hints.seen.length === 0}
                    onClick={() => {
                      game.resetHints();
                      setNotice({
                        kind: 'ok',
                        text: 'Umlaufzettel zurückgesetzt. Sie erscheinen beim nächsten Kontakt erneut.',
                      });
                    }}
                  >
                    Umlaufzettel zurücksetzen
                  </button>
                  <span>
                    {hints.seen.length} von {HINT_IDS.length} abgezeichnet
                  </span>
                </div>
                <p class="text-base leading-5 text-pc-dark">
                  Gilt für dieses Gerät und gehört nicht zum Spielstand.
                </p>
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
            </>
          )}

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

        <footer class="flex items-center justify-end gap-2 border-t-2 border-pc-shadow px-3 py-2">
          <p class="mr-auto text-sm text-pc-shadow" data-testid="version">
            <Digits text={versionLine()} class="font-pc text-lg leading-4" />
          </p>
          <button type="button" class={`${BUTTON} min-w-24`} onClick={onClose}>
            Schließen
          </button>
        </footer>
      </section>
    </div>
  );
}

function VolumeSlider({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <label class="flex flex-wrap items-center gap-3">
      <span class="w-24">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        class="flex-1 accent-pc-title"
        value={percent}
        disabled={disabled}
        aria-valuetext={`${percent} Prozent`}
        onInput={(e) => onChange(Number(e.currentTarget.value) / 100)}
      />
      <span class="w-14 text-right">{percent} %</span>
    </label>
  );
}

function AudioTab({ audio }: { audio: AudioController }) {
  const s = audio.settings.value;
  return (
    <>
      <fieldset class="bevel-inset flex flex-col gap-2 p-2">
        <legend class="px-1">Lautstärke</legend>
        <VolumeSlider
          label="Musik"
          value={s.musicVolume}
          disabled={s.muted}
          onChange={(v) => audio.setMusicVolume(v)}
        />
        <VolumeSlider
          label="Effekte"
          value={s.sfxVolume}
          disabled={s.muted}
          onChange={(v) => {
            audio.setSfxVolume(v);
            audio.play('stamp');
          }}
        />
        <label class="flex items-center gap-2">
          <input
            type="checkbox"
            class="h-4 w-4"
            checked={s.muted}
            onChange={(e) => audio.setMuted(e.currentTarget.checked)}
          />
          <span>Ton aus (Ruhe im Amt)</span>
        </label>
      </fieldset>
      <fieldset class="bevel-inset flex flex-col gap-2 p-2">
        <legend class="px-1">Warteschleifenmusik</legend>
        <MusicOption
          choice={MUSIC_SHUFFLE}
          selected={s.music}
          onSelect={(c) => audio.setMusicChoice(c)}
        >
          <span class="flex-1">Alle Stücke im Wechsel (zufällig)</span>
        </MusicOption>
        {MUSIC_TRACKS.map((track) => (
          <MusicOption
            key={track.id}
            choice={track.id}
            selected={s.music}
            onSelect={(c) => audio.setMusicChoice(c)}
          >
            <span class="flex-1">„{track.title}“</span>
            <span class="text-pc-dark">
              {track.description}, {track.duration}
            </span>
          </MusicOption>
        ))}
        <NowPlaying audio={audio} />
      </fieldset>
      <p class="text-base leading-5 text-pc-dark">
        {audio.unlocked.value
          ? 'Die Einstellungen gelten für dieses Gerät und gehören nicht zum Spielstand.'
          : 'Der Ton startet mit der ersten Eingabe (Vorgabe des Browsers).'}
      </p>
    </>
  );
}

function MusicOption({
  choice,
  selected,
  onSelect,
  children,
}: {
  choice: MusicChoice;
  selected: MusicChoice;
  onSelect: (choice: MusicChoice) => void;
  children: ComponentChildren;
}) {
  return (
    <label class="flex flex-wrap items-center gap-x-2">
      <input
        type="radio"
        name="music-track"
        value={choice}
        class="bevel-inset h-4 w-4 shrink-0 appearance-none bg-white checked:bg-pc-title"
        checked={selected === choice}
        onChange={() => onSelect(choice)}
      />
      {children}
    </label>
  );
}

/** Zeigt, welches Stück gerade dudelt. */
function NowPlaying({ audio }: { audio: AudioController }) {
  const playing = audio.nowPlaying.value;
  const mode = audio.musicMode.value;
  if (!playing && mode !== 'procedural') return null;
  return (
    <p class="border-t-2 border-pc-shadow pt-2 text-base leading-5 text-pc-dark">
      Läuft gerade: {playing ? `„${musicTrack(playing).title}“` : 'Ersatz-Warteschleife'}
    </p>
  );
}

function CreditsTab({ audio }: { audio: AudioController }) {
  return (
    <>
      <fieldset class="bevel-inset flex flex-col gap-2 p-2">
        <legend class="px-1">Musik</legend>
        {MUSIC_TRACKS.map((track) => (
          <div key={track.id}>
            <p>
              „{track.title}“ von {track.author} (
              <a class="underline" href={track.sourceUrl} target="_blank" rel="noopener noreferrer">
                incompetech.com
              </a>
              )
            </p>
            <p>
              Lizenz:{' '}
              <a
                class="underline"
                href={track.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Creative Commons: By Attribution 4.0 ({track.license})
              </a>
            </p>
          </div>
        ))}
        {audio.musicMode.value === 'procedural' && (
          <p class="text-base leading-5 text-pc-dark">
            Die Musikdatei liegt diesem Build nicht bei. Bis dahin dudelt eine selbst erzeugte
            Ersatz-Warteschleife.
          </p>
        )}
      </fieldset>
      <fieldset class="bevel-inset p-2">
        <legend class="px-1">Soundeffekte</legend>
        <p>Selbst erzeugt im Browser (Web Audio, nach dem Vorbild von jsfxr).</p>
      </fieldset>
      <fieldset class="bevel-inset p-2">
        <legend class="px-1">Schriften und Software</legend>
        <p>Pixelify Sans, Courier Prime und VT323 (SIL Open Font License 1.1).</p>
        <p>Phaser, Preact und Tailwind CSS (MIT-Lizenz).</p>
      </fieldset>
    </>
  );
}
