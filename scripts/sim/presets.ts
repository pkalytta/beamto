/**
 * Benannte Vorschlagspakete aus docs/BALANCING.md, damit sich die Tabellen dort nachrechnen lassen:
 * `npm run sim -- --preset vorschlag`. Sie ändern nur den laufenden Prozess, nie src/.
 */
import { CHANNELS } from '../../src/content/channels';
import type { WhatIfRules } from './bot';

export interface Preset {
  readonly description: string;
  /** Konstanten im Format von `--set`. */
  readonly overrides: readonly string[];
  readonly rules: WhatIfRules;
}

/** Faktor auf alle Kanalraten im Vorschlag: Amortisation in etwa einem Haushaltsjahr statt in 25–100 s. */
const RATE_FACTOR = 0.1;

export const PRESETS: Readonly<Record<string, Preset>> = {
  bugfix: {
    description:
      'Nur der Rundungsfehler beim Jahresabschluss ist behoben (Rest < 1 € gilt als 100 %).',
    overrides: [],
    rules: { fixQuotaRounding: true },
  },
  vorschlag: {
    description:
      'Vorschlag aus docs/BALANCING.md: Vergabevermerk, Aktenaussonderung, Raten ×0,1 und angepasste Konstanten.',
    overrides: [
      ...CHANNELS.map(
        (c) => `CHANNEL.${c.id}.ratePerUnit=${Math.round(c.ratePerUnit * RATE_FACTOR * 100) / 100}`,
      ),
      'CHANNEL.sachbearbeitung.filesPerUnit=0.05',
      'BALANCE.startBudget=35000',
      'BALANCE.budgetGrowth=2',
      'BALANCE.clickValue=5',
      'SPECIAL_FUNDS.budgetShare=0.1',
      'SCANDAL.gainPerSecond=0.006',
    ],
    rules: { fixQuotaRounding: true, eurosPerFile: 250, filesCarryCap: 20 },
  },
};
