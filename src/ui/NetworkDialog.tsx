import { useEffect } from 'preact/hooks';
import { NETWORK_BY_ID, NETWORK_CARE, type NetworkNodeId } from '../content/network';
import { rankDef } from '../content/ranks';
import { formatFactor, formatPercent } from '../core/format';
import { seilschaftMultiplier } from '../core/network';
import type { GameState } from '../core/state';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { useSeenWhile } from './AttentionDot';
import {
  BONUS_PER_SEILSCHAFT,
  careView,
  NETWORK_TIERS,
  networkTree,
  nodeView,
  seilschaftBonus,
  seilschaftenWord,
  type NetworkTree,
  type TreeNode,
} from './careerView';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/** Eine Pinnwand je Ebene (Grundbaum, ab Rang 3, ab Rang 4). */
const TREES: readonly { readonly tier: number; readonly tree: NetworkTree }[] = NETWORK_TIERS.map(
  (tier) => ({ tier, tree: networkTree(tier) }),
);
/** Alle Pinnwände teilen sich die Spaltenbreite des breitesten Baums, schmalere stehen mittig. */
const COLUMNS = Math.max(...TREES.map((t) => t.tree.columns));

/** Höhe der Verbindungszeile zwischen zwei Ebenen (px). */
const STRING_ROW = 24;
/** Rasterspalten je Baumspalte (Knoten stehen auf Viertelspalten). */
const SUB = 4;

/**
 * Netzwerk-Baum (GDD 7.1) als AmtOS-Fenster mit Pinnwand: Karteikarten an roten Fäden. Seilschaften ausgeben.
 * Mobil als Vollbild-Blatt mit eingerückter Liste statt Pinnwand.
 */
export function NetworkDialog({ game }: { game: GameController }) {
  void game.version.value;
  const open = game.networkOpen.value;
  useSeenWhile(game, ['netzwerk'], SEEN_DETAIL, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') game.closeNetwork();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, game]);

  if (!open) return null;
  const s = game.state;
  const unlock = (id: NetworkNodeId): void => {
    game.unlockNode(id);
  };
  const care = careView(s);

  return (
    <div
      class="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="network-title"
    >
      <section class="bevel sheet flex max-h-full w-full max-w-6xl flex-col shadow-hard">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <SeilschaftIcon class="h-4 w-4" />
          <h2 id="network-title" class="flex-1 truncate font-display text-base">
            Netzwerk – Seilschaften und Kontaktpflege
          </h2>
          <HelpTip game={game} chapter="netzwerk" tone="pc" />
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Netzwerk schließen"
            onClick={() => game.closeNetwork()}
          >
            ×
          </button>
        </header>

        <div class="bevel-inset m-2 flex flex-wrap items-center gap-x-4 gap-y-1 bg-term-bg px-3 py-1 font-pc text-xl leading-6 text-term-green">
          <p class="flex items-center gap-2">
            <SeilschaftIcon class="h-6 w-6" />
            <span>Verfügbar:</span>
            <span class="text-[32px] leading-7 text-ember tabular-nums">{s.seilschaften}</span>
            <span>{seilschaftenWord(s.seilschaften)}</span>
          </p>
          <p
            class="lg:ml-auto"
            title="Der passive Bonus zählt alle je erhaltenen Seilschaften, auch ausgegebene."
          >
            Passiv +{formatPercent(BONUS_PER_SEILSCHAFT, 0)} je erhaltene Seilschaft · bisher{' '}
            {s.seilschaftenEarned} erhalten = +{formatPercent(seilschaftBonus(s), 0)} auf alle Raten
            ({formatFactor(seilschaftMultiplier(s))})
          </p>
          {care.level > 0 && (
            <p class="w-full lg:text-right">
              {NETWORK_CARE.name} Stufe {care.level} = +{formatPercent(care.bonus, 0)} auf alle
              Raten
            </p>
          )}
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto border-y-2 border-pc-dark bg-desk-wood px-2 pt-4 pb-3">
          {s.seilschaftenEarned === 0 && (
            <p class="paper mb-3 -rotate-1 p-2 text-sm shadow-hard lg:mx-auto lg:max-w-xl">
              Seilschaften gibt es bei jeder Beförderung. Bis dahin gilt: Visitenkarten sammeln,
              Kaffee ausgeben, niemandem widersprechen.
            </p>
          )}
          {TREES.map(({ tier, tree }) => (
            <section class="mb-4 flex flex-col gap-3" data-tier={tier}>
              {tier > 1 && <TierHeading tier={tier} rank={s.rank} />}
              <PinBoard state={s} tree={tree} onUnlock={unlock} />
              <PinList state={s} tree={tree} onUnlock={unlock} />
            </section>
          ))}
          <section class="flex flex-col gap-3" data-tier="care">
            <TierHeading tier={NETWORK_CARE.fromRank} rank={s.rank} label="Dauerknoten" />
            <div class="flex lg:mx-auto lg:w-1/2 lg:px-2">
              <CareCard state={s} onTend={() => game.tendNetwork()} />
            </div>
          </section>
        </div>

        <p class="px-2 py-1 font-pc text-base leading-5 text-pc-dark">
          Kontakte bleiben bei jeder Beförderung erhalten. Neue Ebenen öffnen sich ab Rang 3 und 4.
          Freischalten kostet Seilschaften, der passive Bonus zählt alle je erhaltenen.
        </p>
      </section>
    </div>
  );
}

/** Desktop: Baum als Raster. Jede Ebene eine Kartenzeile, dazwischen eine Zeile mit den Fäden. */
function PinBoard({
  state,
  tree,
  onUnlock,
}: {
  state: GameState;
  tree: NetworkTree;
  onUnlock: (id: NetworkNodeId) => void;
}) {
  const rows: string[] = [];
  for (let level = 0; level < tree.levels; level++) {
    rows.push('auto');
    if (level < tree.levels - 1) rows.push(`${STRING_ROW}px`);
  }
  // Schmalere Bäume mittig unter den breitesten.
  const offset = (COLUMNS - tree.columns) / 2;
  return (
    <div
      class="grid max-lg:hidden"
      style={{
        gridTemplateColumns: `repeat(${COLUMNS * SUB}, minmax(0, 1fr))`,
        gridTemplateRows: rows.join(' '),
      }}
    >
      {tree.nodes.map((node) => (
        <div
          class="flex px-2"
          style={{
            gridColumn: `${(node.col + offset) * SUB + 1} / span ${SUB}`,
            gridRow: node.depth * 2 + 1,
          }}
        >
          <NodeCard state={state} node={node} onUnlock={onUnlock} />
        </div>
      ))}
      {Array.from({ length: tree.levels - 1 }, (_, level) => (
        <Strings state={state} tree={tree} offset={offset} level={level} />
      ))}
    </div>
  );
}

/** Trennzeile über einer Ebene: „Ab Rang 3 (Abteilungsleiter:in)“, gesperrt bis dahin. */
function TierHeading({ tier, rank, label }: { tier: number; rank: number; label?: string }) {
  const open = rank >= tier;
  return (
    <h3
      class={`flex flex-wrap items-center gap-x-2 border-2 px-2 py-1 font-display text-base leading-5 ${
        open
          ? 'border-ink bg-paper text-ink'
          : 'border-dashed border-paper-line bg-folder-beige/70 text-ink/60'
      }`}
    >
      {label && <span>{label} ·</span>}
      <span>
        Ab Rang <span class="font-pc text-xl leading-4">{tier}</span>
      </span>
      <span class="text-sm">({rankDef(tier).title})</span>
      {!open && <span class="ml-auto text-sm text-stamp-red">noch gesperrt</span>}
    </h3>
  );
}

/** Rote Fäden von den Karten einer Ebene zu ihren Nachfolgern (rechtwinklig, im Pixel-Stil, ohne SVG-Skalierung). */
function Strings({
  state,
  tree,
  offset,
  level,
}: {
  state: GameState;
  tree: NetworkTree;
  offset: number;
  level: number;
}) {
  const x = (col: number): number => ((col + offset + 0.5) / COLUMNS) * 100;
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const edges = tree.edges
    .map((e) => ({
      from: byId.get(e.from)!,
      to: byId.get(e.to)!,
      // rot: geknüpft; rot gestrichelt: Vorgänger geknüpft; sonst blass gestrichelt
      tone: state.network[e.to] ? 2 : state.network[e.from] ? 1 : 0,
    }))
    .filter((e) => e.from.depth === level && e.to.depth === level + 1)
    // Geknüpfte Fäden zuletzt, damit sie oben liegen.
    .sort((a, b) => a.tone - b.tone);
  return (
    <div
      class="relative"
      style={{ gridColumn: '1 / -1', gridRow: level * 2 + 2 }}
      aria-hidden="true"
    >
      {edges.map((e) => {
        const from = x(e.from.col);
        const to = x(e.to.col);
        const line =
          e.tone === 2
            ? 'border-solid border-stamp-red'
            : e.tone === 1
              ? 'border-dashed border-stamp-red'
              : 'border-dashed border-paper-line';
        return (
          <>
            <div
              class={`absolute top-0 h-1/2 border-l-2 ${line}`}
              style={{ left: `calc(${from}% - 1px)` }}
            />
            {from !== to && (
              <div
                class={`absolute top-1/2 -mt-px border-t-2 ${line}`}
                style={{
                  left: `calc(${Math.min(from, to)}% - 1px)`,
                  width: `calc(${Math.abs(to - from)}% + 2px)`,
                }}
              />
            )}
            <div
              class={`absolute top-1/2 h-1/2 border-l-2 ${line}`}
              style={{ left: `calc(${to}% - 1px)` }}
            />
          </>
        );
      })}
    </div>
  );
}

/** Mobil: eingerückte Liste in Baum-Reihenfolge. */
function PinList({
  state,
  tree,
  onUnlock,
}: {
  state: GameState;
  tree: NetworkTree;
  onUnlock: (id: NetworkNodeId) => void;
}) {
  return (
    <ul class="flex flex-col gap-3 lg:hidden">
      {tree.nodes.map((node) => (
        <li
          class={`flex ${node.depth > 0 ? 'border-l-2 border-stamp-red pl-3' : ''}`}
          style={{ marginLeft: `${Math.max(node.depth - 1, 0) * 16 + (node.depth > 0 ? 8 : 0)}px` }}
        >
          <NodeCard state={state} node={node} onUnlock={onUnlock} />
        </li>
      ))}
    </ul>
  );
}

export function NodeCard({
  state,
  node,
  onUnlock,
}: {
  state: GameState;
  node: TreeNode;
  onUnlock: (id: NetworkNodeId) => void;
}) {
  const def = NETWORK_BY_ID[node.id];
  const view = nodeView(state, node.id);
  const owned = view.status === 'owned';
  const locked = view.status === 'locked' || view.status === 'rank';

  return (
    <article
      class={`relative flex w-full flex-col gap-1 border-2 p-2 pt-3 ${
        owned
          ? 'border-ink bg-paper shadow-hard'
          : locked
            ? 'border-dashed border-paper-line bg-folder-beige/70 text-ink/60'
            : 'border-ink bg-folder-beige shadow-hard'
      }`}
      aria-label={def.name}
      data-node={node.id}
      data-status={view.status}
    >
      {/* Pinnnadel */}
      <span
        class={`absolute -top-2 left-1/2 h-3 w-3 -translate-x-1/2 border-2 border-ink ${
          owned ? 'bg-stamp-red' : 'bg-pc-shadow'
        }`}
        aria-hidden="true"
      />
      <header class="flex items-start justify-between gap-2">
        <h3 class="font-display text-base leading-5">
          <Digits text={def.name} />
        </h3>
        <span
          class="flex shrink-0 items-center gap-1 border-2 border-ink bg-ember px-1 font-pc text-xl leading-5 text-ink tabular-nums"
          title={`Kosten: ${def.cost} ${seilschaftenWord(def.cost)}`}
        >
          {def.cost}
          <SeilschaftIcon class="h-3 w-3" />
        </span>
      </header>
      <p class="text-sm leading-4">
        <Digits text={def.summary} class="font-pc text-lg leading-4" />
      </p>
      <p class="text-sm leading-4 text-ink-blue italic">
        „<Digits text={def.flavor} class="font-pc text-lg leading-4 not-italic" />“
      </p>
      <footer class="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {owned && (
          <span class="-rotate-2 border-[3px] border-double border-stamp-green px-1 font-display text-base text-stamp-green uppercase">
            Freigeschaltet
          </span>
        )}
        {view.status === 'ok' && (
          <button
            type="button"
            class="stamp stamp-green -rotate-1"
            onClick={() => onUnlock(node.id)}
          >
            <span>Kontakt knüpfen</span>
          </button>
        )}
        {view.status === 'too-expensive' && (
          <>
            <button type="button" class="stamp -rotate-1" disabled>
              <span>Kontakt knüpfen</span>
            </button>
            <span class="text-sm leading-4 text-stamp-red">
              Zu teuer: <span class="font-pc text-lg leading-4">{view.shortfall}</span>{' '}
              {seilschaftenWord(view.shortfall)} {view.shortfall === 1 ? 'fehlt' : 'fehlen'}
            </span>
          </>
        )}
        {view.status === 'rank' && (
          <span class="text-sm leading-4">
            Gesperrt: ab Rang <span class="font-pc text-lg leading-4">{view.fromRank}</span>
          </span>
        )}
        {view.status === 'locked' && (
          <span class="text-sm leading-4">
            Gesperrt: Vorgänger fehlt ({view.missing.join(', ')})
          </span>
        )}
      </footer>
    </article>
  );
}

/** Dauerknoten „Netzwerkpflege“: beliebig oft knüpfbar, jede Stufe teurer. */
export function CareCard({ state, onTend }: { state: GameState; onTend: () => void }) {
  const view = careView(state);
  const locked = view.status === 'rank';
  return (
    <article
      class={`relative flex w-full flex-col gap-1 border-2 p-2 pt-3 ${
        locked
          ? 'border-dashed border-paper-line bg-folder-beige/70 text-ink/60'
          : 'border-ink bg-paper shadow-hard'
      }`}
      aria-label={NETWORK_CARE.name}
      data-node="netzwerkpflege"
      data-status={view.status}
    >
      <span
        class={`absolute -top-2 left-1/2 h-3 w-3 -translate-x-1/2 border-2 border-ink ${
          view.level > 0 ? 'bg-stamp-red' : 'bg-pc-shadow'
        }`}
        aria-hidden="true"
      />
      <header class="flex items-start justify-between gap-2">
        <h3 class="font-display text-base leading-5">
          {NETWORK_CARE.name} · Stufe <span class="font-pc text-xl leading-4">{view.level}</span>
        </h3>
        <span
          class="flex shrink-0 items-center gap-1 border-2 border-ink bg-ember px-1 font-pc text-xl leading-5 text-ink tabular-nums"
          title={`Nächste Stufe: ${view.cost} ${seilschaftenWord(view.cost)}`}
        >
          {view.cost}
          <SeilschaftIcon class="h-3 w-3" />
        </span>
      </header>
      <p class="text-sm leading-4">
        <Digits
          text={`Je Stufe +${formatPercent(view.perLevel, 0)} auf alle Raten, beliebig oft. Jede Stufe kostet ${formatFactor(NETWORK_CARE.costGrowth)} der vorigen.`}
          class="font-pc text-lg leading-4"
        />
      </p>
      <p class="text-sm leading-4">
        <Digits
          text={`Bisher: +${formatPercent(view.bonus, 0)} auf alle Raten`}
          class="font-pc text-lg leading-4"
        />
      </p>
      <p class="text-sm leading-4 text-ink-blue italic">
        „<Digits text={NETWORK_CARE.flavor} class="font-pc text-lg leading-4 not-italic" />“
      </p>
      <footer class="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {view.status === 'ok' && (
          <button type="button" class="stamp stamp-green -rotate-1" onClick={onTend}>
            <span>Kontakt pflegen</span>
          </button>
        )}
        {view.status === 'too-expensive' && (
          <>
            <button type="button" class="stamp -rotate-1" disabled>
              <span>Kontakt pflegen</span>
            </button>
            <span class="text-sm leading-4 text-stamp-red">
              Zu teuer: <span class="font-pc text-lg leading-4">{view.shortfall}</span>{' '}
              {seilschaftenWord(view.shortfall)} {view.shortfall === 1 ? 'fehlt' : 'fehlen'}
            </span>
          </>
        )}
        {locked && (
          <span class="text-sm leading-4">
            Gesperrt: ab Rang <span class="font-pc text-lg leading-4">{view.fromRank}</span>
          </span>
        )}
      </footer>
    </article>
  );
}

/** Seilschaft als Pixel-Icon: zwei verhakte Kettenglieder (12 × 12 Pixel). */
export function SeilschaftIcon({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M0 2H8V8H0Z M2 4V6H6V4Z" fill="#C9A227" fill-rule="evenodd" />
      <path d="M4 4H12V10H4Z M6 6V8H10V6Z" fill="#F07A22" fill-rule="evenodd" />
      <rect x="4" y="6" width="2" height="2" fill="#C9A227" />
    </svg>
  );
}
