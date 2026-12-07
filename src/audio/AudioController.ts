import { signal } from '@preact/signals';
import type { GameController } from '../game';
import type { GameState } from '../core/state';
import { crackleChance, diffCues, takeSnapshot, varyRate, type CueSnapshot } from './cues';
import {
  isMusicChoice,
  MUSIC_SHUFFLE,
  MUSIC_TRACK_IDS,
  musicTrack,
  MusicPlayer,
  ShufflePlaylist,
  trackUrl,
  type MusicChoice,
  type MusicMode,
  type MusicTrack,
  type MusicTrackId,
} from './music';
import {
  loadAudioSettings,
  saveAudioSettings,
  volumeToGain,
  type AudioSettings,
  type SettingsStorage,
} from './settings';
import { SfxPlayer, type PlayOptions, type SoundId } from './sfx';
import type { YieldFn } from './synth';

export interface AudioControllerOptions {
  /** Ablage für die Einstellungen. Standard: localStorage, falls vorhanden. null = nie speichern. */
  readonly storage?: SettingsStorage | null;
  /** Erzeugt den AudioContext (für Tests austauschbar). null = kein Ton möglich. */
  readonly createContext?: () => AudioContext | null;
  /** URL der Musikdatei eines Stücks. Standard: trackUrl. null = gleich die Ersatzmelodie. */
  readonly musicUrl?: (track: MusicTrack) => string | null;
  /** Erzeugt das Audio-Element der Musik (für Tests). */
  readonly createMusicElement?: (url: string) => HTMLAudioElement;
  /** Uhr in ms für die Drosselung. Standard: performance.now. */
  readonly now?: () => number;
  /** Zufall für Knistern, Tonhöhen und die Reihenfolge der Musik. Standard: Math.random. */
  readonly random?: () => number;
  /** Pause beim schrittweisen Vorausrechnen der Klänge. Standard: setTimeout. */
  readonly pause?: YieldFn;
}

/** Wie lange ein Ton nach dem Stummschalten aus- bzw. einblendet (Zeitkonstante in s). */
const MUTE_RAMP = 0.05;

function browserStorage(): SettingsStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function browserContext(): AudioContext | null {
  try {
    return typeof AudioContext === 'undefined' ? null : new AudioContext();
  } catch {
    return null;
  }
}

/**
 * Ton für das Spiel: hört auf den GameController und spielt Effekte und Musik.
 * Bis zur ersten Eingabe (Klick oder Taste) bleibt alles stumm, weil Browser vorher keinen Ton erlauben.
 */
export class AudioController {
  readonly settings = signal<AudioSettings>(loadAudioSettings(null));
  /** true, sobald der Browser Ton erlaubt (nach der ersten Eingabe). */
  readonly unlocked = signal(false);
  /** Was als Musik läuft: Datei, Ersatzmelodie oder (noch) nichts. */
  readonly musicMode = signal<MusicMode>('idle');
  /** Das Musikstück, das gerade als Datei läuft (null: noch nichts oder Ersatzmelodie). */
  readonly nowPlaying = signal<MusicTrackId | null>(null);

  private readonly storage: SettingsStorage | null;
  private readonly createContext: () => AudioContext | null;
  private readonly musicUrl: (track: MusicTrack) => string | null;
  private readonly now: () => number;
  private readonly random: () => number;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfx: SfxPlayer | null = null;
  private music: MusicPlayer | null = null;
  private stopMusicMode: (() => void) | null = null;
  private readonly playlist: ShufflePlaylist<MusicTrackId>;
  /** Stücke, die im Wechsel nacheinander nicht abspielbar waren. */
  private failedInRow = 0;

  /** Offene Fenster, die die Musik absenken (Einstellungen). */
  private openDialogs = 0;
  /** Amtliches Schreiben aus dem Spielzustand offen (Prüfung, Jahresabschluss, Dienstschluss). */
  private stateModal = false;

  constructor(private readonly options: AudioControllerOptions = {}) {
    this.storage = options.storage === undefined ? browserStorage() : options.storage;
    this.createContext = options.createContext ?? browserContext;
    this.musicUrl = options.musicUrl ?? ((track) => trackUrl(track));
    this.now = options.now ?? (() => performance.now());
    this.random = options.random ?? Math.random;
    this.playlist = new ShufflePlaylist(MUSIC_TRACK_IDS, this.random);
    this.settings.value = loadAudioSettings(this.storage);
  }

  // --- Einstellungen ------------------------------------------------------

  setMusicVolume(volume: number): void {
    this.update({ musicVolume: Math.min(Math.max(volume, 0), 1) });
  }

  setSfxVolume(volume: number): void {
    this.update({ sfxVolume: Math.min(Math.max(volume, 0), 1) });
  }

  setMuted(muted: boolean): void {
    this.update({ muted });
  }

  toggleMuted(): void {
    this.setMuted(!this.settings.value.muted);
  }

  /**
   * Wählt die Warteschleifenmusik: alle Stücke im Wechsel oder ein festes Stück.
   * Läuft schon Musik, gilt die Wahl sofort. Läuft das gewählte Stück bereits, spielt es ohne
   * Neustart weiter (beim Wechsel zu „alle Stücke“ bis zum Ende, dann folgt das nächste).
   */
  setMusicChoice(choice: MusicChoice): void {
    if (!isMusicChoice(choice) || choice === this.settings.value.music) return;
    this.update({ music: choice });
    if (!this.music) return;
    const playing = this.nowPlaying.value;
    if (choice === MUSIC_SHUFFLE && playing) {
      this.playlist.markPlayed(playing);
      this.failedInRow = 0;
      this.music.setLoop(false);
    } else if (choice !== MUSIC_SHUFFLE && choice === playing) {
      this.music.setLoop(true);
    } else {
      this.startMusic();
    }
  }

  private update(patch: Partial<AudioSettings>): void {
    this.settings.value = { ...this.settings.value, ...patch };
    saveAudioSettings(this.storage, this.settings.value);
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master || !this.sfxGain || !this.musicGain) return;
    const s = this.settings.value;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : 1, t, MUTE_RAMP);
    this.sfxGain.gain.setTargetAtTime(volumeToGain(s.sfxVolume), t, MUTE_RAMP);
    this.musicGain.gain.setTargetAtTime(volumeToGain(s.musicVolume), t, MUTE_RAMP);
  }

  // --- Abspielen ----------------------------------------------------------

  /** Erstellt den AudioContext und startet die Musik. Muss aus einer Nutzereingabe heraus kommen. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
      return;
    }
    const ctx = this.createContext();
    if (!ctx) return;
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.master);
    this.musicGain = ctx.createGain();
    this.musicGain.connect(this.master);
    const s = this.settings.value;
    this.master.gain.value = s.muted ? 0 : 1;
    this.sfxGain.gain.value = volumeToGain(s.sfxVolume);
    this.musicGain.gain.value = volumeToGain(s.musicVolume);

    this.sfx = new SfxPlayer(ctx, this.sfxGain, this.now);

    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    this.startMusic();
    void this.sfx.prewarm(this.options.pause);
    this.unlocked.value = true;
  }

  /** Hält die laufende Musik an und startet die eingestellte Auswahl. */
  private startMusic(): void {
    const choice = this.settings.value.music;
    if (choice === MUSIC_SHUFFLE) {
      this.failedInRow = 0;
      this.playNext();
      return;
    }
    const track = musicTrack(choice);
    const url = this.musicUrl(track);
    if (url) this.playMusic(track, url);
    else this.playMusic(null, null);
  }

  /**
   * Nächstes Stück im Wechsel. Lässt sich keins der Stücke abspielen,
   * läuft die Ersatzmelodie in Dauerschleife.
   */
  private playNext(): void {
    while (this.failedInRow < MUSIC_TRACK_IDS.length) {
      const track = musicTrack(this.playlist.next());
      const url = this.musicUrl(track);
      if (url) {
        this.playMusic(track, url);
        return;
      }
      this.failedInRow++;
    }
    this.playMusic(null, null);
  }

  /** Spielt ein Stück (oder ohne Datei die Ersatzmelodie) und ersetzt die laufende Musik. */
  private playMusic(track: MusicTrack | null, url: string | null): void {
    if (!this.ctx || !this.musicGain) return;
    this.stopMusicMode?.();
    this.music?.dispose();
    const music = new MusicPlayer(this.ctx, this.musicGain, {
      url,
      loop: this.settings.value.music !== MUSIC_SHUFFLE,
      onEnded: () => this.onTrackEnded(music),
      onError: () => this.onTrackFailed(music),
      ...(this.options.pause ? { pause: this.options.pause } : {}),
      ...(this.options.createMusicElement
        ? { createElement: this.options.createMusicElement }
        : {}),
    });
    this.music = music;
    this.stopMusicMode = music.mode.subscribe((mode) => {
      this.musicMode.value = mode;
      this.nowPlaying.value = mode === 'file' && track ? track.id : null;
      if (mode === 'file') this.failedInRow = 0;
    });
    music.start();
    this.updateDuck();
  }

  private onTrackEnded(player: MusicPlayer): void {
    if (player !== this.music) return;
    if (this.settings.value.music === MUSIC_SHUFFLE) this.playNext();
    else this.startMusic();
  }

  /** Datei spielt nicht: im Wechsel das nächste Stück versuchen, sonst die Ersatzmelodie. */
  private onTrackFailed(player: MusicPlayer): void {
    if (player !== this.music) return;
    if (this.settings.value.music === MUSIC_SHUFFLE) {
      this.failedInRow++;
      this.playNext();
    } else {
      this.playMusic(null, null);
    }
  }

  /** Spielt einen Effekt, sofern entsperrt, nicht stumm und nicht gedrosselt. */
  play(id: SoundId, options: PlayOptions = {}): boolean {
    if (!this.sfx || this.settings.value.muted || this.settings.value.sfxVolume <= 0) return false;
    return this.sfx.play(id, options);
  }

  /**
   * Meldet ein geöffnetes Fenster (z. B. Einstellungen): Papierrascheln und Musik absenken.
   * Liefert die Funktion zum Schließen.
   */
  openDialog(): () => void {
    this.play('paper');
    this.openDialogs++;
    this.updateDuck();
    let closed = false;
    return () => {
      if (closed) return;
      closed = true;
      this.openDialogs--;
      this.updateDuck();
    };
  }

  private updateDuck(): void {
    this.music?.setDucked(this.stateModal || this.openDialogs > 0);
  }

  // --- Spiel anbinden -----------------------------------------------------

  /** Hört auf Spiel und Seite. Liefert eine Funktion, die alles wieder abmeldet. */
  attach(
    game: GameController,
    win: Window | null = typeof window === 'undefined' ? null : window,
    doc: Document | null = typeof document === 'undefined' ? null : document,
  ): () => void {
    let lastState: GameState = game.state;
    let prev: CueSnapshot = takeSnapshot(game.state, game.offlineReport.value !== null);

    const onTick = (): void => {
      const state = game.state;
      const next = takeSnapshot(state, game.offlineReport.value !== null);
      if (state === lastState) {
        for (const cue of diffCues(prev, next)) this.play(cue);
      } else {
        // Neuer Spielstand (Import oder neues Amt): nur neu einlesen.
        lastState = state;
      }
      prev = next;

      if (!next.yearEnd && this.random() < crackleChance(next.stoves)) {
        this.play('crackle', {
          rate: varyRate(this.random, 0.2),
          volume: 0.6 + 0.4 * this.random(),
        });
      }

      const modal = next.auditDeadline !== null || next.yearEnd || next.offlineReport;
      if (modal !== this.stateModal) {
        this.stateModal = modal;
        this.updateDuck();
      }
    };

    const stopVersion = game.version.subscribe(onTick);
    const stopBurn = game.onBurn(() => {
      this.play('burn', { rate: varyRate(this.random) });
    });

    const onInput = (): void => {
      this.unlock();
      if (this.ctx) {
        win?.removeEventListener('pointerdown', onInput, true);
        win?.removeEventListener('keydown', onInput, true);
      }
    };
    win?.addEventListener('pointerdown', onInput, true);
    win?.addEventListener('keydown', onInput, true);

    // Im Hintergrund-Tab schweigt das Amt.
    const onVisibility = (): void => {
      if (!this.ctx || !doc) return;
      if (doc.visibilityState === 'hidden') void this.ctx.suspend().catch(() => undefined);
      else void this.ctx.resume().catch(() => undefined);
    };
    doc?.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopVersion();
      stopBurn();
      win?.removeEventListener('pointerdown', onInput, true);
      win?.removeEventListener('keydown', onInput, true);
      doc?.removeEventListener('visibilitychange', onVisibility);
    };
  }
}

/** Der Ton des Spiels. Wird in main.tsx an das Spiel gehängt. */
export const audio = new AudioController();
