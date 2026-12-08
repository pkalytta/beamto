import { useEffect, useRef, useState } from 'preact/hooks';
import { BALANCE, SCANDAL, YEAR_SECONDS } from '../content/balance';
import { HELP_BY_ID } from '../content/help';
import { APPRAISAL_LABELS, rankDef } from '../content/ranks';
import { explainBudget, type BudgetExplanation } from '../core/budgetExplain';
import { appraisal } from '../core/career';
import { formatFactor, formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { networkCarryOver } from '../core/network';
import { personnelOfficer, playerByline, playerFullName, playerRankTitle } from '../core/names';
import type { YearEndReport } from '../core/state';
import type { GameController } from '../game';
import { promotionOffer, type PromotionOffer } from './careerView';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';
import { CoatOfArms } from './icons';

/** Haushaltsabschlussbericht am 31.12., bei guter Beurteilung mit Ernennungsurkunde (GDD 7, STITCH.md 4.6). */
export function YearEndModal({ game }: { game: GameController }) {
  const r = game.state.yearEnd;
  if (!r) return null;

  const s = game.state;
  const offer = promotionOffer(s);
  const promotion = offer?.kind === 'offer' ? offer : null;
  const level = appraisal(s);

  const complete = r.quota >= 1 - 1e-9;
  const change = r.budget > 0 ? r.nextBudget / r.budget - 1 : 0;
  const rows: [string, string][] = [
    ['Haushaltsansatz', formatMoney(r.budget)],
    ['Mittelabfluss', formatMoney(r.spent)],
    ['Mittelabflussquote', formatPercent(Math.min(r.quota, 9.99), 2)],
    ['Haushaltsrest', formatMoney(r.rest)],
    ['Rügen des Rechnungshofs', String(r.reprimands)],
    ['Höchster Skandalstand', formatPercent(r.peakScandal, 0)],
  ];
  const graubuch = r.peakScandal >= SCANDAL.levelThresholds[1];

  const report = (
    <article
      class={`paper relative w-full p-6 ${
        promotion ? 'max-lg:shadow-none' : 'sheet max-h-full max-w-lg overflow-y-auto'
      }`}
      aria-labelledby="year-end-title"
    >
      <p class="text-sm text-ink-blue">
        Az.: HH-<span class="font-pc text-xl leading-4">{r.year}</span>/ABSCHLUSS
      </p>
      <h2 id="year-end-title" class="font-display text-[24px] leading-7">
        Haushaltsabschlussbericht <span class="font-pc text-[32px]">{r.year}</span>
      </h2>
      <p class="mb-4 text-sm">
        Bundesamt für Mittelabfluss · <Digits text={rankDef(s.rank).areaShort} /> · verantwortlich:{' '}
        {playerByline(s)}
      </p>

      <dl class="mb-2">
        {rows.map(([label, value]) => (
          <div class="flex items-baseline gap-2 py-1">
            <dt>{label}</dt>
            <span class="flex-1 border-b-2 border-dotted border-paper-line" />
            <dd class="font-pc text-xl leading-5 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {/* Prüfstempel unter der Tabelle, damit er keine Zahl verdeckt. */}
      <div class="mb-4 flex justify-end py-2">
        <p
          class={`pointer-events-none -rotate-6 border-[3px] border-double px-3 py-1 text-center font-display text-[24px] leading-7 uppercase max-sm:px-2 max-sm:text-base max-sm:leading-5 ${
            complete ? 'border-stamp-green text-stamp-green' : 'border-stamp-red text-stamp-red'
          }`}
        >
          {complete ? 'Vollständig abgeflossen' : 'Haushaltsrest – Kürzung'}
        </p>
      </div>

      <p class="mb-4 text-sm">
        Beitrag zur dienstlichen Beurteilung:{' '}
        <span class="text-ink-blue italic">„{APPRAISAL_LABELS[level]}“</span>
        {offer?.kind === 'max-rank' && (
          <span class="mt-2 block w-fit -rotate-1 border-2 border-dashed border-stamp-red px-2 py-1 text-stamp-red">
            Stellenplan für Rang <span class="font-pc text-xl leading-4">{s.rank + 1}</span> noch
            nicht genehmigt. Bitte gedulden Sie sich bis zur nächsten Haushaltsaufstellung.
          </span>
        )}
      </p>

      {graubuch && (
        <p class="mb-4 border-2 border-ink bg-pc-face p-2 text-sm">
          <span class="mr-2 bg-ink px-1 font-display text-base text-paper uppercase">Graubuch</span>
          Sie wurden im „Graubuch der Steuerverschwendung“ des Steuerzahlervereins erwähnt.
          Glückwunsch zur Sichtbarkeit.
        </p>
      )}

      <div class="mb-4 border-2 border-ink bg-folder-beige p-3">
        <p class="text-sm">
          Neuer Haushaltsansatz <span class="font-pc text-xl leading-4">{r.year + 1}</span>
          {promotion ? ' (bei Verbleib im Amt)' : ''}:
        </p>
        <p class="font-pc text-[32px] leading-8 tabular-nums">
          {formatMoney(r.nextBudget)}{' '}
          <span class={change >= 0 ? 'text-stamp-green' : 'text-stamp-red'}>
            ({change >= 0 ? '+' : '−'}
            {formatPercent(Math.abs(change), 1)})
          </span>
        </p>
        <p class="mt-1 text-sm text-ink-blue italic">
          {complete
            ? 'Bemerkung des Rechnungshofs: Keine Beanstandungen. Bedauerlicherweise.'
            : 'Bemerkung des Finanzministeriums: Wir danken für Ihre vorbildliche Sparsamkeit.'}
        </p>
        <WhyBudget game={game} report={r} promotion={promotion !== null} />
      </div>

      {promotion && (
        <p class="text-right text-sm text-ink-blue">
          Anlage: Ernennungsurkunde <span class="font-pc text-xl leading-4 lg:hidden">↓</span>
          <span class="font-pc text-xl leading-4 max-lg:hidden">→</span>
        </p>
      )}

      {!promotion && (
        <div class="flex justify-end">
          <button
            type="button"
            class="stamp stamp-green -rotate-1"
            onClick={() => game.startNextYear()}
          >
            <span>Neues Haushaltsjahr beginnen</span>
          </button>
        </div>
      )}
    </article>
  );

  return (
    <div
      class="fixed inset-0 z-10 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby={promotion ? 'promotion-title' : 'year-end-title'}
    >
      {promotion ? (
        <div class="sheet flex max-h-full w-full max-w-5xl items-start gap-4 overflow-y-auto max-lg:flex-col max-lg:gap-0 max-lg:bg-desk-wood max-lg:p-0">
          {report}
          <Ernennungsurkunde game={game} offer={promotion} year={r.year} />
        </div>
      ) : (
        report
      )}
    </div>
  );
}

/** „Warum ist mein Ansatz so?“: der Rechenweg zum neuen Ansatz, aufklappbar (GDD 2.2). */
function WhyBudget({
  game,
  report,
  promotion,
}: {
  game: GameController;
  report: YearEndReport;
  promotion: boolean;
}) {
  const [open, setOpen] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  // Aufgeklappt: die Rechnung ins Bild holen (der Bericht scrollt selbst).
  useEffect(() => {
    if (open) details.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  const e = explainBudget(report, networkCarryOver(game.state));
  return (
    <div class="mt-2 border-t-2 border-dotted border-ink pt-2">
      <button
        type="button"
        class="flex items-center gap-1 text-left text-sm text-ink-blue underline decoration-dotted max-lg:min-h-11"
        aria-expanded={open}
        aria-controls="why-budget"
        onClick={() => setOpen(!open)}
      >
        <span class="font-pc text-xl leading-4 no-underline" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>
        Warum ist mein Ansatz so?
      </button>
      {open && (
        <div id="why-budget" ref={details} class="mt-2" data-testid="why-budget">
          <p class="mb-2 text-sm">
            <Digits text={budgetSummary(e)} />
          </p>
          <dl class="bg-paper px-2 py-1">
            {budgetRows(e).map(([label, value, strong]) => (
              <div
                class={`flex flex-wrap items-baseline gap-x-2 py-0.5 ${
                  strong ? 'border-t-2 border-ink' : ''
                }`}
              >
                <dt class="text-sm">
                  <Digits text={label} />
                </dt>
                <span class="min-w-4 flex-1 border-b-2 border-dotted border-paper-line" />
                <dd class="ml-auto font-pc text-xl leading-5 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {promotion && (
            <p class="mt-2 text-sm">
              Bei einer Beförderung gilt stattdessen der Startansatz des neuen Rangs (siehe
              Ernennungsurkunde).
            </p>
          )}
          <button
            type="button"
            class="mt-2 text-sm text-ink-blue underline decoration-dotted max-lg:min-h-11"
            onClick={() => game.openHelp('haushalt')}
          >
            Dienstanweisung, Abschnitt{' '}
            <span class="font-pc text-xl leading-4">{HELP_BY_ID.haushalt.number}</span>:{' '}
            {HELP_BY_ID.haushalt.title}
          </button>
        </div>
      )}
    </div>
  );
}

/** Ein Satz, was dieses Jahr den Ausschlag gab. */
export function budgetSummary(e: BudgetExplanation): string {
  const demand = e.capacityKnown ? e.demandApplied : e.inferredDemand !== null;
  let text: string;
  if (e.rule === 'growth') {
    text = demand
      ? 'Vollständig abgeflossen, und Ihre Kanäle schaffen sogar mehr: Es gilt die Bedarfsanmeldung.'
      : `Vollständig abgeflossen: Der Abfluss wird ${formatFactor(e.growth)} genommen.${e.growth > BALANCE.budgetGrowth ? ' Das Verdienstkreuz „Lückenloser Mittelabfluss“ legt noch etwas drauf.' : ''}`;
  } else if (demand) {
    text =
      'Trotz Haushaltsrest: Ihre Kanäle melden mehr Bedarf an, als die Kürzung übrig ließe. Es gilt die Bedarfsanmeldung.';
  } else if (e.rule === 'floor') {
    text = `Haushaltsrest: Gekürzt wird auf den Abfluss, aber nicht unter ${formatPercent(BALANCE.budgetFloorShare, 0)} des alten Ansatzes.`;
  } else {
    text = 'Haushaltsrest: Gekürzt wird auf das, was Sie tatsächlich ausgegeben haben.';
  }
  if (e.reprimands > 0) {
    text += ` Danach kürzen ${e.reprimands === 1 ? 'eine Rüge' : `${e.reprimands} Rügen`} des Rechnungshofs.`;
  }
  return text;
}

/** Zeilen der Rechnung: Bezeichnung, Betrag, Summenzeile? */
export function budgetRows(e: BudgetExplanation): [string, string, boolean][] {
  const rows: [string, string, boolean][] = [
    [
      `Quote: ${formatMoney(e.spent)} ÷ ${formatMoney(e.budget)}`,
      formatPercent(Math.min(e.quota, 9.99), 2),
      false,
    ],
  ];
  if (e.rule === 'growth') {
    rows.push([`Abfluss ${formatFactor(e.growth)}`, formatMoney(e.ruleAmount), false]);
  } else if (e.rule === 'floor') {
    rows.push([
      `Kürzung, Untergrenze ${formatPercent(BALANCE.budgetFloorShare, 0)} des Ansatzes`,
      formatMoney(e.ruleAmount),
      false,
    ]);
  } else {
    rows.push(['Kürzung auf den Abfluss', formatMoney(e.ruleAmount), false]);
  }

  let before = e.beforeReprimands;
  if (e.capacityKnown) {
    rows.push([
      `Bedarfsanmeldung: ${formatRate(e.capacity)} × ${formatNumber(YEAR_SECONDS)} s ${formatFactor(BALANCE.capacityBudgetFactor)}`,
      formatMoney(e.demand),
      false,
    ]);
  } else if (e.inferredDemand !== null) {
    before = e.inferredDemand;
    rows.push([
      'Bedarfsanmeldung (Altakte, aus dem Bescheid erschlossen)',
      formatMoney(before),
      false,
    ]);
  } else {
    rows.push(['Bedarfsanmeldung (Altakte)', 'nicht überliefert', false]);
  }
  rows.push(['Maßgeblich: der höhere Betrag', formatMoney(before), true]);

  if (e.reprimands > 0) {
    rows.push([
      `${e.reprimands === 1 ? '1 Rüge' : `${e.reprimands} Rügen`}: ${formatFactor(e.reprimandFactor)}`,
      `−${formatMoney(Math.max(before - e.reportedNextBudget, 0))}`,
      false,
    ]);
  } else {
    rows.push(['Rügen des Rechnungshofs', 'keine', false]);
  }
  rows.push(['Neuer Haushaltsansatz', formatMoney(e.reportedNextBudget), true]);
  if (e.carryShare > 0) {
    rows.push([
      `Ausgabereste übertragen (${formatPercent(e.carryShare, 0)} des Rests)`,
      `+${formatMoney(e.carry)}`,
      false,
    ]);
    rows.push(['In der Kasse am 1. Januar', formatMoney(e.total), true]);
  }
  return rows;
}

type Offer = Extract<PromotionOffer, { kind: 'offer' }>;

/** Ernennungsurkunde: Beförderung annehmen oder im Amt bleiben. */
export function Ernennungsurkunde({
  game,
  offer,
  year,
}: {
  game: GameController;
  offer: Offer;
  year: number;
}) {
  const { to } = offer;
  const s = game.state;
  const rows: [string, string][] = [
    ['Neuer Rang', `${playerRankTitle(s, to.rank)}, ${to.grade}`],
    ['Seilschaften', `+${offer.seilschaften}`],
    [`Startansatz ${year + 1}`, formatMoney(offer.budget)],
  ];
  const staff =
    offer.units === 0
      ? ''
      : offer.keepsStaff
        ? ' (Stellen bleiben besetzt, dank Vetternwirtschaft)'
        : ' (Stellen unbesetzt: Wiederbesetzungssperre)';

  return (
    <article
      class="paper relative w-full p-3 max-lg:shadow-none"
      aria-labelledby="promotion-title"
      data-testid="ernennungsurkunde"
    >
      <div class="border-4 border-double border-ink-blue p-4">
        <header class="flex items-start gap-3">
          <CoatOfArms class="h-12 w-12 shrink-0" />
          <div class="min-w-0">
            <p class="text-sm text-ink-blue">
              Az.: P-<span class="font-pc text-xl leading-4">526 01/{year}</span>/ERNENNUNG
            </p>
            <h2
              id="promotion-title"
              class="flex items-center gap-2 font-display text-[24px] leading-7 sm:text-[32px] sm:leading-8"
            >
              Ernennungsurkunde
              <HelpTip game={game} chapter="befoerderung" />
            </h2>
            <p class="text-sm">Bundesamt für Mittelabfluss · Personalstelle</p>
          </div>
        </header>

        <p class="mt-3 text-sm">Im Namen der Verwaltung wird</p>
        <p class="mt-1 text-center font-display text-base" data-testid="urkunde-name">
          {playerFullName(s)}
        </p>
        <p class="text-sm">
          mit Wirkung zum <span class="font-pc text-xl leading-4">1. Januar {year + 1}</span>{' '}
          übertragen:
        </p>
        <p class="mt-2 text-center font-display text-[24px] leading-7 text-ink-blue">
          {playerRankTitle(s, to.rank)}
        </p>
        <p class="mb-2 text-center font-pc text-xl leading-5">
          Besoldungsgruppe {to.grade} · {to.area}
        </p>
        {to.appointment && (
          <p class="mb-2 text-center text-sm italic">
            <Digits text={to.appointment} />
          </p>
        )}

        <p class="text-sm">
          Dienstliche Beurteilung:{' '}
          <span class="text-ink-blue italic">„{APPRAISAL_LABELS[offer.appraisal]}“</span>.{' '}
          {offer.early
            ? 'Sie werden vorzeitig weggelobt.'
            : 'Sie werden weggelobt. Die Nachfolge übernimmt Ihren bisherigen Titel.'}
        </p>

        <dl class="my-2">
          {rows.map(([label, value]) => (
            <div class="flex items-baseline gap-2 py-0.5">
              <dt class="text-sm">
                <Digits text={label} />
              </dt>
              <span class="flex-1 border-b-2 border-dotted border-paper-line" />
              <dd class="font-pc text-xl leading-5 tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {offer.early && offer.seilschaftenIfOutstanding !== null && (
          <p class="mb-2 border-2 border-dashed border-stamp-red p-2 text-sm" role="note">
            <span class="mr-1 font-display text-base text-stamp-red uppercase">Wegloben:</span>
            weniger Seilschaften. Bei „{APPRAISAL_LABELS[2]}“ (ab{' '}
            <span class="font-pc text-xl leading-4">{formatMoney(offer.from.appraisal[1])}</span> im
            Rang) wären es mindestens{' '}
            <span class="font-pc text-xl leading-4">{offer.seilschaftenIfOutstanding}</span>.
          </p>
        )}

        <div class="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div class="border-2 border-ink bg-folder-beige p-2">
            <p class="font-display text-base">Geht an die Nachfolge</p>
            <p>Kanäle, Anträge und Budget übernimmt die Nachfolge. Skandale auch, zum Glück.</p>
          </div>
          <div class="border-2 border-ink bg-paper p-2">
            <p class="font-display text-base">Bleibt Ihnen</p>
            <p>Verdienstorden, Netzwerk, Personalakte und die Organigramm-Struktur{staff}.</p>
          </div>
        </div>

        <div class="mt-3 flex items-end justify-between gap-2">
          <p class="text-sm">
            <span class="block font-pc text-xl leading-4 whitespace-nowrap">
              Bonn, 31.12.{year}
            </span>
            <span class="block border-t-2 border-ink pt-0.5 text-ink-blue italic">
              i. A. {personnelOfficer(s)}, Personalstelle
            </span>
          </p>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-base whitespace-nowrap text-stamp-red uppercase">
            Zur Unterschrift
          </p>
        </div>

        <div class="mt-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            class="stamp stamp-blue rotate-1"
            onClick={() => game.startNextYear()}
            title="Neues Haushaltsjahr im bisherigen Rang: weiter abfließen lassen, mehr Seilschaften sammeln"
          >
            <span>Im Amt bleiben</span>
          </button>
          <button
            type="button"
            class="stamp stamp-green -rotate-1 px-4 py-2"
            onClick={() => game.promote()}
          >
            <span>Beförderung annehmen</span>
          </button>
        </div>
        <p class="mt-2 text-right text-sm text-ink-blue">
          Im Amt bleiben heißt weitersammeln: Mit jedem weiteren Euro im Rang wachsen die
          Seilschaften.
        </p>
      </div>
    </article>
  );
}
