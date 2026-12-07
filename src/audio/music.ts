import { signal } from '@preact/signals';
import {
  midiToFreq,
  renderSound,
  renderSoundInSteps,
  yieldToMain,
  type SoundDef,
  type Voice,
  type YieldFn,
} from './synth';

/*
 * Hintergrundmusik (GDD 12.1): Warteschleifen-Stücke von Kevin MacLeod unter CC BY 4.0.
 * Standard: alle Stücke im Wechsel in zufälliger Reihenfolge; in den Einstellungen lässt sich
 * auch ein einzelnes Stück als Endlosschleife festlegen. Lässt sich keine Datei abspielen,
 * läuft eine selbst erzeugte Fahrstuhl-Melodie als Ersatz.
 */

export interface MusicCredit {
  readonly title: string;
  readonly author: string;
  /** Wo das Stück zu finden ist. */
  readonly sourceUrl: string;
  readonly license: string;
  readonly licenseUrl: string;
}

export const MUSIC_TRACK_IDS = ['elevator', 'airport-lounge', 'covert-affair'] as const;
export type MusicTrackId = (typeof MUSIC_TRACK_IDS)[number];

export interface MusicTrack extends MusicCredit {
  /** Stabile Kennung, wird in den Audio-Einstellungen gespeichert. */
  readonly id: MusicTrackId;
  /** Kurze Beschreibung für die Auswahl in den Einstellungen. */
  readonly description: string;
  /** Spieldauer als „m:ss“. */
  readonly duration: string;
  /**
   * Pfad der Audiodatei relativ zum Basis-Pfad der Seite (liegt unter public/).
   * null = keine Datei, gleich die Ersatzmelodie spielen.
   */
  readonly file: string | null;
}

const MACLEOD = {
  author: 'Kevin MacLeod',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

const incompetech = (isrc: string): string =>
  `https://incompetech.com/music/royalty-free/index.html?isrc=${isrc}`;

/**
 * Die wählbaren Musikstücke. Dateien unter public/audio/ (Mono, 64 kbit/s).
 * Ändert sich ein Stück, müssen Titel und Quelle mitgeändert werden (Namensnennung, CC BY 4.0).
 */
const TRACKS: { readonly [K in MusicTrackId]: MusicTrack & { readonly id: K } } = {
  elevator: {
    id: 'elevator',
    title: 'Local Forecast - Elevator',
    description: 'Fahrstuhl-Bossa',
    duration: '3:09',
    ...MACLEOD,
    sourceUrl: incompetech('USUAN1300012'),
    file: 'audio/local-forecast-elevator.mp3',
  },
  'airport-lounge': {
    id: 'airport-lounge',
    title: 'Airport Lounge',
    description: 'Lounge-Jazz',
    duration: '5:08',
    ...MACLEOD,
    sourceUrl: incompetech('USUAN1100806'),
    file: 'audio/airport-lounge.mp3',
  },
  'covert-affair': {
    id: 'covert-affair',
    title: 'Covert Affair',
    description: 'Agentenfilm',
    duration: '3:14',
    ...MACLEOD,
    sourceUrl: incompetech('USUAN1100795'),
    file: 'audio/covert-affair.mp3',
  },
};

/** Alle Stücke in der Reihenfolge der Auswahl. */
export const MUSIC_TRACKS: readonly MusicTrack[] = MUSIC_TRACK_IDS.map((id) => TRACKS[id]);

export const DEFAULT_MUSIC_TRACK_ID: MusicTrackId = 'elevator';

export function isMusicTrackId(value: unknown): value is MusicTrackId {
  return typeof value === 'string' && (MUSIC_TRACK_IDS as readonly string[]).includes(value);
}

/** Das Stück zur Kennung; Unbekanntes ergibt das Standardstück. */
export function musicTrack(id: unknown): MusicTrack {
  return TRACKS[isMusicTrackId(id) ? id : DEFAULT_MUSIC_TRACK_ID];
}

/** Einstellung „alle Stücke im Wechsel, zufällige Reihenfolge“. */
export const MUSIC_SHUFFLE = 'shuffle';

/** Musikauswahl: alle Stücke im Wechsel oder ein festes Stück in Dauerschleife. */
export type MusicChoice = typeof MUSIC_SHUFFLE | MusicTrackId;

export const DEFAULT_MUSIC_CHOICE: MusicChoice = MUSIC_SHUFFLE;

export function isMusicChoice(value: unknown): value is MusicChoice {
  return value === MUSIC_SHUFFLE || isMusicTrackId(value);
}

/**
 * Zufällige Reihenfolge ohne Wiederholung: Jedes Stück kommt einmal dran, dann wird neu gemischt.
 * Über die Grenze zweier Runden hinweg kommt dasselbe Stück nie zweimal hintereinander.
 */
export class ShufflePlaylist<T> {
  private queue: T[] = [];
  private last: T | null = null;

  constructor(
    private readonly items: readonly T[],
    private readonly random: () => number,
  ) {}

  /** Das nächste Stück. */
  next(): T {
    if (this.queue.length === 0) this.queue = this.shuffled();
    const item = this.queue.shift();
    if (item === undefined) throw new Error('Leere Wiedergabeliste');
    this.last = item;
    return item;
  }

  /** Merkt ein Stück als gerade gespielt (z. B. beim Wechsel aus der Dauerschleife). */
  markPlayed(item: T): void {
    this.queue = this.queue.filter((i) => i !== item);
    this.last = item;
  }

  private shuffled(): T[] {
    const list = [...this.items];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.min(Math.floor(this.random() * (i + 1)), i);
      [list[i], list[j]] = [list[j] as T, list[i] as T];
    }
    if (list.length > 1 && list[0] === this.last) {
      [list[0], list[list.length - 1]] = [list[list.length - 1] as T, list[0] as T];
    }
    return list;
  }
}

/** Vollständige URL der Musikdatei oder null. */
export function trackUrl(
  track: MusicTrack,
  base: string = import.meta.env.BASE_URL,
): string | null {
  if (!track.file) return null;
  return `${base.endsWith('/') ? base : `${base}/`}${track.file}`;
}

// --- Ersatzmelodie --------------------------------------------------------

export const LOOP_BPM = 100;
export const LOOP_BARS = 8;
const BEATS_PER_BAR = 4;
export const LOOP_SECONDS = (LOOP_BARS * BEATS_PER_BAR * 60) / LOOP_BPM;
/** Abtastrate der Ersatzmelodie (niedrig genug, um schnell gerechnet zu sein). */
export const LOOP_SAMPLE_RATE = 22050;

export type Part = 'bass' | 'keys' | 'lead' | 'hat';

export interface NoteEvent {
  readonly part: Part;
  /** MIDI-Note (bei 'hat' ohne Bedeutung). */
  readonly note: number;
  /** Einsatz und Dauer in Schlägen. */
  readonly beat: number;
  readonly beats: number;
  /** Betonung (0 bis 1). */
  readonly accent?: number;
}

/** Akkorde je Takt: Grundton für den Bass und Töne für das E-Piano. F-Dur, typische Warteschleife. */
const CHORDS: readonly { readonly bass: number; readonly keys: readonly number[] }[] = [
  { bass: 41, keys: [53, 57, 60, 64] }, // Fmaj7
  { bass: 38, keys: [53, 57, 60, 62] }, // Dm7
  { bass: 43, keys: [53, 55, 58, 62] }, // Gm7
  { bass: 36, keys: [52, 55, 58, 60] }, // C7
  { bass: 41, keys: [53, 57, 60, 64] }, // Fmaj7
  { bass: 46, keys: [53, 57, 58, 62] }, // Bbmaj7
  { bass: 43, keys: [53, 55, 58, 62] }, // Gm7
  { bass: 36, keys: [52, 55, 58, 60] }, // C7
];

/** Melodie je Takt als [Note, Schlag, Dauer]. */
const MELODY: readonly (readonly (readonly [number, number, number])[])[] = [
  [
    [69, 0, 1],
    [72, 1, 0.5],
    [76, 1.5, 1.5],
    [74, 3, 1],
  ],
  [
    [72, 0, 1.5],
    [69, 1.5, 0.5],
    [65, 2, 1],
    [69, 3, 1],
  ],
  [
    [70, 0, 1],
    [74, 1, 0.5],
    [77, 1.5, 1.5],
    [76, 3, 0.5],
    [74, 3.5, 0.5],
  ],
  [
    [76, 0, 2],
    [72, 2, 0.5],
    [70, 2.5, 0.5],
    [67, 3, 1],
  ],
  [
    [69, 0, 0.5],
    [72, 0.5, 0.5],
    [77, 1, 1],
    [76, 2, 0.5],
    [72, 2.5, 1.5],
  ],
  [
    [74, 0, 1.5],
    [72, 1.5, 0.5],
    [70, 2, 0.5],
    [69, 2.5, 1.5],
  ],
  [
    [67, 0, 1],
    [70, 1, 0.5],
    [74, 1.5, 1],
    [72, 2.5, 0.5],
    [70, 3, 1],
  ],
  [
    [69, 0, 1.5],
    [67, 1.5, 0.5],
    [64, 2, 1],
    [67, 3, 1],
  ],
];

/** Notenfolge der Ersatzmelodie: Bossa-Bass, E-Piano auf den Offbeats, Vibraphon-Melodie, Hi-Hat. */
export function elevatorLoopNotes(): NoteEvent[] {
  const notes: NoteEvent[] = [];
  CHORDS.forEach((chord, bar) => {
    const at = bar * BEATS_PER_BAR;
    const fifth = chord.bass + 7;
    notes.push(
      { part: 'bass', note: chord.bass, beat: at, beats: 1.4 },
      { part: 'bass', note: fifth, beat: at + 1.5, beats: 0.4 },
      { part: 'bass', note: fifth, beat: at + 2, beats: 1.4 },
      { part: 'bass', note: chord.bass, beat: at + 3.5, beats: 0.4 },
    );
    for (const hit of [0.5, 2.5]) {
      for (const note of chord.keys) notes.push({ part: 'keys', note, beat: at + hit, beats: 1 });
    }
    for (const [note, beat, beats] of MELODY[bar] ?? []) {
      notes.push({ part: 'lead', note, beat: at + beat, beats });
    }
    for (let eighth = 0; eighth < 8; eighth++) {
      notes.push({
        part: 'hat',
        note: 0,
        beat: at + eighth / 2,
        beats: 0.1,
        accent: eighth % 2 === 1 ? 1 : 0.5,
      });
    }
  });
  return notes;
}

/** Macht aus einer Note die Synth-Stimmen ihres Instruments. */
export function noteVoices(n: NoteEvent, bpm = LOOP_BPM): Voice[] {
  const beat = 60 / bpm;
  const delay = n.beat * beat;
  const length = n.beats * beat;
  const freq = midiToFreq(n.note);
  switch (n.part) {
    case 'bass':
      return [
        {
          wave: 'triangle',
          freq,
          attack: 0.01,
          sustain: length * 0.7,
          decay: 0.15,
          lowpass: 900,
          volume: 0.5,
          delay,
        },
      ];
    case 'keys':
      return [
        {
          wave: 'sine',
          freq,
          attack: 0.01,
          sustain: 0.04,
          decay: length,
          decayCurve: 1.5,
          volume: 0.11,
          delay,
        },
        {
          wave: 'triangle',
          freq: freq * 2,
          attack: 0.005,
          sustain: 0.01,
          decay: 0.25,
          decayCurve: 2,
          volume: 0.02,
          delay,
        },
      ];
    case 'lead':
      return [
        {
          wave: 'sine',
          freq,
          vibratoDepth: 0.006,
          vibratoSpeed: 5,
          attack: 0.015,
          sustain: length * 0.6,
          decay: 0.3,
          decayCurve: 1.4,
          volume: 0.28,
          delay,
        },
        {
          wave: 'sine',
          freq: freq * 4,
          attack: 0.002,
          sustain: 0.01,
          decay: 0.12,
          decayCurve: 2,
          volume: 0.04,
          delay,
        },
      ];
    case 'hat':
      return [
        {
          wave: 'noise',
          freq: 20000,
          attack: 0,
          sustain: 0.004,
          decay: 0.035,
          highpass: 6000,
          volume: 0.07 * (n.accent ?? 1),
          delay,
        },
      ];
  }
}

const LOOP_DEF: SoundDef = {
  voices: elevatorLoopNotes().flatMap((n) => noteVoices(n)),
  gain: 0.8,
  seed: 2027,
};

const loopOptions = (sampleRate: number) => ({
  length: Math.round(LOOP_SECONDS * sampleRate),
  wrap: true,
});

/** Rechnet die Ersatzmelodie als nahtlosen Loop (Mono). */
export function renderElevatorLoop(sampleRate = LOOP_SAMPLE_RATE): Float32Array {
  return renderSound(LOOP_DEF, sampleRate, loopOptions(sampleRate));
}

/** Wie renderElevatorLoop, aber in Häppchen, damit das Spiel dabei nicht ruckelt. */
export function renderElevatorLoopInSteps(
  sampleRate = LOOP_SAMPLE_RATE,
  pause: YieldFn = yieldToMain,
): Promise<Float32Array> {
  return renderSoundInSteps(LOOP_DEF, sampleRate, loopOptions(sampleRate), pause);
}

// --- Abspielen ------------------------------------------------------------

/** Einblenden beim Start in Sekunden. */
export const FADE_IN_SECONDS = 4;
/** Pegel der Musik, solange ein amtliches Schreiben offen ist. */
export const DUCK_LEVEL = 0.35;

export type MusicMode = 'idle' | 'file' | 'procedural';

export interface MusicPlayerOptions {
  /** URL der Musikdatei, null = gleich die Ersatzmelodie. */
  readonly url: string | null;
  /** Datei endlos wiederholen (Standard) oder nur einmal abspielen. */
  readonly loop?: boolean;
  /** Die Datei ist zu Ende gespielt (nur ohne Wiederholung). */
  readonly onEnded?: () => void;
  /** Die Datei lässt sich nicht abspielen. Ohne Angabe läuft stattdessen die Ersatzmelodie. */
  readonly onError?: () => void;
  /** Erzeugt das Audio-Element (für Tests austauschbar). */
  readonly createElement?: (url: string) => HTMLAudioElement;
  /** Pause beim schrittweisen Rechnen der Ersatzmelodie. Standard: setTimeout. */
  readonly pause?: YieldFn;
}

/** Spielt ein Musikstück mit Einblenden und Absenken (Ducking) während Modals. */
export class MusicPlayer {
  /** Was gerade läuft. 'procedural' = Ersatzmelodie, weil die Datei fehlt oder nicht abspielbar ist. */
  readonly mode = signal<MusicMode>('idle');

  private readonly fade: GainNode;
  private readonly duck: GainNode;
  private element: HTMLAudioElement | null = null;
  private elementSource: MediaElementAudioSourceNode | null = null;
  private loopSource: AudioBufferSourceNode | null = null;
  private loop: boolean;
  private started = false;
  private failed = false;
  private disposed = false;

  constructor(
    private readonly ctx: AudioContext,
    output: AudioNode,
    private readonly options: MusicPlayerOptions,
  ) {
    this.loop = options.loop ?? true;
    this.duck = ctx.createGain();
    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(this.duck);
    this.duck.connect(output);
  }

  /** Startet die Musik. Mehrfaches Aufrufen schadet nicht. */
  start(): void {
    if (this.started) return;
    this.started = true;
    if (this.options.url) this.startFile(this.options.url);
    else this.startMelody();
  }

  /** Schaltet die Wiederholung der Datei um, ohne das Stück neu zu starten. */
  setLoop(loop: boolean): void {
    this.loop = loop;
    if (this.element) this.element.loop = loop;
  }

  /** Senkt die Musik ab (true) oder hebt sie wieder an (false). */
  setDucked(ducked: boolean): void {
    const t = this.ctx.currentTime;
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(ducked ? DUCK_LEVEL : 1, t, 0.25);
  }

  /** Blendet ein, sobald tatsächlich Musik läuft. */
  private fadeIn(): void {
    const t = this.ctx.currentTime;
    this.fade.gain.cancelScheduledValues(t);
    this.fade.gain.setValueAtTime(0, t);
    this.fade.gain.linearRampToValueAtTime(1, t + FADE_IN_SECONDS);
  }

  private startFile(url: string): void {
    let el: HTMLAudioElement;
    try {
      el = this.options.createElement ? this.options.createElement(url) : new Audio(url);
      el.loop = this.loop;
      el.preload = 'auto';
      this.elementSource = this.ctx.createMediaElementSource(el);
      this.elementSource.connect(this.fade);
    } catch {
      this.fail();
      return;
    }
    this.element = el;
    el.addEventListener('error', () => this.fail(), { once: true });
    el.addEventListener('ended', () => {
      if (this.failed || this.disposed || this.loop) return;
      this.options.onEnded?.();
    });
    el.play().then(
      () => {
        if (this.failed || this.disposed) return;
        this.fadeIn();
        this.mode.value = 'file';
      },
      () => this.fail(),
    );
  }

  /** Die Datei spielt nicht: aufräumen und melden oder auf die Ersatzmelodie wechseln. */
  private fail(): void {
    if (this.failed || this.disposed) return;
    this.failed = true;
    this.releaseElement();
    if (this.options.onError) this.options.onError();
    else this.startMelody();
  }

  private releaseElement(): void {
    if (this.element) {
      this.element.pause();
      this.element.removeAttribute('src');
      this.element = null;
    }
    this.elementSource?.disconnect();
    this.elementSource = null;
  }

  /** Spielt die selbst erzeugte Warteschleife (immer als Endlosschleife). */
  private startMelody(): void {
    void renderElevatorLoopInSteps(LOOP_SAMPLE_RATE, this.options.pause).then((samples) => {
      if (this.disposed) return;
      const buffer = this.ctx.createBuffer(1, samples.length, LOOP_SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(this.fade);
      source.start();
      this.loopSource = source;
      this.fadeIn();
      this.mode.value = 'procedural';
    });
  }

  /** Hält alles an und gibt die Knoten frei. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseElement();
    this.loopSource?.stop();
    this.loopSource?.disconnect();
    this.fade.disconnect();
    this.duck.disconnect();
  }
}
