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
 * Hintergrundmusik (GDD 12.1): Warteschleifen-Loop von Kevin MacLeod unter CC BY 4.0.
 * Fehlt die Datei oder lässt sie sich nicht abspielen, läuft eine selbst erzeugte
 * Fahrstuhl-Melodie als Ersatz.
 */

export interface MusicCredit {
  readonly title: string;
  readonly author: string;
  /** Wo das Stück zu finden ist. */
  readonly sourceUrl: string;
  readonly license: string;
  readonly licenseUrl: string;
}

export interface MusicTrack extends MusicCredit {
  /**
   * Pfad der Audiodatei relativ zum Basis-Pfad der Seite (liegt unter public/).
   * null = keine Datei, gleich die Ersatzmelodie spielen.
   */
  readonly file: string | null;
}

/**
 * Das Musikstück. Datei unter public/audio/ ablegen; der Pfad hier ist frei konfigurierbar.
 * Ändert sich das Stück, müssen Titel und Quelle mitgeändert werden (Namensnennung, CC BY 4.0).
 */
export const MUSIC_TRACK: MusicTrack = {
  title: 'Local Forecast - Elevator',
  author: 'Kevin MacLeod',
  sourceUrl: 'https://incompetech.com/music/royalty-free/music.html',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  file: 'audio/local-forecast-elevator.mp3',
};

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
  /** Erzeugt das Audio-Element (für Tests austauschbar). */
  readonly createElement?: (url: string) => HTMLAudioElement;
  /** Pause beim schrittweisen Rechnen der Ersatzmelodie. Standard: setTimeout. */
  readonly pause?: YieldFn;
}

/** Spielt die Musik als Loop mit Einblenden und Absenken (Ducking) während Modals. */
export class MusicPlayer {
  /** Was gerade läuft. 'procedural' = Ersatzmelodie, weil die Datei fehlt oder nicht abspielbar ist. */
  readonly mode = signal<MusicMode>('idle');

  private readonly fade: GainNode;
  private readonly duck: GainNode;
  private element: HTMLAudioElement | null = null;
  private elementSource: MediaElementAudioSourceNode | null = null;
  private loopSource: AudioBufferSourceNode | null = null;
  private started = false;
  private fellBack = false;
  private disposed = false;

  constructor(
    private readonly ctx: AudioContext,
    output: AudioNode,
    private readonly options: MusicPlayerOptions,
  ) {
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
    else this.fallback();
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
      el.loop = true;
      el.preload = 'auto';
      this.elementSource = this.ctx.createMediaElementSource(el);
      this.elementSource.connect(this.fade);
    } catch {
      this.fallback();
      return;
    }
    this.element = el;
    el.addEventListener('error', () => this.fallback(), { once: true });
    el.play().then(
      () => {
        if (this.fellBack || this.disposed) return;
        this.fadeIn();
        this.mode.value = 'file';
      },
      () => this.fallback(),
    );
  }

  /** Wechselt auf die selbst erzeugte Warteschleife. */
  private fallback(): void {
    if (this.fellBack || this.disposed) return;
    this.fellBack = true;
    if (this.element) {
      this.element.pause();
      this.element.removeAttribute('src');
      this.element = null;
    }
    this.elementSource?.disconnect();
    this.elementSource = null;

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
    this.disposed = true;
    this.element?.pause();
    this.elementSource?.disconnect();
    this.loopSource?.stop();
    this.loopSource?.disconnect();
    this.fade.disconnect();
    this.duck.disconnect();
  }
}
