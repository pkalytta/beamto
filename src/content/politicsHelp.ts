/**
 * Dienstanweisung, Kapitel „Haushaltsereignisse und Wahljahre“ (GDD 2.3) und der Umlaufzettel zur ersten Wahl.
 * Alle Zahlen kommen aus content/politics.ts, nie abgeschrieben. Eingehängt in content/help.ts.
 */
import { BALANCE } from './balance';
import type { HelpChapter, HelpFact, HintDef } from './help';
import {
  BUDGET_FREEZE,
  CARETAKER,
  COALITION_NAME,
  ELECTION,
  JUBILEE_ITEMS,
  PARTIES,
  PARTY_BY_ID,
  YEAR_MODIFIERS,
  type PartyDef,
} from './politics';
import { formatChange, formatMoney, formatNumber, formatPercent } from '../core/format';
import {
  activeModifiers,
  describePartyEffect,
  nextElectionYear,
  yearIndex,
  type Leadership,
} from '../core/politicsEffects';
import { MONTH_NAMES } from '../core/calendar';

const pct = (share: number): string => formatPercent(share, 0);
const num = formatNumber;
const NBSP = ' ';

/** Erstes Wahljahr (gewählt wird am 31.12.). */
export const FIRST_ELECTION_YEAR = BALANCE.firstYear + ELECTION.firstElectionYearIndex - 1;

/** Erstes Jubiläumsjahr ab Spielbeginn. */
export const FIRST_JUBILEE_YEAR = (() => {
  const { founded, every } = YEAR_MODIFIERS.jubilee;
  const age = BALANCE.firstYear - founded;
  return founded + Math.max(Math.ceil(age / every), 1) * every;
})();

function partyFact(p: PartyDef): HelpFact {
  const effects = (list: PartyDef['boosts']): string =>
    list
      .map((e) => {
        const t = describePartyEffect(e);
        return `${t.label} ${t.value}`;
      })
      .join(', ');
  return {
    label: `${p.name} (${p.abbr})`,
    value: `+ ${effects(p.boosts)} · − ${effects(p.drawbacks)}`,
  };
}

/** „Partei der Sachlichen Mitte (PSM)“ oder „Große Koalition PSM + UdT“. */
function leadershipLabel(l: Leadership): string {
  if (!l.party) return CARETAKER.name;
  const p = PARTY_BY_ID[l.party];
  return l.partner
    ? `${COALITION_NAME} ${p.abbr} + ${PARTY_BY_ID[l.partner].abbr}`
    : `${p.name} (${p.abbr})`;
}

const M = YEAR_MODIFIERS;
const [festschrift, festakt] = JUBILEE_ITEMS;

export const POLITICS_CHAPTER: HelpChapter = {
  id: 'politik',
  number: '2a',
  title: 'Haushaltsereignisse und Wahljahre',
  intro:
    'Über dem BAMA steht das Ministerium, und über dem Ministerium steht eine Partei. Alle vier Jahre wird gewählt, jedes Jahr kommt ein Haushaltsrundschreiben. Beides kann Ihnen helfen, und beides wird es nicht wollen.',
  sections: [
    {
      title: 'Wahlen',
      text: [
        `Gewählt wird alle ${num(ELECTION.termYears)} Haushaltsjahre, erstmals am 31.12.${FIRST_ELECTION_YEAR}, damit der Wahlkampf noch aus dem alten Haushalt bezahlt wird. Bis dahin führt eine kommissarische Hausleitung ohne besondere Wirkungen.`,
        `Wahlkampf: Im Wahljahr ab ${MONTH_NAMES[ELECTION.campaignFromMonth]} steigt der Skandal ${num(ELECTION.campaignScandalFactor)}-mal so schnell. Jede Rauchwolke wird zum Wahlkampfthema.`,
        `Gewürfelt wird mit dem Spiel-Seed: Jede Partei hat ein Grundgewicht, die regierende bekommt +${num(ELECTION.incumbentBonus)} Amtsbonus. Ihr Skandal-Höchststand im Wahljahr stärkt die Sparsamen: je ${pct(1)} Skandal Bewegung Neue Ehrlichkeit +${num(ELECTION.scandalWeight.bne ?? 0)} und Liga für Haushaltsdisziplin +${num(ELECTION.scandalWeight.lhd ?? 0)}.`,
        `Liegt die stärkste Partei unter ${pct(ELECTION.coalitionThreshold)}, regiert eine ${COALITION_NAME} mit der zweitstärksten. Dann gelten die Wirkungen beider Parteien zur Hälfte (×2 wird ×1,5, −20${NBSP}% wird −10${NBSP}%), Schalter wie „Sondermittel gesperrt“ entfallen im Kompromiss.`,
        'Netzwerk „Parteibuch“: Es wird zweimal ausgezählt. Es gilt die Auszählung, unter der Ihre Behörde die höhere Grundrate hat. Der Ortsverband weiß, was gut für Sie ist.',
      ],
      facts: [
        { label: 'Wahlperiode', value: `${num(ELECTION.termYears)} Haushaltsjahre` },
        { label: 'Erste Wahl', value: `31.12.${FIRST_ELECTION_YEAR}` },
        { label: 'Skandal im Wahlkampf', value: `×${num(ELECTION.campaignScandalFactor)}` },
        { label: `${COALITION_NAME} unter`, value: pct(ELECTION.coalitionThreshold) },
      ],
    },
    {
      title: 'Die Parteien',
      text: [
        'Alle Parteien sind erfunden und stehen für Haltungen zum Geldausgeben. Die Hausleitung gilt ab dem 1.1. nach der Wahl für eine ganze Wahlperiode, auch über eine Beförderung hinweg.',
      ],
      facts: PARTIES.map(partyFact),
      note: 'Ähnlichkeiten mit realen Parteien wären ein Versehen und würden umgehend einem Arbeitskreis überwiesen.',
    },
    {
      title: 'Haushaltsrundschreiben',
      text: [
        `Zum Jahreswechsel kann ein Rundschreiben kommen. Die Uhr steht, bis Sie es abgezeichnet haben.`,
        `${M.provisional.name}: Im Jahr nach einer Wahl zu ${pct(M.provisional.chance)}. Bis Ende Februar keine neuen Kanäle und keine Anträge, laufende Kanäle ${formatChange(M.provisional.rateFactor)}. Begonnene Maßnahmen dürfen ausgebaut werden, Personal ist unabweisbar.`,
        `${M.supplementary.name}: Ab Rang ${num(M.supplementary.minRank)} zu ${pct(M.supplementary.chance)}. Ab Juli einmal abrufbar: +${pct(M.supplementary.budgetShare)} des Ansatzes, der bis Silvester zusätzlich abfließen muss. Wer ihn nicht schafft, senkt seine Quote.`,
        `${M.debtBrake.name}: Selten (${pct(M.debtBrake.chance)} je Jahr, unter der Liga für Haushaltsdisziplin doppelt so oft). Ansatz ${formatChange(M.debtBrake.budgetFactor)}. Dafür gibt es je ${pct(M.debtBrake.savingsPerSeilschaft)} des Ansatzes, die am 31.12. übrig sind, eine Seilschaft, höchstens ${num(M.debtBrake.maxSeilschaften)}. Der Rest kürzt trotzdem den nächsten Ansatz: Sie wählen zwischen Karriere und Budget.`,
        `${M.jubilee.name}: Alle ${num(M.jubilee.every)} Jahre seit der Gründung ${M.jubilee.founded}, zuerst ${FIRST_JUBILEE_YEAR}. Einmalig beschaffbar: ${festschrift.name} (${pct(festschrift.budgetShare)} des Ansatzes, ${num(festschrift.files)} Vorgänge) und ${festakt.name} (${pct(festakt.budgetShare)}, ${num(festakt.files)} Vorgänge, Skandal +${pct(festakt.scandal)}).`,
      ],
    },
    {
      title: 'Haushaltssperre',
      text: [
        `Ab ${pct(BUDGET_FREEZE.minScandal)} Skandal kann das Finanzministerium eine Haushaltssperre verhängen (im Mittel alle ${num(Math.round(1 / BUDGET_FREEZE.chancePerSecond))}${NBSP}s, höchstens einmal im Jahr, nur bis Ende ${MONTH_NAMES[BUDGET_FREEZE.lastMonth]}). ${num(BUDGET_FREEZE.seconds / BALANCE.monthSeconds)} Monate lang keine Käufe und keine Anträge. Klicks und laufende Kanäle verbrennen weiter.`,
      ],
      note: 'Nicht zu verwechseln mit der leeren Kasse, die im Amt ebenfalls Haushaltssperre heißt. Beides fühlt sich gleich an.',
    },
  ],
  live: (s) => {
    const facts: HelpFact[] = [
      { label: 'Hausleitung', value: leadershipLabel(s.politics.leadership) },
      {
        label: 'Nächste Wahl',
        value: `31.12.${nextElectionYear(s.yearEnd ? s.year + 1 : s.year)}`,
      },
      { label: 'Haushaltsjahr Nr.', value: num(yearIndex(s.year)) },
    ];
    const active = activeModifiers(s);
    facts.push({
      label: 'Rundschreiben dieses Jahr',
      value: active.length ? active.map((id) => M[id].name).join(', ') : 'keins',
    });
    if (s.politics.budgetCut?.year === s.year) {
      facts.push({
        label: 'Ansatz gekürzt',
        value: `${formatMoney(s.politics.budgetCut.before)} → ${formatMoney(s.politics.budgetCut.after)}`,
      });
    }
    return facts;
  },
};

export const WAHL_HINT: HintDef = {
  id: 'wahl',
  title: 'Wahlkampf! Gewählt wird an Silvester',
  text: `Am Jahresende wird gewählt, welche erfundene Partei das Ministerium führt. Bis dahin steigt der Skandal ${num(ELECTION.campaignScandalFactor)}-mal so schnell, und viel Skandal stärkt die Sparsamen. Die neue Hausleitung bringt für ${num(ELECTION.termYears)} Jahre Vorteile und Nachteile.`,
  chapter: 'politik',
};
