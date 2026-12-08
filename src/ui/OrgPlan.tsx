import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import type { ChannelCategory } from '../content/channels';
import { HOUSE_LEADERSHIP } from '../content/names';
import {
  ORG,
  ORG_UNIT_TYPES,
  OWN_UNIT,
  RESPONSIBILITIES,
  STABSSTELLEN,
  type OrgUnitType,
} from '../content/org';
import type { Laufbahn } from '../content/staffing';
import { rankDef } from '../content/ranks';
import { formatChange, formatMoney, formatPercent, formatRate } from '../core/format';
import { OWN_NODE, planFillAll, type FillScope } from '../core/staffing';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { useSeenWhile } from './AttentionDot';
import { HelpTip } from './HelpTip';
import {
  orgCheckReason,
  orgPlanModel,
  postCheckReason,
  type PostRow,
  RESPONSIBILITY_OPTIONS,
  responsibilityPreview,
  type OrgBranch,
  type OrgDivision,
  type OrgPlanModel,
  type OrgSlotRow,
  type OrgUnitRow,
} from './orgPlanModel';

/*
 * „ORGA-PLAN 2.0“ (GDD 8.5): das Organigramm als AmtOS-Programm. Oben grau die Hierarchie, die einem nicht gehört,
 * darunter hervorgehoben der eigene Bereich und seine Sachgebiete. Desktop: Baum mit Linien;
 * mobil (unter 1024 px): Vollbild-Blatt, die Sachgebiete als eingerückte Liste.
 * Ab Rang 3: Referate als Spalten mit ihren Sachgebieten darunter, Arbeitsgruppen als eigene, gestrichelte Zeile.
 * Ab Rang 4: Stabsstellen als Zeile direkt unter der Leitung, darunter je Abteilung ein Block mit ihren Referaten.
 */

/** Graue, fremde Hierarchie über dem eigenen Bereich (Fantasienamen). */
const UPPER: readonly { unit: string; lead: string; note: string }[] = [
  {
    unit: 'Präsidium',
    lead: HOUSE_LEADERSHIP.praesidium,
    note: 'Termine ab dem übernächsten Haushaltsjahr',
  },
  {
    unit: 'Vizepräsidium',
    lead: HOUSE_LEADERSHIP.vizepraesidium,
    note: 'zeichnet mit, liest nicht',
  },
  {
    unit: OWN_UNIT[3].name,
    lead: HOUSE_LEADERSHIP.abteilung,
    note: 'fließt ab, fließt zurück, verbleibt',
  },
];

/** In Rang 1 gehört nicht einmal das Referat einem selbst. */
const RANK1_REFERAT = {
  unit: OWN_UNIT[2].name,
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
  useSeenWhile(game, ['organigramm'], SEEN_DETAIL);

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
  const toggle = (id: number): void => setSelected(id === selected ? null : id);
  // Mobil: Stellenplan der ausgewählten OE (0 = eigener Knoten) als Blatt von unten.
  const sheetPosts = selected === OWN_ID ? m.ownPosts : (selectedUnit?.posts ?? []);
  const sheetTitle = selected === OWN_ID ? m.ownShort : (selectedUnit?.code ?? '');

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
              <OwnNode
                m={m}
                game={game}
                selected={selected === OWN_ID}
                onSelect={() => toggle(OWN_ID)}
              />
              {m.divisions.length > 0 ? (
                <>
                  <Staffs m={m} game={game} selected={selected} onSelect={toggle} />
                  {m.divisions.map((d) => (
                    <Division
                      key={d.unit.id}
                      division={d}
                      game={game}
                      selected={selected}
                      onSelect={toggle}
                    />
                  ))}
                  {nextSlots(m.slots).map((slot) => (
                    <div key={`a${slot.index}`} class="mt-4 lg:mx-auto lg:max-w-md">
                      <SlotBox slot={slot} game={game} rest={m.slots.length - 1} />
                    </div>
                  ))}
                  <Groups m={m} game={game} selected={selected} onSelect={toggle} />
                </>
              ) : m.branches.length > 0 ? (
                <>
                  <Children
                    items={[
                      ...m.branches.map((b): [string, ComponentChildren] => [
                        `b${b.unit.id}`,
                        <Branch branch={b} game={game} selected={selected} onSelect={toggle} />,
                      ]),
                      ...nextSlots(m.slots).map((slot): [string, ComponentChildren] => [
                        `s${slot.index}`,
                        <SlotBox slot={slot} game={game} rest={m.slots.length - 1} />,
                      ]),
                    ]}
                  />
                  <Groups m={m} game={game} selected={selected} onSelect={toggle} />
                </>
              ) : (
                <Children
                  items={[
                    ...m.units.map((u): [string, ComponentChildren] => [
                      `u${u.id}`,
                      <UnitBox
                        unit={u}
                        game={game}
                        selected={u.id === selected}
                        onSelect={() => toggle(u.id)}
                      />,
                    ]),
                    ...m.slots.map((slot): [string, ComponentChildren] => [
                      `s${slot.index}`,
                      <SlotBox slot={slot} game={game} />,
                    ]),
                  ]}
                />
              )}
            </>
          ) : (
            <OnlyYou m={m} />
          )}
        </div>

        <Summary m={m} />
        {sheetPosts.length > 0 && (
          <PostSheet
            title={sheetTitle}
            posts={sheetPosts}
            game={game}
            onClose={() => setSelected(null)}
          />
        )}
        <footer class="flex gap-1 px-2 pb-1 font-pc text-base leading-5 text-ink">
          <p class="bevel-inset min-w-0 flex-1 truncate px-2" aria-live="polite">
            {selected === OWN_ID
              ? `Türschild: ${m.ownName} · Stellenplan ${m.ownShort}`
              : selectedUnit
                ? `Türschild: ${selectedUnit.doorSign} · ${selectedUnit.lead}`
                : m.available
                  ? 'Bereit. OE antippen, um das Türschild zu lesen.'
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
  // Ab Rang 3 ist die Abteilung der eigene Bereich, ab Rang 4 das Vizepräsidium: grau bleibt nur, was darüber liegt.
  const nodes =
    rank >= 4
      ? UPPER.slice(0, 1)
      : rank >= 3
        ? UPPER.slice(0, 2)
        : rank >= 2
          ? UPPER
          : [...UPPER, RANK1_REFERAT];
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

function OwnNode({
  m,
  game,
  selected,
  onSelect,
}: {
  m: OrgPlanModel;
  game: GameController;
  selected: boolean;
  onSelect: () => void;
}) {
  const active = m.brakes.filter((b) => b.active);
  return (
    <div
      class={`w-full border-2 border-ink bg-paper text-ink shadow-hard lg:mx-auto lg:max-w-4xl ${
        selected ? 'outline-2 outline-offset-2 outline-ink-blue' : ''
      }`}
    >
      <OwnLabel />
      <div class="flex flex-col gap-1 px-2 py-2 lg:grid lg:grid-cols-2 lg:gap-x-6">
        <p class="text-xl leading-5 lg:col-span-2">{m.ownName}</p>
        <p>
          Leitung: Sie, {m.playerName} ({m.playerTitle}, {m.grade})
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
            Jede besetzte OE erhöht den Leitungsaufwand um {formatPercent(ORG.parkinsonPerUnit, 0)}:
            mehr Jour fixe, mehr Vorzimmer, mehr Abstimmungsrunden über die Abstimmungsrunden. Die
            Arbeit dehnt sich aus, bis das Budget alle ist.
          </p>
        </details>
        <p class="text-base leading-4 text-pc-dark italic">
          {m.rank >= 4
            ? 'Vorzimmer: „Die Leitung ist in einer Besprechung. Voraussichtlich bis Dezember.“'
            : m.rank >= 3
              ? 'Vorzimmer: „Termine nur über das Vorzimmer des Vorzimmers“'
              : 'Türschild: „Bitte nicht klopfen – Grundsatzfrage in Klärung“'}
        </p>
        {m.ownPosts.length > 0 && (
          <section
            class="flex flex-col gap-1 border-t-2 border-dashed border-paper-line pt-2 lg:col-span-2"
            aria-label={`Stellenplan ${m.ownShort}`}
          >
            <p class="flex flex-wrap items-baseline justify-between gap-2">
              <span>Stellenplan {m.ownShort}: Innerer Dienst und Sonderstellen</span>
              <HelpTip game={game} chapter="stellenplan" tone="pc" />
            </p>
            {active.length > 0 ? (
              <p class="text-base leading-5 text-stamp-red" data-testid="brakes">
                Weiche Bremse: {active.map((b) => b.label).join(' · ')}
              </p>
            ) : (
              <p class="text-base leading-5 text-stamp-green" data-testid="brakes">
                Innerer Dienst vollständig: keine Bremse.
              </p>
            )}
            <PostChips posts={m.ownPosts} onOpen={onSelect} />
            <div class="max-lg:hidden">
              <PostList posts={m.ownPosts} game={game} columns />
            </div>
            <div class="flex flex-wrap gap-x-3">
              <FillAllButton
                game={game}
                unitId={OWN_NODE}
                scope="unit"
                label={`Stellen ${m.ownShort} besetzen`}
                hint="Alle freien Planstellen am eigenen Knoten besetzen"
              />
              {m.rank >= 3 && (
                <FillAllButton
                  game={game}
                  unitId={OWN_NODE}
                  label="alle Stellen im Haus besetzen"
                  hint="Alle freien Planstellen im ganzen Organigramm besetzen"
                />
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// --- Stellenplan --------------------------------------------------------------

/** Auswahl-Kennung des eigenen Knotens (OEs haben Nummern ab 1). */
const OWN_ID = 0;

const GRADE_STYLE: Readonly<Record<Laufbahn, string>> = {
  einfach: 'bg-paper-line text-ink',
  mittel: 'bg-folder-beige text-ink',
  gehoben: 'bg-ember text-ink',
  hoeher: 'bg-ink-blue text-paper',
  b: 'bg-stamp-red text-paper',
};

/** Besoldungsgruppe als Kästchen (VT323); befristet gestrichelt, frei nur umrandet. */
function GradeBadge({ post }: { post: PostRow }) {
  const occupied = post.status === 'filled' || post.status === 'advertised';
  return (
    <span
      class={`inline-block w-10 shrink-0 border-2 border-ink text-center font-pc text-lg leading-5 ${
        post.mode === 'tarif' ? 'border-dashed' : ''
      } ${occupied ? GRADE_STYLE[post.laufbahn] : 'bg-white text-pc-shadow'}`}
      title={`${post.laufbahnName}${post.mode === 'tarif' ? ', befristet' : ''}`}
    >
      {post.grade}
    </span>
  );
}

/** Kurzleiste: alle Planstellen als Besoldungsgruppen; mobil öffnet sie das Blatt. */
function PostChips({
  posts,
  onOpen,
  desktop = false,
}: {
  posts: readonly PostRow[];
  onOpen: () => void;
  /** Auch auf dem Desktop zeigen (kompakte Kästen ab Rang 3). */
  desktop?: boolean;
}) {
  const filled = posts.filter((p) => p.working).length;
  return (
    <button
      type="button"
      class={`flex flex-wrap items-center gap-1 text-left ${desktop ? '' : 'lg:hidden'}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      aria-label={`Stellenplan: ${filled} von ${posts.length} Stellen besetzt`}
    >
      {posts.map((p) => (
        <GradeBadge key={p.key} post={p} />
      ))}
      <span class="text-base leading-5 text-ink-blue">
        {filled}/{posts.length} ▸
      </span>
    </button>
  );
}

function postStatusText(p: PostRow): string {
  if (p.status === 'advertised') {
    return `Ausschreibung bis ${p.until ?? ''} · Favorit: ${p.holder ?? 'N. N.'}`;
  }
  if (p.status === 'filled') {
    if (!p.working) return `${p.holder ?? ''} · ruht (OE unbesetzt)`;
    if (p.mode === 'tarif') {
      return `${p.holder ?? ''} · befristet bis ${p.until ?? ''}${
        p.chain > 1 ? ` (Kettenbefristung Nr. ${p.chain})` : ''
      }`;
    }
    return `${p.holder ?? ''} · ${p.laufbahnName}`;
  }
  return p.status === 'expired' ? 'frei · Befristung ausgelaufen' : 'frei';
}

function PostLine({ post, game }: { post: PostRow; game: GameController }) {
  const open = post.status === 'vacant' || post.status === 'expired';
  const reason =
    open && post.beamteCheck !== 'ok' && post.tarifCheck !== 'ok'
      ? postCheckReason(post.beamteCheck === 'no-tarif' ? post.tarifCheck : post.beamteCheck)
      : open && post.beamteCheck === 'frozen'
        ? postCheckReason('frozen')
        : null;
  return (
    <li
      class="flex flex-col gap-1 border-b-2 border-dotted border-paper-line pb-1"
      title={post.flavor}
      data-post={post.key}
    >
      <div class="flex items-baseline gap-2">
        <GradeBadge post={post} />
        <span class="min-w-0 flex-1 truncate" title={post.title}>
          {post.title}
        </span>
        <span class="shrink-0 text-base leading-5 text-pc-dark max-lg:hidden">{post.effect}</span>
      </div>
      <p class="pl-12 text-base leading-4 text-pc-dark lg:hidden">{post.effect}</p>
      <p
        class={`truncate pl-12 text-base leading-4 ${open ? 'text-pc-shadow' : 'text-ink'}`}
        title={postStatusText(post)}
      >
        {postStatusText(post)}
      </p>
      {open && (
        <div class="flex flex-wrap items-center gap-1 pl-12">
          <button
            type="button"
            class="bevel h-7 px-2 font-pc text-lg leading-5 text-ink disabled:text-pc-shadow max-lg:h-10"
            disabled={post.beamteCheck !== 'ok'}
            title="Beamtenstelle: besetzt nach der Bewerbungsfrist, bleibt bis zur Beförderung"
            onClick={(e) => {
              e.stopPropagation();
              game.fillPost(post.unit, post.id, 'beamte');
            }}
          >
            ausschreiben {post.beamteGrade} · {formatMoney(post.price)}
          </button>
          {post.tarifGrade && (
            <button
              type="button"
              class="bevel h-7 px-2 font-pc text-lg leading-5 text-ink disabled:text-pc-shadow max-lg:h-10"
              disabled={post.tarifCheck !== 'ok'}
              title={`Tarif: sofort besetzt, aber befristet (${formatMoney(post.price)})`}
              onClick={(e) => {
                e.stopPropagation();
                game.fillPost(post.unit, post.id, 'tarif');
              }}
            >
              befristet {post.tarifGrade}
            </button>
          )}
          {reason && <span class="text-base leading-5 text-stamp-red">{reason}</span>}
        </div>
      )}
    </li>
  );
}

/** Sammelbesetzung: alle freien Stellen der OE (und der OEs darunter), soweit die Kasse reicht. */
function FillAllButton({
  game,
  unitId,
  scope = 'tree',
  label,
  hint,
}: {
  game: GameController;
  unitId: number;
  scope?: FillScope;
  label: string;
  hint: string;
}) {
  const plan = planFillAll(game.state, unitId, scope);
  if (plan.open === 0) return null;
  const n = plan.posts.length;
  return (
    <div class="flex flex-wrap items-center gap-1 border-t-2 border-dashed border-paper-line pt-1">
      <button
        type="button"
        class="bevel h-7 px-2 font-pc text-lg leading-5 text-ink disabled:text-pc-shadow max-lg:h-10"
        disabled={n === 0}
        title={`${hint} (ausgeschrieben, bei Stellenbesetzungssperre befristet)`}
        onClick={(e) => {
          e.stopPropagation();
          game.fillAllPosts(unitId, scope);
        }}
      >
        {label} · {n}
        {n < plan.open ? ` von ${plan.open}` : ''} · {formatMoney(plan.cost)}
      </button>
      {n === 0 && <span class="text-base leading-5 text-stamp-red">Zu wenig Geld</span>}
    </div>
  );
}

function PostList({
  posts,
  game,
  columns = false,
}: {
  posts: readonly PostRow[];
  game: GameController;
  /** Desktop: zweispaltig (eigener Knoten). */
  columns?: boolean;
}) {
  return (
    <ul class={`flex flex-col gap-1 ${columns ? 'lg:grid lg:grid-cols-2 lg:gap-x-6' : ''}`}>
      {posts.map((p) => (
        <PostLine key={p.key} post={p} game={game} />
      ))}
    </ul>
  );
}

/** Mobil: Stellenplan einer OE als Blatt von unten. */
function PostSheet({
  title,
  posts,
  game,
  onClose,
}: {
  title: string;
  posts: readonly PostRow[];
  game: GameController;
  onClose: () => void;
}) {
  return (
    <div
      class="fixed inset-x-0 bottom-0 z-40 flex max-h-[70vh] flex-col border-t-4 border-ink bg-paper text-ink shadow-hard lg:hidden"
      role="dialog"
      aria-label={`Stellenplan ${title}`}
    >
      <header class="flex items-center gap-2 bg-pc-title px-2 py-1 text-white">
        <h3 class="min-w-0 flex-1 truncate font-display text-base">
          Stellenplan <span class="font-pc text-xl leading-4">{title}</span>
        </h3>
        <button
          type="button"
          class="bevel h-10 w-10 font-pc text-xl leading-3 text-ink"
          aria-label="Stellenplan schließen"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <div class="min-h-0 overflow-y-auto p-3 font-pc text-lg leading-5">
        <PostList posts={posts} game={game} />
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
  compact = false,
}: {
  unit: OrgUnitRow;
  game: GameController;
  selected: boolean;
  onSelect: () => void;
  /** Kleiner Kasten (ab Rang 3): Erklärtexte nur, wenn ausgewählt. */
  compact?: boolean;
}) {
  const restaffReason = orgCheckReason(unit.restaffCheck);
  const group = unit.type === 'arbeitsgruppe';
  const detail = !compact || selected;
  const head =
    unit.type === 'abteilung'
      ? 'bg-ink-blue text-paper'
      : unit.type === 'stabsstelle'
        ? 'bg-stamp-green text-paper'
        : unit.type === 'referat'
          ? 'bg-ember'
          : 'bg-folder-beige';
  return (
    <article
      class={`relative h-full border-2 border-ink text-ink shadow-hard ${
        group ? 'border-dashed' : ''
      } ${unit.staffed ? 'bg-paper' : 'bg-paper-line'} ${
        selected ? 'outline-2 outline-offset-2 outline-ink-blue' : ''
      }`}
      aria-label={`${ORG_UNIT_TYPES[unit.type].name} ${unit.code}`}
      onClick={onSelect}
    >
      <header
        class={`flex items-baseline justify-between gap-2 border-b-2 border-ink px-2 py-0.5 ${head}`}
      >
        <span class={`truncate ${compact ? 'text-lg' : 'text-xl'} leading-5`}>{unit.code}</span>
        {unit.inherited && (
          <span
            class={`shrink-0 text-base leading-4 ${head.includes('text-paper') ? '' : 'text-ink-blue'}`}
          >
            {compact ? `aus Rang ${unit.fromRank}` : `erhalten aus Rang ${unit.fromRank}`}
          </span>
        )}
        {group && <span class="shrink-0 text-base leading-4 text-stamp-red">bis 31.12.</span>}
      </header>
      <div class={`flex flex-col gap-1 ${compact ? 'px-2 py-1' : 'p-2'}`}>
        <p
          class={`text-base leading-4 text-ink-blue italic ${detail ? '' : 'truncate'}`}
          title={unit.longName}
          data-testid="unit-longname"
        >
          {unit.longName}
        </p>
        <p class="truncate" title={unit.lead}>
          Leitung: {unit.lead}
        </p>
        <Value label="Verbrennung">
          <span class={unit.staffed ? 'text-stamp-green' : 'text-pc-shadow'}>
            {formatRate(unit.rate)}
          </span>
        </Value>
        <Value label={group ? 'Abstimmung' : 'Sachbearbeitung'}>
          {formatRate(unit.files, 'Vorgänge/s')}
        </Value>

        {group ? (
          detail && (
            <p class="text-base leading-5 text-pc-dark">
              Für alles und nichts zuständig. Legt zum Jahreswechsel den Abschlussbericht vor und
              löst sich auf.
            </p>
          )
        ) : unit.type === 'abteilung' ? (
          detail && (
            <p class="text-base leading-5 text-pc-dark">
              Querschnitt ohne eigene Zuständigkeit. Jedes besetzte Referat darunter erhöht den
              Leitungsaufwand der Abteilung um {formatPercent(ORG.parkinsonPerUnit, 0)}.
            </p>
          )
        ) : !unit.choosable ? (
          <p class="text-base leading-5">
            <span class="text-pc-dark">Feste Zuständigkeit: </span>
            {unit.responsibilityLabel}
            {unit.staffed && unit.responsibility && ` ${formatChange(unit.categoryFactor)}`}
            {unit.duplicate && (
              <span class="ml-1 inline-block -rotate-2 border-2 border-double border-stamp-red px-1 text-stamp-red">
                Doppelzuständigkeit
              </span>
            )}
          </p>
        ) : (
          <ResponsibilitySelect
            game={game}
            label="Zuständigkeit"
            value={unit.responsibility}
            unitId={unit.id}
            onChange={(c) => game.setResponsibility(unit.id, c)}
          />
        )}
        {unit.choosable && (detail || unit.duplicate) && (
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
        )}
        {unit.inherited && detail && (
          <p class="text-base leading-5 text-ink-blue">
            Erbhof: {formatChange(1 + ORG.heritagePerUnit)} auf alle Raten, auch unbesetzt.
          </p>
        )}

        {unit.posts.length > 0 && (
          <div class="flex flex-col gap-1 border-t-2 border-dashed border-paper-line pt-1">
            <PostChips posts={unit.posts} onOpen={onSelect} desktop={!detail} />
            {detail && (
              <div class="max-lg:hidden">
                <PostList posts={unit.posts} game={game} />
              </div>
            )}
          </div>
        )}

        {(unit.type === 'abteilung' || unit.type === 'referat') && (
          <FillAllButton
            game={game}
            unitId={unit.id}
            label="alle Stellen besetzen"
            hint={`Alle freien Planstellen ${unit.type === 'abteilung' ? 'dieser Abteilung' : 'dieses Referats'} und darunter besetzen`}
          />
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

const SLOT_LABEL: Record<OrgUnitType, { add: string; button: string }> = {
  sachgebiet: { add: '+ Sachgebiet einrichten', button: 'Einrichten' },
  referat: { add: '+ Referat einrichten', button: 'Einrichten' },
  arbeitsgruppe: { add: '+ Arbeitsgruppe einsetzen', button: 'Einsetzen' },
  abteilung: { add: '+ Abteilung einrichten', button: 'Einrichten' },
  stabsstelle: { add: '+ Stabsstelle einrichten', button: 'Einrichten' },
};

/** Nur der jeweils nächste freie Platz bekommt einen eigenen Kasten (spart Platz ab Rang 3). */
function nextSlots(slots: readonly OrgSlotRow[]): OrgSlotRow[] {
  return slots.filter((slot) => slot.next);
}

function SlotBox({
  slot,
  game,
  rest = 0,
  compact = false,
}: {
  slot: OrgSlotRow;
  game: GameController;
  /** Weitere freie Plätze hinter diesem (nur als Hinweis). */
  rest?: number;
  compact?: boolean;
}) {
  const [resp, setResp] = useState<ChannelCategory | null>(null);
  const reason = orgCheckReason(slot.check);
  const label = SLOT_LABEL[slot.type];

  if (!slot.next) {
    return (
      <div class="flex h-full flex-col gap-1 border-2 border-dashed border-pc-shadow p-2 text-pc-shadow">
        <p class="font-display text-base">Freier Platz</p>
        <p>Platz {slot.index} der Leitungsspanne</p>
        <p>voraussichtlich {formatMoney(slot.price)}</p>
        <p class="text-base leading-5 italic">
          Wird der Reihe nach eingerichtet. Das Türschild ist schon bestellt.
        </p>
      </div>
    );
  }

  return (
    <div
      class={`flex h-full flex-col border-2 border-dashed border-ink-blue bg-paper/40 text-ink ${
        compact ? 'gap-1 px-2 py-1' : 'gap-2 p-2'
      }`}
    >
      <p class="font-display text-base text-ink-blue">{label.add}</p>
      <Value label="Einrichtung">
        <span>{formatMoney(slot.price)}</span>
      </Value>
      {slot.type === 'stabsstelle' && (
        <p class="text-base leading-5 text-pc-dark">
          Als Nächstes: {STABSSTELLEN[slot.index - 1]?.code ?? 'Stabsstelle'} · zuständig für{' '}
          {RESPONSIBILITIES[STABSSTELLEN[slot.index - 1]?.responsibility ?? 'personal'].label}
        </p>
      )}
      {(slot.type === 'sachgebiet' || slot.type === 'referat') && (
        <ResponsibilitySelect
          game={game}
          label="Zuständigkeit ab Tag 1"
          value={resp}
          onChange={setResp}
        />
      )}
      <button
        type="button"
        class="stamp stamp-green self-start -rotate-1"
        disabled={slot.check !== 'ok'}
        onClick={() => {
          if (game.attachUnit(resp, slot.type, slot.parent) === 'ok') setResp(null);
        }}
      >
        <span class="block">{label.button}</span>
      </button>
      {reason ? (
        <p class="text-base leading-5 text-stamp-red">{reason}</p>
      ) : (
        <p class="text-base leading-5 text-pc-dark">Kauf zählt als Mittelabfluss.</p>
      )}
      {rest > 0 && (
        <p class="text-base leading-5 text-pc-shadow">
          danach noch {rest} {rest === 1 ? 'Platz' : 'Plätze'}, jeweils teurer
        </p>
      )}
    </div>
  );
}

// --- Rang 3: Referate und Arbeitsgruppen ------------------------------------

/** Ein Referat mit seinen Sachgebieten: Desktop als Spalte, Sachgebiete darunter an einer Linie links. */
function Branch({
  branch,
  game,
  selected,
  onSelect,
}: {
  branch: OrgBranch;
  game: GameController;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const next = nextSlots(branch.slots);
  return (
    <div class="flex flex-col">
      <UnitBox
        unit={branch.unit}
        game={game}
        selected={branch.unit.id === selected}
        onSelect={() => onSelect(branch.unit.id)}
        compact
      />
      <ul
        class="ml-4 flex flex-col gap-2 border-l-2 border-pc-dark pt-2 pl-3"
        aria-label={`Sachgebiete unter ${branch.unit.code}`}
      >
        {branch.children.map((u) => (
          <li key={u.id} class="relative">
            <div class={`absolute top-4 -left-3 h-0.5 w-3 ${LINE}`} aria-hidden="true" />
            <UnitBox
              unit={u}
              game={game}
              selected={u.id === selected}
              onSelect={() => onSelect(u.id)}
              compact
            />
          </li>
        ))}
        {next.map((slot) => (
          <li key={`s${slot.index}`} class="relative">
            <div class={`absolute top-4 -left-3 h-0.5 w-3 ${LINE}`} aria-hidden="true" />
            <SlotBox slot={slot} game={game} rest={branch.slots.length - 1} compact />
          </li>
        ))}
        {branch.slots.length === 0 && (
          <li class="text-base leading-5 text-pc-shadow">Leitungsspanne ausgeschöpft.</li>
        )}
      </ul>
    </div>
  );
}

/** Arbeitsgruppen: befristet, direkt an der Abteilungsleitung, als gestrichelte Zeile unter dem Baum. */
function Groups({
  m,
  game,
  selected,
  onSelect,
}: {
  m: OrgPlanModel;
  game: GameController;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const next = nextSlots(m.groupSlots);
  return (
    <section
      class="mt-4 border-t-2 border-dashed border-pc-shadow pt-2"
      aria-label="Arbeitsgruppen (befristet)"
    >
      <p class="mb-2 text-base leading-5 text-pc-dark">
        Arbeitsgruppen · befristet bis zum Jahreswechsel · {m.groups.length}/
        {m.groups.length + m.groupSlots.length} eingesetzt
      </p>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-4">
        {m.groups.map((u) => (
          <UnitBox
            key={u.id}
            unit={u}
            game={game}
            selected={u.id === selected}
            onSelect={() => onSelect(u.id)}
            compact
          />
        ))}
        {next.map((slot) => (
          <SlotBox
            key={`g${slot.index}`}
            slot={slot}
            game={game}
            rest={m.groupSlots.length - 1}
            compact
          />
        ))}
      </div>
    </section>
  );
}

// --- Rang 4: Abteilungen und Stabsstellen ------------------------------------

/** Eine Abteilung als Block: oben ihr Kasten, darunter ihre Referate als Spalten wie in Rang 3. */
function Division({
  division,
  game,
  selected,
  onSelect,
}: {
  division: OrgDivision;
  game: GameController;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <section
      class="mt-4 border-2 border-dashed border-ink-blue p-2 max-lg:p-1"
      aria-label={`Abteilung ${division.unit.code}`}
    >
      <div class="lg:mx-auto lg:max-w-xl">
        <UnitBox
          unit={division.unit}
          game={game}
          selected={division.unit.id === selected}
          onSelect={() => onSelect(division.unit.id)}
          compact
        />
      </div>
      <Children
        items={[
          ...division.branches.map((b): [string, ComponentChildren] => [
            `b${b.unit.id}`,
            <Branch branch={b} game={game} selected={selected} onSelect={onSelect} />,
          ]),
          ...nextSlots(division.slots).map((slot): [string, ComponentChildren] => [
            `s${slot.index}`,
            <SlotBox slot={slot} game={game} rest={division.slots.length - 1} compact />,
          ]),
        ]}
      />
    </section>
  );
}

/** Stabsstellen und Beauftragte: B-Stellen direkt unter der Leitung, als Zeile über den Abteilungen. */
function Staffs({
  m,
  game,
  selected,
  onSelect,
}: {
  m: OrgPlanModel;
  game: GameController;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const next = nextSlots(m.staffSlots);
  return (
    <section
      class="mt-4 border-t-2 border-pc-dark pt-2"
      aria-label="Stabsstellen und Beauftragte (direkt unter der Leitung)"
    >
      <p class="mb-2 text-base leading-5 text-pc-dark">
        Stabsstellen und Beauftragte · direkt unter der Leitung, feste Zuständigkeit ·{' '}
        {m.staffs.length}/{m.staffs.length + m.staffSlots.length} eingerichtet
      </p>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-4">
        {m.staffs.map((u) => (
          <UnitBox
            key={u.id}
            unit={u}
            game={game}
            selected={u.id === selected}
            onSelect={() => onSelect(u.id)}
            compact
          />
        ))}
        {next.map((slot) => (
          <SlotBox
            key={`st${slot.index}`}
            slot={slot}
            game={game}
            rest={m.staffSlots.length - 1}
            compact
          />
        ))}
      </div>
    </section>
  );
}

// --- Rang 1 und Summen ------------------------------------------------------

function OnlyYou({ m }: { m: OrgPlanModel }) {
  const def = rankDef(1);
  return (
    <div class="w-full border-2 border-ink bg-paper text-ink shadow-hard lg:mx-auto lg:max-w-xl">
      <OwnLabel />
      <div class="flex flex-col gap-2 p-3">
        <p class="text-xl leading-5">
          {m.playerName}, {m.playerTitle} · {def.grade} · {def.areaShort}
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
        OEs {m.staffedCount}/{m.slotCount} besetzt
      </p>
      <p class="bevel-inset px-2" title="Stellenplan: besetzte Planstellen im Dienst">
        Stellen {m.postFilled}/{m.postCount}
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
