/**
 * Dienstanweisung und Umlaufzettel zu den fünf Affären (GDD 14, Sondervorhaben und Affären).
 * Eingebunden in src/content/help.ts. Alle Zahlen kommen aus src/content/affairs.ts.
 */
import { AFFAIR_NAMES, DIVIDENDEN, MASKEN, MAUT, PANZER, SCHIFF, SHIP_PHASES } from './affairs';
import { AUDIT } from './balance';
import { RANKS } from './ranks';
import { affairCount } from '../core/affairsState';
import {
  dividendPayout,
  isCrisisYear,
  mautPlanCost,
  mautSignCost,
  panzerReady,
  panzerRoundCost,
  schiffEstimate,
} from '../core/affairs';
import { formatFactor, formatMoney, formatNumber, formatPercent } from '../core/format';
import type { HelpChapter, HintDef } from './help';

const NBSP = ' ';
const pct = (share: number): string => formatPercent(share, 0);
const seconds = (s: number): string => `${formatNumber(s)}${NBSP}s`;
const shipTotal = SHIP_PHASES.reduce((sum, p) => sum + p.factor, 0);

function rankName(rank: number): string {
  return RANKS[rank - 1]?.title ?? `Rang ${rank}`;
}

export const AFFAIR_HELP_CHAPTER: HelpChapter = {
  id: 'affaeren',
  number: '18b',
  title: 'Sondervorhaben und Affären',
  fromRank: Math.min(MASKEN.minRank, DIVIDENDEN.minRank, SCHIFF.minRank),
  intro:
    'Manche Vorhaben sind zu groß, um zu scheitern, und scheitern trotzdem. Die Sondervorhaben stehen im Projekt-Portal (Reiter „Sondervorhaben“), die übrigen Affären kommen von selbst. Alle Namen sind frei erfunden.',
  sections: [
    {
      title: AFFAIR_NAMES.maut,
      text: [
        `Ab ${rankName(MAUT.minRank)}. Planung und Gesetzgebung kosten ${pct(MAUT.planShare)} des Ansatzes (mindestens ${formatMoney(MAUT.planMin)}) und ${formatNumber(MAUT.planFiles)} Vorgänge. Danach klagt jemand, das Gericht verhandelt ${seconds(MAUT.courtSeconds)}.`,
        `Betreiberverträge vor dem Urteil: ${pct(MAUT.signShare)} des Ansatzes, ${formatNumber(MAUT.signFiles)} Vorgänge, Skandal +${pct(MAUT.signScandal)}. Hält die Abgabe, folgt die Einführung (${pct(MAUT.launchShare)}). Kippt sie („nicht vereinbar mit höherrangigem Recht“), zahlt das Haus ${pct(MAUT.compensationShare)} Entschädigung, ohne Gegenwert, und der Skandal springt auf ${pct(MAUT.failScandal)}: Untersuchungsausschuss.`,
        `Wer abwartet, unterschreibt nach einem positiven Urteil nur noch ${pct(MAUT.lateShare)} und hat kein Risiko. Das Gericht kippt etwa jede ${formatNumber(Math.round(1 / MAUT.failChance))}. Abgabe.`,
      ],
      note: 'Die Nachrichten auf dem Diensthandy zur Vertragsunterzeichnung wurden routinemäßig gelöscht. Routinemäßig bedeutet: rechtzeitig.',
    },
    {
      title: AFFAIR_NAMES.masken,
      text: [
        `Ab ${rankName(MASKEN.minRank)}. Ab dem ${formatNumber(MASKEN.fromYearIndex)}. Haushaltsjahr ist etwa jedes ${formatNumber(Math.round(1 / MASKEN.crisisChance))}. Jahr ein Krisenjahr. Dann meldet sich ein gut vernetztes Vermittlungsbüro im Lobby-Postfach.`,
        `Annehmen: ${pct(MASKEN.priceShare)} des Ansatzes sofort als Abfluss, zum ${formatFactor(MASKEN.markup)} des Listenpreises, ${pct(MASKEN.commissionShare)} davon gehen als Provision an einen Bekannten.`,
        `Die Ware liegt im Keller: ${formatNumber(MASKEN.storageYears)} Jahre lang je ${pct(MASKEN.storageShare)} des Kaufpreises Lagerkosten, danach ${pct(MASKEN.disposalShare)} für die Entsorgung.`,
        `In etwa jedem ${formatNumber(Math.round(1 / MASKEN.leakChance))}. Fall wird die Provision bekannt: Skandal +${pct(MASKEN.affairScandal)}, Lobby-Meter +${pct(MASKEN.affairLobby)}.`,
      ],
    },
    {
      title: AFFAIR_NAMES.dividenden,
      text: [
        `Ab ${rankName(DIVIDENDEN.minRank)} kommt in etwa ${pct(DIVIDENDEN.claimChance)} der Haushaltsjahre ein Antrag auf Erstattung einer Kapitalertragsteuer, die nie gezahlt wurde. Frist: ${seconds(DIVIDENDEN.deadlineSeconds)}, danach gilt er als genehmigt (Genehmigungsfiktion).`,
        `Gründlich prüfen: ${formatNumber(DIVIDENDEN.checkFiles)} Vorgänge plus ${pct(DIVIDENDEN.checkFilesShare)} des Bestands, die Prüfgruppe bremst die Vorgänge ${seconds(DIVIDENDEN.checkSeconds)} lang auf ${pct(DIVIDENDEN.checkFilesFactor)}.`,
        `Bürgernah auszahlen: ${pct(DIVIDENDEN.payoutShare)} des Ansatzes als Abfluss, Skandal +${pct(DIVIDENDEN.payoutScandal)}. Ab der ${formatNumber(DIVIDENDEN.investigationFrom)}. Auszahlung in Folge ermittelt Jahre später die Staatsanwaltschaft: Skandal +${pct(DIVIDENDEN.investigationScandal)} und ${formatNumber(DIVIDENDEN.investigationReprimands)} Rügen (je −${pct(AUDIT.reprimandBudgetCut)} auf den nächsten Ansatz). Eine Prüfung beendet die Serie.`,
      ],
      note: 'Auf Nachfrage im Ausschuss: „Daran habe ich keine Erinnerung.“',
    },
    {
      title: AFFAIR_NAMES.panzer,
      text: [
        `Ab ${rankName(PANZER.minRank)}. Ein Los von ${formatNumber(PANZER.fleet)} Fahrzeugen: ${pct(PANZER.costShare)} des Ansatzes (mindestens ${formatMoney(PANZER.costMin)}), ${formatNumber(PANZER.files)} Vorgänge, Skandal +${pct(PANZER.commissionScandal)}.`,
        `Nach ${seconds(PANZER.deliverySeconds)} wird geliefert, mit ${formatNumber(PANZER.startDefects)} offenen Mängeln. Alle ${seconds(PANZER.roundSeconds)} folgt eine Nachrüstungsrunde (${pct(PANZER.roundShare)} des Ansatzes, Abfluss). Jede ${formatNumber(PANZER.reportEvery)}. Runde meldet die Truppe ihre Einsatzbereitschaft.`,
        `Ausmustern beendet die Nachrüstung, Skandal +${pct(PANZER.decommissionScandal)}.`,
      ],
      note: 'Die Mängelliste wird abgearbeitet. Jede behobene Position erzeugt im Schnitt eine neue.',
    },
    {
      title: AFFAIR_NAMES.schiff,
      text: [
        `Ab ${rankName(SCHIFF.minRank)}. Der Kostenansatz ist klein: ${pct(SCHIFF.estimateShare)} des Ansatzes (mindestens ${formatMoney(SCHIFF.estimateMin)}), ${formatNumber(SCHIFF.files)} Vorgänge.`,
        `Die Sanierung läuft in ${formatNumber(SHIP_PHASES.length)} Werftphasen zu je ${seconds(SCHIFF.phaseSeconds)}. Vor jeder weiteren Phase braucht es einen Nachtrag (Vorgänge, Skandal +${pct(SCHIFF.nachtragScandal)}). Am Ende hat das Schiff das ${formatNumber(shipTotal)}fache des Kostenansatzes gekostet.`,
        `Unterwegs geht die Werft pleite (Skandal +${pct(SCHIFF.insolvencyScandal)}). Nach der Indienststellung gibt es den Orden „Schöner als neu“.`,
      ],
      facts: SHIP_PHASES.map((p, i) => ({
        label: `${formatNumber(i + 1)}. ${p.name}`,
        value: `${formatFactor(p.factor)} Kostenansatz`,
      })),
    },
  ],
  live: (s) => [
    { label: 'Krisenjahr', value: isCrisisYear(s) ? 'ja' : 'nein' },
    { label: 'Planung Infrastrukturabgabe', value: formatMoney(mautPlanCost(s)) },
    { label: 'Betreiberverträge', value: formatMoney(mautSignCost(s)) },
    { label: 'Bürgernahe Auszahlung', value: formatMoney(dividendPayout(s)) },
    { label: 'Auszahlungen in Folge', value: formatNumber(s.affairs.dividends.series) },
    { label: 'Kostenansatz Segelschulschiff', value: formatMoney(schiffEstimate(s)) },
    { label: 'Nachrüstungsrunde', value: formatMoney(panzerRoundCost(s)) },
    {
      label: 'Einsatzbereit',
      value: s.affairs.panzer
        ? `${formatNumber(panzerReady(s))} von ${formatNumber(PANZER.fleet)}`
        : '–',
    },
    { label: 'Beteiligte Affären', value: `${formatNumber(affairCount(s.affairs))} von 5` },
  ],
};

export const AFFAIR_HINT: HintDef = {
  id: 'affaeren',
  title: 'Sondervorhaben',
  text: `Im Projekt-Portal gibt es jetzt Sondervorhaben. Das Segelschulschiff beginnt mit einem kleinen Kostenansatz und endet beim ${formatNumber(shipTotal)}fachen. Prüfen Sie Erstattungsanträge gründlich, auch wenn es Vorgänge kostet.`,
  chapter: 'affaeren',
};
