import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import {
  DELAYS,
  PROJECT_BALANCE,
  VENDORS,
  type ProjectId,
  type VendorDef,
  type VendorId,
} from '../content/projects';
import { globalMultiplier } from '../core/economy';
import { formatMoney, formatNumber, formatRate } from '../core/format';
import {
  fixIncident,
  incidentFixCost,
  incidentOnLegacy,
  incidentText,
  systemName,
} from '../core/itIncidents';
import {
  abortProject,
  canChangeRequest,
  canChooseVendor,
  canDelay,
  changeRequestFiles,
  chooseVendor,
  commissionProject,
  delayCost,
  delayProject,
  fileChangeRequest,
} from '../core/projects';
import { projectsSavingsBaseRate } from '../core/projectRates';
import type { BauProject, ItProject } from '../core/projectState';
import type { GameController } from '../game';
import { SEEN_DETAIL, SEEN_ENTRY, type AttentionScope } from './attention';
import { AttentionDot, attentionSuffix, useAttention, useSeenWhile } from './AttentionDot';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';
import { SpecialProjects } from './SpecialProjects';
import {
  activeRows,
  catalogRows,
  DEFAULT_VENDOR_NOTE,
  legacyRows,
  lockedRows,
  phaseCells,
  PORTAL_TABS,
  totalMaintenance,
  TYPE_LABEL,
  vendorStats,
  type ActiveRow,
  type PortalTab,
} from './projectPortalModel';

/*
 * „PROJEKT-PORTAL“ (GDD 4.3, 4.3a): AmtOS-Programm für IT- und Bauprojekte. Reiter für laufende Projekte
 * (V-Modell-XXL-Zeitstrahl, Go-Live-Countdown, Change Request, Bau-Verzögerungen), den Projektkatalog und das
 * Keller-Inventar der Altsysteme. Dazu die Anbieterwahl als Dialog mit Karten, eine kleine Karte im
 * Haushaltsüberblick als Einstieg und der Toast für IT-Vorfälle. Mobil (unter 1024 px) ist das Fenster ein
 * Vollbild-Blatt; die Karte steckt im Reiter „Haushalt“.
 */

/** Ist das Portal geöffnet? (eigener Zustand, damit game.ts unverändert bleibt) */
export const projectPortalOpen = signal(false);

export function openProjectPortal(game: GameController): void {
  projectPortalOpen.value = true;
  game.showHint('projekte');
}

export function closeProjectPortal(): void {
  projectPortalOpen.value = false;
}

const num = formatNumber;

// --- Einstieg im Haushaltsüberblick -----------------------------------------------

/** Kleine Karte in der rechten Spalte (mobil: Reiter „Haushalt“) mit dem Knopf zum Portal. */
export function ProjectCard({ game }: { game: GameController }) {
  const s = game.state;
  const rows = activeRows(s);
  const legacy = s.projects.legacy.length;
  const fresh = useAttention(game, ['projekte'], SEEN_ENTRY);
  return (
    <article class="paper relative p-3" aria-label="Projekte" data-project-card>
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <header class="mb-2 flex items-center justify-between gap-2 border-b-2 border-paper-line pb-1">
        <h2 class="flex items-center gap-2 font-display text-base uppercase">
          Projekte
          <HelpTip game={game} chapter="itprojekte" topic="IT-Projekte und Altsysteme" />
        </h2>
        <span class="font-pc text-xl leading-5 text-ink-blue">{num(rows.length)} laufend</span>
      </header>
      {rows.length === 0 ? (
        <p class="text-sm text-pc-dark">Keine laufenden Projekte. Die Digitalisierung wartet.</p>
      ) : (
        <ul class="text-sm">
          {rows.slice(0, 3).map((r) => (
            <li class="flex justify-between gap-2 border-b border-paper-line py-1">
              <span class="min-w-0 truncate">
                <Digits text={r.def.short} class="font-pc text-lg leading-4" />
              </span>
              <span
                class={`shrink-0 font-pc text-lg leading-5 ${r.halted ? 'text-stamp-red' : ''}`}
              >
                {r.halted ? 'Störung' : formatRate(r.rate)}
              </span>
            </li>
          ))}
          {rows.length > 3 && (
            <li class="py-1 text-pc-dark">
              und <span class="font-pc text-lg leading-4">{num(rows.length - 3)}</span> weitere
            </li>
          )}
        </ul>
      )}
      <p class="mt-1 flex justify-between gap-2 text-sm">
        <span>
          Keller: <span class="font-pc text-lg leading-4">{num(legacy)}</span> Altsysteme
        </span>
        <span class="font-pc text-lg leading-5">{formatRate(totalMaintenance(s))}</span>
      </p>
      <div class="mt-2 flex justify-center">
        <button
          type="button"
          class="stamp stamp-blue"
          onClick={() => openProjectPortal(game)}
          title={fresh.length > 0 ? attentionSuffix(fresh).trim() : undefined}
          data-open-projects
        >
          <span>Projekt-Portal öffnen</span>
        </button>
      </div>
    </article>
  );
}

// --- Fenster -----------------------------------------------------------------

/** Reiter des Portals, mit Hinweis-Punkt bei Neuem (Zuschlag offen, live gegangen, neu im Katalog). */
function PortalTabButton({
  game,
  id,
  selected,
  onSelect,
  children,
}: {
  game: GameController;
  id: PortalTab;
  selected: boolean;
  onSelect: () => void;
  children: ComponentChildren;
}) {
  const fresh = useAttention(game, [`projekte.${id}` as AttentionScope], SEEN_DETAIL);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      class={`bevel relative px-2 font-pc text-lg leading-6 max-lg:flex-1 max-lg:px-1 max-lg:text-base ${selected ? 'bg-white' : ''}`}
      onClick={onSelect}
      data-portal-tab={id}
    >
      {children}
      {fresh.length > 0 && !selected && <AttentionDot items={fresh} />}
    </button>
  );
}

export function ProjectPortal({
  game,
  audio = defaultAudio,
}: {
  game: GameController;
  audio?: AudioController;
}) {
  if (!projectPortalOpen.value) return null;
  return <PortalWindow game={game} audio={audio} />;
}

function PortalWindow({ game, audio }: { game: GameController; audio: AudioController }) {
  void game.version.value;
  const [tab, setTab] = useState<PortalTab>('laufend');
  const [vendorFor, setVendorFor] = useState<number | null>(null);
  const [confirmAbort, setConfirmAbort] = useState<number | null>(null);
  // Hinweis-Punkte: Geöffnet ist das Portal gesehen, der aktive Reiter auch im Einzelnen.
  useSeenWhile(game, ['projekte'], SEEN_ENTRY);
  useSeenWhile(game, [`projekte.${tab}` as AttentionScope], SEEN_DETAIL);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (vendorFor !== null) setVendorFor(null);
      else closeProjectPortal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [vendorFor]);

  useEffect(() => audio.openDialog(), [audio]);

  const s = game.state;
  const active = activeRows(s);
  // Den Dialog schließen, sobald der Zuschlag nicht mehr möglich ist (z. B. nach Aktenlage vergeben).
  const vendorOpen = vendorFor !== null && canChooseVendor(s, vendorFor);
  const counts: Record<PortalTab, number | null> = {
    laufend: active.length,
    katalog: null,
    keller: s.projects.legacy.length,
    sonder: null,
  };

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-title"
      data-project-portal
    >
      <section class="bevel sheet relative flex max-h-full w-full max-w-5xl flex-col shadow-hard lg:h-[min(88vh,900px)]">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <PortalIcon />
          <h2 id="projects-title" class="min-w-0 flex-1 truncate font-display text-base">
            PROJEKT-PORTAL – V-Modell XXL
          </h2>
          <HelpTip game={game} chapter="itprojekte" tone="pc" />
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Projekt-Portal schließen"
            onClick={closeProjectPortal}
          >
            ×
          </button>
        </header>

        <nav class="flex gap-1 px-2 pt-1" role="tablist" aria-label="Portal-Reiter">
          {PORTAL_TABS.map((t) => (
            <PortalTabButton
              game={game}
              id={t.id}
              selected={tab === t.id}
              onSelect={() => setTab(t.id)}
            >
              <span class="max-lg:hidden">{t.label}</span>
              <span class="lg:hidden">{t.short}</span>
              {counts[t.id] !== null && ` (${num(counts[t.id] ?? 0)})`}
            </PortalTabButton>
          ))}
        </nav>

        <div class="bevel-inset mx-2 mt-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-white p-3 font-pc text-lg leading-5 max-lg:mx-0 max-lg:p-2">
          {tab === 'laufend' && (
            <ActiveList
              game={game}
              rows={active}
              confirmAbort={confirmAbort}
              setConfirmAbort={setConfirmAbort}
              onVendor={setVendorFor}
              onCatalog={() => setTab('katalog')}
            />
          )}
          {tab === 'katalog' && <Catalog game={game} />}
          {tab === 'keller' && <Cellar game={game} />}
          {tab === 'sonder' && <SpecialProjects game={game} />}
        </div>

        <footer class="flex gap-1 px-2 py-1 font-pc text-base leading-5 text-ink">
          <p class="bevel-inset min-w-0 flex-1 truncate px-2" aria-live="polite">
            {s.projects.incident
              ? `STÖRUNG: ${systemName(s, s.projects.incident.target)}`
              : 'Bereit. Alle Systeme laufen (irgendwie).'}
          </p>
          <p class="bevel-inset shrink-0 px-2 max-lg:hidden">
            Wartung Keller {formatRate(totalMaintenance(s))}
          </p>
        </footer>

        {vendorOpen && vendorFor !== null && (
          <VendorDialog game={game} uid={vendorFor} onClose={() => setVendorFor(null)} />
        )}
      </section>
    </div>
  );
}

// --- Laufende Projekte ---------------------------------------------------------

function ActiveList({
  game,
  rows,
  confirmAbort,
  setConfirmAbort,
  onVendor,
  onCatalog,
}: {
  game: GameController;
  rows: readonly ActiveRow[];
  confirmAbort: number | null;
  setConfirmAbort: (uid: number | null) => void;
  onVendor: (uid: number) => void;
  onCatalog: () => void;
}) {
  if (rows.length === 0) {
    return (
      <div class="flex flex-col items-start gap-2">
        <p>Keine laufenden Projekte. Im Projektkatalog warten Vorhaben auf ihre Beauftragung.</p>
        <button type="button" class="bevel px-3 py-1" onClick={onCatalog}>
          Zum Projektkatalog
        </button>
      </div>
    );
  }
  return (
    <ul class="flex flex-col gap-3">
      {rows.map((r) => (
        <li
          key={r.p.uid}
          class={`border-2 p-2 ${r.halted ? 'border-stamp-red' : 'border-pc-shadow'}`}
          data-project={r.def.id}
        >
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <p class="min-w-0 text-xl leading-6 text-ink">{r.def.name}</p>
            <p class="shrink-0 text-ink-blue">
              {TYPE_LABEL[r.p.type]} · {r.halted ? 'steht' : formatRate(r.rate)}
            </p>
          </div>
          {r.p.type === 'it' ? (
            <ItDetails
              game={game}
              row={r}
              p={r.p}
              confirmAbort={confirmAbort}
              setConfirmAbort={setConfirmAbort}
              onVendor={onVendor}
            />
          ) : (
            <BauDetails game={game} row={r} p={r.p} />
          )}
        </li>
      ))}
    </ul>
  );
}

function Timeline({ row }: { row: ActiveRow }) {
  const cells = phaseCells(row.p);
  return (
    <ol class="mt-1 grid grid-cols-5 gap-1" aria-label="V-Modell XXL">
      {cells.map((c, i) => (
        <li class="min-w-0" title={c.name} data-phase={i}>
          <p class={`truncate text-base leading-4 ${c.current ? 'text-ink' : 'text-pc-shadow'}`}>
            {c.short}
          </p>
          <div class="bevel-inset h-3 bg-pc-face">
            <div
              class={`h-full ${c.fill >= 1 ? 'bg-stamp-green' : row.halted ? 'bg-stamp-red' : 'bg-ember'}`}
              style={{ width: `${Math.round(c.fill * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

function ItDetails({
  game,
  row,
  p,
  confirmAbort,
  setConfirmAbort,
  onVendor,
}: {
  game: GameController;
  row: ActiveRow;
  p: ItProject;
  confirmAbort: number | null;
  setConfirmAbort: (uid: number | null) => void;
  onVendor: (uid: number) => void;
}) {
  const s = game.state;
  const crFiles = changeRequestFiles(p);
  const crCheck = canChangeRequest(s, p.uid);
  return (
    <>
      <Timeline row={row} />
      <p class="mt-1 text-base leading-5 text-pc-dark">
        {row.status} · noch {num(row.secondsLeft)} s{row.vendor && ` · ${row.vendor.name}`}
        {p.changeRequests > 0 &&
          ` · ${num(p.changeRequests)} Change Request${p.changeRequests === 1 ? '' : 's'}`}
      </p>
      {row.pilot && (
        <p class="mt-1 flex items-center gap-2" data-golive>
          <span class="bg-term-bg px-2 text-2xl leading-7 text-term-green">
            GO-LIVE T−{num(row.secondsLeft)} s
          </span>
        </p>
      )}
      <div class="mt-2 flex flex-wrap gap-2">
        {row.needsVendor && (
          <button
            type="button"
            class="stamp stamp-blue"
            onClick={() => onVendor(p.uid)}
            disabled={!!s.yearEnd}
          >
            <span>Anbieter wählen</span>
          </button>
        )}
        {row.pilot && (
          <button
            type="button"
            class="stamp stamp-green"
            disabled={crCheck !== 'ok'}
            onClick={() => game.run((st) => fileChangeRequest(st, p.uid))}
            title={`+${Math.round(PROJECT_BALANCE.changeRequestRate * 100)} % Rate, +${Math.round(PROJECT_BALANCE.changeRequestScandal * 100)} % Skandal`}
            data-change-request
          >
            <span>Change Request einreichen</span>
            <span class="ml-1 font-pc text-lg leading-4 normal-case">({num(crFiles)} V.)</span>
          </button>
        )}
        {confirmAbort === p.uid ? (
          <span class="flex items-center gap-1">
            <span>Wirklich abbrechen?</span>
            <button
              type="button"
              class="bevel px-2"
              onClick={() => {
                game.run((st) => abortProject(st, p.uid));
                setConfirmAbort(null);
              }}
            >
              Ja
            </button>
            <button type="button" class="bevel px-2" onClick={() => setConfirmAbort(null)}>
              Nein
            </button>
          </span>
        ) : (
          <button
            type="button"
            class="bevel px-2 text-base"
            disabled={!!s.yearEnd}
            onClick={() => setConfirmAbort(p.uid)}
            title={`Wird trotzdem Altsystem. +${Math.round(PROJECT_BALANCE.abortScandal * 100)} % Skandal`}
          >
            Projekt abbrechen
          </button>
        )}
      </div>
    </>
  );
}

function BauDetails({ game, row, p }: { game: GameController; row: ActiveRow; p: BauProject }) {
  const s = game.state;
  const sections = PROJECT_BALANCE.sections;
  return (
    <>
      <div class="mt-1 bevel-inset relative h-4 bg-pc-face" aria-label="Baufortschritt">
        <div
          class={`h-full ${row.halted ? 'bg-stamp-red' : 'bg-ember'}`}
          style={{ width: `${Math.round(p.progress * 100)}%` }}
        />
        {Array.from({ length: sections - 1 }, (_, i) => (
          <span
            class="absolute top-0 h-full w-0.5 bg-pc-dark"
            style={{ left: `${((i + 1) / sections) * 100}%` }}
            aria-hidden="true"
          />
        ))}
      </div>
      <p class="mt-1 text-base leading-5 text-pc-dark">
        {row.status} · Bauabschnitt {num(row.section + 1)} von {num(sections)} ·{' '}
        {num(Math.floor(p.progress * 100))} % · Einweihung in {num(row.secondsLeft)} s
        {p.delays > 0 && ` · ${num(p.delays)} ${p.delays === 1 ? 'Verzögerung' : 'Verzögerungen'}`}
      </p>
      <div class="mt-2 flex flex-wrap gap-2">
        {DELAYS.map((d) => {
          const cost = delayCost(p, d.id);
          const ok = canDelay(s, p.uid, d.id) === 'ok';
          return (
            <button
              type="button"
              class="bevel px-2 text-base leading-5"
              disabled={!ok}
              title={d.flavor}
              onClick={() => game.run((st) => delayProject(st, p.uid, d.id))}
              data-delay={d.id}
            >
              {d.name} ({num(cost.files)} V.{cost.euros > 0 ? ` + ${formatMoney(cost.euros)}` : ''})
            </button>
          );
        })}
      </div>
    </>
  );
}

// --- Katalog -----------------------------------------------------------------

function Catalog({ game }: { game: GameController }) {
  const s = game.state;
  const rows = catalogRows(s);
  const locked = lockedRows(s);
  return (
    <div class="flex flex-col gap-3">
      <ul class="grid gap-2 lg:grid-cols-2">
        {rows.map((r) => (
          <li class="flex flex-col border-2 border-pc-shadow p-2" data-catalog={r.def.id}>
            <p class="text-xl leading-6 text-ink">{r.def.name}</p>
            <p class="text-base leading-5 text-pc-dark">
              {TYPE_LABEL[r.def.type]} · {r.def.flavor}
            </p>
            <p class="mt-1 text-base leading-5">
              {formatMoney(r.cost)} · {num(r.files)} Vorgänge · Grundrate {formatRate(r.rate)}
              {r.def.type === 'bau' && ` · ${num(r.def.tempo)} s Bauzeit`}
              {r.commissioned > 0 && ` · ${num(r.commissioned)}× beauftragt`}
            </p>
            <div class="mt-auto flex items-center justify-between gap-2 pt-2">
              <span class="text-base text-stamp-red">{r.reason ?? ''}</span>
              <button
                type="button"
                class="stamp stamp-red"
                disabled={r.check !== 'ok'}
                onClick={() => game.run((st) => commissionProject(st, r.def.id as ProjectId))}
                data-commission={r.def.id}
              >
                <span>Beauftragen</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      {locked.length > 0 && (
        <>
          <p class="text-base text-pc-shadow">In höheren Rängen (zur Kenntnis):</p>
          <ul class="grid gap-1 lg:grid-cols-2">
            {locked.map((d) => (
              <li class="flex justify-between gap-2 border border-pc-face bg-pc-face/40 px-2 text-base leading-6 text-pc-shadow">
                <span class="min-w-0 truncate">
                  {d.name} ({TYPE_LABEL[d.type]})
                </span>
                <span class="shrink-0">ab Rang {num(d.minRank)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// --- Keller ------------------------------------------------------------------

function Cellar({ game }: { game: GameController }) {
  const s = game.state;
  const rows = legacyRows(s);
  return (
    <div>
      <p class="mb-2 flex flex-wrap justify-between gap-2 border-b-2 border-pc-shadow pb-1">
        <span>Keller-Inventar · {num(rows.length)} Altsysteme</span>
        <span class="text-stamp-green">Wartung gesamt {formatRate(totalMaintenance(s))}</span>
      </p>
      {rows.length === 0 ? (
        <p class="text-pc-dark">
          Der Keller ist leer. Nach dem ersten Go-Live zieht hier ein Altsystem ein, für immer.
        </p>
      ) : (
        <table class="w-full text-base leading-5">
          <thead>
            <tr class="text-left text-pc-shadow">
              <th class="font-normal">System</th>
              <th class="font-normal max-lg:hidden">Anbieter</th>
              <th class="font-normal max-lg:hidden">seit</th>
              <th class="font-normal">Status</th>
              <th class="text-right font-normal">Wartung</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr class="border-t border-pc-face" data-legacy={r.l.uid}>
                <td class="py-0.5 pr-2">{r.name}</td>
                <td class="pr-2 max-lg:hidden">{r.vendor}</td>
                <td class="pr-2 max-lg:hidden">{r.l.since}</td>
                <td class={`pr-2 ${r.l.orphaned || r.halted ? 'text-stamp-red' : ''}`}>
                  {r.halted ? 'Störung' : r.state}
                </td>
                <td class="text-right whitespace-nowrap">{formatRate(r.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// --- Anbieterwahl ----------------------------------------------------------------

function VendorDialog({
  game,
  uid,
  onClose,
}: {
  game: GameController;
  uid: number;
  onClose: () => void;
}) {
  const name = systemName(game.state, uid);
  const pick = (id: VendorId): void => {
    game.run((st) => chooseVendor(st, uid, id));
    onClose();
  };
  return (
    <div
      class="absolute inset-0 z-10 flex items-center justify-center bg-black/40 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-title"
      data-vendor-dialog
    >
      <section class="bevel flex max-h-full w-full max-w-5xl flex-col shadow-hard max-lg:h-full">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <h3 id="vendor-title" class="min-w-0 flex-1 truncate font-pc text-lg leading-5">
            Vergabe: {name}
          </h3>
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Vergabe schließen"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <p class="px-2 py-1 font-pc text-base leading-5">{DEFAULT_VENDOR_NOTE}</p>
        <ul class="grid min-h-0 flex-1 gap-2 overflow-y-auto px-2 pb-2 lg:grid-cols-5">
          {(VENDORS as readonly VendorDef[]).map((v) => (
            <VendorCard vendor={v} onPick={() => pick(v.id as VendorId)} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function VendorCard({ vendor, onPick }: { vendor: VendorDef; onPick: () => void }) {
  return (
    <li class="paper flex flex-col p-2" data-vendor={vendor.id}>
      <p class="font-display text-base leading-5">
        <Digits text={vendor.name} />
      </p>
      <p class="mb-1 text-sm leading-4 text-pc-dark italic">
        <Digits text={vendor.tagline} class="font-pc text-base leading-3" />
      </p>
      <dl class="font-pc text-base leading-5">
        {vendorStats(vendor).map((st) => (
          <div class="flex justify-between gap-2 border-b border-paper-line">
            <dt>{st.label}</dt>
            <dd
              class={
                st.good === true ? 'text-stamp-green' : st.good === false ? 'text-stamp-red' : ''
              }
            >
              {st.value}
            </dd>
          </div>
        ))}
      </dl>
      <ul class="mt-1 text-sm leading-4">
        {vendor.pros.map((p) => (
          <li class="text-stamp-green">+ {p}</li>
        ))}
        {vendor.cons.map((c) => (
          <li class="text-stamp-red">− {c}</li>
        ))}
      </ul>
      <div class="mt-auto flex justify-center pt-2">
        <button type="button" class="stamp stamp-green" onClick={onPick}>
          <span>Zuschlag</span>
        </button>
      </div>
    </li>
  );
}

// --- IT-Vorfall ---------------------------------------------------------------------

/** Toast für IT-Vorfälle (Muster: AccidentToast). Steht im selben Container wie der Effizienz-Unfall. */
export function IncidentToast({ game }: { game: GameController }) {
  const s = game.state;
  const inc = s.projects.incident;
  const text = incidentText(s);
  if (!inc || !text || s.yearEnd) return null;
  const left = Math.max(Math.ceil(inc.until - s.playTime), 0);
  const cost = incidentFixCost(s);
  const saving = projectsSavingsBaseRate(s) * globalMultiplier(s);
  const where = incidentOnLegacy(s) ? 'Altsystem' : 'Projekt';
  // Mobil nicht zwei Meldungen nebeneinander: Der Effizienz-Unfall hat Vorrang.
  const hideMobile = s.accident ? 'max-lg:hidden' : '';

  return (
    <div
      class={`bevel w-80 max-w-[calc(100vw-2rem)] shadow-hard max-lg:w-full lg:mt-2 ${hideMobile}`}
      role="alert"
      data-incident
    >
      <div class="flex items-center justify-between bg-pc-title px-2 py-0.5 font-pc text-base text-white">
        <span>IT-Störung · Ticket #{4711 + s.projects.stats.incidents}</span>
        <HelpTip game={game} chapter="itprojekte" tone="pc" topic="IT-Vorfälle" />
      </div>
      <div class="p-3 font-pc text-base leading-5 max-lg:p-2">
        <p class="mb-1">{text.text}</p>
        <p class="max-lg:hidden">
          Betroffen ({where}): {systemName(s, inc.target)}. Es werden{' '}
          <span class="text-stamp-red">{formatRate(-saving)}</span> EINGESPART.
        </p>
        <p class="lg:hidden">
          <span class="text-stamp-red">{formatRate(-saving)}</span> EINGESPART.
        </p>
        <p class="mt-1 text-pc-shadow max-lg:hidden">SLA: Ticket schließt sich in {left} s.</p>
      </div>
      <div class="flex flex-wrap justify-end gap-2 px-3 pb-3 max-lg:px-2 max-lg:pb-2">
        <button
          type="button"
          class="bevel px-2 py-1 font-pc text-base"
          disabled={s.files < cost.files}
          onClick={() => game.run((st) => fixIncident(st, 'files'))}
        >
          {text.fix} ({num(cost.files)} V.)
        </button>
        <button
          type="button"
          class="bevel px-2 py-1 font-pc text-base"
          disabled={s.cash < cost.euros}
          onClick={() => game.run((st) => fixIncident(st, 'euros'))}
        >
          <span class="max-lg:hidden">Externer Dienstleister</span>
          <span class="lg:hidden">Extern</span> ({formatMoney(cost.euros)})
        </button>
      </div>
    </div>
  );
}

function PortalIcon() {
  return (
    <svg
      class="h-4 w-4 shrink-0"
      viewBox="0 0 16 16"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="1" y="2" width="14" height="10" fill="#C3C3C3" />
      <rect x="2" y="3" width="12" height="8" fill="#0E140F" />
      <rect x="3" y="4" width="4" height="1" fill="#46E06A" />
      <rect x="3" y="6" width="7" height="1" fill="#46E06A" />
      <rect x="3" y="8" width="2" height="1" fill="#FFCF3F" />
      <rect x="6" y="12" width="4" height="2" fill="#808080" />
      <rect x="4" y="14" width="8" height="1" fill="#3A3A3A" />
    </svg>
  );
}
