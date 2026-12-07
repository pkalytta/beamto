/**
 * Benannte Vorschlagspakete aus docs/BALANCING.md, damit sich die Tabellen dort nachrechnen lassen:
 * `npm run sim -- --preset alt`. Sie ändern nur den laufenden Prozess, nie src/.
 */
import { CHANNELS } from '../../src/content/channels';
import type { WhatIfRules } from './bot';

export interface Preset {
  readonly description: string;
  /** Konstanten im Format von `--set`. */
  readonly overrides: readonly string[];
  readonly rules: WhatIfRules;
}

/** Faktor, um den die Kanalraten in der ersten Balancing-Runde gesenkt wurden. */
const RATE_FACTOR = 0.1;

export const PRESETS: Readonly<Record<string, Preset>> = {
  /**
   * Stand vor der ersten Balancing-Runde (zum Vergleich). Den Vergabevermerk kann man nicht abschalten,
   * daher ist der Vergleich mit „alt“ nur näherungsweise.
   */
  alt: {
    description:
      'Konstanten vor der ersten Balancing-Runde (ohne Vergabevermerk nur näherungsweise).',
    overrides: [
      ...CHANNELS.map(
        (c) =>
          `CHANNEL.${c.id}.ratePerUnit=${Math.round((c.ratePerUnit / RATE_FACTOR) * 100) / 100}`,
      ),
      'CHANNEL.sachbearbeitung.filesPerUnit=0.2',
      'BALANCE.startBudget=25000',
      'BALANCE.budgetGrowth=1.25',
      'BALANCE.clickValue=10',
      'SPECIAL_FUNDS.budgetShare=0.2',
      'SCANDAL.gainPerSecond=0.004',
    ],
    rules: {},
  },
  /** Ohne Wahlen und Haushaltsereignisse (GDD 2.3): Vergleich mit dem Stand davor. */
  'ohne-politik': {
    description: 'Keine Wahlen, keine Haushaltsrundschreiben, keine Haushaltssperre.',
    overrides: [
      'ELECTION.firstElectionYearIndex=100000',
      'YEAR_MODIFIERS.provisional.chance=0',
      'YEAR_MODIFIERS.supplementary.chance=0',
      'YEAR_MODIFIERS.debtBrake.chance=0',
      'YEAR_MODIFIERS.jubilee.every=100000',
      'BUDGET_FREEZE.chancePerSecond=0',
    ],
    rules: {},
  },
};
