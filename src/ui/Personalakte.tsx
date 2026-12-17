import { affairNoteStamp, affairNoteText } from './AffairModals';
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { NAME_FORM_LABELS } from '../content/names';
import { playerFormalName, playerFullName, playerRankTitle } from '../core/names';
import { Digits } from './Digits';
import { PlayerNameForm } from './PlayerNameForm';
import {
  ORDER_TIER_NAMES,
  ORDERS,
  type OrderDef,
  type OrderId,
  type OrderTier,
} from '../content/achievements';
import { ORDER_BONUS } from '../content/balance';
import { describeOrderBonus, orderBonuses } from '../core/orderEffects';
import { APPRAISAL_LABELS, rankDef } from '../content/ranks';
import { MONTH_NAMES, monthIndex } from '../core/calendar';
import { hasOrder, orderCount, orderProgress } from '../core/achievements';
import { personnelFileNumber } from '../core/eggs';
import { quota } from '../core/economy';
import { formatMoney, formatNumber, formatPercent } from '../core/format';
import {
  decemberSpent,
  isComplete,
  isGraubuch,
  isPunktlandung,
  lifetimeRecords,
  type YearBest,
} from '../core/history';
import type { GameState, YearRecord } from '../core/state';
import type { GameController } from '../game';
import { SEEN_DETAIL, SEEN_ENTRY, type AttentionScope } from './attention';
import { AttentionDot, useAttention, useIsDesktop, useSeenWhile } from './AttentionDot';
import { mobileTab } from './MobileNav';
import { canPromote } from '../core/career';
import {
  APPRAISAL_SHORT,
  appraisalView,
  rankLabel,
  seilschaftBonus,
  type AppraisalView,
} from './careerView';
import { HelpTip } from './HelpTip';
import { isHandyInquiry } from '../core/consulting';
import { consultingNoteText } from './ConsultingPortal';
import { lobbyNoteText } from './Lobby';
import { OrderMedal, RibbonBar } from './medals';
import { PoliticsChronicle } from './PoliticsCard';
import { projectRecords } from './projectPortalModel';
import { openScoreboard } from './Scoreboard';
import { findRegistration, scoresEnabled } from '../net/scoresClient';

export type AkteTab = 'lebenslauf' | 'beurteilungen' | 'vermerke' | 'orden' | 'rekorde';

/** Aktiver Reiter der Personalakte. Als Signal, damit z. B. die Kopfzeile direkt die Beurteilungen öffnen kann. */
export const akteTab = signal<AkteTab>('lebenslauf');

const TABS: readonly { id: AkteTab; label: string }[] = [
  { id: 'lebenslauf', label: 'Lebenslauf' },
  { id: 'beurteilungen', label: 'Beurteilungen' },
  { id: 'vermerke', label: 'Vermerke' },
  { id: 'orden', label: 'Orden' },
  { id: 'rekorde', label: 'Rekorde' },
];

/** Reiter der Personalakte, mit Hinweis-Punkt, wenn es dort Neues gibt (neuer Orden, Beurteilung, Vermerk). */
function AkteTabButton({
  game,
  id,
  label,
  selected,
  onSelect,
}: {
  game: GameController;
  id: AkteTab;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const fresh = useAttention(game, [`akte.${id}` as AttentionScope], SEEN_DETAIL);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      class={`relative shrink-0 border-2 border-b-0 border-ink px-3 font-display text-base ${
        selected ? 'bg-folder-beige pt-2 pb-1' : 'bg-paper-line py-1 hover:bg-paper'
      }`}
      onClick={onSelect}
    >
      {label}
      {fresh.length > 0 && !selected && <AttentionDot items={fresh} />}
    </button>
  );
}

/** Personalakte (GDD 10.2) als Dialog über dem Spiel (Desktop). */
export function Personalakte({ game }: { game: GameController }) {
  const open = game.personalakteOpen.value;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') game.closePersonalakte();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, game]);

  if (!open) return null;

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalakte-title"
    >
      <div class="flex max-h-full w-full max-w-4xl flex-col">
        <PersonalakteContent game={game} onClose={() => game.closePersonalakte()} />
      </div>
    </div>
  );
}

/**
 * Inhalt der Personalakte: Aktenmappe mit Reitern Lebenslauf, Vermerke, Orden, Rekorde.
 * Lässt sich auch eingebettet zeigen (z. B. im mobilen Reiter „Akte“); ohne `onClose` fehlt das ×.
 * Füllt die Höhe des Elternelements und scrollt innen.
 */
export function PersonalakteContent({
  game,
  onClose,
  embedded = false,
}: {
  game: GameController;
  onClose?: () => void;
  /** Im mobilen Reiter „Akte“ eingebettet: gilt nur als angesehen, wenn der Reiter mobil sichtbar ist. */
  embedded?: boolean;
}) {
  // Abonniert die UI-Aktualisierung: Komponenten mit Hook-Zustand rendert @preact/signals sonst nicht neu.
  void game.version.value;
  const tab = akteTab.value;
  const setTab = (t: AkteTab): void => {
    akteTab.value = t;
  };
  const s = game.state;
  const def = rankDef(s.rank);
  const desktop = useIsDesktop();
  const visible = !embedded || (mobileTab.value === 'akte' && !desktop);
  // Hinweis-Punkte: Aufgeschlagen ist die Akte gesehen, der aktive Reiter auch im Einzelnen.
  useSeenWhile(game, ['akte'], SEEN_ENTRY, visible);
  useSeenWhile(game, [`akte.${tab}` as AttentionScope], SEEN_DETAIL, visible);

  return (
    <section class="flex min-h-0 w-full flex-1 flex-col" aria-labelledby="personalakte-title">
      <nav
        class="flex items-end gap-1 overflow-x-auto px-4 pt-1"
        role="tablist"
        aria-label="Reiter der Personalakte"
      >
        {TABS.map((t) => (
          <AkteTabButton
            game={game}
            id={t.id}
            label={t.label}
            selected={tab === t.id}
            onSelect={() => setTab(t.id)}
          />
        ))}
      </nav>

      <div class="flex min-h-0 flex-1 flex-col border-2 border-ink bg-folder-beige p-3 shadow-hard">
        <header class="mb-3 flex items-start justify-between gap-2">
          <div class="paper px-3 py-1 shadow-none">
            <p class="text-sm text-ink-blue">Az.: {personnelFileNumber(s)}</p>
            <h2 id="personalakte-title" class="font-display text-[24px] leading-7">
              Personalakte
            </h2>
            <p class="font-display text-base leading-5 text-ink-blue" data-testid="akte-name">
              {playerFullName(s)}
            </p>
            <p class="text-sm">
              {playerRankTitle(s)} · <Digits text={def.areaShort} /> · Dienstsitz Bonn
            </p>
          </div>
          <p class="hidden rotate-3 border-[3px] border-double border-stamp-red px-2 font-display text-base text-stamp-red uppercase sm:block">
            Vertraulich – Personalsache
          </p>
          {onClose && (
            <button
              type="button"
              class="bevel h-7 w-7 shrink-0 font-pc text-xl leading-4"
              aria-label="Personalakte schließen"
              onClick={onClose}
            >
              ×
            </button>
          )}
        </header>

        <div class="paper min-h-0 flex-1 overflow-y-auto p-4 shadow-none" role="tabpanel">
          {tab === 'lebenslauf' && (
            <>
              <Stammdaten game={game} />
              <Lebenslauf state={s} />
            </>
          )}
          {tab === 'beurteilungen' && <Beurteilungen game={game} />}
          {tab === 'vermerke' && <Vermerke state={s} />}
          {tab === 'orden' && <Orden state={s} />}
          {tab === 'rekorde' && <Rekorde state={s} />}
        </div>
      </div>
    </section>
  );
}

// --- Stammdaten -------------------------------------------------------------

/** Name, Anrede und Amtsbezeichnung; der Name lässt sich hier jederzeit ändern (GDD 14). */
function Stammdaten({ game }: { game: GameController }) {
  const [editing, setEditing] = useState(false);
  const s = game.state;
  const def = rankDef(s.rank);
  const rows: [string, string][] = [
    ['Name', playerFullName(s)],
    ['Anrede', NAME_FORM_LABELS[s.names.player.form]],
    ['Amtsbezeichnung', playerRankTitle(s)],
  ];
  return (
    <section
      class="mb-4 border-2 border-ink bg-folder-beige p-3"
      aria-labelledby="stammdaten-title"
    >
      <div class="mb-1 flex items-center justify-between gap-2">
        <h3 id="stammdaten-title" class="font-display text-base uppercase">
          Stammdaten
        </h3>
        {!editing && (
          <button
            type="button"
            class="bevel px-3 py-0.5 font-display text-base active:translate-x-px active:translate-y-px"
            onClick={() => setEditing(true)}
          >
            Name ändern
          </button>
        )}
      </div>
      {editing ? (
        <PlayerNameForm
          game={game}
          withTitle
          submitLabel="Umbenennen"
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <dl class="max-w-xl">
          {rows.map(([label, value]) => (
            <div class="flex items-baseline gap-2 py-0.5">
              <dt class="text-sm">{label}</dt>
              <span class="flex-1 border-b-2 border-dotted border-paper-line" />
              <dd class="text-sm">{value}</dd>
            </div>
          ))}
          <div class="flex items-baseline gap-2 py-0.5">
            <dt class="text-sm">Besoldungsgruppe</dt>
            <span class="flex-1 border-b-2 border-dotted border-paper-line" />
            <dd class="font-pc text-xl leading-5">{def.grade}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}

// --- Lebenslauf -------------------------------------------------------------

interface Row {
  year: number;
  budget: number;
  spent: number;
  quota: number;
  december: number;
  reprimands: number;
  scandal: number;
  specialFunds: number;
  clicks: number;
  remarks: { text: string; red: boolean }[];
  running: boolean;
}

function remarks(r: YearRecord): Row['remarks'] {
  const list: Row['remarks'] = [];
  if (isPunktlandung(r)) list.push({ text: 'Punktlandung', red: false });
  else if (isComplete(r)) list.push({ text: 'Abgeflossen', red: false });
  else list.push({ text: 'Kürzung', red: true });
  if (isGraubuch(r.peakScandal)) list.push({ text: 'Graubuch', red: true });
  if (r.inquiries > 0) list.push({ text: 'U-Ausschuss', red: true });
  return list;
}

function rows(s: GameState): Row[] {
  const result: Row[] = s.history.map((r) => ({
    year: r.year,
    budget: r.budget,
    spent: r.spent,
    quota: r.quota,
    december: r.decemberSpent,
    reprimands: r.reprimands,
    scandal: r.peakScandal,
    specialFunds: r.specialFunds,
    clicks: r.clicks,
    remarks: remarks(r),
    running: false,
  }));
  if (!s.yearEnd) {
    result.push({
      year: s.year,
      budget: s.budget,
      spent: s.spentThisYear,
      quota: quota(s.spentThisYear, s.budget),
      december: decemberSpent(s),
      reprimands: s.reprimandsThisYear,
      scandal: s.peakScandalThisYear,
      specialFunds: s.usesThisYear.specialFunds,
      clicks: Math.max(s.clicks - s.stats.clicksAtYearStart, 0),
      remarks: [{ text: 'laufend', red: false }],
      running: true,
    });
  }
  return result;
}

const TH = 'border-b-2 border-ink px-2 py-1 text-left text-sm font-normal whitespace-nowrap';
const TD =
  'border-b border-paper-line px-2 py-0.5 text-right font-pc text-xl leading-6 tabular-nums';

function Lebenslauf({ state }: { state: GameState }) {
  const list = rows(state);
  return (
    <div>
      <h3 class="mb-1 font-display text-base uppercase">Lebenslauf</h3>
      <p class="mb-3 text-sm">
        Dienstlicher Werdegang, je Haushaltsjahr eine Zeile. Angaben ohne Gewähr der Personalstelle.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead>
            <tr>
              <th class={TH}>HJ</th>
              <th class={TH}>Ansatz</th>
              <th class={TH}>Abfluss</th>
              <th class={TH}>Quote</th>
              <th class={TH}>Dezember</th>
              <th class={TH}>Rügen</th>
              <th class={TH}>Skandal</th>
              <th class={TH}>Sonderm.</th>
              <th class={TH}>Scheine</th>
              <th class={TH}>Vermerk</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr class={r.running ? 'text-ink-blue' : ''}>
                <td class={`${TD} text-left`}>{r.year}</td>
                <td class={TD}>{formatMoney(r.budget)}</td>
                <td class={TD}>{formatMoney(r.spent)}</td>
                <td class={TD}>{formatPercent(Math.min(r.quota, 9.99), 2)}</td>
                <td class={TD}>{formatMoney(r.december)}</td>
                <td class={TD}>{r.reprimands}</td>
                <td class={TD}>{formatPercent(r.scandal, 0)}</td>
                <td class={TD}>{r.specialFunds}</td>
                <td class={TD}>{formatNumber(r.clicks)}</td>
                <td class="min-w-28 border-b border-paper-line px-2 py-0.5 text-sm">
                  {r.remarks.map((m, i) => (
                    <span
                      class={`whitespace-nowrap ${m.red ? 'text-stamp-red' : 'text-stamp-green'}`}
                    >
                      {i > 0 && ' · '}
                      {m.text}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {state.history.length === 0 && (
        <p class="mt-3 text-sm text-ink-blue italic">
          Noch kein Haushaltsjahr abgeschlossen. Der Lebenslauf wird am 31.12. fortgeschrieben.
        </p>
      )}
      <PoliticsChronicle state={state} />
    </div>
  );
}

// --- Beurteilungen ---------------------------------------------------------

/**
 * Durchgehender Beurteilungsbalken von 0 bis „herausragend“ mit Strich bei „übertrifft“. Füllt sich stufenlos,
 * damit auch kleine Fortschritte sichtbar sind (die Strecke zwischen den Stufen ist groß).
 */
function AppraisalBar({ view: v }: { view: AppraisalView }) {
  const fill = v.level >= 2 ? 'bg-ember' : v.level >= 1 ? 'bg-term-green' : 'bg-money';
  const pct = (x: number): string => `${(x * 100).toFixed(2)}%`;
  return (
    <div class="mt-1">
      <div
        class="relative h-5 border border-pc-dark bg-pc-dark"
        role="progressbar"
        aria-valuenow={Math.round(v.overall * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Fortschritt der Beurteilung bis „herausragend“"
      >
        <div class={`absolute inset-y-0 left-0 ${fill}`} style={{ width: pct(v.overall) }} />
        <div
          class="absolute -inset-y-1 w-1 bg-ink"
          style={{ left: `calc(${pct(v.goodMark)} - 2px)` }}
          aria-hidden="true"
        />
      </div>
      <div class="relative mt-1 h-4 text-sm leading-4" aria-hidden="true">
        <span class="absolute -translate-x-1/2" style={{ left: pct(v.goodMark) }}>
          {APPRAISAL_SHORT[1]}
        </span>
        <span class="absolute right-0">{APPRAISAL_SHORT[2]}</span>
      </div>
    </div>
  );
}

function Beurteilungen({ game }: { game: GameController }) {
  const state = game.state;
  const v = appraisalView(state);
  const def = rankDef(state.rank);
  const promotable = canPromote(state);
  const promotions = [...state.promotions].reverse();

  return (
    <div>
      <h3 class="mb-1 flex items-center gap-2 font-display text-base uppercase">
        Dienstliche Beurteilung
        <HelpTip game={game} chapter="befoerderung" topic="Beförderung und Beurteilung" />
      </h3>
      <p class="mb-3 text-sm">
        Maßgeblich ist allein der Mittelabfluss im aktuellen Rang. Befördert wird zum Jahreswechsel,
        ab „{APPRAISAL_LABELS[1]}“.
      </p>

      <section
        class="mb-4 border-2 border-ink bg-folder-beige p-3"
        aria-label="Laufende Beurteilung"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-4">
          <p class="text-sm">
            Laufende Beurteilung für {playerFormalName(state)} als {playerRankTitle(state)},{' '}
            <span class="font-pc text-xl leading-4">{def.grade}</span>
          </p>
          <p class="font-pc text-xl leading-6 tabular-nums">
            Abfluss im Rang: {formatMoney(v.rankSpent)}
          </p>
        </div>
        <p class="my-1 -rotate-1 font-display text-[24px] leading-7 text-ink-blue">„{v.label}“</p>
        <AppraisalBar view={v} />
        <p class="mt-1 text-sm">
          {v.next ? (
            <>
              Noch <span class="font-pc text-xl leading-4">{formatMoney(v.next.missing)}</span> bis
              „{v.next.short}“.
            </>
          ) : (
            'Höchste Stufe erreicht. Mehr Lob sieht die Beurteilungsrichtlinie nicht vor.'
          )}{' '}
          {promotable === 'max-rank'
            ? `Stellenplan für Rang ${state.rank + 1} noch nicht genehmigt.`
            : v.level >= 1
              ? 'Beförderung zum nächsten Jahreswechsel möglich.'
              : ''}
        </p>
        <dl class="mt-2 max-w-xl">
          {v.steps.map((step) => (
            <div
              class={`flex items-baseline gap-2 py-0.5 ${step.level === v.level ? 'text-ink-blue' : ''}`}
            >
              <dt class="text-sm">
                {step.level === v.level ? '▸ ' : ''}
                {step.label}
              </dt>
              <span class="flex-1 border-b-2 border-dotted border-paper-line" />
              <dd class="font-pc text-xl leading-6 tabular-nums">
                {step.from > 0 ? `ab ${formatMoney(step.from)}` : 'Grundstufe'}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div class="mb-4 flex flex-wrap items-center gap-3">
        <p class="text-sm">
          Seilschaften: <span class="font-pc text-xl leading-4">{state.seilschaften}</span>{' '}
          verfügbar, <span class="font-pc text-xl leading-4">{state.seilschaftenEarned}</span> je
          erhalten (passiv{' '}
          <span class="font-pc text-xl leading-4">+{formatPercent(seilschaftBonus(state), 0)}</span>{' '}
          auf alle Raten).
        </p>
        <button
          type="button"
          class="bevel px-3 py-0.5 font-display text-base active:translate-x-px active:translate-y-px"
          onClick={() => game.openNetwork()}
        >
          Netzwerk öffnen
        </button>
        <HelpTip game={game} chapter="netzwerk" topic="Seilschaften und Netzwerk-Baum" />
      </div>

      <h4 class="mb-2 border-b-2 border-paper-line font-display text-base">Beförderungen</h4>
      {promotions.length === 0 ? (
        <p class="text-sm text-ink-blue italic">
          Noch keine Beförderung. Die Personalstelle hat Sie aber auf dem Schirm.
        </p>
      ) : (
        <div class="overflow-x-auto">
          <table class="w-full border-collapse">
            <thead>
              <tr>
                <th class={TH}>HJ</th>
                <th class={TH}>Von</th>
                <th class={TH}>Nach</th>
                <th class={TH}>Beurteilung</th>
                <th class={TH}>Abfluss im Rang</th>
                <th class={TH}>Seilsch.</th>
              </tr>
            </thead>
            <tbody>
              {promotions.map((p) => (
                <tr>
                  <td class={`${TD} text-left`}>{p.year}</td>
                  <td class={`${TD} text-left whitespace-nowrap`}>{rankLabel(p.fromRank)}</td>
                  <td class={`${TD} text-left whitespace-nowrap`}>{rankLabel(p.toRank)}</td>
                  <td class="min-w-40 border-b border-paper-line px-2 py-0.5 text-sm">
                    {APPRAISAL_LABELS[p.appraisal as 0 | 1 | 2] ?? APPRAISAL_LABELS[1]}
                  </td>
                  <td class={TD}>{formatMoney(p.rankSpent)}</td>
                  <td class={TD}>+{p.seilschaften}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// --- Vermerke ---------------------------------------------------------------

function Vermerke({ state }: { state: GameState }) {
  const notes = [...state.notes].reverse();
  const peak = (year: number): number =>
    state.history.find((r) => r.year === year)?.peakScandal ?? 0;

  return (
    <div>
      <h3 class="mb-1 font-display text-base uppercase">Vermerke</h3>
      <p class="mb-3 text-sm">
        Graubuch-Erwähnungen, Untersuchungsausschüsse, Lobby-, Berater- und sonstige Affären,
        neueste zuerst.
      </p>
      <ul class="space-y-2">
        {state.inquiry && (
          <Note
            stamp="U-Ausschuss"
            when={`${MONTH_NAMES[monthIndex(state.elapsedInYear)]} ${state.year}`}
          >
            {isHandyInquiry(state)
              ? 'Untersuchungsausschuss „Diensthandy“ tagt. Die Handydaten sind leider gelöscht.'
              : 'Untersuchungsausschuss tagt. Die Amtsleitung bittet um Geduld und Erinnerungsvermögen.'}
          </Note>
        )}
        {notes.map((n) =>
          n.kind === 'graubuch' ? (
            <Note stamp="Graubuch" when={`${n.year}`}>
              Erwähnung im Graubuch der Steuerverschwendung (Skandal-Höchststand{' '}
              <span class="font-pc text-xl leading-4">{formatPercent(peak(n.year), 0)}</span>).
            </Note>
          ) : n.kind === 'berater' ? (
            <Note stamp="Berateraffäre" when={`${MONTH_NAMES[n.month]} ${n.year}`}>
              {consultingNoteText(n)}
            </Note>
          ) : n.kind === 'affaere' ? (
            <Note stamp={affairNoteStamp(n)} when={`${MONTH_NAMES[n.month]} ${n.year}`}>
              {affairNoteText(n)}
            </Note>
          ) : n.kind === 'lobby' ? (
            <Note stamp="Lobbyaffäre" when={`${MONTH_NAMES[n.month]} ${n.year}`}>
              {lobbyNoteText(n)}
            </Note>
          ) : (
            <Note stamp="U-Ausschuss" when={`${MONTH_NAMES[n.month]} ${n.year}`}>
              {n.memoryGap
                ? 'Untersuchungsausschuss überstanden. Erinnerungslücke geltend gemacht.'
                : 'Untersuchungsausschuss überstanden, ohne Erinnerungslücke. An Ihnen bleibt nichts haften.'}
            </Note>
          ),
        )}
      </ul>
      {notes.length === 0 && !state.inquiry && (
        <p class="text-sm text-ink-blue italic">
          Keine Vermerke. Ihre Akte ist so sauber, dass es schon wieder verdächtig ist.
        </p>
      )}
    </div>
  );
}

function Note({
  stamp,
  when,
  children,
}: {
  stamp: string;
  when: string;
  children: ComponentChildren;
}) {
  return (
    <li class="flex items-start gap-3 border-b border-paper-line pb-2">
      <span class="mt-1 w-32 shrink-0 -rotate-3 border-[3px] border-double border-stamp-red text-center font-display text-base text-stamp-red uppercase">
        {stamp}
      </span>
      <div class="min-w-0">
        <p class="font-pc text-xl leading-5 text-ink-blue">{when}</p>
        <p class="text-sm">{children}</p>
      </div>
    </li>
  );
}

// --- Orden ------------------------------------------------------------------

const TIERS: readonly OrderTier[] = ['nadel', 'medaille', 'kreuz'];
const TIER_PLURAL: Readonly<Record<OrderTier, string>> = {
  nadel: 'Ehrennadeln',
  medaille: 'Verdienstmedaillen',
  kreuz: 'Verdienstkreuze am Bande',
};
const MONEY_ORDERS: ReadonlySet<OrderId> = new Set<OrderId>(['schippe', 'schaufel', 'million']);

function Orden({ state }: { state: GameState }) {
  const awarded = ORDERS.filter((o) => hasOrder(state, o.id));
  const n = orderCount(state);
  const b = orderBonuses(state);
  return (
    <div>
      <h3 class="mb-1 font-display text-base uppercase">Verdienstorden</h3>
      <p class="mb-3 text-sm">
        <span class="font-pc text-xl leading-4">
          {n}/{ORDERS.length}
        </span>{' '}
        Orden verliehen. Jede Stufe wirkt anders, dauerhaft und über Beförderungen hinweg.
      </p>

      <dl class="mb-3 border-2 border-ink bg-paper p-2 text-sm" aria-label="Ordensboni">
        <OrderSum label={TIER_PLURAL.nadel} count={b.nadeln}>
          je <Digits text={`+${formatPercent(ORDER_BONUS.filesPerNadel, 0)}`} /> Vorgänge, zusammen{' '}
          <Digits text={`+${formatPercent(b.files - 1, 0)}`} />
        </OrderSum>
        <OrderSum label={TIER_PLURAL.medaille} count={b.medaillen}>
          je <Digits text={`+${formatPercent(ORDER_BONUS.burnPerMedaille, 0)}`} /> Verbrennung,
          zusammen <Digits text={`+${formatPercent(b.burn - 1, 0)}`} />
        </OrderSum>
        <OrderSum label={TIER_PLURAL.kreuz} count={b.kreuze}>
          {b.crossEffects.length === 0 ? (
            <span class="italic">je ein Sondereffekt, noch keiner aktiv</span>
          ) : (
            <ul>
              {b.crossEffects.map((o) => (
                <li>
                  <Digits text={describeOrderBonus(o)} />{' '}
                  <span class="text-ink-blue">({o.name})</span>
                </li>
              ))}
            </ul>
          )}
        </OrderSum>
      </dl>

      <div
        class="mb-4 flex min-h-10 flex-wrap items-center gap-1 border-2 border-ink bg-desk-wood p-2"
        aria-label="Ordensspange"
      >
        {awarded.length === 0 ? (
          <span class="text-sm text-paper italic">Ordensspange noch leer.</span>
        ) : (
          awarded.map((o) => (
            <span title={o.name}>
              <RibbonBar order={o} class="h-4 w-12 border border-ink" />
            </span>
          ))
        )}
      </div>

      {TIERS.map((tier) => (
        <section class="mb-4">
          <h4 class="mb-2 border-b-2 border-paper-line font-display text-base">
            {TIER_PLURAL[tier]}
          </h4>
          <ul class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ORDERS.filter((o) => o.tier === tier).map((o) => (
              <OrderCard state={state} order={o} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function OrderSum({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ComponentChildren;
}) {
  return (
    <div class="flex flex-col gap-x-2 border-b border-paper-line py-1 last:border-b-0 sm:flex-row">
      <dt class="shrink-0 sm:w-56">
        {label} <span class="font-pc text-xl leading-4">{count}</span>
      </dt>
      <dd class="min-w-0 text-stamp-green">{children}</dd>
    </div>
  );
}

function OrderCard({ state, order }: { state: GameState; order: OrderDef }) {
  const id = order.id as OrderId;
  const year = state.orders[id];
  const got = year !== undefined;
  const p = orderProgress(state, id);
  const fmt = MONEY_ORDERS.has(id) ? formatMoney : formatNumber;
  // Versteckte Orden (Easter Eggs) bleiben bis zur Verleihung Verschlusssache.
  const hidden = order.secret === true && !got;

  return (
    <li
      class={`flex gap-3 border-2 p-2 ${got ? 'border-ink bg-paper' : 'border-dashed border-paper-line'}`}
    >
      <OrderMedal order={order} locked={!got} class="h-[75px] w-12 shrink-0" />
      <div class="min-w-0">
        <p class="text-sm text-ink-blue">{ORDER_TIER_NAMES[order.tier]}</p>
        <p class={`font-display text-base leading-5 ${got ? '' : 'text-pc-shadow'}`}>
          {hidden ? 'Verschlusssache' : order.name}
        </p>
        <p class="text-sm leading-4">
          {hidden ? 'Bedingung nur für den Dienstgebrauch (VS-NfD).' : order.text}
        </p>
        {!hidden && (
          <p
            class={`mt-1 text-sm leading-4 font-bold ${got ? 'text-stamp-green' : 'text-pc-shadow'}`}
          >
            <Digits text={describeOrderBonus(order)} />
          </p>
        )}
        {got ? (
          <p class="mt-1 text-sm text-stamp-green">
            Verliehen <span class="font-pc text-xl leading-4">{year}</span> · {order.flavor}
          </p>
        ) : (
          p.goal > 1 && (
            <p class="mt-1 font-pc text-xl leading-5 text-pc-shadow tabular-nums">
              {fmt(p.value)} / {fmt(p.goal)}
            </p>
          )
        )}
      </div>
    </li>
  );
}

// --- Rekorde ----------------------------------------------------------------

function Rekorde({ state }: { state: GameState }) {
  const r = lifetimeRecords(state);
  const withYear = (b: YearBest | null, fmt: (v: number) => string): [string, string | null] =>
    b ? [fmt(b.value), String(b.year)] : ['–', null];

  const list: [string, [string, string | null]][] = [
    ['Abgeschlossene Haushaltsjahre', [formatNumber(r.years), null]],
    ['Davon vollständig abgeflossen', [formatNumber(r.completeYears), null]],
    ['Längste Serie ohne Haushaltsrest', [`${formatNumber(r.bestStreak)} J.`, null]],
    ['Höchster Jahresabfluss', withYear(r.highestSpent, formatMoney)],
    ['Höchster Haushaltsansatz', withYear(r.highestBudget, formatMoney)],
    ['Bester Dezember', withYear(r.bestDecember, formatMoney)],
    ['Meiste Rügen in einem Jahr', withYear(r.mostReprimands, formatNumber)],
    ['Höchster Skandalstand', withYear(r.highestScandal, (v) => formatPercent(v, 0))],
    ['Meiste Sondermittel in einem Jahr', withYear(r.mostSpecialFunds, formatNumber)],
    ['Meiste Scheine in einem Jahr', withYear(r.mostClicks, formatNumber)],
    ['Mittelabfluss insgesamt', [formatMoney(r.totalSpent), null]],
    ['Verbrannte Scheine insgesamt', [formatNumber(r.totalClicks), null]],
    ['Überstandene U-Ausschüsse', [formatNumber(r.inquiries), null]],
    ['Erwähnungen im Graubuch', [formatNumber(r.graubuch), null]],
    ...projectRecords(state),
  ];

  return (
    <div>
      <h3 class="mb-1 font-display text-base uppercase">Rekorde</h3>
      <p class="mb-3 text-sm">Bestwerte über die gesamte Dienstzeit. Rekordjahr in Klammern.</p>
      <dl class="max-w-xl">
        {list.map(([label, [value, year]]) => (
          <div class="flex items-baseline gap-2 py-0.5">
            <dt class="text-sm">{label}</dt>
            <span class="flex-1 border-b-2 border-dotted border-paper-line" />
            <dd class="font-pc text-xl leading-6 tabular-nums">
              {value}
              {year && <span class="text-ink-blue"> ({year})</span>}
            </dd>
          </div>
        ))}
      </dl>
      {scoresEnabled() && <ScoreboardNotice state={state} />}
    </div>
  );
}

/** Hinweis auf die Bestenliste (M10). Gesendet wird erst im Meldebogen, nach ausdrücklichem Klick. */
function ScoreboardNotice({ state }: { state: GameState }) {
  const registration = findRegistration(String(state.names.seed));
  return (
    <section
      class="mt-4 max-w-xl border-2 border-ink bg-folder-beige p-3"
      aria-labelledby="bestenliste-title"
    >
      <h4 id="bestenliste-title" class="font-display text-base uppercase">
        Bestenliste
      </h4>
      <p class="mb-2 text-sm">
        Vergleichen Sie Ihre Rekorde mit anderen Ämtern, unter einem Pseudonym Ihrer Wahl.
        Freiwillig: Übermittelt wird erst, wenn Sie im Meldebogen ausdrücklich auf „Melden“ klicken.
      </p>
      <div class="flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="bevel px-3 py-0.5 font-display text-base active:translate-x-px active:translate-y-px"
          onClick={openScoreboard}
        >
          {registration?.id ? 'Bestenliste öffnen' : 'Zur Bestenliste melden'}
        </button>
        {registration?.id && registration.pseudonym && (
          <span class="text-sm text-stamp-green">
            Gemeldet als <Digits text={registration.pseudonym} />
          </span>
        )}
      </div>
    </section>
  );
}
