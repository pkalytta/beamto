/**
 * Dienstanweisung, Kapitel zu den Projekten (GDD 4.3, 4.3a), und der Umlaufzettel zum ersten Projekt.
 * Eigene Datei, damit help.ts nur zwei Zeilen dazu braucht. Alle Zahlen kommen aus src/content/projects.ts.
 */
import {
  DELAYS,
  IT_INCIDENTS,
  IT_PHASES,
  MIN_RANK,
  PROJECT_BALANCE,
  PROJECTS,
  VENDORS,
  type ProjectDef,
  type VendorDef,
} from './projects';
import { formatFactor, formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { legacyBaseRate } from '../core/projectRates';
import type { GameState } from '../core/state';
import type { HelpChapter, HelpFact } from './help';

const NBSP = '\u00a0';
const num = formatNumber;
const money = formatMoney;
const pct = (share: number): string => formatPercent(share, 0);
const secs = (seconds: number): string => `${num(seconds)}${NBSP}s`;

function projectFact(p: ProjectDef): HelpFact {
  const time = p.type === 'bau' ? ` · ${secs(p.tempo)} Bauzeit` : '';
  return {
    label: `${p.name} (Rang ${num(p.minRank)})`,
    value: `${money(p.cost)} · ${num(p.files)} V. · ${formatRate(p.rate)}${time}`,
  };
}

function vendorFact(v: VendorDef): HelpFact {
  const extra = v.insolvency ? ' · kann insolvent gehen' : v.inhouse ? ' · ohne Ausschreibung' : '';
  return {
    label: v.name,
    value: `Rate ${formatFactor(v.rate)} · Dauer ${formatFactor(v.tempo)} · Wartung ${formatFactor(v.legacy)} · Vorfälle ${formatFactor(v.incidents)}${extra}`,
  };
}

const IT = (PROJECTS as readonly ProjectDef[]).filter((p) => p.type === 'it');
const BAU = (PROJECTS as readonly ProjectDef[]).filter((p) => p.type === 'bau');
const DEFAULT_VENDOR = VENDORS.find((v) => v.id === PROJECT_BALANCE.defaultVendor);

export const IT_PROJECT_CHAPTER: HelpChapter = {
  id: 'itprojekte',
  number: '17',
  title: 'IT-Projekte und Altsysteme',
  fromRank: MIN_RANK.it,
  intro:
    'Digitalisierung heißt im Amt: Ein Papierprozess wird so lange in Software nachgebaut, bis er langsamer ist als vorher. Das PROJEKT-PORTAL im Haushaltsüberblick führt durch das V-Modell XXL.',
  sections: [
    {
      title: 'Beauftragen',
      text: [
        'Eine Beauftragung kostet einmalig € (zählt als Mittelabfluss) und Vorgänge. Danach verbrennt das Projekt eine eigene Rate, bis es live geht. Jedes Projekt läuft höchstens einmal gleichzeitig.',
        `Ein Nachfolgeprojekt desselben Namens kostet jeweils ${formatFactor(PROJECT_BALANCE.repeatCostGrowth)}. Nach einer Beförderung laufen alle Projekte weiter (Erblast).`,
      ],
      facts: IT.map(projectFact),
    },
    {
      title: 'V-Modell XXL',
      text: [
        'Jedes IT-Projekt durchläuft fünf Phasen. Die Rate hängt von der Phase ab; erst ab der Entwicklung zählt auch der Anbieter.',
      ],
      facts: IT_PHASES.map((ph) => ({
        label: ph.name,
        value: `${secs(ph.seconds)} · ${pct(ph.rateShare)} der Rate`,
      })),
    },
    {
      title: 'Ausschreibung und Anbieterwahl',
      text: [
        `In der Ausschreibung wählen Sie einen Anbieter. Wer nicht entscheidet, bekommt ${secs(PROJECT_BALANCE.vendorDeadlineSeconds)} nach Fristende den Zuschlag nach Aktenlage: ${DEFAULT_VENDOR?.name ?? ''}.`,
        `Behördly kann während Entwicklung und Pilotbetrieb insolvent gehen (im Mittel alle ${secs(Math.round(1 / PROJECT_BALANCE.insolvencyChancePerSecond))}). Das Altsystem bleibt dann ohne Support: Wartung ${formatFactor(PROJECT_BALANCE.orphanMaintenance)}, Vorfälle ${formatFactor(PROJECT_BALANCE.orphanIncidents)}.`,
        `Der IT-Dienstleister des Bundes braucht keine Ausschreibung, aber vor der Entwicklung ${secs(PROJECT_BALANCE.inhouseQueueSeconds)} Warteschlange mit ${pct(PROJECT_BALANCE.inhouseQueueRate)} der Rate.`,
      ],
      facts: (VENDORS as readonly VendorDef[]).map(vendorFact),
    },
    {
      title: 'Ewiger Pilot: Change Request',
      text: [
        `Im Pilotbetrieb läuft ein Go-Live-Countdown. „Change Request einreichen“ setzt ihn zurück und erhöht die Projektrate um je +${pct(PROJECT_BALANCE.changeRequestRate)}. Jeder Change Request kostet ${num(PROJECT_BALANCE.changeRequestFiles)} Vorgänge (jeder weitere ${formatFactor(PROJECT_BALANCE.changeRequestGrowth)}) und +${pct(PROJECT_BALANCE.changeRequestScandal)} Skandal.`,
      ],
      note: 'Ein Projekt, das nie fertig wird, kann auch nie scheitern.',
    },
    {
      title: 'Go-Live, Abbruch, Altsysteme',
      text: [
        `Beim Go-Live endet die Projektrate. Es gibt eine Go-Live-Feier für ${pct(PROJECT_BALANCE.goLiveShare)} der Beauftragungskosten, und ein Altsystem zieht in den Keller. Es kostet für immer Wartung: anfangs ${pct(PROJECT_BALANCE.legacyShare)} der Projektrate (mal Anbieter), danach jedes Haushaltsjahr +${pct(PROJECT_BALANCE.legacyGrowth)}, mit Zinseszins. Wer die alte Programmiersprache noch kann, lässt sich das bezahlen.`,
        `Ein Abbruch kostet +${pct(PROJECT_BALANCE.abortScandal)} Skandal. Auch das abgebrochene Projekt wird Altsystem: Abgeschaltet wird im Amt nichts.`,
      ],
    },
    {
      title: 'IT-Vorfälle',
      text: [
        `Laufende IT-Projekte und Altsysteme haben Vorfälle: im Mittel alle ${secs(Math.round(1 / IT_INCIDENTS.chancePerSecond))} je Projekt, ein Altsystem zählt ${formatFactor(IT_INCIDENTS.legacyWeight)}. Das betroffene System steht still, ${pct(IT_INCIDENTS.savingsShare)} seiner Rate werden eingespart.`,
        `Beheben kostet ${num(IT_INCIDENTS.fixFiles)} Vorgänge oder ${secs(IT_INCIDENTS.fixEuroSeconds)} der Rate des Systems in € (mindestens ${money(IT_INCIDENTS.fixEuroMin)}, zählt als Abfluss). Nach ${secs(IT_INCIDENTS.autoFixSeconds)} schließt der Support das Ticket von selbst.`,
      ],
      note: 'Haben Sie schon versucht, es aus- und wieder einzuschalten? Bitte nicht: Es fährt nicht wieder hoch.',
    },
  ],
  live: (s: GameState) => [
    {
      label: 'Laufende IT-Projekte',
      value: num(s.projects.active.filter((p) => p.type === 'it').length),
    },
    { label: 'Altsysteme im Keller', value: num(s.projects.legacy.length) },
    { label: 'Wartung (Grundrate)', value: formatRate(legacyBaseRate(s)) },
    {
      label: 'Live gegangen / abgebrochen',
      value: `${num(s.projects.stats.goLives)} / ${num(s.projects.stats.aborted)}`,
    },
  ],
};

export const BAU_PROJECT_CHAPTER: HelpChapter = {
  id: 'bauprojekte',
  number: '18',
  title: 'Bau-Großprojekte',
  fromRank: MIN_RANK.bau,
  intro: `Ab Rang ${num(MIN_RANK.bau)} dürfen Sie bauen. Ein Großprojekt ist fertig, wenn das Geld alle ist, und das Geld ist nie alle.`,
  sections: [
    {
      title: 'Baufortschritt',
      text: [
        `Der Fortschrittsbalken wächst von allein. In jedem der ${num(PROJECT_BALANCE.sections)} Bauabschnitte steigt die Rate um +${pct(PROJECT_BALANCE.sectionRate)}.`,
        `Bei 100 % wird eingeweiht: einmalige Einweihungsfeier für ${pct(PROJECT_BALANCE.inaugurationShare)} der Baukosten, eine Ehrennadel, und die Rate endet. Bauprojekte hinterlassen kein Altsystem.`,
      ],
      facts: BAU.map(projectFact),
    },
    {
      title: 'Verzögerungen',
      text: [
        `Verzögerungen setzen den Fortschritt zurück und erhöhen dauerhaft die Rate und den Skandal. Jede weitere Verzögerung desselben Projekts kostet ${formatFactor(PROJECT_BALANCE.delayGrowth)} Vorgänge.`,
      ],
      facts: DELAYS.map((d) => ({
        label: d.name,
        value: `${num(d.files)} V.${d.costShare > 0 ? ` + ${pct(d.costShare)} der Baukosten` : ''} · −${pct(d.setback)} Fortschritt · +${pct(d.rate)} Rate · +${pct(d.scandal)} Skandal`,
      })),
      note: 'Alle Bauvorhaben sind frei erfunden. Ähnlichkeiten mit real existierenden Baustellen sind bedauerlich, aber unvermeidbar.',
    },
    {
      title: 'Schwager im Bauamt',
      text: [
        'Der Netzwerk-Knoten „Schwager im Bauamt“ macht neben den Bau-Kanälen auch die Beauftragung von Bauprojekten billiger. Ein Sachgebiet mit Zuständigkeit Bau erhöht die Rate der Bauprojekte, eines mit Zuständigkeit IT die der IT-Projekte und Altsysteme.',
      ],
    },
  ],
  live: (s: GameState) => [
    {
      label: 'Laufende Baustellen',
      value: num(s.projects.active.filter((p) => p.type === 'bau').length),
    },
    { label: 'Eingeweiht', value: num(s.projects.stats.inaugurated) },
    { label: 'Verzögerungen', value: num(s.projects.stats.delays) },
  ],
};

/** Umlaufzettel beim ersten Öffnen des PROJEKT-PORTALS. */
export const PROJECT_HINT_TEXT = `Projekte kosten einmalig € und Vorgänge und verbrennen dann von allein, Phase für Phase. Im Pilotbetrieb hält „Change Request einreichen“ das Projekt am Leben (+${pct(PROJECT_BALANCE.changeRequestRate)} Rate, +${pct(PROJECT_BALANCE.changeRequestScandal)} Skandal). Nach dem Go-Live bleibt ein Altsystem im Keller und kostet für immer Wartung, jedes Jahr mehr.`;
