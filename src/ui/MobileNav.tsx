import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { scandalLevel } from '../core/economy';
import { specialFundsAvailable } from '../core/events';
import type { GameController } from '../game';
import { SEEN_TAB, type AttentionScope } from './attention';
import { attention } from './attentionStore';
import {
  AttentionDot,
  attentionText,
  useAttention,
  useIsDesktop,
  useSeenWhile,
} from './AttentionDot';

/**
 * Reiter der mobilen Ansicht (GDD 12.2). Unterhalb von `lg` zeigt die Reiterleiste immer nur einen Bereich.
 * Welche Elemente zu welchem Reiter gehören, steht im Attribut `data-tab` (siehe main.css).
 */
export type MobileTab = 'kanaele' | 'haushalt' | 'presse' | 'akte';

/** Aktiver Reiter. Als Signal, damit auch andere Komponenten dorthin springen können. */
export const mobileTab = signal<MobileTab>('kanaele');

const TABS: { id: MobileTab; label: string; icon: () => JSX.Element }[] = [
  { id: 'kanaele', label: 'Kanäle', icon: FlameIcon },
  { id: 'haushalt', label: 'Haushalt', icon: BanknoteIcon },
  { id: 'presse', label: 'Presse', icon: NewspaperIcon },
  { id: 'akte', label: 'Akte', icon: FolderIcon },
];

/** Welche Hinweis-Punkte zu welchem Reiter gehören. */
const TAB_SCOPES: Record<MobileTab, readonly AttentionScope[]> = {
  kanaele: ['kanaele'],
  haushalt: ['politik', 'projekte', 'beratung', 'antraege'],
  presse: ['lobby'],
  akte: ['akte'],
};

/** Feste Reiterleiste am unteren Rand (nur mobil). Tap-Flächen mindestens 44 px. */
export function MobileTabBar({ game }: { game: GameController }) {
  // Signale lesen: @preact/signals rendert diese Komponente sonst nur bei Änderungen von mobileTab neu.
  void game.version.value;
  const s = game.state;
  const active = mobileTab.value;

  const desktop = useIsDesktop();
  const enabled = attention.settings.value.enabled;

  // Presse: Punkt, sobald die Skandal-Stufe über die zuletzt gesehene steigt.
  const level = scandalLevel(s);
  const seenLevel = useRef(level);
  if (active === 'presse' || level < seenLevel.current) seenLevel.current = level;

  // Hinweis-Punkte: Der aktive Reiter gilt als angesehen (nur mobil, auf dem Desktop ist die Leiste verborgen).
  useSeenWhile(game, TAB_SCOPES[active], SEEN_TAB, !desktop);
  const kanaele = useAttention(game, TAB_SCOPES.kanaele, SEEN_TAB);
  const haushalt = useAttention(game, TAB_SCOPES.haushalt, SEEN_TAB);
  const presse = useAttention(game, TAB_SCOPES.presse, SEEN_TAB);
  const akte = useAttention(game, TAB_SCOPES.akte, SEEN_TAB);
  const badges: Record<MobileTab, boolean> = {
    kanaele: kanaele.length > 0,
    haushalt: haushalt.length > 0 || (enabled && specialFundsAvailable(s)),
    presse: presse.length > 0 || (enabled && level > seenLevel.current),
    akte: akte.length > 0,
  };
  const items = { kanaele, haushalt, presse, akte };

  return (
    <nav
      aria-label="Bereiche"
      class="flex shrink-0 gap-1 border-t-2 border-folder-green-dark bg-folder-green-dark px-1 pr-[max(4px,env(safe-area-inset-right))] pb-[max(4px,env(safe-area-inset-bottom))] pl-[max(4px,env(safe-area-inset-left))] lg:hidden"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const selected = id === active;
        return (
          <button
            type="button"
            class={`relative -mt-0.5 flex min-h-14 flex-1 flex-col items-center justify-center gap-1 border-2 border-t-0 px-1 py-1 font-display text-base leading-5 ${
              selected
                ? 'border-ink bg-paper text-ink'
                : 'border-folder-green-dark bg-folder-green text-paper'
            }`}
            aria-current={selected ? 'page' : undefined}
            onClick={() => (mobileTab.value = id)}
          >
            <span class="relative">
              <Icon />
              {badges[id] && !selected && <AttentionDot silent />}
            </span>
            <span>{label}</span>
            {badges[id] && !selected && <span class="sr-only"> ({attentionText(items[id])})</span>}
          </button>
        );
      })}
    </nav>
  );
}

/* Pixel-Icons der Reiter: 12 × 12 Pixel, doppelt skaliert auf 24 px. */

function PixelIcon({ children }: { children: JSX.Element[] }) {
  return (
    <svg class="h-6 w-6" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      {children}
    </svg>
  );
}

function FlameIcon() {
  return (
    <PixelIcon>
      <rect x="5" y="0" width="2" height="2" fill="#F07A22" />
      <rect x="4" y="2" width="4" height="2" fill="#F07A22" />
      <rect x="3" y="4" width="6" height="2" fill="#F07A22" />
      <rect x="2" y="6" width="8" height="4" fill="#F07A22" />
      <rect x="5" y="5" width="2" height="2" fill="#FFCF3F" />
      <rect x="4" y="7" width="4" height="3" fill="#FFCF3F" />
      <rect x="1" y="10" width="10" height="2" fill="#2B2420" />
      <rect x="2" y="10" width="8" height="1" fill="#6B4A2F" />
    </PixelIcon>
  );
}

function BanknoteIcon() {
  return (
    <PixelIcon>
      <rect x="2" y="1" width="10" height="7" fill="#2A4A36" />
      <rect x="3" y="2" width="8" height="5" fill="#7FAF5A" />
      <rect x="0" y="4" width="10" height="7" fill="#2A4A36" />
      <rect x="1" y="5" width="8" height="5" fill="#7FAF5A" />
      <rect x="4" y="6" width="2" height="3" fill="#2A4A36" />
      <rect x="2" y="6" width="1" height="1" fill="#2A4A36" />
      <rect x="7" y="8" width="1" height="1" fill="#2A4A36" />
    </PixelIcon>
  );
}

function NewspaperIcon() {
  return (
    <PixelIcon>
      <rect x="0" y="1" width="12" height="10" fill="#2B2420" />
      <rect x="1" y="2" width="10" height="8" fill="#F3EBD8" />
      <rect x="2" y="3" width="8" height="1" fill="#D7263D" />
      <rect x="2" y="5" width="3" height="3" fill="#808080" />
      <rect x="6" y="5" width="4" height="1" fill="#2B2420" />
      <rect x="6" y="7" width="4" height="1" fill="#2B2420" />
      <rect x="2" y="9" width="8" height="1" fill="#CDBF9F" />
    </PixelIcon>
  );
}

function FolderIcon() {
  return (
    <PixelIcon>
      <rect x="0" y="1" width="5" height="10" fill="#2B2420" />
      <rect x="0" y="3" width="12" height="8" fill="#2B2420" />
      <rect x="1" y="2" width="3" height="8" fill="#C9A227" />
      <rect x="1" y="4" width="10" height="6" fill="#C9A227" />
      <rect x="2" y="3" width="8" height="1" fill="#F3EBD8" />
      <rect x="1" y="6" width="10" height="1" fill="#2B2420" />
    </PixelIcon>
  );
}
