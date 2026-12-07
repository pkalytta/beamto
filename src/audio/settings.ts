/*
 * Audio-Einstellungen: getrennt vom Spielstand in einem eigenen localStorage-Eintrag,
 * damit Export, Import und „Behörde auflösen“ die Lautstärke nicht anfassen.
 */

import { DEFAULT_MUSIC_TRACK_ID, isMusicTrackId, type MusicTrackId } from './music';

export const AUDIO_SETTINGS_KEY = 'amt-fuer-mittelabfluss/audio';

export interface AudioSettings {
  /** Lautstärke der Musik (0 bis 1). */
  readonly musicVolume: number;
  /** Lautstärke der Effekte (0 bis 1). */
  readonly sfxVolume: number;
  readonly muted: boolean;
  /** Gewählte Warteschleifenmusik. */
  readonly musicTrack: MusicTrackId;
}

/** Standard: leise (GDD 12.1). */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  musicVolume: 0.3,
  sfxVolume: 0.5,
  muted: false,
  musicTrack: DEFAULT_MUSIC_TRACK_ID,
};

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function clamp01(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(value, 0), 1)
    : fallback;
}

/** Prüft gelesene Werte und füllt Fehlendes mit den Standardwerten auf. */
export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return DEFAULT_AUDIO_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_AUDIO_SETTINGS;
  const d = data as Record<string, unknown>;
  return {
    musicVolume: clamp01(d.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
    sfxVolume: clamp01(d.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
    muted: typeof d.muted === 'boolean' ? d.muted : DEFAULT_AUDIO_SETTINGS.muted,
    musicTrack: isMusicTrackId(d.musicTrack) ? d.musicTrack : DEFAULT_AUDIO_SETTINGS.musicTrack,
  };
}

export function loadAudioSettings(storage: SettingsStorage | null): AudioSettings {
  try {
    return parseAudioSettings(storage?.getItem(AUDIO_SETTINGS_KEY) ?? null);
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

/** Speichert die Einstellungen. Liefert false, wenn kein Speicher verfügbar oder er voll ist. */
export function saveAudioSettings(
  storage: SettingsStorage | null,
  settings: AudioSettings,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** Regler (0 bis 1) auf Verstärkung: quadratisch, weil das Ohr Lautstärke logarithmisch hört. */
export function volumeToGain(volume: number): number {
  const v = clamp01(volume, 0);
  return v * v;
}
