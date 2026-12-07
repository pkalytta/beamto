import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import type { ChannelCategory } from '../content/channels';
import { ORG, RESPONSIBILITIES } from '../content/org';
import { rankDef } from '../content/ranks';
import { formatChange, formatMoney, formatPercent, formatRate } from '../core/format';
import type { GameController } from '../game';
import { HelpTip } from './HelpTip';
import {
  orgCheckReason,
  orgPlanModel,
  RESPONSIBILITY_OPTIONS,
  responsibilityPreview,
  type OrgPlanModel,
  type OrgSlotRow,
  type OrgUnitRow,
} from './orgPlanModel';

/*
 * „ORGA-PLAN 2.0“ (GDD 8.5): das Organigramm als AmtOS-Programm. Oben grau die Hierarchie, die einem nicht gehört,
 * darunter hervorgehoben der eigene Bereich und seine Sachgebiete. Desktop: Baum mit Linien;
 * mobil (unter 1024 px): Vollbild-Blatt, die Sachgebiete als eingerückte Liste.
 */

/** Graue, fremde Hierarchie über dem eigenen Bereich (Fantasienamen). */
const UPPER: readonly { unit: string; lead: string; note: string }[] = [
  {
    unit: 'Präsidium',
    lead: 'Präsidentin Prof. Dr. Ottilie Siegelbrecht',
    note: 'Termine ab dem übernächsten Haushaltsjahr',
  },
  {
    unit: 'Vizepräsidium',
    lead: 'Vizepräsident Dr. Eberhard Umlauf-Wittkopp',
    note: 'zeichnet mit, liest nicht',
  },
  {
    unit: 'Abteilung 2 „Steuerung und Strategie“',
    lead: 'Abteilungsleiterin Hannelore Tackert',
    note: 'steuert strategisch, strategisch gesteuert',
  },
];

/** In Rang 1 gehört nicht einmal das Referat einem selbst. */
const RANK1_REFERAT = {
  unit: 'Referat Z 4 „Grundsatzfragen des Mittelabflusses“',
  lead: 'Referatsleitung: N. N. (kommissarisch)',
  note: 'Stelle seit 2019 im Umlaufverfahren',
};

const LINE = 'bg-pc-dark';

export function OrgPlan({
  game,
  audio = defaultAudio,
}: {
  game: GameController;
  audio?: AudioController;
}) {
  if (!game.orgPlanOpen.value) return null;
  return <OrgPlanWindow game={game} audio={audio} />;
}

function OrgPlanWindow({ game, audio }: { game: GameController; audio: AudioController }) {
  // Abonniert die UI-Aktualisierung (Komponenten mit Hook-Zustand rendert @preact/signals sonst nicht neu).
  void game.version.value;
  const [selected, setSelected] = useState<number | null>(null);
  const close = (): void => game.closeOrgPlan();

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') game.closeOrgPlan();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  // Papierrascheln beim Öffnen, Musik leiser, solange das Fenster offen ist.
  useEffect(() => audio.openDialog(), [audio]);

  const m = orgPlanModel(game.state);
  const selectedUnit = m.units.find((u) => u.id === selected) ?? null;

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orgplan-title"
    >
      <section class="bevel sheet flex max-h-full w-full max-w-6xl flex-col shadow-hard lg:max-w-[min(96vw,1760px)]">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <OrgIcon />
          <h2 id="orgplan-title" class="min-w-0 flex-1 truncate font-display text-base">
            ORGA-PLAN <span class="font-pc text-xl leading-4">2.0</span> – Organigramm BAMA
          </h2>
          <HelpTip game={game} chapter="organigramm" tone="pc" />
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Organigramm schließen"
            onClick={close}
          >
            ×
          </button>
        </header>

        <div class="flex gap-4 px-2 py-0.5 font-pc text-lg leading-5 text-pc-dark max-lg:hidden">
          <span aria-hidden="true">Datei</span>
          <span aria-hidden="true">Bearbeiten</span>
          <span aria-hidden="true">Ansicht</span>
          <span aria-hidden="true">Umorganisieren (gesperrt)</span>
          <button
            type="button"
            class="px-1 hover:bg-pc-title hover:text-white"
            onClick={() => game.openHelp('organigramm')}
            title="Dienstanweisung: Organigramm und Zuständigkeiten"
          >
            ?
          </button>
        </div>

        <div class="bevel-inset mx-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-white p-4 font-pc lg:px-4 lg:py-3 text-lg leading-5 max-lg:mx-0 max-lg:p-3 lg:mt-0 max-lg:mt-2">
          <Hierarchy rank={m.rank} />
          {m.available ? (
            <>
              <OwnNode m={m} />
              <Children
                items={[
                  ...m.units.map((u): [string, ComponentChildren] => [
                    `u${u.id}`,
                    <UnitBox
                      unit={u}
                      game={game}
                      selected={u.id === selected}
                      onSelect={() => setSelected(u.id === selected ? null : u.id)}
                    />,
                  ]),
                  ...m.slots.map((slot): [string, ComponentChildren] => [
                    `s${slot.index}`,
                    <SlotBox slot={slot} game={game} />,
                  ]),
                ]}
              />
            </>
          ) : (
            <OnlyYou />
          )}
        </div>

        <Summary m={m} />
        <footer class="flex gap-1 px-2 pb-1 font-pc text-base leading-5 text-ink">
          <p class="bevel-inset min-w-0 flex-1 truncate px-2" aria-live="polite">
            {selectedUnit
              ? `Türschild: ${selectedUnit.doorSign} · ${selectedUnit.lead}`
              : m.available
                ? 'Bereit. Sachgebiet antippen, um das Türschild zu lesen.'
                : 'Bereit. Keine Untergebenen gefunden.'}
          </p>
          <p class="bevel-inset shrink-0 px-2 max-lg:hidden">
            Rang {m.rank} · {m.grade}
          </p>
        </footer>
      </section>
    </div>
  );
}

// --- Baum -------------------------------------------------------------------

/** Senkrechte Verbindungslinie zwischen zwei Ebenen (mobil links, Desktop mittig). */
function Stem() {
  return <div class={`h-3 w-0.5 ${LINE} max-lg:ml-4 lg:mx-auto lg:h-4`} aria-hidden="true" />;
}

function GreyNode({ unit, lead, note }: { unit: string; lead: string; note: string }) {
  return (
    <div class="w-full min-w-0 border-2 border-pc-shadow bg-pc-face px-2 py-0.5 text-pc-shadow">
      <p class="truncate text-lg leading-5 text-pc-dark/70">{unit}</p>
      <p class="truncate text-base leading-4">{lead}</p>
      <p class="truncate text-base leading-4 italic max-lg:hidden" title={note}>
        {note}
      </p>
    </div>
  );
}

function Hierarchy({ rank }: { rank: number }) {
  const nodes = rank >= 2 ? UPPER : [...UPPER, RANK1_REFERAT];
  return (
    <div aria-label="Übergeordnete Hierarchie (nicht eigener Bereich)">
      <p class="mb-1 text-base leading-4 text-pc-shadow lg:text-center">
        Nicht eigener Bereich · nur zur Kenntnis
      </p>
      {/* Mobil: senkrecht untereinander */}
      <div class="lg:hidden">
        {nodes.map((n) => (
          <div key={n.unit}>
            <GreyNode {...n} />
            <Stem />
          </div>
        ))}
      </div>
      {/* Desktop (16:9): Dienstweg als Zeile, spart Höhe für die Sachgebiete */}
      <div class="max-lg:hidden">
        <div class="flex items-center justify-center">
          {nodes.map((n, i) => (
            <div key={n.unit} class="flex min-w-0 flex-1 basis-0 items-center lg:max-w-sm">
              {i > 0 && <div class={`h-0.5 w-4 shrink-0 ${LINE}`} aria-hidden="true" />}
              <GreyNode {...n} />
            </div>
          ))}
        </div>
        <Stem />
      </div>
    </div>
  );
}

function OwnLabel() {
  return (
    <p class="border-b-2 border-ink bg-ember px-2 text-base leading-5 text-ink">
      ► eigener Bereich
    </p>
  );
}

function OwnNode({ m }: { m: OrgPlanModel }) {
  return (
    <div class="w-full border-2 border-ink bg-paper text-ink shadow-hard lg:mx-auto lg:max-w-4xl">
      <OwnLabel />
      <div class="flex flex-col gap-1 px-2 py-2 lg:grid lg:grid-cols-2 lg:gap-x-6">
        <p class="text-xl leading-5 lg:col-span-2">{m.ownName}</p>
        <p>
          Leitung: Sie ({m.rankTitle}, {m.grade})
        </p>
        <p class="flex justify-between gap-2">
          <span>Leitungsaufwand</span>
          <span class="text-stamp-green">{formatRate(m.leadRate)}</span>
        </p>
        <details class="text-base leading-5 lg:col-span-2">
          <summary
            class="cursor-pointer text-ink-blue"
            title="Parkinson'sches Gesetz: Die Arbeit dehnt sich aus, bis das Budget alle ist."
          >
            Parkinson-Effekt: {formatChange(1 + m.parkinson)} Leitungsaufwand
          </summary>
          <p class="mt-1 border-l-2 border-paper-line pl-2">
            Jedes besetzte Sachgebiet erhöht den Leitungsaufwand um{' '}
            {formatPercent(ORG.parkinsonPerUnit, 0)}: mehr Jour fixe, mehr Vorzimmer, mehr
            Abstimmungsrunden über die Abstimmungsrunden. Die Arbeit dehnt sich aus, bis das Budget
            alle ist.
          </p>
        </details>
        <p class="text-base leading-4 text-pc-dark italic">
          Türschild: „Bitte nicht klopfen – Grundsatzfrage in Klärung“
        </p>
      </div>
    </div>
  );
}

/** Kinder des eigenen Knotens: Desktop als Spalten mit Querlinie, mobil eingerückt mit Linie links. */
function Children({ items }: { items: readonly [string, ComponentChildren][] }) {
  return (
    <div
      class="lg:grid lg:gap-4 lg:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
      style={{ '--cols': String(Math.max(items.length, 1)) }}
    >
      <div class={`col-span-full mx-auto h-6 w-0.5 ${LINE} max-lg:hidden`} aria-hidden="true" />
      {items.map(([key, item], i) => {
        const first = i === 0;
        const last = i === items.length - 1;
        return (
          <div key={key} class="relative max-lg:pt-3 max-lg:pl-8 lg:pt-6">
            {/* Desktop: Querlinie über die Spalten (inkl. halbem Abstand) und Stich nach unten. */}
            {items.length > 1 && (
              <div
                class={`absolute top-0 h-0.5 ${LINE} max-lg:hidden`}
                style={{
                  left: first ? '50%' : '-8px',
                  right: last ? '50%' : '-8px',
                }}
                aria-hidden="true"
              />
            )}
            <div
              class={`absolute top-0 left-[calc(50%-1px)] h-6 w-0.5 ${LINE} max-lg:hidden`}
              aria-hidden="true"
            />
            {/* Mobil: senkrechte Linie links und Abzweig zum Kästchen. */}
            <div
              class={`absolute top-0 left-4 w-0.5 ${LINE} lg:hidden ${last ? 'h-9' : 'h-full'}`}
              aria-hidden="true"
            />
            <div class={`absolute top-9 left-4 h-0.5 w-4 ${LINE} lg:hidden`} aria-hidden="true" />
            {item}
          </div>
        );
      })}
    </div>
  );
}

// --- Sachgebiete ------------------------------------------------------------

function ResponsibilitySelect({
  game,
  value,
  unitId,
  onChange,
  label,
}: {
  game: GameController;
  value: ChannelCategory | null;
  unitId?: number;
  onChange: (value: ChannelCategory | null) => void;
  label: string;
}) {
  return (
    <label class="flex flex-col gap-0.5">
      <span class="text-base leading-4 text-pc-dark">{label}</span>
      <select
        class="bevel-inset h-8 w-full min-w-0 bg-white px-1 font-pc text-lg leading-5 text-ink max-lg:h-11"
        value={value ?? ''}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const v = e.currentTarget.value;
          onChange(v === '' ? null : (v as ChannelCategory));
        }}
      >
        <option value="">ohne Zuständigkeit</option>
        {RESPONSIBILITY_OPTIONS.map((c) => {
          const p = responsibilityPreview(game.state, c, unitId);
          return (
            <option key={c} value={c}>
              {RESPONSIBILITIES[c].label} ({formatChange(p.factor)}
              {p.duplicate ? ', Doppelzuständigkeit' : ''})
            </option>
          );
        })}
      </select>
    </label>
  );
}

function Value({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <p class="flex justify-between gap-2">
      <span class="text-pc-dark">{label}</span>
      <span class="text-right">{children}</span>
    </p>
  );
}

function UnitBox({
  unit,
  game,
  selected,
  onSelect,
}: {
  unit: OrgUnitRow;
  game: GameController;
  selected: boolean;
  onSelect: () => void;
}) {
  const restaffReason = orgCheckReason(unit.restaffCheck);
  return (
    <article
      class={`relative h-full border-2 border-ink text-ink shadow-hard ${
        unit.staffed ? 'bg-paper' : 'bg-paper-line'
      } ${selected ? 'outline-2 outline-offset-2 outline-ink-blue' : ''}`}
      aria-label={`Sachgebiet ${unit.code}`}
      onClick={onSelect}
    >
      <header class="flex items-baseline justify-between gap-2 border-b-2 border-ink bg-folder-beige px-2 py-0.5">
        <span class="text-xl leading-5">{unit.code}</span>
        {unit.inherited && (
          <span class="text-base leading-4 text-ink-blue">erhalten aus Rang {unit.fromRank}</span>
        )}
      </header>
      <div class="flex flex-col gap-1 p-2">
        <p class="truncate" title={unit.lead}>
          Leitung: {unit.lead}
        </p>
        <Value label="Verbrennung">
          <span class={unit.staffed ? 'text-stamp-green' : 'text-pc-shadow'}>
            {formatRate(unit.rate)}
          </span>
        </Value>
        <Value label="Sachbearbeitung">{formatRate(unit.files, 'Vorgänge/s')}</Value>

        <ResponsibilitySelect
          game={game}
          label="Zuständigkeit"
          value={unit.responsibility}
          unitId={unit.id}
          onChange={(c) => game.setResponsibility(unit.id, c)}
        />
        <p class="text-base leading-5">
          {!unit.responsibility ? (
            <span class="text-pc-dark">Kein Bonus, dafür auch keine Verantwortung.</span>
          ) : !unit.staffed ? (
            <span class="text-pc-dark">Bonus ruht bis zur Wiederbesetzung.</span>
          ) : (
            <>
              {unit.responsibilityLabel}: {formatChange(unit.categoryFactor)}
              {unit.duplicate && (
                <span class="ml-1 inline-block -rotate-2 border-2 border-double border-stamp-red px-1 text-stamp-red">
                  Doppelzuständigkeit
                </span>
              )}
            </>
          )}
        </p>
        {unit.inherited && (
          <p class="text-base leading-5 text-ink-blue">
            Erbhof: {formatChange(1 + ORG.heritagePerUnit)} auf alle Raten, auch unbesetzt.
          </p>
        )}

        {!unit.staffed && (
          <div class="mt-1 flex flex-col items-start gap-1 border-t-2 border-dashed border-pc-shadow pt-2">
            <p class="pointer-events-none -rotate-3 border-[3px] border-double border-stamp-red bg-paper px-2 font-display text-base text-stamp-red uppercase">
              Wiederbesetzungssperre
            </p>
            <button
              type="button"
              class="stamp stamp-blue mt-1 -rotate-1"
              disabled={unit.restaffCheck !== 'ok'}
              onClick={(e) => {
                e.stopPropagation();
                game.restaffUnit(unit.id);
              }}
            >
              <span class="block">Stelle ausschreiben</span>
              <span class="block font-pc text-lg leading-5 normal-case">
                −{formatMoney(unit.restaffPrice)}
              </span>
            </button>
            {restaffReason && <p class="text-base leading-5 text-stamp-red">{restaffReason}</p>}
          </div>
        )}
      </div>
    </article>
  );
}

function SlotBox({ slot, game }: { slot: OrgSlotRow; game: GameController }) {
  const [resp, setResp] = useState<ChannelCategory | null>(null);
  const reason = orgCheckReason(slot.check);

  if (!slot.next) {
    return (
      <div class="flex h-full flex-col gap-1 border-2 border-dashed border-pc-shadow p-2 text-pc-shadow">
        <p class="font-display text-base">Freie Planstelle</p>
        <p>Platz {slot.index} der Leitungsspanne</p>
        <p>voraussichtlich {formatMoney(slot.price)}</p>
        <p class="text-base leading-5 italic">
          Wird der Reihe nach eingerichtet. Das Türschild ist schon bestellt.
        </p>
      </div>
    );
  }

  return (
    <div class="flex h-full flex-col gap-2 border-2 border-dashed border-ink-blue bg-paper/40 p-2 text-ink">
      <p class="font-display text-base text-ink-blue">+ Sachgebiet einrichten</p>
      <Value label="Planstelle">
        <span>{formatMoney(slot.price)}</span>
      </Value>
      <ResponsibilitySelect
        game={game}
        label="Zuständigkeit ab Tag 1"
        value={resp}
        onChange={setResp}
      />
      <button
        type="button"
        class="stamp stamp-green self-start -rotate-1"
        disabled={slot.check !== 'ok'}
        onClick={() => {
          if (game.attachUnit(resp) === 'ok') setResp(null);
        }}
      >
        <span class="block">Einrichten</span>
      </button>
      {reason ? (
        <p class="text-base leading-5 text-stamp-red">{reason}</p>
      ) : (
        <p class="text-base leading-5 text-pc-dark">Kauf zählt als Mittelabfluss.</p>
      )}
    </div>
  );
}

// --- Rang 1 und Summen ------------------------------------------------------

function OnlyYou() {
  const def = rankDef(1);
  return (
    <div class="w-full border-2 border-ink bg-paper text-ink shadow-hard lg:mx-auto lg:max-w-xl">
      <OwnLabel />
      <div class="flex flex-col gap-2 p-3">
        <p class="text-xl leading-5">
          {def.title} · {def.grade} · {def.areaShort}
        </p>
        <p class="font-display text-[24px] leading-7">Es gibt nur dich.</p>
        <p>
          Unterstellt: niemand. Mitzeichnungspflichtig: alle. Sie sind Leitung, Sachbearbeitung und
          Vorzimmer in Personalunion.
        </p>
        <p class="border-t-2 border-dashed border-paper-line pt-2 text-ink-blue">
          Das Organigramm öffnet sich mit der Beförderung zur Referatsleitung (Rang 2). Dann gibt es
          Sachgebiete, Leitungsaufwand und Türschilder.
        </p>
      </div>
    </div>
  );
}

function Summary({ m }: { m: OrgPlanModel }) {
  if (!m.available) return null;
  return (
    <div
      class="mx-2 mt-1 flex flex-wrap gap-1 font-pc text-lg leading-5 text-ink max-lg:mx-0"
      aria-label="Summe Organigramm"
    >
      <p class="bevel-inset px-2">
        Organigramm: <span class="text-stamp-green">{formatRate(m.totalRate)}</span>
      </p>
      <p class="bevel-inset px-2">{formatRate(m.totalFiles, 'Vorgänge/s')}</p>
      <p class="bevel-inset px-2">
        Planstellen {m.staffedCount}/{m.slotCount} besetzt
      </p>
      <p class="bevel-inset px-2" title="Jede OE aus einem früheren Rang: +1 % auf alle Raten">
        Erbhof {formatChange(1 + m.heritageBonus)}
        {m.heritageCount > 0 ? ` (${m.heritageCount} OE)` : ''}
      </p>
    </div>
  );
}

function OrgIcon() {
  return (
    <svg class="h-4 w-4 shrink-0" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="0" width="2" height="2" fill="#FFCF3F" />
      <rect x="3.5" y="2" width="1" height="2" fill="#FFFFFF" />
      <rect x="1" y="3" width="6" height="1" fill="#FFFFFF" />
      <rect x="1" y="3" width="1" height="2" fill="#FFFFFF" />
      <rect x="6" y="3" width="1" height="2" fill="#FFFFFF" />
      <rect x="0" y="5" width="3" height="3" fill="#F3EBD8" />
      <rect x="5" y="5" width="3" height="3" fill="#F3EBD8" />
    </svg>
  );
}
