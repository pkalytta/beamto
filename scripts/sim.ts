/**
 * Balancing-Simulation: `npm run sim -- [Optionen]`
 *
 *   --years N        Haushaltsjahre je Lauf (Standard 6)
 *   --seeds 1,2,3    Seeds (Standard 1,2,3); eine einzelne Zahl N bedeutet 1..N
 *   --strategy a,b   Strategien (Standard idle,greedy,active,clicker)
 *   --set PFAD=ZAHL  Konstante nur für diesen Lauf ändern (mehrfach möglich),
 *                    z. B. --set SCANDAL.gainPerSecond=0.006 --set CHANNEL.papierkorb.basePrice=80
 *   --what-if REGEL  Regel, die es im Kern noch nicht gibt (mehrfach möglich):
 *                    fixRounding · filesPerPurchase=N · maxUnits=N
 *                    filesCarryCap=N · unitRetention=ANTEIL
 *   --preset NAME    Vorschlagspaket aus scripts/sim/presets.ts (alt, ohne-politik)
 *   --start-rank N   im Rang N mit dessen Startansatz beginnen (z. B. 3 für den vollen Beratungskatalog)
 *   --summary        nur die Zusammenfassung (Median über alle Seeds)
 *   --markdown       Tabellen als Markdown (für docs/BALANCING.md)
 */
import { CHANNEL_IDS, type ChannelId } from '../src/content/channels';
import { dayOfMonth, monthIndex } from '../src/core/calendar';
import { formatMoney, formatPercent, formatRate } from '../src/core/format';
import { STRATEGIES, type StrategyName, type WhatIfRules } from './sim/bot';
import { applyOverride } from './sim/overrides';
import { PRESETS } from './sim/presets';
import { runCampaign, type YearRow } from './sim/run';

interface Options {
  years: number;
  seeds: number[];
  strategies: StrategyName[];
  overrides: string[];
  rules: WhatIfRules;
  presets: string[];
  summaryOnly: boolean;
  markdown: boolean;
  startRank: number;
}

function parseArgs(argv: readonly string[]): Options {
  const opts: Options = {
    years: 6,
    seeds: [1, 2, 3],
    strategies: [...STRATEGIES],
    overrides: [],
    rules: {},
    presets: [],
    summaryOnly: false,
    markdown: false,
    startRank: 1,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} braucht einen Wert`);
      return v;
    };
    switch (arg) {
      case '--years':
        opts.years = Number(next());
        break;
      case '--seeds': {
        const v = next();
        opts.seeds = v.includes(',')
          ? v.split(',').map(Number)
          : Array.from({ length: Number(v) }, (_, k) => k + 1);
        break;
      }
      case '--strategy':
        opts.strategies = next()
          .split(',')
          .map((s) => {
            if (!STRATEGIES.includes(s as StrategyName))
              throw new Error(`Unbekannte Strategie ${s}`);
            return s as StrategyName;
          });
        break;
      case '--set':
        opts.overrides.push(next());
        break;
      case '--what-if':
        opts.rules = { ...opts.rules, ...parseRule(next()) };
        break;
      case '--preset': {
        const name = next();
        const preset = PRESETS[name];
        if (!preset)
          throw new Error(`Unbekanntes Preset ${name} (${Object.keys(PRESETS).join(', ')})`);
        opts.overrides.push(...preset.overrides);
        opts.rules = { ...opts.rules, ...preset.rules };
        opts.presets.push(name);
        break;
      }
      case '--start-rank':
        opts.startRank = Number(next());
        break;
      case '--summary':
        opts.summaryOnly = true;
        break;
      case '--markdown':
        opts.markdown = true;
        break;
      default:
        throw new Error(`Unbekannte Option ${arg}`);
    }
  }
  if (!Number.isInteger(opts.years) || opts.years < 1) throw new Error('--years muss ≥ 1 sein');
  return opts;
}

function parseRule(spec: string): WhatIfRules {
  const [name, raw] = spec.split('=');
  const value = Number(raw);
  switch (name) {
    case 'fixRounding':
      return { fixQuotaRounding: true };
    case 'filesPerPurchase':
    case 'filesCarryCap':
    case 'unitRetention':
    case 'maxUnits':
      if (!Number.isFinite(value)) throw new Error(`${name} braucht eine Zahl`);
      return { [name]: value };
    default:
      throw new Error(`Unbekannte Regel ${spec}`);
  }
}

// --- Formatierung -------------------------------------------------------------

const SHORT: Record<ChannelId, string> = {
  papierkorb: 'P',
  kanonenofen: 'K',
  sachbearbeitung: 'S',
  dienstreise: 'D',
  fortbildung: 'F',
  gutachten: 'G',
  fachtagung: 'T',
  lizenzen: 'L',
  moderation: 'Mo',
  workshop: 'W',
  broschuere: 'B',
  imagefilm: 'I',
  messestand: 'Me',
  dienstwagen: 'Dw',
  rahmenvertrag: 'Rv',
  jahresempfang: 'Je',
  leitbild: 'Lb',
  foerderprogramm: 'Fp',
  modellregion: 'Mr',
  interimsquartier: 'Iq',
  efuhrpark: 'Ef',
  kantine: 'Ka',
  corporate: 'Cd',
  rechenzentrum: 'Rz',
  aussenstelle: 'As',
  digitaloffensive: 'Do',
};

function plain(text: string): string {
  return text.replace(/\u00a0/g, ' ');
}

const money = (v: number): string => plain(formatMoney(Math.round(v)));
const pct = (v: number): string => plain(formatPercent(v));

/** Zeitpunkt im Haushaltsjahr als Datum und Spielminute: „14.03. (2:51)“. */
function when(row: Pick<YearRow, 'year'>, seconds: number | null): string {
  if (seconds === null) return '–';
  const day = String(dayOfMonth(row.year, Math.min(seconds, 719.99))).padStart(2, '0');
  const month = String(monthIndex(Math.min(seconds, 719.99)) + 1).padStart(2, '0');
  const min = Math.floor(seconds / 60);
  const sec = String(Math.floor(seconds % 60)).padStart(2, '0');
  return `${day}.${month}. (${min}:${sec})`;
}

function ownedText(owned: Readonly<Record<ChannelId, number>>): string {
  return CHANNEL_IDS.filter((id) => owned[id] > 0)
    .map((id) => `${SHORT[id]}${owned[id]}`)
    .join(' ');
}

function table(header: string[], rows: string[][], markdown: boolean): string {
  if (markdown) {
    const line = (cells: string[]): string => `| ${cells.join(' | ')} |`;
    return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n');
  }
  const widths = header.map((h, c) => Math.max(h.length, ...rows.map((r) => (r[c] ?? '').length)));
  const line = (cells: string[]): string =>
    cells
      .map((cell, c) => (c === cells.length - 1 ? cell : cell.padStart(widths[c] ?? 0)))
      .join('  ');
  return [line(header), widths.map((w) => '─'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
}

const YEAR_HEADER = [
  'Jahr',
  'Rang',
  'Beurt.',
  'OE',
  'Ansatz',
  '+Zuweis.',
  'Quote',
  '100 % am',
  'Sperre',
  'Rest 31.12.',
  'Dez.',
  'Skandal',
  'Rügen',
  'Prüf.',
  'Unfälle',
  'U-A.',
  'Bescheide',
  'Sonderm.',
  'Klicks',
  'Rate',
  'Anträge',
  'Politik',
  'Kanäle',
  'Lobby',
  'Berater',
];

function yearCells(r: YearRow): string[] {
  return [
    String(r.year),
    String(r.rank) + (r.promoted ? ' ↑' : ''),
    ['–', 'übertr.', 'herausr.'][r.appraisal] ?? '–',
    String(r.orgUnits),
    money(r.startBudget),
    money(r.addedFunds),
    pct(r.quota),
    when(r, r.fullAt),
    `${Math.round(r.lockedSeconds)} s`,
    money(r.rest),
    pct(r.decemberShare),
    pct(r.peakScandal),
    String(r.reprimands),
    String(r.audits),
    String(r.accidents),
    String(r.inquiries),
    `${r.actions.grantsClaimed}/${r.grantsShown}`,
    String(r.actions.specialFunds),
    String(r.actions.clicks),
    plain(formatRate(r.rateAtEnd)),
    String(r.upgrades),
    r.politics,
    ownedText(r.owned),
    `${r.actions.lobbyAccepted}/${r.lobbyAffairs}`,
    `${pct(r.consultingShare)}/${r.consultingAffairs}`,
  ];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

const SUMMARY_HEADER = [
  'Strategie',
  'Jahr',
  'Rang',
  'Ansatz',
  'Quote',
  '100 % erreicht',
  '100 % am (Median)',
  'Sperre',
  'Dez.',
  'Skandal',
  'Rügen',
  'U-A.',
  'Rate',
  'Anträge',
  'Lobby',
  'Berater',
];

function summaryCells(strategy: StrategyName, rows: YearRow[]): string[] {
  const first = rows[0];
  if (!first) return [];
  const full = rows.filter((r) => r.fullAt !== null);
  const m = (f: (r: YearRow) => number): number => median(rows.map(f));
  return [
    strategy,
    String(first.year),
    m((r) => r.rank)
      .toFixed(1)
      .replace('.', ','),
    money(m((r) => r.startBudget)),
    pct(m((r) => r.quota)),
    `${full.length}/${rows.length}`,
    full.length > 0 ? when(first, median(full.map((r) => r.fullAt ?? 0))) : '–',
    `${Math.round(m((r) => r.lockedSeconds))} s`,
    pct(m((r) => r.decemberShare)),
    pct(m((r) => r.peakScandal)),
    m((r) => r.reprimands)
      .toFixed(1)
      .replace('.', ','),
    m((r) => r.inquiries)
      .toFixed(1)
      .replace('.', ','),
    plain(formatRate(m((r) => r.rateAtEnd))),
    String(m((r) => r.upgrades)),
    `${m((r) => r.actions.lobbyAccepted)}/${rows.reduce((n, r) => n + r.lobbyAffairs, 0)}`,
    `${pct(m((r) => r.consultingShare))}/${rows.reduce((n, r) => n + r.consultingAffairs, 0)}`,
  ];
}

// --- Ablauf -------------------------------------------------------------------

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  for (const o of opts.overrides) applyOverride(o);
  const out: string[] = [];
  const heading = (text: string): void => {
    out.push('', opts.markdown ? `#### ${text}` : `== ${text} ==`, '');
  };

  for (const name of opts.presets) out.push(`Preset ${name}: ${PRESETS[name]?.description ?? ''}`);
  if (opts.overrides.length > 0) out.push(`Geänderte Konstanten: ${opts.overrides.join(', ')}`);
  if (Object.keys(opts.rules).length > 0)
    out.push(`Was-wäre-wenn-Regeln: ${JSON.stringify(opts.rules)}`);

  const all = new Map<StrategyName, YearRow[]>();
  for (const strategy of opts.strategies) {
    const runs: YearRow[] = [];
    for (const seed of opts.seeds) {
      const rows = runCampaign({
        strategy,
        seed,
        years: opts.years,
        rules: opts.rules,
        startRank: opts.startRank,
      });
      runs.push(...rows);
      if (!opts.summaryOnly) {
        heading(`${strategy}, Seed ${seed}`);
        out.push(table(YEAR_HEADER, rows.map(yearCells), opts.markdown));
      }
    }
    all.set(strategy, runs);
  }

  heading(`Zusammenfassung (Median über Seeds ${opts.seeds.join(', ')})`);
  const summary: string[][] = [];
  for (const [strategy, runs] of all) {
    for (let index = 1; index <= opts.years; index++) {
      summary.push(
        summaryCells(
          strategy,
          runs.filter((r) => r.index === index),
        ),
      );
    }
  }
  out.push(table(SUMMARY_HEADER, summary, opts.markdown));
  out.push(
    '',
    'Sperre = Sekunden mit leerer Kasse · Dez. = Anteil des Abflusses im Dezember · ' +
      'U-A. = Untersuchungsausschüsse · Bescheide = geklickt/erschienen · ' +
      'Rate = Grundrate mit Upgrades, ohne Dezember, Skandal, Rausch und Unfall · ' +
      'Anträge = bis Jahresende bewilligte Upgrades · ' +
      'Lobby = angenommene Angebote (Median) / Lobbyaffären (Summe über Seeds) · ' +
      'Berater = Anteil von Honoraren und Tagessätzen am Jahresabfluss (Median) / Berateraffären (Summe über Seeds)',
    `Kanäle: ${CHANNEL_IDS.map((id) => `${SHORT[id]}=${id}`).join(', ')}`,
    'Politik: Hausleitung zu Jahresbeginn (– = kommissarisch, A+B = Große Koalition) · ' +
      'VH = vorläufige Haushaltsführung, NH = Nachtragshaushalt, SB = Schuldenbremse, ' +
      'JU = Jubiläum, HS = Haushaltssperre',
  );
  console.log(out.join('\n'));
}

main();
