import {
  BUDGET_FREEZE,
  CARETAKER,
  COALITION_NAME,
  ELECTION,
  JUBILEE_ITEMS,
  PARTY_BY_ID,
  PARTY_IDS,
  YEAR_MODIFIERS,
  type JubileeItemId,
  type MinisterDef,
  type PartyId,
  type YearModifierId,
} from '../content/politics';
import { YEAR_SECONDS } from '../content/balance';
import { dayOfMonth, monthIndex, MONTH_NAMES } from '../core/calendar';
import { formatChange, formatMoney, formatNumber, formatPercent } from '../core/format';
import {
  canBuyJubilee,
  jubileePrice,
  ranking,
  supplementaryAmount,
  supplementaryAvailable,
  type JubileeResult,
} from '../core/politics';
import {
  activeModifiers,
  describePartyEffect,
  halveFactor,
  isCampaign,
  isFrozen,
  isProvisional,
  nextElectionYear,
  type ElectionResult,
  type Leadership,
  type PartyEffectText,
  type PoliticsLogEntry,
} from '../core/politicsEffects';
import type { GameState } from '../core/state';
import type { PartyEffect } from '../content/politics';

/*
 * Ansichtsmodell für Wahlen und Haushaltsereignisse (GDD 2.3): reine Funktionen auf dem Spielstand, damit sich
 * Wahlabend, Koalitionsvertrag, Haushaltsrundschreiben, Anzeige und Chronik ohne DOM testen lassen.
 */

/** Datum im Haushaltsjahr: „28.02.“ */
export function dateIn(year: number, elapsed: number): string {
  const e = Math.min(Math.max(elapsed, 0), YEAR_SECONDS - 1e-6);
  const day = String(dayOfMonth(year, e)).padStart(2, '0');
  const month = String(monthIndex(e) + 1).padStart(2, '0');
  return `${day}.${month}.`;
}

/** Datum, an dem eine Frist in Spielzeit (`until`) abläuft. */
function dateOfMoment(state: GameState, until: number): string {
  return dateIn(state.year, state.elapsedInYear + (until - state.playTime) - 1e-6);
}

// --- Hausleitung ---------------------------------------------------------------------

export interface LeadershipView {
  /** Kürzel für die Anzeige: „PSM“, „PSM + UdT“, „kommissarisch“. */
  readonly abbr: string;
  readonly name: string;
  /** Farbe der (stärkeren) Partei, null = kommissarisch. */
  readonly color: string | null;
  readonly partnerColor: string | null;
  readonly minister: string;
  readonly coalition: boolean;
  readonly since: number;
  /** Jahr der nächsten Wahl (gewählt wird am 31.12.). */
  readonly nextElection: number;
}

export function leadershipView(state: GameState): LeadershipView {
  const l = state.politics.leadership;
  const nextElection = nextElectionYear(state.yearEnd ? state.year + 1 : state.year);
  if (!l.party) {
    return {
      abbr: CARETAKER.abbr,
      name: CARETAKER.name,
      color: null,
      partnerColor: null,
      minister: CARETAKER.minister,
      coalition: false,
      since: l.since,
      nextElection,
    };
  }
  const p = PARTY_BY_ID[l.party];
  const partner = l.partner ? PARTY_BY_ID[l.partner] : null;
  return {
    abbr: partner ? `${p.abbr} + ${partner.abbr}` : p.abbr,
    name: partner ? `${COALITION_NAME} (${p.name}, ${partner.name})` : p.name,
    color: p.color,
    partnerColor: partner?.color ?? null,
    minister: p.minister.name,
    coalition: partner !== null,
    since: l.since,
    nextElection,
  };
}

// --- Anzeige im Haushalt (Chips) --------------------------------------------------------

export type ChipTone = 'info' | 'warn' | 'bad' | 'good';

export interface ModifierChip {
  readonly id: YearModifierId | 'campaign' | 'freeze';
  readonly label: string;
  /** Kurze Erklärung mit Zahlen (im UI über Digits in VT323). */
  readonly detail: string;
  readonly tone: ChipTone;
}

/** Was gerade gilt: Wahlkampf, Haushaltssperre, Rundschreiben des Jahres. */
export function modifierChips(state: GameState): ModifierChip[] {
  if (state.yearEnd) return [];
  const chips: ModifierChip[] = [];
  const p = state.politics;
  if (isCampaign(state)) {
    chips.push({
      id: 'campaign',
      label: 'Wahlkampf',
      detail: `Skandal steigt ×${formatNumber(ELECTION.campaignScandalFactor)} so schnell, Wahl am 31.12.`,
      tone: 'warn',
    });
  }
  if (isFrozen(state)) {
    chips.push({
      id: 'freeze',
      label: BUDGET_FREEZE.name,
      detail: `Keine Käufe und Anträge bis ${dateOfMoment(state, p.freezeUntil)}`,
      tone: 'bad',
    });
  }
  for (const id of activeModifiers(state)) {
    const chip = modifierChip(state, id);
    if (chip) chips.push(chip);
  }
  return chips;
}

function modifierChip(state: GameState, id: YearModifierId): ModifierChip | null {
  const p = state.politics;
  const m = YEAR_MODIFIERS;
  switch (id) {
    case 'provisional':
      if (!isProvisional(state)) return null;
      return {
        id,
        label: m.provisional.name,
        detail: `Bis ${dateOfMoment(state, p.provisionalUntil)}: keine neuen Kanäle und Anträge, laufende Kanäle ${formatChange(m.provisional.rateFactor)}`,
        tone: 'bad',
      };
    case 'supplementary':
      if (p.supplementaryPaid > 0) {
        return {
          id,
          label: m.supplementary.name,
          detail: `${formatMoney(p.supplementaryPaid)} abgerufen, muss bis Silvester abfließen`,
          tone: 'info',
        };
      }
      return {
        id,
        label: m.supplementary.name,
        detail: supplementaryAvailable(state)
          ? `Abrufbar: +${formatMoney(supplementaryAmount(state))}`
          : `Ab ${MONTH_NAMES[m.supplementary.month]} abrufbar: +${formatPercent(m.supplementary.budgetShare, 0)} Ansatz`,
        tone: 'good',
      };
    case 'debtBrake':
      return {
        id,
        label: m.debtBrake.name,
        detail: `Ansatz ${formatChange(m.debtBrake.budgetFactor)}. Je ${formatPercent(m.debtBrake.savingsPerSeilschaft, 0)} Rest am 31.12. eine Seilschaft (höchstens ${formatNumber(m.debtBrake.maxSeilschaften)})`,
        tone: 'warn',
      };
    case 'jubilee':
      return {
        id,
        label: `${m.jubilee.name} (${formatNumber(state.year - m.jubilee.founded)} Jahre BAMA)`,
        detail: 'Festschrift und Festakt einmalig beschaffbar',
        tone: 'good',
      };
  }
}

// --- Jubiläum -------------------------------------------------------------------------

export interface JubileeOffer {
  readonly id: JubileeItemId;
  readonly name: string;
  readonly price: number;
  readonly files: number;
  readonly scandal: number;
  readonly flavor: string;
  readonly status: JubileeResult;
}

/** Sonderausgaben im Jubiläumsjahr (leer, wenn keins ist). */
export function jubileeOffers(state: GameState): JubileeOffer[] {
  if (!activeModifiers(state).includes('jubilee')) return [];
  return JUBILEE_ITEMS.map((j) => ({
    id: j.id,
    name: j.name,
    price: jubileePrice(state, j.id),
    files: j.files,
    scandal: j.scandal,
    flavor: j.flavor,
    status: canBuyJubilee(state, j.id),
  }));
}

// --- Wahlabend -----------------------------------------------------------------------

export interface ElectionStage {
  /** Uhrzeit im Wahlstudio, z. B. „18:00“. */
  readonly time: string;
  readonly label: string;
  readonly shares: Readonly<Record<PartyId, number>>;
}

/** Kleine, feste Abweichung je Partei und Stufe (kein Zufall: der Wahlabend sieht beim Neuladen gleich aus). */
function wobble(year: number, index: number, stage: number): number {
  const x = Math.sin(year * 12.9898 + index * 78.233 + stage * 37.719) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Prognose, Hochrechnung und Endergebnis: Die Balken nähern sich dem Ergebnis an. */
export function electionStages(result: ElectionResult): ElectionStage[] {
  const stages: [string, string, number][] = [
    ['18:00', 'Prognose', 0.04],
    ['20:15', 'Hochrechnung', 0.015],
    ['23:59', 'Vorläufiges amtliches Endergebnis', 0],
  ];
  return stages.map(([time, label, spread], stage) => {
    const raw = {} as Record<PartyId, number>;
    let sum = 0;
    let total = 0;
    PARTY_IDS.forEach((id, i) => {
      const v = Math.max(result.shares[id] + spread * wobble(result.year, i, stage), 0.005);
      raw[id] = v;
      sum += v;
      total += result.shares[id];
    });
    const shares = {} as Record<PartyId, number>;
    for (const id of PARTY_IDS)
      shares[id] = stage === 2 ? result.shares[id] : (raw[id] / sum) * total;
    return { time, label, shares };
  });
}

/** Anteil „Sonstige“ (Rest auf 100 %). */
export function othersShare(result: ElectionResult): number {
  return Math.max(1 - PARTY_IDS.reduce((s, id) => s + result.shares[id], 0), 0);
}

/** Satz unter der Hochrechnung: Wer regiert, und warum. */
export function electionVerdict(result: ElectionResult): string[] {
  const winner = PARTY_BY_ID[result.party];
  const lines: string[] = [];
  if (result.partner) {
    const partner = PARTY_BY_ID[result.partner];
    lines.push(
      `Keine Partei über ${formatPercent(ELECTION.coalitionThreshold, 0)}: ${COALITION_NAME} aus ${winner.abbr} (${formatPercent(result.shares[result.party], 1)}) und ${partner.abbr} (${formatPercent(result.shares[result.partner], 1)}). Alle Wirkungen gelten zur Hälfte.`,
    );
  } else {
    lines.push(
      `Wahlsieg: ${winner.name} (${winner.abbr}) mit ${formatPercent(result.shares[result.party], 1)}. Die Partei stellt die Hausleitung allein.`,
    );
  }
  if (result.recount) {
    lines.push('Parteibuch: Ihr Ortsverband hat nachgezählt. Es gilt die zweite Auszählung.');
  }
  if (result.scandal >= 0.3) {
    lines.push(
      `Ihr Skandal-Höchststand (${formatPercent(result.scandal, 0)}) hat den Sparsamen Stimmen gebracht.`,
    );
  }
  return lines;
}

/** Parteien in der Reihenfolge des Ergebnisses (stärkste zuerst). */
export function electionOrder(result: ElectionResult): PartyId[] {
  return ranking(result.shares);
}

// --- Koalitionsvertrag ---------------------------------------------------------------

export interface ContractParty {
  readonly id: PartyId;
  readonly abbr: string;
  readonly name: string;
  readonly motto: string;
  readonly color: string;
  readonly favorite: string;
  readonly halved: boolean;
  readonly boosts: readonly PartyEffectText[];
  readonly drawbacks: readonly PartyEffectText[];
  /** Schalter, die in der Großen Koalition entfallen. */
  readonly dropped: readonly PartyEffectText[];
}

export interface ContractView {
  readonly title: string;
  /** Laufzeit „2031–2034“. */
  readonly term: string;
  readonly minister: MinisterDef;
  readonly ministerParty: string;
  readonly parties: readonly ContractParty[];
}

function effectTexts(
  effects: readonly PartyEffect[],
  halved: boolean,
): {
  kept: PartyEffectText[];
  dropped: PartyEffectText[];
} {
  const kept: PartyEffectText[] = [];
  const dropped: PartyEffectText[] = [];
  for (const e of effects) {
    if (!('factor' in e)) {
      (halved ? dropped : kept).push(describePartyEffect(e));
    } else {
      kept.push(describePartyEffect(halved ? { ...e, factor: halveFactor(e.factor) } : e));
    }
  }
  return { kept, dropped };
}

function contractParty(id: PartyId, halved: boolean): ContractParty {
  const def = PARTY_BY_ID[id];
  const boosts = effectTexts(def.boosts, halved);
  const drawbacks = effectTexts(def.drawbacks, halved);
  return {
    id,
    abbr: def.abbr,
    name: def.name,
    motto: def.motto,
    color: def.color,
    favorite: def.favorite,
    halved,
    boosts: boosts.kept,
    drawbacks: drawbacks.kept,
    dropped: [...boosts.dropped, ...drawbacks.dropped],
  };
}

/** Koalitionsvertrag einer Hausleitung (null = kommissarisch, kein Vertrag). */
export function contractView(leadership: Leadership): ContractView | null {
  if (!leadership.party) return null;
  const halved = leadership.partner !== null;
  const parties = [contractParty(leadership.party, halved)];
  if (leadership.partner) parties.push(contractParty(leadership.partner, true));
  const lead = PARTY_BY_ID[leadership.party];
  return {
    title: halved ? 'Koalitionsvertrag der Großen Koalition' : 'Koalitionsvertrag',
    term: `${leadership.since}–${leadership.since + ELECTION.termYears - 1}`,
    minister: lead.minister,
    ministerParty: lead.abbr,
    parties,
  };
}

// --- Haushaltsrundschreiben ------------------------------------------------------------

export interface CircularItem {
  readonly id: YearModifierId;
  readonly title: string;
  readonly text: string;
}

export function circularItems(state: GameState): CircularItem[] {
  const m = YEAR_MODIFIERS;
  const cut = state.politics.budgetCut;
  return activeModifiers(state).map((id): CircularItem => {
    switch (id) {
      case 'provisional':
        return {
          id,
          title: m.provisional.name,
          text: `Der Haushalt ${state.year} ist noch nicht beschlossen. Bis Ende Februar sind nur unabweisbare Ausgaben zulässig: keine neuen Kanäle und keine Anträge, begonnene Maßnahmen dürfen fortgeführt werden. Laufende Kanäle verbrennen ${formatChange(m.provisional.rateFactor)}. Personal ist unabweisbar.`,
        };
      case 'supplementary':
        return {
          id,
          title: m.supplementary.name,
          text: `Ab ${MONTH_NAMES[m.supplementary.month]} können Sie einmalig ${formatPercent(m.supplementary.budgetShare, 0)} des Ansatzes nachbewilligt bekommen. Abgerufen erhöht das den Ansatz und muss bis Silvester zusätzlich abfließen.`,
        };
      case 'debtBrake':
        return {
          id,
          title: m.debtBrake.name,
          text:
            (cut
              ? `Ihr Ansatz wurde von ${formatMoney(cut.before)} auf ${formatMoney(cut.after)} gekürzt. `
              : `Der Ansatz sinkt um ${formatPercent(1 - m.debtBrake.budgetFactor, 0)}. `) +
            `Ausnahmsweise wird Sparen belohnt: Je ${formatPercent(m.debtBrake.savingsPerSeilschaft, 0)} des Ansatzes, die am 31.12. übrig sind, gibt es eine Seilschaft, höchstens ${formatNumber(m.debtBrake.maxSeilschaften)}. Der Haushaltsrest kürzt trotzdem den nächsten Ansatz.`,
        };
      case 'jubilee':
        return {
          id,
          title: `${m.jubilee.name}: ${formatNumber(state.year - m.jubilee.founded)} Jahre BAMA`,
          text: `Zum Jubiläum dürfen einmalig eine Festschrift (${formatPercent(JUBILEE_ITEMS[0].budgetShare, 0)} des Ansatzes) und ein Festakt (${formatPercent(JUBILEE_ITEMS[1].budgetShare, 0)}, sichtbar: Skandal +${formatPercent(JUBILEE_ITEMS[1].scandal, 0)}) beschafft werden. Beides zählt als Mittelabfluss.`,
        };
    }
  });
}

/** Globale Minderausgabe der Hausleitung (nicht Schuldenbremse) in diesem Jahr, für das Rundschreiben. */
export function policyCutText(state: GameState): string | null {
  const cut = state.politics.budgetCut;
  if (!cut || cut.year !== state.year || activeModifiers(state).includes('debtBrake')) return null;
  return `Globale Minderausgabe der Hausleitung: Ansatz ${formatMoney(cut.before)} → ${formatMoney(cut.after)}.`;
}

// --- Chronik (Personalakte) -----------------------------------------------------------

export interface ChronicleRow {
  readonly year: number;
  readonly month: string;
  readonly text: string;
  readonly tone: ChipTone;
}

function partyLabel(party: PartyId | undefined, partner: PartyId | null | undefined): string {
  if (!party) return CARETAKER.name;
  const p = PARTY_BY_ID[party];
  return partner
    ? `${COALITION_NAME} ${p.abbr} + ${PARTY_BY_ID[partner].abbr}`
    : `${p.name} (${p.abbr})`;
}

export function chronicleRow(e: PoliticsLogEntry): ChronicleRow {
  const month = MONTH_NAMES[e.month] ?? '';
  const m = YEAR_MODIFIERS;
  switch (e.kind) {
    case 'election':
      return { year: e.year, month, text: `Wahl: ${partyLabel(e.party, e.partner)}`, tone: 'info' };
    case 'provisional':
      return { year: e.year, month, text: m.provisional.name, tone: 'bad' };
    case 'supplementary':
      return {
        year: e.year,
        month,
        text: `${m.supplementary.name}: +${formatMoney(e.amount ?? 0)}`,
        tone: 'good',
      };
    case 'debtBrake':
      return {
        year: e.year,
        month,
        text: `${m.debtBrake.name}: Ansatz ${formatChange(m.debtBrake.budgetFactor)}`,
        tone: 'warn',
      };
    case 'debtBrakeReward': {
      const n = e.amount ?? 0;
      return {
        year: e.year,
        month,
        text: `Sparsamkeit belohnt: ${formatNumber(n)} ${n === 1 ? 'Seilschaft' : 'Seilschaften'}`,
        tone: 'good',
      };
    }
    case 'freeze':
      return { year: e.year, month, text: BUDGET_FREEZE.name, tone: 'bad' };
    case 'jubilee':
      return {
        year: e.year,
        month,
        text: `${m.jubilee.name}: ${formatNumber(e.year - m.jubilee.founded)} Jahre BAMA`,
        tone: 'good',
      };
  }
}

/** Chronik, neueste zuerst. */
export function chronicle(state: GameState): ChronicleRow[] {
  return [...state.politics.log].reverse().map(chronicleRow);
}
