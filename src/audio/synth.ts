/*
 * Kleiner Klangerzeuger im Stil von jsfxr: Jeder Effekt besteht aus wenigen Stimmen
 * (Grundwelle, Tonhöhenverlauf, Hüllkurve, einfache Filter), die als Samples berechnet werden.
 * Alles hier ist reine Rechnung ohne Web Audio und damit ohne Browser testbar.
 */

export type Wave = 'sine' | 'square' | 'saw' | 'triangle' | 'noise';

export interface Voice {
  readonly wave: Wave;
  /** Startfrequenz in Hz. Bei Rauschen: wie oft pro Sekunde ein neuer Zufallswert gezogen wird. */
  readonly freq: number;
  /** Tonhöhenverlauf in Oktaven pro Sekunde (negativ = fällt). */
  readonly slide?: number;
  /** Untergrenze der Frequenz in Hz, damit fallende Töne nicht ins Nichts rutschen. */
  readonly minFreq?: number;
  /** Vibrato als Anteil der Frequenz (0,05 = ±5 %). */
  readonly vibratoDepth?: number;
  /** Vibrato-Geschwindigkeit in Hz. */
  readonly vibratoSpeed?: number;
  /** Arpeggio: Frequenzfaktoren, die mit `arpSpeed` Schritten pro Sekunde reihum gespielt werden. */
  readonly arp?: readonly number[];
  readonly arpSpeed?: number;
  /** Tastverhältnis der Rechteckwelle (0 bis 1, Standard 0,5). */
  readonly duty?: number;
  /** Anstieg, Halten und Abklingen in Sekunden. */
  readonly attack: number;
  readonly sustain: number;
  readonly decay: number;
  /** Zusätzlicher Pegel zu Beginn des Haltens, der bis zu dessen Ende auf 0 abfällt (jsfxr „punch“). */
  readonly punch?: number;
  /** Form des Abklingens: 1 = linear, größer = schneller am Anfang (wie Glocken). */
  readonly decayCurve?: number;
  /** Lautstärke der Stimme (Standard 1). */
  readonly volume?: number;
  /** Tiefpass (einpolig) in Hz. */
  readonly lowpass?: number;
  /** Hochpass (einpolig) in Hz. */
  readonly highpass?: number;
  /** Einsatz der Stimme in Sekunden nach Beginn des Klangs. */
  readonly delay?: number;
}

export interface SoundDef {
  readonly voices: readonly Voice[];
  /** Gesamtpegel (Standard 1). */
  readonly gain?: number;
  /** Startwert für das Rauschen, damit ein Klang immer gleich klingt. */
  readonly seed?: number;
}

export interface RenderOptions {
  /** Feste Länge in Samples (z. B. für Musik-Loops). Standard: bis die letzte Stimme verklungen ist. */
  readonly length?: number;
  /** Was über `length` hinausragt, wird am Anfang eingemischt (nahtloser Loop). */
  readonly wrap?: boolean;
}

/** Kleiner, deterministischer Zufallsgenerator (mulberry32). Liefert Werte in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dauer einer Stimme samt Einsatzverzögerung in Sekunden. */
export function voiceDuration(v: Voice): number {
  return (v.delay ?? 0) + v.attack + v.sustain + v.decay;
}

/** Dauer eines Klangs in Sekunden (bis die letzte Stimme verklungen ist). */
export function soundDuration(def: SoundDef): number {
  return def.voices.reduce((max, v) => Math.max(max, voiceDuration(v)), 0);
}

/** Hüllkurve einer Stimme zum Zeitpunkt t (Sekunden ab Einsatz der Stimme), zwischen 0 und 1 + punch. */
export function envelopeAt(v: Voice, t: number): number {
  if (t < 0) return 0;
  if (t < v.attack) return t / v.attack;
  const s = t - v.attack;
  if (s < v.sustain) return 1 + (v.punch ?? 0) * (1 - s / v.sustain);
  const d = s - v.sustain;
  if (d >= v.decay) return 0;
  return (1 - d / v.decay) ** (v.decayCurve ?? 1);
}

/** Momentane Frequenz einer Stimme zum Zeitpunkt t (Sekunden ab Einsatz der Stimme). */
export function frequencyAt(v: Voice, t: number): number {
  let f = v.freq * 2 ** ((v.slide ?? 0) * t);
  if (v.arp && v.arp.length > 0) {
    const step = Math.floor(t * (v.arpSpeed ?? 10)) % v.arp.length;
    f *= v.arp[step] ?? 1;
  }
  if (v.vibratoDepth) {
    f *= 1 + v.vibratoDepth * Math.sin(2 * Math.PI * (v.vibratoSpeed ?? 6) * t);
  }
  return Math.max(f, v.minFreq ?? 1);
}

function waveSample(wave: Exclude<Wave, 'noise'>, phase: number, duty: number): number {
  switch (wave) {
    case 'sine':
      return Math.sin(2 * Math.PI * phase);
    case 'square':
      return phase < duty ? 1 : -1;
    case 'saw':
      return 2 * phase - 1;
    case 'triangle':
      return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
  }
}

/** Koeffizient eines einpoligen Filters für die Grenzfrequenz `hz`. */
function onePole(hz: number, sampleRate: number): number {
  return 1 - Math.exp((-2 * Math.PI * hz) / sampleRate);
}

/** Rechnet eine Stimme und mischt sie ab Sample `offset` in `out` (bei `wrap` reihum). */
export function renderVoice(
  v: Voice,
  sampleRate: number,
  out: Float32Array,
  random: () => number,
  wrap = false,
): void {
  const offset = Math.round((v.delay ?? 0) * sampleRate);
  const count = Math.ceil((v.attack + v.sustain + v.decay) * sampleRate);
  const volume = v.volume ?? 1;
  const duty = v.duty ?? 0.5;
  const lpA = v.lowpass ? onePole(v.lowpass, sampleRate) : 1;
  const hpA = v.highpass ? onePole(v.highpass, sampleRate) : 0;

  let phase = 0;
  let noise = random() * 2 - 1;
  let lp = 0;
  let hpLow = 0;
  // Ohne Modulation bleibt die Frequenz konstant: spart die Rechnung pro Sample.
  const modulated = Boolean(v.slide || v.vibratoDepth || (v.arp && v.arp.length > 0));
  const step = frequencyAt(v, 0) / sampleRate;

  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    phase += modulated ? frequencyAt(v, t) / sampleRate : step;
    let x: number;
    if (v.wave === 'noise') {
      if (phase >= 1) {
        phase -= Math.floor(phase);
        noise = random() * 2 - 1;
      }
      x = noise;
    } else {
      phase -= Math.floor(phase);
      x = waveSample(v.wave, phase, duty);
    }
    lp += lpA * (x - lp);
    x = lp;
    if (hpA > 0) {
      hpLow += hpA * (x - hpLow);
      x -= hpLow;
    }

    let index = offset + i;
    if (index >= out.length) {
      if (!wrap || out.length === 0) break;
      index %= out.length;
    }
    out[index] = (out[index] ?? 0) + x * envelopeAt(v, t) * volume;
  }
}

/** Rechnet einen ganzen Klang in Samples (Mono, Werte zwischen -1 und 1). */
export function renderSound(
  def: SoundDef,
  sampleRate: number,
  options: RenderOptions = {},
): Float32Array {
  const out = allocate(def, sampleRate, options);
  const random = mulberry32(def.seed ?? 1);
  for (const v of def.voices) renderVoice(v, sampleRate, out, random, options.wrap === true);
  return finish(out, def.gain ?? 1);
}

/** Pausenfunktion für das schrittweise Rechnen: gibt den Hauptthread kurz frei. */
export type YieldFn = () => Promise<void>;

export const yieldToMain: YieldFn = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Wie renderSound, aber in Häppchen: Nach `budgetMs` Rechenzeit wird `pause` abgewartet,
 * damit lange Klänge (Musik-Loop) das Spiel nicht ruckeln lassen. Ergebnis identisch zu renderSound.
 */
export async function renderSoundInSteps(
  def: SoundDef,
  sampleRate: number,
  options: RenderOptions = {},
  pause: YieldFn = yieldToMain,
  budgetMs = 8,
  clock: () => number = () => performance.now(),
): Promise<Float32Array> {
  const out = allocate(def, sampleRate, options);
  const random = mulberry32(def.seed ?? 1);
  let started = clock();
  for (const v of def.voices) {
    renderVoice(v, sampleRate, out, random, options.wrap === true);
    if (clock() - started >= budgetMs) {
      await pause();
      started = clock();
    }
  }
  return finish(out, def.gain ?? 1);
}

function allocate(def: SoundDef, sampleRate: number, options: RenderOptions): Float32Array {
  const length = options.length ?? Math.ceil(soundDuration(def) * sampleRate);
  return new Float32Array(Math.max(length, 1));
}

/** Gesamtpegel und weiche Begrenzung statt hartem Clipping, falls sich Stimmen aufaddieren. */
function finish(out: Float32Array, gain: number): Float32Array {
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh((out[i] ?? 0) * gain);
  return out;
}

/** Frequenz einer MIDI-Note (69 = Kammerton a¹ mit 440 Hz). */
export function midiToFreq(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}
