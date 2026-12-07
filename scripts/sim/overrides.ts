/**
 * „Was wäre, wenn“: überschreibt Balancing-Konstanten nur im laufenden Prozess der Simulation.
 * src/ bleibt unverändert. Beispiel: `SCANDAL.gainPerSecond=0.006`, `CHANNEL.papierkorb.basePrice=80` oder
 * `RANKS.2.startBudget=60000000` (Rang 3, Index ab 0) oder `POST.sb-a6.files=0.1` (Planstelle).
 */
import * as balance from '../../src/content/balance';
import { CHANNEL_BY_ID, type ChannelId } from '../../src/content/channels';
import { LOBBY } from '../../src/content/lobby';
import { BOT_LOBBY } from './bot';
import { CONSULTING } from '../../src/content/consulting';
import { BOT_CONSULTING } from './consultingBot';
import * as politics from '../../src/content/politics';
import { ORG, ORG_UNIT_TYPES } from '../../src/content/org';
import { RANKS } from '../../src/content/ranks';
import { POST_BY_ID } from '../../src/content/staffing';

type Table = Record<string, unknown>;

const TABLES: Record<string, Table> = {
  BALANCE: balance.BALANCE,
  SCANDAL: balance.SCANDAL,
  COUNTERMEASURES: balance.COUNTERMEASURES,
  AUDIT: balance.AUDIT,
  ACCIDENT: balance.ACCIDENT,
  GRANT: balance.GRANT,
  SPECIAL_FUNDS: balance.SPECIAL_FUNDS,
  LOBBY,
  BOT_LOBBY,
  CONSULTING,
  BOT_CONSULTING,
  ELECTION: politics.ELECTION,
  YEAR_MODIFIERS: politics.YEAR_MODIFIERS,
  BUDGET_FREEZE: politics.BUDGET_FREEZE,
  ORG,
  ORG_UNIT_TYPES,
  STAFFING: balance.STAFFING,
  // Planstellen nach Id, z. B. POST.sb-a6.files
  POST: POST_BY_ID as unknown as Table,
  // Ränge nach Index (0 = Rang 1), z. B. RANKS.2.startBudget
  RANKS: RANKS as unknown as Table,
};

/** Diese Werte sind schon in abgeleitete Konstanten eingeflossen und lassen sich nicht ändern. */
const FIXED = new Set(['BALANCE.monthSeconds', 'BALANCE.tickSeconds']);

/** Wendet `PFAD=ZAHL` an. Wirft bei unbekannten Pfaden, damit Tippfehler auffallen. */
export function applyOverride(spec: string): void {
  const [path = '', raw = ''] = spec.split('=');
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`Keine Zahl in „${spec}“`);
  if (FIXED.has(path)) throw new Error(`${path} kann in der Simulation nicht geändert werden`);

  const parts = path.split('.');
  let target: Table | undefined;
  let key: string | undefined;
  if (parts[0] === 'CHANNEL' && parts.length === 3) {
    target = CHANNEL_BY_ID[parts[1] as ChannelId] as unknown as Table | undefined;
    key = parts[2];
  } else if (parts.length === 2) {
    target = TABLES[parts[0] ?? ''];
    key = parts[1];
  } else if (parts.length === 3) {
    // Listen und Tabellen eine Ebene tiefer, z. B. SCANDAL.levelMultipliers.1
    target = TABLES[parts[0] ?? '']?.[parts[1] ?? ''] as Table | undefined;
    key = parts[2];
  }
  if (!target || key === undefined || typeof target[key] !== 'number') {
    throw new Error(`Unbekannte Konstante „${path}“`);
  }
  target[key] = value;
}
