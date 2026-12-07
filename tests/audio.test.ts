import { existsSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioController } from '../src/audio/AudioController';
import {
  crackleChance,
  diffCues,
  takeSnapshot,
  varyRate,
  type CueSnapshot,
} from '../src/audio/cues';
import {
  DEFAULT_MUSIC_TRACK_ID,
  DUCK_LEVEL,
  elevatorLoopNotes,
  isMusicTrackId,
  LOOP_BARS,
  LOOP_SAMPLE_RATE,
  LOOP_SECONDS,
  MUSIC_TRACK_IDS,
  MUSIC_TRACKS,
  musicTrack,
  MusicPlayer,
  noteVoices,
  renderElevatorLoop,
  trackUrl,
} from '../src/audio/music';
import {
  AUDIO_SETTINGS_KEY,
  DEFAULT_AUDIO_SETTINGS,
  loadAudioSettings,
  parseAudioSettings,
  saveAudioSettings,
  volumeToGain,
} from '../src/audio/settings';
import { MAX_VOICES, SfxPlayer, SOUND_IDS, SOUNDS, Throttle, THROTTLE_MS } from '../src/audio/sfx';
import {
  envelopeAt,
  frequencyAt,
  midiToFreq,
  mulberry32,
  renderSound,
  renderSoundInSteps,
  soundDuration,
  type Voice,
} from '../src/audio/synth';
import { GameController } from '../src/game';
import { quietState } from './helpers';

// --- Attrappe für Web Audio ---------------------------------------------------

class FakeParam {
  value = 0;
  setTargetAtTime(v: number): this {
    this.value = v;
    return this;
  }
  setValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number): this {
    this.value = v;
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

class FakeNode {
  readonly connections: FakeNode[] = [];
  connect(node: FakeNode): FakeNode {
    this.connections.push(node);
    return node;
  }
  disconnect(): void {}
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam();
}

class FakeBuffer {
  readonly data: Float32Array;
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.data = new Float32Array(length);
  }
  getChannelData(): Float32Array {
    return this.data;
  }
}

class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  loop = false;
  readonly playbackRate = new FakeParam();
  onended: (() => void) | null = null;
  started = false;
  start(): void {
    this.started = true;
  }
  stop(): void {}
  end(): void {
    this.onended?.();
  }
}

class FakeContext {
  currentTime = 0;
  state: AudioContextState = 'running';
  readonly destination = new FakeNode();
  readonly sources: FakeSource[] = [];
  readonly buffers: FakeBuffer[] = [];
  readonly gains: FakeGain[] = [];
  createGain(): FakeGain {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  createBufferSource(): FakeSource {
    const s = new FakeSource();
    this.sources.push(s);
    return s;
  }
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    const b = new FakeBuffer(channels, length, sampleRate);
    this.buffers.push(b);
    return b;
  }
  createMediaElementSource(): FakeNode {
    return new FakeNode();
  }
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

const asContext = (c: FakeContext) => c as unknown as AudioContext;

class MemoryStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

function peak(samples: Float32Array): number {
  let max = 0;
  for (const x of samples) max = Math.max(max, Math.abs(x));
  return max;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// --- Synth ----------------------------------------------------------------------

describe('Synth', () => {
  const tone: Voice = { wave: 'square', freq: 440, attack: 0.1, sustain: 0.2, decay: 0.1 };

  it('Hüllkurve steigt an, hält und klingt auf 0 ab', () => {
    expect(envelopeAt(tone, -0.1)).toBe(0);
    expect(envelopeAt(tone, 0.05)).toBeCloseTo(0.5);
    expect(envelopeAt(tone, 0.2)).toBe(1);
    expect(envelopeAt(tone, 0.35)).toBeCloseTo(0.5);
    expect(envelopeAt(tone, 0.4)).toBe(0);
    expect(envelopeAt({ ...tone, punch: 0.5 }, 0.1)).toBeCloseTo(1.5);
    expect(envelopeAt({ ...tone, decayCurve: 2 }, 0.35)).toBeCloseTo(0.25);
  });

  it('Frequenz folgt Slide, Untergrenze und Arpeggio', () => {
    expect(frequencyAt({ ...tone, slide: -1 }, 1)).toBeCloseTo(220);
    expect(frequencyAt({ ...tone, slide: -10, minFreq: 100 }, 1)).toBe(100);
    const arp: Voice = { ...tone, arp: [1, 2], arpSpeed: 10 };
    expect(frequencyAt(arp, 0.05)).toBe(440);
    expect(frequencyAt(arp, 0.15)).toBe(880);
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });

  it('rechnet deterministisch mit passender Länge und begrenztem Pegel', () => {
    const def = { voices: [tone, { ...tone, wave: 'noise' as const, delay: 0.1 }], seed: 5 };
    expect(soundDuration(def)).toBeCloseTo(0.5);
    const a = renderSound(def, 8000);
    const b = renderSound(def, 8000);
    expect(a.length).toBe(4000);
    expect(a).toEqual(b);
    expect(peak(a)).toBeGreaterThan(0.3);
    expect(peak(a)).toBeLessThanOrEqual(1);
    expect(Math.abs(a[a.length - 1] ?? 1)).toBeLessThan(0.01);
  });

  it('rechnet in Häppchen dasselbe wie am Stück', async () => {
    const def = { voices: [tone, { ...tone, wave: 'noise' as const, delay: 0.1 }], seed: 5 };
    let t = 0;
    let pauses = 0;
    const stepwise = await renderSoundInSteps(
      def,
      8000,
      {},
      () => {
        pauses++;
        return Promise.resolve();
      },
      1,
      () => t++,
    );
    expect(stepwise).toEqual(renderSound(def, 8000));
    expect(pauses).toBe(2);
  });

  it('mischt bei wrap den Überhang an den Anfang', () => {
    const late: Voice = { ...tone, wave: 'sine', delay: 0.9 };
    const cut = renderSound({ voices: [late] }, 1000, { length: 1000 });
    const wrapped = renderSound({ voices: [late] }, 1000, { length: 1000, wrap: true });
    expect(peak(cut.subarray(0, 200))).toBe(0);
    expect(peak(wrapped.subarray(0, 200))).toBeGreaterThan(0.1);
  });

  it('Zufallsgenerator bleibt in [0, 1) und ist reproduzierbar', () => {
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const x = r1();
      expect(x).toBe(r2());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

// --- Effekte ---------------------------------------------------------------------

describe('Soundeffekte', () => {
  it.each(SOUND_IDS)('„%s“ ist hörbar, kurz und übersteuert nicht', (id) => {
    const samples = renderSound(SOUNDS[id], 22050);
    expect(soundDuration(SOUNDS[id])).toBeLessThan(3);
    expect(peak(samples)).toBeGreaterThan(0.05);
    expect(peak(samples)).toBeLessThanOrEqual(1);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(THROTTLE_MS[id]).toBeGreaterThan(0);
  });

  it('Drossel lässt gleiche Effekte erst nach dem Mindestabstand wieder zu', () => {
    const t = new Throttle<'a' | 'b'>({ a: 100 });
    expect(t.allow('a', 0)).toBe(true);
    expect(t.allow('a', 50)).toBe(false);
    expect(t.allow('b', 50)).toBe(true);
    expect(t.allow('b', 50)).toBe(true);
    expect(t.allow('a', 100)).toBe(true);
    expect(t.allow('a', 150)).toBe(false);
    t.reset();
    expect(t.allow('a', 150)).toBe(true);
  });

  it('Player rechnet jeden Effekt nur einmal, drosselt und begrenzt gleichzeitige Stimmen', () => {
    const ctx = new FakeContext();
    let now = 0;
    const player = new SfxPlayer(asContext(ctx), new FakeNode() as unknown as AudioNode, () => now);
    expect(player.play('stamp')).toBe(true);
    expect(player.play('stamp')).toBe(false);
    now += THROTTLE_MS.stamp;
    expect(player.play('stamp', { rate: 1.1 })).toBe(true);
    expect(ctx.buffers).toHaveLength(1);
    expect(ctx.sources[1]?.playbackRate.value).toBe(1.1);

    ctx.sources.forEach((s) => s.end());
    for (let i = 0; i < MAX_VOICES; i++) {
      now += 1000;
      expect(player.play('burn')).toBe(true);
    }
    now += 1000;
    expect(player.play('burn')).toBe(false);
    ctx.sources.at(-1)?.end();
    expect(player.play('burn')).toBe(true);
  });

  it('rechnet alle Effekte vorab', async () => {
    const ctx = new FakeContext();
    const player = new SfxPlayer(asContext(ctx), new FakeNode() as unknown as AudioNode, () => 0);
    player.buffer('gong');
    await player.prewarm(() => Promise.resolve());
    expect(ctx.buffers).toHaveLength(SOUND_IDS.length);
    player.play('gong');
    expect(ctx.buffers).toHaveLength(SOUND_IDS.length);
  });
});

// --- Einstellungen ---------------------------------------------------------------

describe('Audio-Einstellungen', () => {
  it('sind standardmäßig leise und nicht stumm', () => {
    expect(DEFAULT_AUDIO_SETTINGS.musicVolume).toBeLessThanOrEqual(0.5);
    expect(DEFAULT_AUDIO_SETTINGS.sfxVolume).toBeLessThanOrEqual(0.5);
    expect(loadAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('werden unter eigenem Schlüssel gespeichert und wieder gelesen', () => {
    const storage = new MemoryStorage();
    const s = {
      musicVolume: 0.1,
      sfxVolume: 0.9,
      muted: true,
      musicTrack: 'covert-affair' as const,
    };
    expect(saveAudioSettings(storage, s)).toBe(true);
    expect(storage.items.has(AUDIO_SETTINGS_KEY)).toBe(true);
    expect(AUDIO_SETTINGS_KEY).not.toBe('amt-fuer-mittelabfluss/save');
    expect(loadAudioSettings(storage)).toEqual(s);
    expect(saveAudioSettings(null, s)).toBe(false);
  });

  it('verwirft Kaputtes und begrenzt Werte', () => {
    expect(parseAudioSettings('{kaputt')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('42')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('{"musicVolume":7,"sfxVolume":-1,"muted":"ja"}')).toEqual({
      musicVolume: 1,
      sfxVolume: 0,
      muted: false,
      musicTrack: DEFAULT_MUSIC_TRACK_ID,
    });
    const throwing = {
      getItem: () => {
        throw new Error('gesperrt');
      },
      setItem: () => {
        throw new Error('voll');
      },
    };
    expect(loadAudioSettings(throwing)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(saveAudioSettings(throwing, DEFAULT_AUDIO_SETTINGS)).toBe(false);
  });

  it('Musikauswahl: bekannte Stücke bleiben, Unbekanntes wird zum Standard', () => {
    expect(DEFAULT_AUDIO_SETTINGS.musicTrack).toBe('elevator');
    expect(parseAudioSettings('{"musicTrack":"airport-lounge"}').musicTrack).toBe('airport-lounge');
    expect(parseAudioSettings('{"musicTrack":"covert-affair"}').musicTrack).toBe('covert-affair');
    for (const raw of [
      '{"musicTrack":"techno"}',
      '{"musicTrack":3}',
      '{"musicTrack":null}',
      '{}',
    ]) {
      expect(parseAudioSettings(raw).musicTrack).toBe('elevator');
    }
    // Ältere Einstellungen ohne Musikauswahl behalten ihre Werte.
    expect(parseAudioSettings('{"musicVolume":0.2,"sfxVolume":0.4,"muted":true}')).toEqual({
      musicVolume: 0.2,
      sfxVolume: 0.4,
      muted: true,
      musicTrack: 'elevator',
    });
  });

  it('Regler wirken quadratisch auf die Verstärkung', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(0.5)).toBe(0.25);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(3)).toBe(1);
  });
});

// --- Ereignisse aus dem Spielzustand --------------------------------------------

describe('Ereignis-Erkennung', () => {
  const base = (): CueSnapshot => takeSnapshot(quietState());

  it('erkennt Prüfung, Unfall, U-Ausschuss und Jahresabschluss', () => {
    const prev = base();
    expect(diffCues(prev, prev)).toEqual([]);
    expect(diffCues(prev, { ...prev, auditDeadline: 60 })).toEqual(['fax']);
    expect(diffCues(prev, { ...prev, accidentUntil: 60 })).toEqual(['error']);
    expect(diffCues(prev, { ...prev, inquiry: true })).toEqual(['gong']);
    expect(diffCues(prev, { ...prev, yearEnd: true })).toEqual(['fanfare']);
    expect(diffCues({ ...prev, yearEnd: true }, { ...prev, year: prev.year + 1 })).toEqual([
      'stamp',
    ]);
  });

  it('unterscheidet Antworten von abgelaufenen Fristen', () => {
    const open = { ...base(), playTime: 10, auditDeadline: 60, accidentUntil: 40 };
    expect(diffCues(open, { ...open, auditDeadline: null })).toEqual(['stamp']);
    expect(diffCues(open, { ...open, playTime: 60, auditDeadline: null })).toEqual([]);
    expect(diffCues(open, { ...open, accidentUntil: null })).toEqual(['stamp']);
    expect(diffCues(open, { ...open, playTime: 41, accidentUntil: null })).toEqual([]);
  });

  it('Fördermittel und Sondermittel klingeln, Kasse leer wummst', () => {
    const prev = { ...base(), playTime: 10, grantExpiresAt: 20 };
    expect(diffCues(prev, { ...prev, grantExpiresAt: null })).toEqual(['register']);
    expect(diffCues(prev, { ...prev, playTime: 20, grantExpiresAt: null })).toEqual([]);
    expect(diffCues(prev, { ...prev, specialFunds: 1 })).toEqual(['register']);
    expect(diffCues(prev, { ...prev, cashEmpty: true })).toEqual(['empty']);
    expect(diffCues(prev, { ...prev, offlineReport: true })).toEqual(['paper']);
  });

  it('stempelt Käufe, Genehmigungen und Gegenmaßnahmen nur einmal', () => {
    const prev = base();
    expect(diffCues(prev, { ...prev, owned: 1, approved: 1, countermeasures: 1 })).toEqual([
      'stamp',
    ]);
    expect(diffCues({ ...prev, owned: 3 }, prev)).toEqual([]);
  });

  it('bleibt bei fremdem Spielstand still', () => {
    const prev = { ...base(), playTime: 100 };
    expect(diffCues(prev, { ...prev, playTime: 0, auditDeadline: 5 })).toEqual([]);
    expect(diffCues(prev, { ...prev, year: prev.year + 3, inquiry: true })).toEqual([]);
  });

  it('liest Kennzahlen aus dem Zustand', () => {
    const s = quietState();
    s.owned.papierkorb = 2;
    s.owned.kanonenofen = 1;
    s.approved.papierkorb = true;
    s.audit = { target: 'papierkorb', deadline: 99 };
    s.cash = 0;
    const snap = takeSnapshot(s, true);
    expect(snap).toMatchObject({
      owned: 3,
      stoves: 3,
      approved: 1,
      auditDeadline: 99,
      cashEmpty: true,
      offlineReport: true,
    });
  });

  it('Knistern wird mit mehr Öfen häufiger, bleibt aber selten', () => {
    expect(crackleChance(0)).toBe(0);
    expect(crackleChance(5)).toBeGreaterThan(crackleChance(1));
    expect(crackleChance(1000)).toBeLessThanOrEqual(0.05);
    expect(varyRate(() => 0)).toBeCloseTo(0.92);
    expect(varyRate(() => 0.5)).toBeCloseTo(1);
  });
});

// --- Musik ---------------------------------------------------------------------

describe('Musik', () => {
  it('bietet drei Stücke mit stabilen Kennungen, Standard ist der Fahrstuhl', () => {
    expect(MUSIC_TRACKS.map((t) => t.id)).toEqual(['elevator', 'airport-lounge', 'covert-affair']);
    expect(MUSIC_TRACK_IDS).toEqual(MUSIC_TRACKS.map((t) => t.id));
    expect(MUSIC_TRACKS.map((t) => t.title)).toEqual([
      'Local Forecast - Elevator',
      'Airport Lounge',
      'Covert Affair',
    ]);
    expect(DEFAULT_MUSIC_TRACK_ID).toBe('elevator');
    expect(musicTrack('covert-affair').title).toBe('Covert Affair');
    expect(musicTrack('gibt-es-nicht').id).toBe('elevator');
    expect(musicTrack(undefined).id).toBe('elevator');
    expect(isMusicTrackId('airport-lounge')).toBe(true);
    expect(isMusicTrackId('Airport Lounge')).toBe(false);
    expect(isMusicTrackId(1)).toBe(false);
  });

  it.each(MUSIC_TRACKS)('„$title“ nennt Autor, Quelle und Lizenz (CC BY 4.0)', (track) => {
    expect(track.author).toBe('Kevin MacLeod');
    expect(track.title.length).toBeGreaterThan(0);
    expect(track.description.length).toBeGreaterThan(0);
    expect(track.duration).toMatch(/^\d+:\d{2}$/);
    expect(track.sourceUrl).toMatch(/^https:\/\/incompetech\.com\//);
    expect(track.license).toBe('CC BY 4.0');
    expect(track.licenseUrl).toBe('https://creativecommons.org/licenses/by/4.0/');
  });

  it.each(MUSIC_TRACKS)('Datei zu „$title“ liegt unter public/audio', (track) => {
    const name = track.id === 'elevator' ? 'local-forecast-elevator' : track.id;
    expect(track.file).toBe(`audio/${name}.mp3`);
    const path = `public/${track.file ?? ''}`;
    expect(existsSync(path)).toBe(true);
    // Mono mit 64 kbit/s: wenige MB, kein Original in voller Größe.
    expect(statSync(path).size).toBeGreaterThan(500_000);
    expect(statSync(path).size).toBeLessThan(3_000_000);
  });

  it('baut die URL der Musikdatei aus dem Basis-Pfad', () => {
    const lounge = musicTrack('airport-lounge');
    expect(trackUrl(lounge, './')).toBe('./audio/airport-lounge.mp3');
    expect(trackUrl(lounge, '/amt')).toBe('/amt/audio/airport-lounge.mp3');
    expect(trackUrl(musicTrack('covert-affair'), '/amt/')).toBe('/amt/audio/covert-affair.mp3');
    expect(trackUrl(musicTrack('elevator'), '/')).toBe('/audio/local-forecast-elevator.mp3');
    expect(trackUrl({ ...lounge, file: null })).toBeNull();
  });

  it('Ersatzmelodie liegt vollständig im Loop', () => {
    const notes = elevatorLoopNotes();
    const beats = LOOP_BARS * 4;
    expect(notes.every((n) => n.beat >= 0 && n.beat < beats)).toBe(true);
    expect(new Set(notes.map((n) => n.part))).toEqual(new Set(['bass', 'keys', 'lead', 'hat']));
    for (const n of notes) expect(noteVoices(n).length).toBeGreaterThan(0);
  });

  it('rechnet die Ersatzmelodie als nahtlosen Loop', () => {
    const samples = renderElevatorLoop(8000);
    expect(samples.length).toBe(Math.round(LOOP_SECONDS * 8000));
    expect(peak(samples)).toBeGreaterThan(0.1);
    expect(peak(samples)).toBeLessThanOrEqual(1);
  });

  it('fällt auf die Ersatzmelodie zurück, wenn die Datei nicht spielt', async () => {
    const ctx = new FakeContext();
    const element = {
      loop: false,
      preload: '',
      addEventListener: vi.fn(),
      play: vi.fn(() => Promise.reject(new Error('404'))),
      pause: vi.fn(),
      removeAttribute: vi.fn(),
    };
    let pauses = 0;
    const player = new MusicPlayer(asContext(ctx), new FakeNode() as unknown as AudioNode, {
      url: './audio/fehlt.mp3',
      createElement: () => element as unknown as HTMLAudioElement,
      pause: () => {
        pauses++;
        return Promise.resolve();
      },
    });
    player.start();
    expect(element.loop).toBe(true);
    expect(player.mode.value).toBe('idle');
    await vi.waitFor(() => expect(player.mode.value).toBe('procedural'));
    expect(element.pause).toHaveBeenCalled();
    expect(pauses).toBeGreaterThan(0);
    const loop = ctx.sources.at(-1);
    expect(loop?.loop).toBe(true);
    expect(loop?.started).toBe(true);
    expect(loop?.buffer?.sampleRate).toBe(LOOP_SAMPLE_RATE);
  });

  it('spielt die Datei, wenn sie lädt, und senkt bei Modals ab', async () => {
    const ctx = new FakeContext();
    const element = {
      loop: false,
      preload: '',
      addEventListener: vi.fn(),
      play: vi.fn(() => Promise.resolve()),
      pause: vi.fn(),
      removeAttribute: vi.fn(),
    };
    const player = new MusicPlayer(asContext(ctx), new FakeNode() as unknown as AudioNode, {
      url: './audio/da.mp3',
      createElement: () => element as unknown as HTMLAudioElement,
    });
    player.start();
    player.start();
    await Promise.resolve();
    expect(element.play).toHaveBeenCalledTimes(1);
    expect(player.mode.value).toBe('file');
    const [duck, fade] = ctx.gains;
    expect(fade?.gain.value).toBe(1);
    player.setDucked(true);
    expect(duck?.gain.value).toBe(DUCK_LEVEL);
    player.setDucked(false);
    expect(duck?.gain.value).toBe(1);
  });
});

// --- Steuerung -------------------------------------------------------------------

describe('AudioController', () => {
  function setup(settings?: string) {
    const storage = new MemoryStorage();
    if (settings) storage.setItem(AUDIO_SETTINGS_KEY, settings);
    const ctx = new FakeContext();
    let created = 0;
    const audio = new AudioController({
      storage,
      createContext: () => {
        created++;
        return asContext(ctx);
      },
      musicUrl: () => null,
      // Vorausrechnen bleibt in diesen Tests liegen.
      pause: () => new Promise<void>(() => undefined),
      now: () => Date.now(),
      random: () => 0.99,
    });
    const game = new GameController({ storage: null, seed: () => 3 });
    game.state = quietState(3);
    const played = vi.spyOn(audio, 'play');
    return { storage, ctx, audio, game, played, created: () => created };
  }

  it('bleibt bis zur ersten Eingabe stumm und entsperrt nur einmal', () => {
    const { ctx, audio, game, created } = setup();
    audio.attach(game, null, null);
    game.clickBurn();
    expect(ctx.sources).toHaveLength(0);
    expect(audio.unlocked.value).toBe(false);
    audio.unlock();
    audio.unlock();
    expect(created()).toBe(1);
    expect(audio.unlocked.value).toBe(true);
    game.clickBurn();
    expect(ctx.sources.filter((s) => s.started).length).toBeGreaterThan(0);
  });

  it('entsperrt bei pointerdown oder keydown auf der Seite', () => {
    const { audio, game } = setup();
    const target = new EventTarget();
    const detach = audio.attach(game, target as unknown as Window, null);
    target.dispatchEvent(new Event('keydown'));
    expect(audio.unlocked.value).toBe(true);
    detach();
  });

  it('spielt Effekte zu Spielereignissen', () => {
    const { audio, game, played } = setup();
    audio.attach(game, null, null);
    audio.unlock();
    game.state.files = 1e6;
    game.buy('papierkorb');
    expect(played).toHaveBeenLastCalledWith('stamp');
    game.clickBurn();
    expect(played.mock.calls.at(-1)?.[0]).toBe('burn');
    game.state.audit = { target: 'papierkorb', deadline: 999 };
    game.version.value++;
    expect(played).toHaveBeenLastCalledWith('fax');
    game.answerAudit('postpone');
    expect(played).toHaveBeenLastCalledWith('stamp');
  });

  it('liest neue Spielstände still ein', () => {
    const { audio, game, played } = setup();
    audio.attach(game, null, null);
    audio.unlock();
    const fresh = quietState(9);
    fresh.inquiry = { until: 100, memoryGapUsed: false };
    game.state = fresh;
    game.version.value++;
    expect(played).not.toHaveBeenCalled();
  });

  it('speichert Lautstärke und Stummschaltung getrennt vom Spielstand', () => {
    const { storage, ctx, audio } = setup('{"musicVolume":0.2,"sfxVolume":0.4,"muted":false}');
    expect(audio.settings.value.musicVolume).toBe(0.2);
    audio.unlock();
    audio.setSfxVolume(0.8);
    audio.toggleMuted();
    expect(JSON.parse(storage.getItem(AUDIO_SETTINGS_KEY) ?? '{}')).toEqual({
      musicVolume: 0.2,
      sfxVolume: 0.8,
      muted: true,
      musicTrack: 'elevator',
    });
    const before = ctx.sources.length;
    expect(audio.play('stamp')).toBe(false);
    expect(ctx.sources.length).toBe(before);
    audio.setMuted(false);
    expect(audio.play('stamp')).toBe(true);
  });

  it('wechselt das Musikstück, speichert die Wahl und spielt das neue sofort', async () => {
    const storage = new MemoryStorage();
    storage.setItem(AUDIO_SETTINGS_KEY, '{"musicTrack":"airport-lounge"}');
    const elements: { url: string; pause: ReturnType<typeof vi.fn> }[] = [];
    const audio = new AudioController({
      storage,
      createContext: () => asContext(new FakeContext()),
      musicUrl: (track) => `/amt/${track.file ?? ''}`,
      createMusicElement: (url) => {
        const element = {
          url,
          loop: false,
          preload: '',
          addEventListener: vi.fn(),
          play: vi.fn(() => Promise.resolve()),
          pause: vi.fn(),
          removeAttribute: vi.fn(),
        };
        elements.push(element);
        return element as unknown as HTMLAudioElement;
      },
      pause: () => new Promise<void>(() => undefined),
    });
    expect(audio.settings.value.musicTrack).toBe('airport-lounge');

    // Vor dem Entsperren nur merken, noch nichts laden.
    audio.setMusicTrack('covert-affair');
    expect(elements).toHaveLength(0);
    audio.unlock();
    expect(elements.map((e) => e.url)).toEqual(['/amt/audio/covert-affair.mp3']);
    await vi.waitFor(() => expect(audio.musicMode.value).toBe('file'));

    audio.setMusicTrack('elevator');
    expect(elements.map((e) => e.url)).toEqual([
      '/amt/audio/covert-affair.mp3',
      '/amt/audio/local-forecast-elevator.mp3',
    ]);
    expect(elements[0]?.pause).toHaveBeenCalled();
    expect(JSON.parse(storage.getItem(AUDIO_SETTINGS_KEY) ?? '{}').musicTrack).toBe('elevator');
    await vi.waitFor(() => expect(audio.musicMode.value).toBe('file'));

    // Gleiches Stück oder Unbekanntes: kein Neustart.
    audio.setMusicTrack('elevator');
    audio.setMusicTrack('techno' as never);
    expect(elements).toHaveLength(2);
    expect(audio.settings.value.musicTrack).toBe('elevator');
  });

  it('Einstellungsfenster raschelt und gibt sich beim Schließen wieder frei', () => {
    const { audio, played } = setup();
    audio.unlock();
    const close = audio.openDialog();
    expect(played).toHaveBeenCalledWith('paper');
    close();
    close();
  });
});
