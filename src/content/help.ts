/**
 * „Dienstanweisung“: Nachschlage-Hilfe zu allen Spielsystemen, Glossar der Haushaltsbegriffe und die
 * Umlaufzettel beim ersten Kontakt mit neuen Systemen (GDD 14, TODO „Hilfe und Erklärungstexte“).
 *
 * Alle Zahlen kommen aus den Balancing-Konstanten und Inhalten, nie abgeschrieben: Nach jedem Balancing stimmt
 * die Dienstanweisung von selbst. Die Abschnitte „Ihr Stand“ rechnen mit dem Spielkern auf dem aktuellen Stand.
 */
import { ORDER_BY_ID, ORDERS } from './achievements';
import {
  ACCIDENT,
  AUDIT,
  BALANCE,
  COUNTERMEASURES,
  GRANT,
  HANDWORK,
  MONTHS_PER_YEAR,
  OFFLINE,
  ORDER_BONUS,
  SCANDAL,
  SPECIAL_FUNDS,
  STAFFING,
  XMAS_PARTY,
  YEAR_SECONDS,
} from './balance';
import { POST_BY_ID } from './staffing';
import { BURN_ITEMS, GEAR, GOLDEN_NOTES, burnItem } from './handwork';
import {
  CHANNEL_BY_ID,
  CHANNELS,
  DIGITAL_OFFENSIVE_CONSULTING,
  type ChannelDef,
  type Visibility,
} from './channels';
import { LOBBY_HELP_CHAPTER, LOBBY_HINT } from './lobbyHelp';
import { AFFAIR_HELP_CHAPTER, AFFAIR_HINT } from './affairHelp';
import { CONSULTING_HELP_CHAPTER, CONSULTING_HINT } from './consultingHelp';
import { STAFFING_HELP_CHAPTER, STAFFING_HINT } from './staffingHelp';
import { NETWORK_CARE, NETWORK_NODES, nodeFromRank } from './network';
import { BAU_PROJECT_CHAPTER, IT_PROJECT_CHAPTER, PROJECT_HINT_TEXT } from './projectHelp';
import { ABTEILUNGEN, ORG, ORG_UNIT_TYPES, OWN_UNIT, RESPONSIBILITIES, STABSSTELLEN } from './org';
import { APPRAISAL_LABELS, RANKS, SEILSCHAFTEN, seilschaftDivisor } from './ranks';
import { UPGRADE_PREVIEW, UPGRADES, type UpgradeDef } from './upgrades';
import { POLITICS_CHAPTER, WAHL_HINT } from './politicsHelp';
import { appraisal, seilschaftenForPromotion } from '../core/career';
import {
  capacityRate,
  filesRate,
  orderBurnFactor,
  orderFilesFactor,
  quota,
  reprimandFactor,
  scandalLevel,
} from '../core/economy';
import {
  formatChange,
  formatFactor,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
} from '../core/format';
import { networkCareCost, networkCareMultiplier, seilschaftMultiplier } from '../core/network';
import {
  hasAbteilungen,
  hasReferate,
  heritageMultiplier,
  orgAvailable,
  orgSlots,
  staffedUnits,
} from '../core/org';
import { offlineCapSeconds, offlineEfficiency } from '../core/offline';
import {
  clickBreakdown,
  comboMaxMultiplier,
  currentGear,
  gearValue,
  headcount,
} from '../core/handwork';
import { describeCrossEffect, orderBonuses } from '../core/orderEffects';
import type { GameState } from '../core/state';

/** Sondereffekte aller Verdienstkreuze in einem Satz (für Kapitel „Orden“). */
const CROSS_TEXT = `${ORDERS.filter((o) => o.tier === 'kreuz')
  .map((o) => `„${o.name}“: ${'effect' in o ? describeCrossEffect(o.effect) : ''}`)
  .join('; ')}.`;

export type HelpChapterId =
  | 'grundlagen'
  | 'haushalt'
  | 'politik'
  | 'kanaele'
  | 'handarbeit'
  | 'vorgaenge'
  | 'dezember'
  | 'skandal'
  | 'rechnungshof'
  | 'unfaelle'
  | 'foerdermittel'
  | 'sondermittel'
  | 'antraege'
  | 'orden'
  | 'dienstschluss'
  | 'befoerderung'
  | 'netzwerk'
  | 'organigramm'
  | 'stellenplan'
  | 'itprojekte'
  | 'bauprojekte'
  | 'glossar'
  | 'unerledigt'
  | 'lobby'
  | 'beratung'
  | 'affaeren';

/** Kennzahl mit Wert, dargestellt als Formularzeile mit Punktlinie. */
export interface HelpFact {
  readonly label: string;
  readonly value: string;
}

export interface HelpSection {
  readonly title: string;
  /** Absätze. Ziffern setzt das UI in VT323 (Digits). */
  readonly text: readonly string[];
  readonly facts?: readonly HelpFact[];
  /** Satirischer Randvermerk (kursiv, Kugelschreiberblau). */
  readonly note?: string;
  /**
   * Fußnoten-Kaskade (Easter Egg, GDD 14): Jede Fußnote verweist auf die nächste und klappt beim Anklicken auf.
   * Wer bis zur letzten liest, bekommt den Orden „Sie lesen das wirklich?“.
   */
  readonly footnotes?: readonly string[];
}

export interface HelpChapter {
  readonly id: HelpChapterId;
  /** Gliederungsnummer, z. B. „2.1“. */
  readonly number: string;
  readonly title: string;
  readonly intro: string;
  readonly sections: readonly HelpSection[];
  /** Ab diesem Rang relevant (Anzeige „ab Rang …“). */
  readonly fromRank?: number;
  /** „Ihr Stand laut Fachverfahren“: Kennzahlen des aktuellen Spielstands. */
  readonly live?: (state: GameState) => readonly HelpFact[];
}

// --- Formatierung -------------------------------------------------------------

const money = formatMoney;
const pct = (share: number, decimals: 0 | 1 | 2 = 0): string => formatPercent(share, decimals);
const num = formatNumber;
const NBSP = ' ';

/** Spielzeit: „120 s (2 Monate)“, Bruchteile nur in Sekunden. */
export function gameTime(seconds: number): string {
  const months = seconds / BALANCE.monthSeconds;
  if (Number.isInteger(months) && months >= 1) {
    return `${num(seconds)}${NBSP}s (${months} ${months === 1 ? 'Monat' : 'Monate'})`;
  }
  return `${num(seconds)}${NBSP}s`;
}

/** Stunden für den Dienstschluss: „8 Std.“ */
function hours(seconds: number): string {
  return `${formatNumber(seconds / 3600)}${NBSP}Std.`;
}

/** Mittlerer Abstand eines Zufallsereignisses mit Wahrscheinlichkeit je Sekunde. */
function every(chancePerSecond: number): string {
  return gameTime(Math.round(1 / chancePerSecond));
}

const ALL_CHANNELS: readonly ChannelDef[] = CHANNELS;

const VISIBILITY: Readonly<Record<Visibility, string>> = { 1: 'niedrig', 2: 'mittel', 3: 'hoch' };

function channelFact(c: ChannelDef): HelpFact {
  const approval = c.approvalFiles ? ` · Genehmigung ${num(c.approvalFiles)} V.` : '';
  const files = c.filesPerUnit ? ` · +${formatRate(c.filesPerUnit, 'V./s')}` : '';
  const only = c.maxRank ? ` · nur bis Rang ${num(c.maxRank)}` : '';
  return {
    label: c.name,
    value: `${money(c.basePrice)} · ${formatRate(c.ratePerUnit)} · ${VISIBILITY[c.visibility]}${files}${approval}${only}`,
  };
}

function upgradeWith(kind: UpgradeDef['effects'][number]['kind']): UpgradeDef | undefined {
  return (UPGRADES as readonly UpgradeDef[]).find((u) => u.effects.some((e) => e.kind === kind));
}

function upgradeNumber(def: UpgradeDef | undefined): string {
  const index = def ? (UPGRADES as readonly UpgradeDef[]).indexOf(def) : -1;
  return `U${NBSP}${String(index + 1).padStart(2, '0')}`;
}

const DECEMBER_UPGRADE = upgradeWith('december');
const DECEMBER_BONUS = DECEMBER_UPGRADE?.effects.find((e) => e.kind === 'december');
const OFFLINE_UPGRADE = upgradeWith('offlineCap');
const OFFLINE_BONUS = OFFLINE_UPGRADE?.effects.find((e) => e.kind === 'offlineCap');

const SACHGEBIET = ORG_UNIT_TYPES.sachgebiet;
const REFERAT = ORG_UNIT_TYPES.referat;
const WORKING_GROUP = ORG_UNIT_TYPES.arbeitsgruppe;
const ABTEILUNG = ORG_UNIT_TYPES.abteilung;
const STABSSTELLE = ORG_UNIT_TYPES.stabsstelle;
const rank3 = RANKS[2]!;
const rank4 = RANKS[3]!;
/** Preise der Sachgebiete in der Reihenfolge des Anhängens. */
export const SACHGEBIET_PRICES: readonly number[] = Array.from(
  { length: SACHGEBIET.slots },
  (_, i) => Math.ceil(SACHGEBIET.basePrice * SACHGEBIET.priceGrowth ** i),
);

const PLAYABLE_RANKS = RANKS.filter((r) => r.playable);
const SCANDAL_LEVELS = ['Ruhig', 'Lokalpresse', 'Hauptstadtpresse', 'Untersuchungsausschuss'];

/** Seilschaften bei einer Beförderung mit `spent` Abfluss im Rang (ohne Leistungsprämie). */
export function seilschaftenFor(spent: number, rank = 1): number {
  return Math.floor(Math.sqrt(spent / seilschaftDivisor(rank)));
}

// --- Kapitel ------------------------------------------------------------------

const firstRank = RANKS[0]!;

/**
 * Anhang „Unerledigte Vorgänge“ (Easter Eggs, GDD 14): vage Hinweise auf versteckte Vorgänge und am Ende die
 * Fußnoten-Kaskade. Absichtlich ohne Zahlen und ohne Anleitung.
 */
const UNERLEDIGT_CHAPTER: HelpChapter = {
  id: 'unerledigt',
  number: '20',
  title: 'Unerledigte Vorgänge',
  intro:
    'Anhang zur Dienstanweisung. Die folgenden Vorgänge sind seit Jahren offen. Zuständigkeit ungeklärt, Wiedervorlage unbestimmt.',
  sections: [
    {
      title: 'Offene Wiedervorlagen',
      text: [
        'Vorgang 1: Ein Aktenzeichen, das man von hinten liest, gilt als erledigt. Wer seines kennt, sollte es einmal ausprobieren.',
        'Vorgang 2: Der Hausmeister schwört auf eine Tastenfolge aus seiner Jugend. Hoch, runter, links, rechts, und dann irgendwas mit Buchstaben.',
        'Vorgang 3: Ein Aktenschrank im Dienstzimmer ist voller, als er aussieht. Er öffnet sich erst, wenn man oft genug klopft.',
        'Vorgang 4: Gelegentlich bewirbt sich ein kleines Beratungshaus, das tatsächlich liefert. Nicht in jedem Quartal, nicht ab Rang 1.',
        'Vorgang 5: Wer heißt wie ein bekannter Schriftsteller mit Behördenerfahrung, bekommt mehr Papier.',
        'Vorgang 6: An manchen Kalendertagen arbeitet die Nachrichtenredaktion anders. Das Faxgerät ist abergläubisch.',
        'Vorgang 7: Wer lange nichts tut, wird irgendwann gefragt, ob er noch da ist. Das ist keine Kritik.',
        'Vorgang 8: Im Advent steht vor dem Amt ein Baum, der mit der Laufbahn wächst. Er hat mehr Lametta, als man denkt, man muss nur hartnäckig nachfragen.',
      ],
      note: 'Diese Liste ist unvollständig. Die Vollständigkeit wurde im Mitzeichnungsverfahren nicht festgestellt.',
    },
    {
      title: 'Schlussbestimmungen',
      text: [
        'Diese Dienstanweisung tritt am Tag nach ihrer Bekanntgabe in Kraft, sofern sie gelesen wurde. Ergänzende Hinweise ergeben sich aus den Fußnoten.',
      ],
      footnotes: [
        'Siehe hierzu die Erläuterungen in Fußnote 2.',
        'Die Erläuterungen ergeben sich aus der Gesamtschau mit Fußnote 3.',
        'Fußnote 3 gilt nur in Verbindung mit Fußnote 4, sofern Fußnote 2 nicht entgegensteht.',
        'Entfällt. Siehe aber Fußnote 5.',
        'Die Fußnoten 1 bis 4 sind in der Reihenfolge ihrer Bearbeitung zu lesen. Ausnahmen regelt Fußnote 6.',
        'Ausnahmen werden nicht zugelassen. Einzelheiten in Fußnote 7.',
        'Dieser Fußnote ist nichts hinzuzufügen. Außer Fußnote 8.',
        'Sie lesen das wirklich?',
      ],
    },
  ],
};

export const HELP_CHAPTERS: readonly HelpChapter[] = [
  {
    id: 'grundlagen',
    number: '1',
    title: 'Dienstauftrag',
    intro:
      'Sie verwalten Haushaltsmittel des Bundesamts für Mittelabfluss. Ihr einziger Auftrag: Das Geld muss bis zum 31.12. weg. Wer spart, wird bestraft. So steht es zwar nirgends, so ist es aber.',
    sections: [
      {
        title: 'Das Haushaltsjahr',
        text: [
          `Ein Monat dauert ${num(BALANCE.monthSeconds)} Sekunden, ein Haushaltsjahr also ${num(YEAR_SECONDS / 60)} Minuten. Am 31.12. hält die Uhr an und der Haushaltsabschlussbericht kommt auf den Tisch.`,
          'Alles, was Geld kostet, zählt als Mittelabfluss: Geldscheine verbrennen, Kanäle kaufen, Anträge bewilligen, Gutachten bestellen. Investieren ist also doppelt gut: Es verbrennt sofort und später weiter.',
        ],
        facts: [
          { label: 'Monate je Haushaltsjahr', value: num(MONTHS_PER_YEAR) },
          { label: 'Spielzeit je Monat', value: `${num(BALANCE.monthSeconds)} s` },
          { label: 'Erstes Haushaltsjahr', value: String(BALANCE.firstYear) },
          { label: `Startansatz Rang ${firstRank.rank}`, value: money(firstRank.startBudget) },
        ],
      },
      {
        title: 'Der Kreislauf',
        text: [
          'Kanäle kaufen → Kanäle verbrennen € pro Sekunde → Quote am 31.12. → neuer, größerer Ansatz → mehr Kanäle. Dazwischen stören Presse, Rechnungshof und gelegentlich die Effizienz.',
          'Wer genug abfließen lässt, wird befördert („weggelobt“) und fängt eine Ebene höher mit größerem Budget neu an.',
        ],
        note: 'Die Dienstanweisung ersetzt nicht die Einarbeitungs-Mappe. Sie wird ebenso selten gelesen.',
      },
    ],
  },
  {
    id: 'haushalt',
    number: '2',
    title: 'Haushaltsansatz und Quote',
    intro:
      'Die Mittelabflussquote entscheidet über Ihren nächsten Ansatz. Hundert Prozent sind Pflicht, mehr ist Kür, weniger ist Sparsamkeit, und die wird gekürzt.',
    sections: [
      {
        title: 'Die Quote',
        text: [
          'Mittelabflussquote = Mittelabfluss ÷ Haushaltsansatz. Sie steht oben in der Kopfzeile. Ein Rest unter 1 € gilt als vollständig abgeflossen, Centbeträge verzeiht selbst das Finanzministerium.',
          'Sondermittel und Nachbewilligungen erhöhen den Ansatz im laufenden Jahr. Wer sie ausgibt, kommt über 100 %.',
        ],
      },
      {
        title: 'Der neue Ansatz am 31.12.',
        text: [
          `Quote ≥ 100 %: neuer Ansatz = Mittelabfluss ${formatFactor(BALANCE.budgetGrowth)}.`,
          `Quote < 100 %: neuer Ansatz = Mittelabfluss, aber mindestens ${pct(BALANCE.budgetFloorShare)} des alten Ansatzes. Die Kürzung beträgt also höchstens ${pct(1 - BALANCE.budgetFloorShare)}.`,
          `Bedarfsanmeldung: In beiden Fällen gibt es mindestens Grundrate × Jahreslänge (${num(YEAR_SECONDS)} s) ${formatFactor(BALANCE.capacityBudgetFactor)}. Die Grundrate ist, was alle Kanäle und das Organigramm mit Anträgen, Orden und Seilschaften verbrennen, ohne Dezemberfieber, Skandal, Rausch und Unfälle.`,
          `Rügen: Jede Rüge des Rechnungshofs kürzt das Ergebnis um ${pct(AUDIT.reprimandBudgetCut)}, zusammen höchstens auf ${pct(AUDIT.reprimandBudgetFloor)}.`,
          'Der Haushaltsrest verfällt. Nur mit dem Netzwerk-Kontakt „Ausgabereste übertragen“ wandert ein Teil ins neue Jahr.',
        ],
        facts: [
          { label: 'Wachstum bei 100 %', value: formatFactor(BALANCE.budgetGrowth) },
          { label: 'Kürzung höchstens', value: `−${pct(1 - BALANCE.budgetFloorShare)}` },
          { label: 'Faktor Bedarfsanmeldung', value: formatFactor(BALANCE.capacityBudgetFactor) },
          { label: 'Kürzung je Rüge', value: `−${pct(AUDIT.reprimandBudgetCut)}` },
        ],
        note: 'Im Jahresabschluss zeigt „Warum ist mein Ansatz so?“ die Rechnung für Ihr Jahr.',
      },
      {
        title: 'Haushaltssperre',
        text: [
          'Ist die Kasse leer, stehen alle Kanäle still. Das ist kein Fehler, das ist Erfolg zu früh. Dann helfen Sondermittel (Kapitel 10).',
        ],
      },
    ],
    live: (s) => {
      const demand = capacityRate(s) * YEAR_SECONDS * BALANCE.capacityBudgetFactor;
      return [
        { label: 'Haushaltsansatz', value: money(s.budget) },
        { label: 'Kassenbestand', value: money(s.cash) },
        { label: 'Mittelabflussquote', value: pct(quota(s.spentThisYear, s.budget), 1) },
        { label: 'Grundrate', value: formatRate(capacityRate(s)) },
        { label: 'Bedarfsanmeldung derzeit', value: money(demand) },
        {
          label: 'Rügen in diesem Jahr',
          value: `${num(s.reprimandsThisYear)} (${formatFactor(reprimandFactor(s.reprimandsThisYear))})`,
        },
      ];
    },
  },
  POLITICS_CHAPTER,
  {
    id: 'kanaele',
    number: '3',
    title: 'Ausgabenkanäle',
    intro:
      'Kanäle sind die Generatoren der Verschwendung: einmal gekauft, verbrennen sie jede Sekunde Geld. Bis die Kasse leer ist oder die Presse kommt.',
    sections: [
      {
        title: 'Kaufen',
        text: [
          `Jede weitere Einheit kostet ${formatFactor(BALANCE.priceGrowth)} so viel wie die vorige. Der Kaufpreis zählt sofort als Mittelabfluss und kostet zusätzlich Vorgänge (Vergabevermerk, Kapitel 4).`,
          `Von Hand: „Geldschein verbrennen“ (ab Rang 2 Bündel, Koffer, Palette) oder Klick auf einen Ofen bringt ${money(BALANCE.clickValue)} je Schein, mit Anträgen mehr. Dazu kommen die Schaufeln der Belegschaft, die Kombo und Sonderscheine (Kapitel 3a). Sichtbare Handarbeit ist nur der Grundanteil: Er treibt den Skandal, Schaufeln und Sonderscheine nicht.`,
          'Kanäle eines Rangs bleiben in höheren Rängen verfügbar, werden bei der Beförderung aber an die Nachfolge abgegeben.',
        ],
      },
      {
        title: 'Sichtbarkeit',
        text: [
          `Niedrig, mittel, hoch: So stark treibt ein Kanal das Skandal-Meter (Gewicht ${num(SCANDAL.visibilityWeight[1])} / ${num(SCANDAL.visibilityWeight[2])} / ${num(SCANDAL.visibilityWeight[3])}). Ein brennender Papierkorb fällt eher auf als eine ungenutzte Lizenz.`,
        ],
        note: 'Faustregel: Je weniger man sieht, desto teurer ist es.',
      },
      {
        title: 'Rang 1: Titel 526 01',
        text: ['Preis der ersten Einheit · €/s je Einheit · Sichtbarkeit · Besonderheiten'],
        facts: ALL_CHANNELS.filter((c) => (c.minRank ?? 1) <= 1).map(channelFact),
      },
      {
        title: 'Rang 2: Titelgruppe 05',
        text: ['Ab der Referatsleitung kommen diese Kanäle hinzu:'],
        facts: ALL_CHANNELS.filter((c) => c.minRank === 2).map(channelFact),
      },
      {
        title: `Rang 3: ${rank3.areaShort}`,
        text: [
          'Ab der Abteilungsleitung kommen diese Kanäle hinzu. Sie kosten mehr, verbrennen mehr und brauchen fast alle eine Genehmigung:',
        ],
        facts: ALL_CHANNELS.filter((c) => c.minRank === 3).map(channelFact),
        note: 'Das Antragsportal ist barrierefrei. Es gibt nur keine Anträge.',
      },
      {
        title: `Rang 4: ${rank4.areaShort}`,
        text: [
          `Ab dem Vizepräsidium kommen diese Kanäle hinzu. Der Corporate-Design-Relaunch tauscht alle Türschilder im Haus aus. Die Cloud-Migration des Rechenzentrums kostet bei jedem Kauf ${pct(CHANNEL_BY_ID.rechenzentrum.filesLossOnPurchase ?? 0)} der Vorgänge (sie werden zurück aufs Fax migriert). Jede Stufe der Digitalisierungsoffensive verstärkt die Beraterverträge um ${pct(DIGITAL_OFFENSIVE_CONSULTING)}, macht sie aber auch anfälliger für Affären.`,
        ],
        facts: ALL_CHANNELS.filter((c) => c.minRank === 4).map(channelFact),
        note: 'Die E-Dienstwagen sind vollelektrisch. Die Ladesäulen sind in der Ausschreibung.',
      },
    ],
  },
  {
    id: 'handarbeit',
    number: '3a',
    title: 'Handarbeit am Ofen: Schaufeln, Kombo, Sonderscheine',
    intro:
      'Der Verbrennen-Knopf wächst mit: Mit jedem Rang wird mehr auf einmal verbrannt, die Belegschaft schaufelt mit, und wer schnell klickt, bekommt das Dezemberfieber von Hand.',
    sections: [
      {
        title: 'Brenngut je Rang',
        text: [
          `Der Knopf verbrennt je Rang etwas anderes: ${BURN_ITEMS.map((b) => b.noun).join(' → ')}. Der Grundwert eines Klicks (${money(BALANCE.clickValue)}, mit Anträgen mehr) ist die sichtbare Handarbeit. Nur er treibt den Skandal.`,
        ],
      },
      {
        title: 'Ausrüstung der Belegschaft',
        text: [
          'Unter der Haushaltsüberwachung (mobil im Reiter „Haushalt“) lässt sich je Rang Ausrüstung beschaffen. Dann schaufelt bei jedem Klick die ganze Belegschaft mit: Sie selbst, die Bürosachbearbeitung in Rang 1 und ab Rang 2 alle besetzten Planstellen.',
          'Der Betrag je Kopf ist ein Bruchteil der Sollrate (Ansatz ÷ Jahreslänge) und wächst deshalb mit dem Haushalt. Der Kaufpreis ist ein Anteil am aktuellen Ansatz und zählt als Mittelabfluss. Bei der Beförderung bleibt die Ausrüstung im alten Referat.',
          `Das Verdienstkreuz „${ORDER_BY_ID.schaufel.name}“ lässt die Ausrüstung ${pct(HANDWORK.goldenShovelFactor - 1)} mehr schaufeln.`,
        ],
        facts: GEAR.map((g) => ({
          label: `Rang ${num(g.rank)}: ${g.name}`,
          value: `${num(g.perHead * 1000)} ‰ Sollrate je Kopf · ${pct(g.priceShare)} des Ansatzes, mind. ${money(g.minPrice)}`,
        })),
        note: 'Die Schaufeln sind inventarisiert. Wer eine findet, gibt sie bitte an der Pforte ab.',
      },
      {
        title: 'Kombo „Dezemberfieber von Hand“',
        text: [
          `Schnelle Klickserien bauen einen Multiplikator auf den ganzen Klick auf, bis ${formatFactor(HANDWORK.comboMaxMultiplier)}. Wer langsamer als etwa ${num(HANDWORK.comboDecayPerSecond)} Klicks je Sekunde klickt, baut nichts auf; nach ${gameTime(HANDWORK.comboResetSeconds)} ohne Klick ist die Kombo weg. Es zählt höchstens ein Klick je ${num(HANDWORK.comboMinInterval)} s.`,
          `Im Dezember wirkt die Kombo stärker (bis ${formatFactor(1 + (HANDWORK.comboMaxMultiplier - 1) * HANDWORK.comboDecemberBoost)}), fällt aber auch auf: Dann zählt die Kombo beim Skandal mit.`,
        ],
      },
      {
        title: 'Sonderscheine',
        text: [
          `Alle ${gameTime(HANDWORK.goldenMinSeconds)} bis ${gameTime(HANDWORK.goldenMaxSeconds)} flattert ein Sonderschein durch die Szene (${GOLDEN_NOTES.join(', ')}) und ist ${gameTime(HANDWORK.goldenVisibleSeconds)} zu sehen.`,
        ],
        facts: [
          {
            label: `Klickrausch (${pct(HANDWORK.frenzyChance)})`,
            value: `Klicks ${formatFactor(HANDWORK.frenzyMultiplier)} für ${gameTime(HANDWORK.frenzySeconds)}`,
          },
          {
            label: `Sofortabfluss (${pct(1 - HANDWORK.frenzyChance)})`,
            value: `${gameTime(HANDWORK.instantSeconds)} der aktuellen Verbrennung, höchstens die Kasse`,
          },
        ],
        note: 'Sonderscheine sind keine Fördermittel. Sie sind schneller.',
      },
    ],
    live: (s) => {
      const click = clickBreakdown(s, 0);
      return [
        { label: 'Brenngut', value: burnItem(s.rank).noun },
        { label: 'Belegschaft', value: `${num(headcount(s))} Köpfe` },
        { label: 'Ausrüstung', value: currentGear(s)?.name ?? 'bloße Hände' },
        { label: 'Grundanteil je Klick', value: money(click.base) },
        { label: 'Schaufel-Anteil je Klick', value: money(gearValue(s)) },
        { label: 'Kombo höchstens', value: formatFactor(comboMaxMultiplier(s)) },
      ];
    },
  },
  {
    id: 'vorgaenge',
    number: '4',
    title: 'Vorgänge, Vergabevermerk, Genehmigung',
    intro:
      'Vorgänge sind die Währung der Bürokratie. Ohne Vorgang kein Kauf, ohne Kauf kein Abfluss. Wer Akten hat, hat Macht.',
    sections: [
      {
        title: 'Woher Vorgänge kommen',
        text: [
          `Sie selbst erzeugen ${formatRate(BALANCE.baseFilesPerSecond, 'Vorgänge/s')}. In Rang 1 bringt jede Bürosachbearbeitung ${formatRate(ALL_CHANNELS.find((c) => c.id === 'sachbearbeitung')?.filesPerUnit ?? 0, 'Vorgänge/s')} dazu; ab Rang ${STAFFING.minRank} ersetzt sie der Stellenplan (Sachbearbeitung ab ${formatRate(POST_BY_ID['sb-a6'].files, 'Vorgänge/s')} je Planstelle), Sachgebiete im Organigramm bringen ${formatRate(SACHGEBIET.files, 'Vorgänge/s')}. Anträge wie „Formulare mit Durchschlag“ vervielfachen das.`,
        ],
      },
      {
        title: 'Vergabevermerk',
        text: [
          `Jeder Kauf kostet einen Vorgang je angefangene ${money(BALANCE.eurosPerFile)} Kaufpreis. Damit lässt sich das Budget nicht am 2. Januar wegkaufen.`,
          `Zum Jahreswechsel wird ausgesondert: Höchstens ${num(BALANCE.filesCarryCap)} Vorgänge gehen ins neue Jahr. Horten lohnt also nur bis Silvester.`,
        ],
        facts: [
          { label: 'Ein Vorgang je', value: money(BALANCE.eurosPerFile) },
          { label: 'Übertrag ins neue Jahr', value: `höchstens ${num(BALANCE.filesCarryCap)}` },
        ],
      },
      {
        title: 'Zeichnungsbefugnis',
        text: [
          'Je höher der Rang, desto mehr Euro deckt ein einzelner Vorgang ab: Ab der Abteilungsleitung zeichnen Sie im Sammelvermerk. Ein Vergabevermerk über einen Bürocontainer ist nicht länger als einer über einen Papierkorb.',
        ],
        facts: PLAYABLE_RANKS.map((r) => ({
          label: `Rang ${r.rank}: ${r.title}`,
          value: `ein Vorgang je ${money(BALANCE.eurosPerFile * r.signing)}`,
        })),
        note: 'Wer mehr unterschreibt, liest weniger. Das nennt man Führungsverantwortung.',
      },
      {
        title: 'Genehmigung',
        text: [
          'Große Kanäle brauchen vor dem ersten Kauf eine einmalige Genehmigung in Vorgängen. Sie gilt bis zur Beförderung.',
          `Ab Rang ${STAFFING.minRank} kostet eine Genehmigung ohne Botendienst ${pct(STAFFING.brake)} mehr, jede Zeichnungsbefugnis im gehobenen Dienst spart ${pct(STAFFING.signingDiscount)} (höchstens ${pct(STAFFING.signingMax)}).`,
        ],
        facts: ALL_CHANNELS.filter((c) => (c.approvalFiles ?? 0) > 0).map((c) => ({
          label: c.name,
          value: `${num(c.approvalFiles ?? 0)} Vorgänge`,
        })),
        note: 'Die Genehmigung wird nicht geprüft, nur gestempelt. Das dauert.',
      },
    ],
    live: (s) => [
      { label: 'Vorgänge', value: num(s.files) },
      { label: 'Erzeugung', value: formatRate(filesRate(s), 'Vorgänge/s') },
    ],
  },
  {
    id: 'dezember',
    number: '5',
    title: 'Dezemberfieber',
    intro:
      'Im Dezember fällt allen auf, dass noch Geld da ist. Dann wird beschafft, gereist und getagt, als gäbe es kein nächstes Jahr. Es gibt eins, aber mit weniger Geld.',
    sections: [
      {
        title: 'Wirkung',
        text: [
          `Im Dezember verbrennen alle Kanäle und das Organigramm ${formatFactor(BALANCE.decemberMultiplier)}.${
            DECEMBER_UPGRADE && DECEMBER_BONUS?.kind === 'december'
              ? ` Mit dem Antrag ${upgradeNumber(DECEMBER_UPGRADE)} „${DECEMBER_UPGRADE.name}“ sogar ${formatFactor(BALANCE.decemberMultiplier + DECEMBER_BONUS.bonus)}.`
              : ''
          } Das Verdienstkreuz „${ORDER_BY_ID.schaufel.name}“ legt noch einmal etwas drauf.`,
          'Planen Sie Ihren Ansatz so, dass im Dezember noch etwas zum Verbrennen da ist. Wer im Oktober fertig ist, sitzt zwei Monate in der Haushaltssperre.',
        ],
      },
      {
        title: 'Weihnachtsfeier',
        text: [
          'Einmal je Haushaltsjahr kann im Dezember des Spielkalenders die Weihnachtsfeier beantragt werden (Karte „Weihnachtsfeier“ unter der Haushaltsüberwachung, mobil im Reiter „Haushalt“). Glühwein, Wichteln, Catering und die Rede der Leitung werden sofort bezahlt und zählen als Mittelabfluss.',
          `Danach läuft der Glühweinrausch: alle Kanäle ${formatFactor(XMAS_PARTY.boostMultiplier)} für ${gameTime(XMAS_PARTY.boostSeconds)}. Bei etwa jeder ${num(Math.round(1 / XMAS_PARTY.leakChance))}. Feier landen Fotos in der Presse.`,
        ],
        facts: [
          {
            label: 'Kosten',
            value: `${pct(XMAS_PARTY.budgetShare)} des Ansatzes, mind. ${formatMoney(XMAS_PARTY.minCost)}`,
          },
          {
            label: 'Glühweinrausch',
            value: `${formatFactor(XMAS_PARTY.boostMultiplier)} für ${gameTime(XMAS_PARTY.boostSeconds)}`,
          },
          {
            label: `Pressefotos (${pct(XMAS_PARTY.leakChance)})`,
            value: `+${pct(XMAS_PARTY.leakScandal)} Skandal`,
          },
        ],
        note: 'Die Teilnahme ist freiwillig. Die Anwesenheitsliste liegt am Eingang aus.',
      },
    ],
  },
  {
    id: 'skandal',
    number: '6',
    title: 'Skandal, Presse und Untersuchungsausschuss',
    intro:
      'Verschwendung ist nur ein Problem, wenn jemand hinsieht. Das Skandal-Meter misst, wie genau gerade hingesehen wird.',
    sections: [
      {
        title: 'Anstieg und Abklingen',
        text: [
          'Der Skandal steigt mit der sichtbaren Verbrennung im Verhältnis zu Ihrem Ansatz: Wer gleichmäßig gerade so viel verbrennt, wie bis Silvester nötig ist, gewinnt bei voller Sichtbarkeit etwa ' +
            `${pct(SCANDAL.gainPerSecond, 1)} je Sekunde. Er klingt von selbst um ${pct(SCANDAL.decayPerSecond, 1)} je Sekunde ab.`,
          'Klicks, Rügen und Sondermittel kommen obendrauf. Ein voller Ofen im Dezember ist das Gegenteil von unauffällig.',
        ],
      },
      {
        title: 'Presse-Stufen',
        text: [
          'Ab der Lokalpresse verbrennen alle Kanäle weniger, weil jeder Kauf dreimal abgestimmt wird.',
        ],
        facts: [
          {
            label: `${SCANDAL_LEVELS[0]} (ab ${pct(0)})`,
            value: formatFactor(SCANDAL.levelMultipliers[0]),
          },
          {
            label: `${SCANDAL_LEVELS[1]} (ab ${pct(SCANDAL.levelThresholds[0])})`,
            value: formatFactor(SCANDAL.levelMultipliers[1]),
          },
          {
            label: `${SCANDAL_LEVELS[2]} (ab ${pct(SCANDAL.levelThresholds[1])})`,
            value: formatFactor(SCANDAL.levelMultipliers[2]),
          },
          {
            label: `${SCANDAL_LEVELS[3]} (bei ${pct(1)})`,
            value: formatFactor(SCANDAL.inquiryMultiplier),
          },
        ],
      },
      {
        title: 'Untersuchungsausschuss',
        text: [
          `Bei ${pct(1)} tagt der Ausschuss ${gameTime(SCANDAL.inquirySeconds)}. So lange verbrennt alles nur ${formatFactor(SCANDAL.inquiryMultiplier)}, danach sinkt der Skandal auf ${pct(SCANDAL.afterInquiry)}.`,
          `„Erinnerungslücke geltend machen“ kostet ${num(SCANDAL.memoryGapFiles)} Vorgänge und halbiert die Restdauer. Einmal je Ausschuss, mehr Lücke glaubt auch der Ausschuss nicht.`,
        ],
        note: 'Wer einen Ausschuss ohne Erinnerungslücke übersteht, bekommt einen Orden. Für Standhaftigkeit, nicht für Ehrlichkeit.',
      },
      {
        title: 'Gegenmaßnahmen',
        text: [
          `Gutachten „Wirtschaftlichkeit bestätigt“: Skandal −${pct(COUNTERMEASURES.reportEffect)}, kostet ${pct(COUNTERMEASURES.reportBudgetShare)} des Ansatzes (mindestens ${money(COUNTERMEASURES.reportMinCost)}) und zählt als Mittelabfluss.`,
          `Arbeitskreis gründen: ${num(COUNTERMEASURES.workingGroupFiles)} Vorgänge, der Skandal steigt ${gameTime(COUNTERMEASURES.workingGroupSeconds)} lang nicht. Ergebnisoffen.`,
          `Beide werden mit jeder Nutzung im selben Jahr ${formatFactor(COUNTERMEASURES.costGrowth)} teurer.`,
        ],
      },
    ],
    live: (s) => [
      { label: 'Skandal', value: pct(s.scandal, 1) },
      { label: 'Stufe', value: SCANDAL_LEVELS[scandalLevel(s)] ?? '' },
      { label: 'Höchststand in diesem Jahr', value: pct(s.peakScandalThisYear, 1) },
    ],
  },
  LOBBY_HELP_CHAPTER,
  {
    id: 'rechnungshof',
    number: '7',
    title: 'Rechnungshof',
    intro:
      'Der Rechnungshof prüft, ob Geld wirtschaftlich ausgegeben wurde. Die Antwort ist immer nein, die Frage ist nur, wie man es formuliert.',
    sections: [
      {
        title: 'Die Prüfung',
        text: [
          `Im Schnitt kommt alle ${every(AUDIT.chancePerSecond)} ein Schreiben, bei hohem Skandal öfter (bis ${formatFactor(1 + AUDIT.scandalFactor)} bei ${pct(1)}). Geprüft wird ein Kanal, sichtbare Kanäle eher. Danach ist ${gameTime(AUDIT.cooldownSeconds)} Ruhe.`,
          `Die Frist beträgt ${gameTime(AUDIT.deadlineSeconds)}. Die Zeit läuft weiter, während Sie überlegen.`,
        ],
      },
      {
        title: 'Antworten',
        text: [],
        facts: [
          {
            label: 'Akten schreddern',
            value: `${num(AUDIT.shredFiles)} Vorgänge · ${pct(AUDIT.shredRisk)} Risiko auf +${pct(AUDIT.shredScandal)} Skandal`,
          },
          {
            label: 'Gegengutachten',
            value: `${pct(AUDIT.counterReportBudgetShare)} des Ansatzes (mind. ${money(AUDIT.counterReportMinCost)}) · Risiko ${pct(AUDIT.counterReportRisk)}, je weiteres im Jahr +${pct(AUDIT.counterReportRiskStep)}`,
          },
          {
            label: 'Gefälligkeitsgutachten (aufgeflogen)',
            value: `${num(AUDIT.counterReportFailReprimands)} Rügen und zusätzlich +${pct(AUDIT.counterReportFailScandal)} Skandal, das Geld ist trotzdem weg`,
          },
          {
            label: 'Zuständigkeit klären',
            value: `${num(AUDIT.postponeFiles)} Vorgänge · kommt nach ${gameTime(AUDIT.postponeSeconds)} wieder`,
          },
          {
            label: 'Ignorieren / Frist verstrichen',
            value: `Rüge: +${pct(AUDIT.reprimandScandal)} Skandal, Ansatz −${pct(AUDIT.reprimandBudgetCut)}`,
          },
        ],
        note: 'Das Gegengutachten ist die eleganteste Antwort: Es zählt selbst als Mittelabfluss. Nur wer jedes Mal denselben Gutachter beauftragt, fällt irgendwann auf.',
      },
    ],
  },
  {
    id: 'unfaelle',
    number: '8',
    title: 'Effizienz-Unfälle',
    intro:
      'Manchmal funktioniert etwas aus Versehen. Ein Kanal spart dann Geld, statt es auszugeben. Das muss sofort behoben werden.',
    sections: [
      {
        title: 'Wirkung',
        text: [
          `Der betroffene Kanal verbrennt nichts mehr, stattdessen fließen ${pct(ACCIDENT.savingsShare)} seiner Rate in die Kasse zurück und senken den Mittelabfluss.`,
          `Der Knopf in der Störungsmeldung behebt den Unfall sofort. Sonst erledigt er sich nach ${gameTime(ACCIDENT.autoFixSeconds)} von selbst, weil jemand den Fehler im Verfahren findet.`,
          `Im Schnitt passiert das alle ${every(ACCIDENT.chancePerSecond)}, danach ist ${gameTime(ACCIDENT.cooldownSeconds)} Pause.`,
        ],
        note: 'Der Hausmeister ist an allem schuld. Er streitet das ab, was ihn verdächtig macht.',
      },
    ],
  },
  {
    id: 'foerdermittel',
    number: '9',
    title: 'Fördermittelbescheid und Rausch',
    intro:
      'Ab und zu flattert ein Fördermittelbescheid durch die Szene. Wer ihn anklickt, bevor er weg ist, bekommt Geld vom Bund. Vom Bund, also von sich selbst.',
    sections: [
      {
        title: 'Wirkungen',
        text: [
          `Der Bescheid ist ${gameTime(GRANT.visibleSeconds)} zu sehen und kommt im Schnitt alle ${every(GRANT.chancePerSecond)}.`,
        ],
        facts: [
          {
            label: `Mittelabfluss-Rausch (${pct(GRANT.rushChance)})`,
            value: `alle Kanäle ${formatFactor(GRANT.rushMultiplier)} für ${gameTime(GRANT.rushSeconds)}`,
          },
          {
            label: `Nachbewilligung (${pct(GRANT.fundsChance)})`,
            value: `+${pct(GRANT.budgetShare)} Ansatz und Kasse`,
          },
          {
            label: `Vorgänge-Regen (${pct(1 - GRANT.rushChance - GRANT.fundsChance)})`,
            value: `${num(GRANT.filesSeconds)} s Vorgänge-Erzeugung, mind. ${num(GRANT.filesMin)}`,
          },
        ],
        note: 'Eine Nachbewilligung erhöht den Ansatz. Sie muss also auch noch weg.',
      },
    ],
  },
  {
    id: 'sondermittel',
    number: '10',
    title: 'Sondermittel',
    intro:
      'Ist die Kasse leer, bevor das Jahr um ist, beantragt man mehr. Das ist der Kern jeder Haushaltsführung und gilt als Ausnahme.',
    sections: [
      {
        title: 'Antrag',
        text: [
          `Der Stempel „Sondermittel beantragen“ erscheint, sobald die Kasse unter ${pct(SPECIAL_FUNDS.availableBelowShare)} des Ansatzes fällt, und ersetzt dann den Verbrennen-Knopf.`,
          `Bewilligt werden ${pct(SPECIAL_FUNDS.budgetShare)} des Ansatzes. Kosten: ${num(SPECIAL_FUNDS.files)} Vorgänge, mit jedem weiteren Antrag im Jahr ${formatFactor(SPECIAL_FUNDS.costGrowth)} mehr, dazu +${pct(SPECIAL_FUNDS.scandal)} Skandal.`,
          `Weil Sondermittel den Ansatz erhöhen und ausgegeben werden, steigt der Abfluss und damit der nächste Ansatz (${formatFactor(BALANCE.budgetGrowth)}).`,
        ],
        note: 'Haushaltsrechtlich: überplanmäßige Ausgabe. Umgangssprachlich: Nachschlag.',
      },
      {
        title: 'Dienstschluss bis 31.12.',
        text: [
          'Neben den Sondermitteln erscheint bei leerer Kasse der Stempel „Dienstschluss bis 31.12.“ (auch während einer Haushaltssperre, wenn Sondermittel gesperrt sind). Nach einer Rückfrage läuft der Rest des Jahres auf einen Schlag durch.',
          'Wie beim Dienstschluss nach Feierabend gibt es dabei keine Zufallsereignisse und keine Presse, Fristen des Rechnungshofs ruhen. Anders als dort läuft die Zeit ungedrosselt, die Sachbearbeitung erzeugt also weiter Vorgänge.',
          'Kommt unterwegs wieder Geld in die Kasse, endet der Dienstschluss vorher. Kosten: keine. Nur der Haushaltsrest bleibt, wie er ist.',
        ],
      },
    ],
  },
  {
    id: 'antraege',
    number: '11',
    title: 'Anträge und Upgrades',
    intro:
      'Anträge sind Formblätter, die Ihre Kanäle dauerhaft verbessern. Sie werden per Stempel bewilligt, von Ihnen selbst. Das spart Dienstwege.',
    sections: [
      {
        title: 'Bewilligen',
        text: [
          `Es gibt ${num(UPGRADES.length)} Anträge. Jeder kostet Euro (zählen als Mittelabfluss) und Vorgänge und wirkt bis zur nächsten Beförderung. Danach muss die Nachfolge alles neu beantragen, und Sie im neuen Rang auch.`,
          `Die Liste zeigt alle bezahlbaren Anträge und die ${num(UPGRADE_PREVIEW)} nächsten als Ausblick. Anträge mit unerfüllter Voraussetzung (vorheriger Antrag oder Mindestbestand eines Kanals) bleiben verborgen.`,
          'Faktoren mehrerer Anträge werden multipliziert.',
        ],
      },
    ],
  },
  {
    id: 'orden',
    number: '12',
    title: 'Verdienstorden und Personalakte',
    intro:
      'Die Verwaltung vergisst nichts, außer im Untersuchungsausschuss. Die Personalakte hält Lebenslauf, Vermerke, Orden, Rekorde und Beurteilungen fest.',
    sections: [
      {
        title: 'Verdienstorden',
        text: [
          `Es gibt ${num(ORDERS.length)} Orden in drei Stufen: Ehrennadel, Verdienstmedaille und Verdienstkreuz am Bande. Jede Stufe wirkt anders, dauerhaft und auch über Beförderungen hinweg.`,
          `Ehrennadel: je +${pct(ORDER_BONUS.filesPerNadel)} auf die Vorgänge pro Sekunde. Verdienstmedaille: je +${pct(ORDER_BONUS.burnPerMedaille)} auf die Verbrennung (alle Kanäle, Organigramm, Projekte und Beratung). Gleiche Orden addieren sich.`,
          `Verdienstkreuz am Bande: Jedes Kreuz hat einen eigenen Sondereffekt. ${CROSS_TEXT}`,
          'Die Bedingungen, der Bonus jedes Ordens und Ihr Fortschritt stehen in der Personalakte unter „Orden“.',
        ],
        note: 'Alle Orden sind frei erfunden. Ähnlichkeiten mit echten Ehrenzeichen wären ein Versehen des Beschaffungswesens.',
      },
    ],
    live: (s) => [
      { label: 'Verliehene Orden', value: num(Object.keys(s.orders).length) },
      { label: 'Vorgänge (Ehrennadeln)', value: formatChange(orderFilesFactor(s)) },
      { label: 'Verbrennung (Verdienstmedaillen)', value: formatChange(orderBurnFactor(s)) },
      {
        label: 'Sondereffekte (Verdienstkreuze)',
        value: num(orderBonuses(s).crossEffects.length),
      },
    ],
  },
  {
    id: 'dienstschluss',
    number: '13',
    title: 'Dienstschluss (offline)',
    intro:
      'Wenn Sie das Spiel schließen, ist Dienstschluss. Das Amt arbeitet im Homeoffice weiter, also langsamer.',
    sections: [
      {
        title: 'Regeln',
        text: [
          `Ab ${num(OFFLINE.thresholdSeconds)} s Abwesenheit wird mit ${pct(OFFLINE.efficiency)} Effizienz nachgerechnet: Kalender, Verbrennung und Vorgänge laufen mit einem Viertel des Tempos. Die Quote bleibt fair, weil auch der Kalender langsamer läuft. Das Verdienstkreuz „${ORDER_BY_ID.jubilaeum.name}“ erhöht die Effizienz.`,
          `Angerechnet werden höchstens ${hours(OFFLINE.maxSeconds)}${
            OFFLINE_UPGRADE && OFFLINE_BONUS?.kind === 'offlineCap'
              ? `, mit dem Antrag ${upgradeNumber(OFFLINE_UPGRADE)} „${OFFLINE_UPGRADE.name}“ ${hours(OFFLINE.maxSeconds + OFFLINE_BONUS.seconds)}`
              : ''
          }.`,
          'Offline gibt es keine Prüfungen, Unfälle oder Bescheide, und Fristen ruhen. Der Skandal klingt nur ab. Am 31.12. hält die Uhr an: Der Jahresabschluss wartet auf Sie.',
        ],
        note: 'Gespeichert wird alle 30 Sekunden und beim Verlassen der Seite. Die Ablage ist zuverlässiger als die Registratur.',
      },
    ],
    live: (s) => [
      { label: 'Höchstens anrechenbar', value: hours(offlineCapSeconds(s)) },
      { label: 'Effizienz im Homeoffice', value: pct(offlineEfficiency(s)) },
    ],
  },
  {
    id: 'befoerderung',
    number: '14',
    title: 'Beförderung und Beurteilung',
    intro:
      'Befördert wird nach Leistung, und Leistung ist Abfluss. Wer viel ausgibt, wird weggelobt, damit jemand anderes sparen kann.',
    sections: [
      {
        title: 'Dienstliche Beurteilung',
        text: [
          `Maßgeblich ist allein der Mittelabfluss im aktuellen Rang. Ab „${APPRAISAL_LABELS[1]}“ bietet der Jahresabschluss die Beförderung an („Wegloben“), ab „${APPRAISAL_LABELS[2]}“ gibt es ${num(SEILSCHAFTEN.outstandingBonus)} Seilschaft extra.`,
          'Sie können auch im Amt bleiben und weiter sammeln: Mehr Abfluss im Rang heißt mehr Seilschaften.',
        ],
        facts: PLAYABLE_RANKS.map((r) => ({
          label: `Rang ${r.rank}: ${r.title} (${r.grade})`,
          value: `übertrifft ab ${money(r.appraisal[0])} · herausragend ab ${money(r.appraisal[1])}`,
        })),
      },
      {
        title: 'Seilschaften',
        text: [
          `Seilschaften = abgerundete Wurzel aus (Abfluss im Rang ÷ ${money(SEILSCHAFTEN.divisor)}). Bei ${money(firstRank.appraisal[1])} sind das ${num(seilschaftenFor(firstRank.appraisal[1]))}, mit Leistungsprämie ${num(seilschaftenFor(firstRank.appraisal[1]) + SEILSCHAFTEN.outstandingBonus)}.`,
          `Ab Rang 3 wächst der Teiler mit dem Startansatz des Rangs, sonst brächten Milliarden absurd viele Seilschaften. In Rang ${rank3.rank} teilt man durch ${money(seilschaftDivisor(rank3.rank))}: ${money(rank3.appraisal[1])} ergeben ${num(seilschaftenFor(rank3.appraisal[1], rank3.rank))} Seilschaften.`,
        ],
      },
      {
        title: 'Was bleibt, was geht',
        text: [
          'Die Nachfolge übernimmt Kanäle, Genehmigungen, Anträge, Budget und den Skandal. Ihnen bleiben Verdienstorden, Personalakte, Netzwerk und die Struktur des Organigramms (Stellen unbesetzt).',
          'Der neue Rang beginnt zum 1. Januar mit seinem Startansatz.',
        ],
        facts: PLAYABLE_RANKS.map((r) => ({
          label: `Startansatz Rang ${r.rank}`,
          value: money(r.startBudget),
        })),
        note: 'Die Nachfolge streicht alles zusammen und wird dafür gelobt. So funktioniert Verwaltung.',
      },
    ],
    live: (s) => [
      { label: 'Abfluss im Rang', value: money(s.rankSpent) },
      { label: 'Beurteilung', value: `„${APPRAISAL_LABELS[appraisal(s)]}“` },
      { label: 'Seilschaften bei Beförderung jetzt', value: num(seilschaftenForPromotion(s)) },
    ],
  },
  {
    id: 'netzwerk',
    number: '15',
    title: 'Seilschaften und Netzwerk-Baum',
    intro:
      'Seilschaften sind die Prestige-Währung: Kontakte, die man nicht hat, aber nutzt. Sie bleiben über alle Beförderungen erhalten.',
    sections: [
      {
        title: 'Passiver Bonus',
        text: [
          `Jede je erhaltene Seilschaft gibt +${pct(SEILSCHAFTEN.ratePerSeilschaft)} auf alle Raten, auch wenn Sie sie längst ausgegeben haben.`,
        ],
      },
      {
        title: 'Kontakte knüpfen',
        text: [
          'Im Netzwerk-Baum schalten Sie mit Seilschaften Knoten frei. Jeder Knoten braucht seinen Vorgänger. Was im Grundbaum erst ab einem höheren Rang wirkt (Bauprojekte), lässt sich schon vorher knüpfen.',
        ],
        facts: NETWORK_NODES.filter((n) => nodeFromRank(n) === 1).map((n) => ({
          label: `${n.name} (${n.cost})`,
          value: n.summary,
        })),
        note: 'Alle Kontakte sind erfunden. Ähnlichkeiten mit echten Stammtischen sind statistisch unvermeidlich.',
      },
      {
        title: 'Neue Ebenen ab Rang 3 und 4',
        text: [
          'Ab Rang 3 und ab Rang 4 öffnet sich je eine eigene Ebene mit eigener Wurzel. Vorher sind die Karten zu sehen, aber gesperrt („ab Rang …“). Die Kontakte sind teurer und wirken auf Rechnungshof, Genehmigungen, Sondermittel, Gegengutachten, Skandal, IT, Organigramm, Stellenplan, Homeoffice und Ausgabereste.',
        ],
        facts: NETWORK_NODES.filter((n) => nodeFromRank(n) > 1).map((n) => ({
          label: `${n.name} (${n.cost}, ab Rang ${nodeFromRank(n)})`,
          value: n.summary,
        })),
      },
      {
        title: NETWORK_CARE.name,
        text: [
          `Ab Rang ${NETWORK_CARE.fromRank} lässt sich die ${NETWORK_CARE.name} beliebig oft knüpfen: Jede Stufe gibt +${pct(NETWORK_CARE.ratePerLevel)} auf alle Raten. Die erste Stufe kostet ${num(NETWORK_CARE.baseCost)} Seilschaften, jede weitere ${formatFactor(NETWORK_CARE.costGrowth)} der vorigen (aufgerundet).`,
          'So bleibt keine Seilschaft ungenutzt. Ausgeben kostet nichts vom passiven Bonus.',
        ],
        facts: [0, 1, 2, 4, 9].map((level) => ({
          label: `Stufe ${level + 1}`,
          value: `${num(networkCareCost(level))} Seilschaften`,
        })),
        note: 'Wer keine Karte zum Geburtstag schreibt, wird beim Ruhestand nicht mehr eingeladen.',
      },
    ],
    live: (s) => [
      { label: 'Verfügbar', value: num(s.seilschaften) },
      { label: 'Je erhalten', value: num(s.seilschaftenEarned) },
      { label: 'Bonus auf alle Raten', value: formatChange(seilschaftMultiplier(s)) },
      {
        label: `${NETWORK_CARE.name}`,
        value: `Stufe ${num(s.networkCare)} (${formatChange(networkCareMultiplier(s))}), nächste ${num(networkCareCost(s.networkCare))}`,
      },
    ],
  },
  {
    id: 'organigramm',
    number: '16',
    title: 'Organigramm und Zuständigkeiten',
    fromRank: SACHGEBIET.minRank,
    intro: `Ab Rang ${SACHGEBIET.minRank} gehört Ihnen ein Teil des Organigramms: ${OWN_UNIT[2].name}. Darunter hängen Sie Sachgebiete. Die Verwaltung wächst aus sich selbst heraus.`,
    sections: [
      {
        title: 'Sachgebiete',
        text: [
          `Unter Ihr Referat passen ${num(SACHGEBIET.slots)} Sachgebiete. Jedes verbrennt ${formatRate(SACHGEBIET.rate)} und erzeugt ${formatRate(SACHGEBIET.files, 'Vorgänge/s')}. Das erste kostet ${money(SACHGEBIET.basePrice)}, jedes weitere ${formatFactor(SACHGEBIET.priceGrowth)}. Der Kauf zählt als Mittelabfluss.`,
          'Raten des Organigramms gelten als wenig sichtbar und laufen durch alle globalen Faktoren (Dezember, Skandal, Orden, Seilschaften).',
        ],
        facts: SACHGEBIET_PRICES.map((price, i) => ({
          label: `${i + 1}. Sachgebiet`,
          value: money(price),
        })),
      },
      {
        title: 'Parkinson-Effekt',
        text: [
          `Ihr Referat hat einen Leitungsaufwand von ${formatRate(ORG.leadRate)}. Jedes besetzte Sachgebiet erhöht ihn um ${pct(ORG.parkinsonPerUnit)}: mehr Jour fixe, mehr Vorzimmer, mehr Abstimmung über die Abstimmung.`,
        ],
        note: 'Die Arbeit dehnt sich aus, bis das Budget alle ist. Das ist kein Fehler, sondern ein Gesetz.',
      },
      {
        title: 'Zuständigkeiten',
        text: [
          `Jedes Sachgebiet kann für eine Kanal-Kategorie zuständig sein. Die erste Zuständigkeit gibt der ganzen Kategorie +${pct(ORG.responsibilityBonus)}, jede weitere derselben Kategorie (Doppelzuständigkeit) noch einmal +${pct(ORG.duplicateBonusEarly)}, ab Rang ${ORG.duplicateBonusFromRank} nur noch +${pct(ORG.duplicateBonus)} (im Vizepräsidium ist man ohnehin für alles zuständig).`,
          'Ohne zuständiges Sachgebiet verbrennt jeder Kanal trotzdem seine volle Grundrate. Zuständigkeit ist ein Bonus, keine Pflicht, und kostenlos änderbar.',
        ],
        facts: Object.values(RESPONSIBILITIES).map((r) => ({
          label: r.label,
          value: `z. B. „${r.names.referat[0]}“`,
        })),
      },
      {
        title: 'Türschilder und Langnamen',
        text: [
          'Jede OE hat zum Kürzel einen Langnamen nach Zuständigkeit, wie im echten Geschäftsverteilungsplan, nur ehrlicher. Wer die Zuständigkeit ändert, bekommt neue Briefköpfe gleich mit. Zwei OEs mit derselben Zuständigkeit heißen trotzdem verschieden, sonst merkt es ja jemand.',
          'In der Szene steht der Langname unter dem Türschild, sobald Sie nah genug heranzoomen oder das Schild antippen. Wer in der Szene eine Figur antippt, erfährt Namen, Funktion und Haltung.',
        ],
        note: 'Die Leitungen der OEs würfelt die Personalstelle aus dem Stellenplan. Ähnlichkeiten mit lebenden Bediensteten sind dienstlich nicht vorgesehen.',
      },
      {
        title: `Ab Rang ${REFERAT.minRank}: Referate`,
        text: [
          `Als Abteilungsleitung gehört Ihnen ${OWN_UNIT[3].name} (Leitungsaufwand ${formatRate(OWN_UNIT[3].leadRate)}). Ihr altes Referat Z 4 wird bei der Beförderung ein Referat darunter, seine Sachgebiete hängen weiter daran.`,
          `Unter die Abteilung passen ${num(REFERAT.slots)} Referate (Z 4 eingerechnet). Ein neues Referat kostet ab ${money(REFERAT.basePrice)}, jedes weitere ${formatFactor(REFERAT.priceGrowth)}. Es verbrennt ${formatRate(REFERAT.rate)}, plus ${pct(ORG.parkinsonPerUnit)} je besetztem Sachgebiet darunter.`,
          `Unter jedes Referat passen ${num(SACHGEBIET.slots)} Sachgebiete. Je später das Referat eingerichtet wurde, desto größer seine Sachgebiete: Preis und Rate ${formatFactor(ORG.tierScale)} je Stufe. Unter einem besetzten Referat zeichnen Sachgebiete mit: +${pct(ORG.cosignBonus)} Vorgänge.`,
        ],
        facts: [0, 1, 2].map((tier) => ({
          label: `Sachgebiet unter dem ${tier === 0 ? 'Referat Z 4' : `${tier + 1}. Referat`}`,
          value: `ab ${money(SACHGEBIET.basePrice * ORG.tierScale ** tier)} · ${formatRate(SACHGEBIET.rate * ORG.tierScale ** tier)}`,
        })),
        note: 'Ein Referat ist ein Sachgebiet mit Vorzimmer. Eine Abteilung ist ein Referat mit Strategie.',
      },
      {
        title: `Ab Rang ${ABTEILUNG.minRank}: Abteilungen und Stabsstellen`,
        text: [
          `Als Vizepräsidium gehört Ihnen ${OWN_UNIT[4].name}. Ihre alte Abteilung 2 bleibt mit allen Referaten als erste Abteilung erhalten und bekommt eine eigene Leitung.`,
          `Unter das Vizepräsidium passen ${num(ABTEILUNG.slots)} Abteilungen (Abteilung 2 eingerechnet). Eine neue kostet ab ${money(ABTEILUNG.basePrice * ORG.tierScale ** ORG.abteilungTierStep)}, verbrennt ${formatRate(ABTEILUNG.rate)} mal ihre Größe, plus ${pct(ORG.parkinsonPerUnit)} je besetztem Referat darunter. Jede weitere Abteilung ist größer: Ihre Referate und Sachgebiete kosten und verbrennen ${formatFactor(ORG.tierScale ** ORG.abteilungTierStep)} je Abteilung mehr.`,
          `Stabsstellen und Beauftragte hängen direkt an der Leitung (${num(STABSSTELLE.slots)} Plätze, ab ${money(STABSSTELLE.basePrice)}, jede weitere ${formatFactor(STABSSTELLE.priceGrowth)}). Sie haben eine feste Zuständigkeit und verbrennen ${formatRate(STABSSTELLE.rate)}.`,
          'In der Szene bekommt jede weitere Abteilung ein eigenes Stockwerk im Gebäudeflügel, die Leitungsetage mit den Stabsstellen liegt ganz oben.',
        ],
        facts: [
          ...ABTEILUNGEN.map((a) => ({ label: a.code, value: a.long })),
          ...STABSSTELLEN.map((s) => ({
            label: s.code,
            value: `${s.long} · ${RESPONSIBILITIES[s.responsibility].label}`,
          })),
        ],
        note: 'Eine Stabsstelle ist ein Referat ohne Linie. Eine Beauftragte ist eine Stabsstelle mit Briefkopf.',
      },
      {
        title: 'Arbeitsgruppen',
        text: [
          `Arbeitsgruppen hängen direkt an der Abteilung (${num(WORKING_GROUP.slots)} Plätze). Sie sind billig (ab ${money(WORKING_GROUP.basePrice)}, jede weitere ${formatFactor(WORKING_GROUP.priceGrowth)}), verbrennen ${formatRate(WORKING_GROUP.rate)} und erzeugen ${formatRate(WORKING_GROUP.files, 'Vorgänge/s')}.`,
          'Zuständig sind sie für alles und nichts, also ohne Zuständigkeits-Bonus. Zum Jahreswechsel legen sie ihren Abschlussbericht vor und lösen sich auf.',
        ],
        note: 'Empfehlung jedes Abschlussberichts: eine Arbeitsgruppe zur Umsetzung.',
      },
      {
        title: 'Beförderung: Strukturen bleiben, Besetzung geht',
        text: [
          `Nach einer Beförderung bleiben alle Sachgebiete erhalten, sind aber unbesetzt (Wiederbesetzungssperre) und verbrennen nichts. „Stelle ausschreiben“ kostet ${pct(ORG.restaffShare)} des Neupreises. Mit „Vetternwirtschaft“ bleiben alle besetzt.`,
          `Erbhof: Jede OE aus einem früheren Rang gibt dauerhaft +${pct(ORG.heritagePerUnit)} auf alle Raten, auch unbesetzt.`,
        ],
      },
    ],
    live: (s) =>
      orgAvailable(s)
        ? [
            hasAbteilungen(s)
              ? {
                  label: 'Abteilungen',
                  value: `${num(s.org.units.filter((u) => u.type === 'abteilung').length)} von ${num(orgSlots(s))}`,
                }
              : hasReferate(s)
                ? {
                    label: 'Referate',
                    value: `${num(s.org.units.filter((u) => u.type === 'referat').length)} von ${num(orgSlots(s))}`,
                  }
                : {
                    label: 'Sachgebiete',
                    value: `${num(s.org.units.length)} von ${num(orgSlots(s))}`,
                  },
            { label: 'Davon besetzt', value: num(staffedUnits(s).length) },
            { label: 'Erbhof-Bonus', value: formatChange(heritageMultiplier(s)) },
          ]
        : [{ label: 'Organigramm', value: `ab Rang ${SACHGEBIET.minRank}` }],
  },
  STAFFING_HELP_CHAPTER,
  IT_PROJECT_CHAPTER,
  BAU_PROJECT_CHAPTER,
  CONSULTING_HELP_CHAPTER,
  AFFAIR_HELP_CHAPTER,
  {
    id: 'glossar',
    number: '19',
    title: 'Glossar der Haushaltsbegriffe',
    intro:
      'Haushaltsdeutsch ist eine eigene Sprache. Sie hat keine Zukunftsform, nur Folgejahre. Hier die wichtigsten Vokabeln, sachlich richtig und mit Randvermerk.',
    sections: [
      {
        title: 'Haushaltsjahr (Jährlichkeit)',
        text: [
          'Der Haushaltsplan gilt für ein Jahr. Ausgabeermächtigungen enden am 31.12.; was bis dahin nicht ausgegeben ist, verfällt grundsätzlich.',
        ],
        note: 'Hieraus folgt logisch zwingend das Dezemberfieber.',
      },
      {
        title: 'Einzelplan, Kapitel, Titel, Titelgruppe',
        text: [
          'Der Haushaltsplan ist gegliedert in Einzelpläne (meist ein Ministerium mit Geschäftsbereich), darin Kapitel (etwa eine Behörde) und darin Titel, die kleinste Einheit. Eine Titelnummer wie 526 01 besteht aus Gruppierungsnummer (526) und Zählnummer (01). Eine Titelgruppe fasst Titel für einen gemeinsamen Zweck zusammen.',
          'Im Spiel wächst Ihr Bereich mit dem Rang: Titel, Titelgruppe, Kapitel, Behördenhaushalt, Einzelplan.',
        ],
        note: 'Je höher die Gliederungsebene, desto weniger weiß man, wofür das Geld ist. Das nennt man Überblick.',
      },
      {
        title: 'Haushaltsansatz',
        text: [
          'Der im Haushaltsplan veranschlagte Betrag (das Soll). Im Spiel: Ihr Budget für das Jahr, einschließlich Sondermitteln und Nachbewilligungen.',
        ],
      },
      {
        title: 'Kassenbestand',
        text: [
          'Im Spiel der Teil des Ansatzes, der noch nicht ausgegeben ist. Im Haushaltsvollzug spricht man von verfügbaren Mitteln; die eigentliche Kasse führt die Bundeskasse.',
        ],
        note: 'Ein hoher Kassenbestand am 30.11. ist kein Polster, sondern ein Problem.',
      },
      {
        title: 'Mittelabfluss',
        text: ['Die tatsächlich geleisteten Ausgaben (das Ist).'],
      },
      {
        title: 'Mittelabflussquote',
        text: [
          'Mittelabfluss geteilt durch Ansatz. Wird auch in der echten Verwaltung beobachtet, etwa bei Förderprogrammen, deren Mittel nicht abfließen.',
        ],
        note: 'Die einzige Quote, bei der über 100 % niemanden stört.',
      },
      {
        title: 'Haushaltsrest (Ausgaberest)',
        text: [
          'Am Jahresende nicht verbrauchte Ausgabemittel. Sie verfallen, außer sie sind übertragbar (§ 19 BHO); dann können sie als Ausgaberest im Folgejahr genutzt werden. Im Spiel geht das nur mit dem Kontakt „Ausgabereste übertragen“.',
        ],
        note: 'Der Rest gilt als Beweis, dass man zu viel bekommen hat. Logisch, aber gemein.',
      },
      {
        title: 'Bedarfsanmeldung',
        text: [
          'Bei der Aufstellung des nächsten Haushalts melden die Dienststellen ihren Mittelbedarf an (Voranschläge, § 27 BHO). Im Spiel: Ihre Grundrate × Jahreslänge × Faktor als Mindestansatz.',
        ],
        note: 'Man meldet an, was man verbrennen kann. Und bekommt es auch. Bemerkenswert.',
      },
      {
        title: 'Haushaltssperre',
        text: [
          'Das Finanzministerium kann Ausgaben von seiner Einwilligung abhängig machen, wenn die Haushaltslage es erfordert (§ 41 BHO). Im Spiel heißt so der Zustand bei leerer Kasse: Alles steht still.',
        ],
      },
      {
        title: 'Sondermittel (über- und außerplanmäßige Ausgaben)',
        text: [
          'Ausgaben über den Ansatz hinaus (überplanmäßig) oder ohne Ansatz (außerplanmäßig). Sie brauchen die Einwilligung des Finanzministeriums und ein unvorhergesehenes und unabweisbares Bedürfnis (Art. 112 GG, § 37 BHO).',
        ],
        note: 'Unvorhergesehen war im Spiel nur, dass das Geld so schnell weg war.',
      },
      {
        title: 'Nachtragshaushalt',
        text: [
          'Eine Änderung von Haushaltsgesetz und Haushaltsplan im laufenden Jahr (§ 33 BHO). Für ganz große Löcher, die man vorher nicht sehen wollte.',
        ],
      },
      {
        title: 'Deckungsfähigkeit',
        text: [
          'Erlaubt, Mittel eines Titels für einen anderen zu verwenden, einseitig oder gegenseitig (§ 20 BHO). Im Spiel ein Antrag, der alle Kanäle stärkt.',
        ],
      },
      {
        title: 'Vergabevermerk',
        text: [
          'Die Dokumentation eines Vergabeverfahrens: wer, was, warum, zu welchem Preis (z. B. § 8 VgV). Im Spiel kostet jeder Kauf dafür Vorgänge.',
        ],
        note: 'Eine Beschaffung ohne Vermerk hat nicht stattgefunden. Eine mit Vermerk auch nicht, aber nachweislich.',
      },
      {
        title: 'Planstelle, Wiederbesetzungssperre',
        text: [
          'Planstellen sind im Haushaltsplan ausgewiesene Stellen für Beamtinnen und Beamte. Eine Wiederbesetzungssperre lässt frei gewordene Stellen eine Zeit lang unbesetzt, um Geld zu sparen.',
        ],
        note: 'Gespart wird also, indem niemand da ist, der das Geld ausgeben könnte. Raffiniert.',
      },
      {
        title: 'Rechnungshof, Rüge',
        text: [
          'Der Rechnungshof prüft die Haushalts- und Wirtschaftsführung und berichtet dem Parlament. Kürzen kann er selbst nichts; im Spiel übernimmt das die Rüge (−' +
            `${pct(AUDIT.reprimandBudgetCut)} auf den nächsten Ansatz).`,
        ],
      },
      {
        title: 'Vorgang',
        text: [
          'Ein Geschäftsvorfall mit Akte. Im Spiel die Währung der Bürokratie: Wer kaufen will, braucht Vorgänge.',
        ],
      },
      {
        title: 'Dezemberfieber',
        text: [
          'Umgangssprachlich für gehäufte Ausgaben kurz vor Jahresende, damit keine Reste verfallen und der nächste Ansatz nicht sinkt.',
        ],
        note: 'In diesem Spiel kein Fehlverhalten, sondern Spielprinzip.',
      },
    ],
  },
  UNERLEDIGT_CHAPTER,
];

export const HELP_BY_ID: Readonly<Record<HelpChapterId, HelpChapter>> = Object.fromEntries(
  HELP_CHAPTERS.map((c) => [c.id, c]),
) as Record<HelpChapterId, HelpChapter>;

export const DEFAULT_HELP_CHAPTER: HelpChapterId = 'grundlagen';

export function isHelpChapterId(value: unknown): value is HelpChapterId {
  return typeof value === 'string' && value in HELP_BY_ID;
}

// --- Erstkontakt-Hinweise (Umlaufzettel) ------------------------------------------

export type HintId =
  | 'organigramm'
  | 'netzwerk'
  | 'rang2'
  | 'rang3'
  | 'rang4'
  | 'rechnungshof'
  | 'ausschuss'
  | 'lobby'
  | 'wahl'
  | 'projekte'
  | 'beratung'
  | 'affaeren'
  | 'stellenplan';

export interface HintDef {
  readonly id: HintId;
  readonly title: string;
  readonly text: string;
  /** Kapitel der Dienstanweisung zum Weiterlesen. */
  readonly chapter: HelpChapterId;
}

const rank2 = RANKS[1]!;

export const HINTS: Readonly<Record<HintId, HintDef>> = {
  organigramm: {
    id: 'organigramm',
    title: 'ORGA-PLAN 2.0',
    text: `Hier hängen Sie Sachgebiete an Ihr Referat: ${num(SACHGEBIET.slots)} Plätze, das erste für ${money(SACHGEBIET.basePrice)}, jedes verbrennt ${formatRate(SACHGEBIET.rate)}. Eine Zuständigkeit bringt der passenden Kanal-Kategorie +${pct(ORG.responsibilityBonus)}. Jedes Sachgebiet macht Ihr Referat teurer (Parkinson). Das ist Absicht.`,
    chapter: 'organigramm',
  },
  netzwerk: {
    id: 'netzwerk',
    title: 'Netzwerk-Baum',
    text: `Seilschaften gibt es bei jeder Beförderung. Jede je erhaltene bringt +${pct(SEILSCHAFTEN.ratePerSeilschaft)} auf alle Raten, ausgegeben werden sie hier für Kontakte vom Parteibuch bis zur Drehtür. Kontakte bleiben für immer, wie bei echten Netzwerken.`,
    chapter: 'netzwerk',
  },
  rang2: {
    id: 'rang2',
    title: `Ernannt: ${rank2.title}, ${rank2.grade}`,
    text: `Sie verwalten jetzt ${rank2.area}. Neu: ${num(ALL_CHANNELS.filter((c) => c.minRank === rank2.rank).length)} weitere Kanäle und das Organigramm mit Sachgebieten und Planstellen (statt Bürosachbearbeitung). Anträge und Genehmigungen müssen neu gestellt werden. Die Beurteilung beginnt bei null; „übertrifft“ gibt es ab ${money(rank2.appraisal[0])}.`,
    chapter: 'organigramm',
  },
  rang3: {
    id: 'rang3',
    title: `Ernannt: ${rank3.title}, ${rank3.grade}`,
    text: `Sie verwalten jetzt eine ganze Etage. Neu: ${num(ALL_CHANNELS.filter((c) => c.minRank === rank3.rank).length)} weitere Kanäle, Referate mit eigenen Sachgebieten und befristete Arbeitsgruppen. Ihr altes Referat Z 4 bleibt, das Personal wird neu ausgeschrieben. Ein Vorgang deckt jetzt ${money(BALANCE.eurosPerFile * rank3.signing)} ab (Zeichnungsbefugnis). „Übertrifft“ gibt es ab ${money(rank3.appraisal[0])}.`,
    chapter: 'organigramm',
  },
  rang4: {
    id: 'rang4',
    title: `Ernannt: ${rank4.title}, ${rank4.grade}`,
    text: `Sie leiten jetzt einen ganzen Gebäudeflügel. Neu: ${num(ALL_CHANNELS.filter((c) => c.minRank === rank4.rank).length)} weitere Kanäle, Abteilungen mit eigenen Etagen und Stabsstellen direkt unter Ihnen. Ihre Abteilung 2 bleibt im Erdgeschoss, das Personal wird neu ausgeschrieben. Ein Vorgang deckt jetzt ${money(BALANCE.eurosPerFile * rank4.signing)} ab. „Übertrifft“ gibt es ab ${money(rank4.appraisal[0])}.`,
    chapter: 'organigramm',
  },
  rechnungshof: {
    id: 'rechnungshof',
    title: 'Post vom Rechnungshof',
    text: `Sie haben ${gameTime(AUDIT.deadlineSeconds)} für eine Antwort, die Zeit läuft weiter. Wer nicht antwortet, bekommt eine Rüge: +${pct(AUDIT.reprimandScandal)} Skandal und −${pct(AUDIT.reprimandBudgetCut)} auf den nächsten Ansatz. Das Gegengutachten zählt selbst als Abfluss, wird aber mit jedem weiteren im Jahr riskanter.`,
    chapter: 'rechnungshof',
  },
  ausschuss: {
    id: 'ausschuss',
    title: 'Untersuchungsausschuss',
    text: `Der Skandal hat ${pct(1)} erreicht. ${gameTime(SCANDAL.inquirySeconds)} lang verbrennt alles nur ${formatFactor(SCANDAL.inquiryMultiplier)}, danach sinkt der Skandal auf ${pct(SCANDAL.afterInquiry)}. Eine Erinnerungslücke (${num(SCANDAL.memoryGapFiles)} Vorgänge) halbiert die Restdauer.`,
    chapter: 'skandal',
  },
  lobby: LOBBY_HINT,
  wahl: WAHL_HINT,
  projekte: {
    id: 'projekte',
    title: 'PROJEKT-PORTAL',
    text: PROJECT_HINT_TEXT,
    chapter: 'itprojekte',
  },
  beratung: CONSULTING_HINT,
  affaeren: AFFAIR_HINT,
  stellenplan: STAFFING_HINT,
};

export const HINT_IDS: readonly HintId[] = Object.keys(HINTS) as HintId[];
