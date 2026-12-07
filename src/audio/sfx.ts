import {
  renderSound,
  renderSoundInSteps,
  yieldToMain,
  type SoundDef,
  type Voice,
  type YieldFn,
} from './synth';

/*
 * Soundeffekte (GDD 12.1): selbst erzeugt mit dem Mini-Synth aus synth.ts.
 * Die Samples werden beim ersten Abspielen berechnet und dann zwischengespeichert.
 */

export const SOUND_IDS = [
  'burn',
  'crackle',
  'stamp',
  'paper',
  'fax',
  'gong',
  'error',
  'register',
  'empty',
  'fanfare',
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** Pops für Knistern: kurze Rauschimpulse zu festen Zeitpunkten. */
function pops(delays: readonly number[], volume: number): Voice[] {
  return delays.map((delay, i) => ({
    wave: 'noise',
    freq: 6000 + 1500 * (i % 3),
    attack: 0,
    sustain: 0.004,
    decay: 0.025 + 0.01 * (i % 2),
    highpass: 1200,
    volume: volume * (1 - 0.15 * (i % 3)),
    delay,
  }));
}

/** Blechbläser-artiger Ton für die Fanfare. */
function brass(freq: number, delay: number, sustain: number, volume = 0.5): Voice {
  return {
    wave: 'square',
    duty: 0.3,
    freq,
    attack: 0.012,
    sustain,
    decay: 0.08,
    punch: 0.3,
    lowpass: 2800,
    volume,
    delay,
  };
}

export const SOUNDS: Readonly<Record<SoundId, SoundDef>> = {
  /** Geldschein geht in Flammen auf: Fauchen, dumpfes „Wumpf“ und ein paar Knackser. */
  burn: {
    seed: 11,
    gain: 0.9,
    voices: [
      {
        wave: 'noise',
        freq: 9000,
        attack: 0.015,
        sustain: 0.05,
        decay: 0.22,
        lowpass: 2200,
        volume: 0.55,
      },
      {
        wave: 'sine',
        freq: 170,
        slide: -2.5,
        minFreq: 50,
        attack: 0.005,
        sustain: 0.02,
        decay: 0.14,
        volume: 0.5,
      },
      ...pops([0.03, 0.09, 0.17, 0.22], 0.55),
    ],
  },
  /** Leises Ofenknistern im Hintergrund. */
  crackle: {
    seed: 23,
    gain: 0.6,
    voices: [
      {
        wave: 'noise',
        freq: 4000,
        attack: 0.02,
        sustain: 0.1,
        decay: 0.15,
        lowpass: 900,
        volume: 0.25,
      },
      ...pops([0, 0.06, 0.08, 0.19, 0.24], 0.6),
    ],
  },
  /** Stempel-Wumms: tiefer Schlag plus Papierklatschen. */
  stamp: {
    seed: 31,
    gain: 1,
    voices: [
      {
        wave: 'sine',
        freq: 120,
        slide: -3,
        minFreq: 45,
        attack: 0.002,
        sustain: 0.025,
        decay: 0.16,
        punch: 0.6,
        volume: 0.9,
      },
      {
        wave: 'noise',
        freq: 5000,
        attack: 0,
        sustain: 0.006,
        decay: 0.05,
        lowpass: 3200,
        volume: 0.5,
      },
      {
        wave: 'noise',
        freq: 2500,
        attack: 0.002,
        sustain: 0.01,
        decay: 0.09,
        lowpass: 1100,
        volume: 0.35,
      },
    ],
  },
  /** Papierrascheln beim Öffnen eines Schreibens. */
  paper: {
    seed: 47,
    gain: 0.8,
    voices: [0, 0.05, 0.12, 0.2].map((delay, i): Voice => ({
      wave: 'noise',
      freq: 11000 - 1500 * i,
      attack: 0.012,
      sustain: 0.015 + 0.01 * (i % 2),
      decay: 0.06,
      highpass: 1800,
      lowpass: 7000,
      volume: 0.45 - 0.05 * i,
      delay,
    })),
  },
  /** Faxgerät: Anrufton, dann das Modem-Kreischen. Der Rechnungshof meldet sich. */
  fax: {
    seed: 53,
    gain: 0.7,
    voices: [
      { wave: 'sine', freq: 1100, attack: 0.005, sustain: 0.14, decay: 0.02, volume: 0.45 },
      {
        wave: 'square',
        freq: 1050,
        arp: [1, 1.9, 1.3, 2.3, 1.6, 2.0],
        arpSpeed: 22,
        attack: 0.01,
        sustain: 0.5,
        decay: 0.06,
        lowpass: 3200,
        volume: 0.3,
        delay: 0.24,
      },
      {
        wave: 'saw',
        freq: 2100,
        vibratoDepth: 0.18,
        vibratoSpeed: 31,
        attack: 0.02,
        sustain: 0.32,
        decay: 0.05,
        lowpass: 4000,
        volume: 0.15,
        delay: 0.4,
      },
      {
        wave: 'noise',
        freq: 12000,
        attack: 0.02,
        sustain: 0.5,
        decay: 0.06,
        highpass: 3000,
        volume: 0.08,
        delay: 0.24,
      },
    ],
  },
  /** Gong zum Untersuchungsausschuss: unharmonische Teiltöne mit langem Ausklang. */
  gong: {
    seed: 61,
    gain: 0.8,
    voices: [
      ...(
        [
          [1, 0.8],
          [1.47, 0.35],
          [2.76, 0.4],
          [4.1, 0.15],
          [5.4, 0.18],
        ] as const
      ).map(([ratio, volume], i): Voice => ({
        wave: 'sine',
        freq: 98 * ratio,
        vibratoDepth: 0.004,
        vibratoSpeed: 3 + i,
        attack: 0.004,
        sustain: 0.02,
        decay: 2.4 - 0.3 * i,
        decayCurve: 2.2,
        volume,
      })),
      {
        wave: 'noise',
        freq: 3000,
        attack: 0,
        sustain: 0.01,
        decay: 0.12,
        lowpass: 700,
        volume: 0.4,
      },
    ],
  },
  /** Fehlerton für Effizienz-Unfälle: zwei fallende Pieptöne. */
  error: {
    gain: 0.6,
    voices: [
      {
        wave: 'square',
        freq: 520,
        attack: 0.004,
        sustain: 0.1,
        decay: 0.02,
        lowpass: 2400,
        volume: 0.45,
      },
      {
        wave: 'square',
        freq: 370,
        attack: 0.004,
        sustain: 0.17,
        decay: 0.04,
        lowpass: 2400,
        volume: 0.45,
        delay: 0.15,
      },
    ],
  },
  /** Registrierkasse: Schublade rattert, dann das „Kling!“. */
  register: {
    seed: 71,
    gain: 0.75,
    voices: [
      {
        wave: 'noise',
        freq: 6000,
        attack: 0,
        sustain: 0.005,
        decay: 0.03,
        highpass: 1500,
        volume: 0.5,
      },
      {
        wave: 'noise',
        freq: 2600,
        attack: 0.005,
        sustain: 0.06,
        decay: 0.08,
        highpass: 700,
        lowpass: 4000,
        volume: 0.3,
        delay: 0.03,
      },
      ...(
        [
          [2093, 0.45],
          [2637, 0.35],
          [4186, 0.12],
        ] as const
      ).map(([freq, volume]): Voice => ({
        wave: 'sine',
        freq,
        attack: 0.002,
        sustain: 0.01,
        decay: 0.75,
        decayCurve: 2,
        volume,
        delay: 0.09,
      })),
    ],
  },
  /** „Kasse leer“: hohler Schlag einer leeren Schublade. */
  empty: {
    seed: 83,
    gain: 0.9,
    voices: [
      {
        wave: 'sine',
        freq: 75,
        slide: -1.5,
        minFreq: 35,
        attack: 0.003,
        sustain: 0.03,
        decay: 0.32,
        punch: 0.6,
        volume: 1,
      },
      {
        wave: 'noise',
        freq: 1800,
        attack: 0,
        sustain: 0.01,
        decay: 0.14,
        lowpass: 600,
        volume: 0.5,
      },
      {
        wave: 'triangle',
        freq: 150,
        slide: -0.6,
        attack: 0.003,
        sustain: 0.01,
        decay: 0.14,
        volume: 0.35,
        delay: 0.08,
      },
    ],
  },
  /** Fanfare zum Jahresabschluss: C – E – G – C′, letzter Ton mit Terz darunter. */
  fanfare: {
    gain: 0.6,
    voices: [
      brass(523.25, 0, 0.07),
      brass(659.25, 0.12, 0.07),
      brass(783.99, 0.24, 0.07),
      { ...brass(1046.5, 0.36, 0.5), vibratoDepth: 0.008, vibratoSpeed: 5.5 },
      { ...brass(659.25, 0.36, 0.5, 0.3), vibratoDepth: 0.008, vibratoSpeed: 5.5 },
      brass(261.63, 0.36, 0.5, 0.3),
    ],
  },
};

/** Mindestabstand in ms zwischen zwei gleichen Effekten. */
export const THROTTLE_MS: Readonly<Record<SoundId, number>> = {
  burn: 70,
  crackle: 250,
  stamp: 90,
  paper: 300,
  fax: 2000,
  gong: 3000,
  error: 800,
  register: 400,
  empty: 1500,
  fanfare: 3000,
};

/** Grundlautstärke je Effekt, damit nichts heraussticht. */
export const SOUND_LEVEL: Readonly<Record<SoundId, number>> = {
  burn: 0.55,
  crackle: 0.25,
  stamp: 0.8,
  paper: 0.6,
  fax: 0.55,
  gong: 0.8,
  error: 0.5,
  register: 0.7,
  empty: 0.8,
  fanfare: 0.6,
};

/** Drosselt gleiche Effekte, die schnell hintereinander kommen (Klick-Salven, Ticks). */
export class Throttle<K extends string> {
  private readonly last = new Map<K, number>();

  constructor(private readonly intervals: Readonly<Partial<Record<K, number>>>) {}

  /** true, wenn `id` zum Zeitpunkt `nowMs` wieder spielen darf; merkt sich dann den Zeitpunkt. */
  allow(id: K, nowMs: number): boolean {
    const previous = this.last.get(id);
    const interval = this.intervals[id] ?? 0;
    if (previous !== undefined && nowMs - previous < interval) return false;
    this.last.set(id, nowMs);
    return true;
  }

  reset(): void {
    this.last.clear();
  }
}

/** Abtastrate der vorberechneten Effekte. */
export const SFX_SAMPLE_RATE = 44100;
/** Höchstens so viele Effekte gleichzeitig. */
export const MAX_VOICES = 8;

export interface PlayOptions {
  /** Zusätzlicher Pegel (0 bis 1). */
  readonly volume?: number;
  /** Abspielgeschwindigkeit (verändert auch die Tonhöhe), für etwas Abwechslung. */
  readonly rate?: number;
}

/** Spielt die Effekte über einen gemeinsamen Ausgang ab. */
export class SfxPlayer {
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private readonly throttle = new Throttle<SoundId>(THROTTLE_MS);
  private active = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly output: AudioNode,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Spielt `id` ab. Liefert false, wenn gedrosselt oder zu viele Effekte gleichzeitig laufen. */
  play(id: SoundId, options: PlayOptions = {}): boolean {
    if (this.active >= MAX_VOICES) return false;
    if (!this.throttle.allow(id, this.now())) return false;

    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer(id);
    source.playbackRate.value = options.rate ?? 1;
    const gain = this.ctx.createGain();
    gain.gain.value = SOUND_LEVEL[id] * (options.volume ?? 1);
    source.connect(gain);
    gain.connect(this.output);

    this.active++;
    source.onended = () => {
      this.active--;
      source.disconnect();
      gain.disconnect();
    };
    source.start();
    return true;
  }

  /** Liefert die Samples eines Effekts; beim ersten Mal werden sie sofort berechnet. */
  buffer(id: SoundId): AudioBuffer {
    return this.buffers.get(id) ?? this.store(id, renderSound(SOUNDS[id], SFX_SAMPLE_RATE));
  }

  /** Rechnet alle Effekte vorab in Häppchen (nach dem Entsperren), damit der erste Gong nicht hakt. */
  async prewarm(pause: YieldFn = yieldToMain): Promise<void> {
    for (const id of SOUND_IDS) {
      if (this.buffers.has(id)) continue;
      const samples = await renderSoundInSteps(SOUNDS[id], SFX_SAMPLE_RATE, {}, pause);
      if (!this.buffers.has(id)) this.store(id, samples);
      await pause();
    }
  }

  private store(id: SoundId, samples: Float32Array): AudioBuffer {
    const buffer = this.ctx.createBuffer(1, samples.length, SFX_SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    this.buffers.set(id, buffer);
    return buffer;
  }
}
