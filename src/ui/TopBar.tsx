import { daysLeft, dayOfMonth, MONTH_NAMES, monthIndex, isDecember } from '../core/calendar';
import { orderCount } from '../core/achievements';
import { burnRate, quota } from '../core/economy';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { playerFormalName, playerFullName, playerRankTitle } from '../core/names';
import { orgAvailable } from '../core/org';
import { currentTutorialStep } from '../core/tutorial';
import { rankDef } from '../content/ranks';
import type { GameController } from '../game';
import { SEEN_ENTRY } from './attention';
import { AttentionDot, attentionSuffix, useAttention } from './AttentionDot';
import { appraisalView, seilschaftenWord } from './careerView';
import { CoatOfArms, FolderIcon } from './icons';
import { SeilschaftIcon } from './NetworkDialog';
import { akteTab } from './Personalakte';

export function TopBar({
  game,
  onOpenSettings,
}: {
  game: GameController;
  onOpenSettings: () => void;
}) {
  const s = game.state;
  const month = monthIndex(s.elapsedInYear);
  const q = quota(s.spentThisYear, s.budget);
  const december = isDecember(s.elapsedInYear);
  // Einarbeitung, Schritt „Mittelabflussquote“: Die Leiste wird hervorgehoben.
  const explainQuota = s.tutorial.open && currentTutorialStep(s)?.id === 'quota';
  const def = rankDef(s.rank);
  const orgNew = useAttention(game, ['organigramm'], SEEN_ENTRY);
  const akteNew = useAttention(game, ['akte'], SEEN_ENTRY);
  const orders = orderCount(s);

  return (
    <header class="bevel flex flex-nowrap items-center gap-2 px-3 py-2 whitespace-nowrap [&>*:not(:first-child)]:shrink-0 max-[1439px]:gap-1.5 max-[1439px]:px-2">
      {/* Linker Block darf schrumpfen (nur der Name wird abgeschnitten), damit die Kopfzeile nie umbricht. */}
      <div class="flex min-w-0 items-center gap-2">
        <div class="shrink-0 border-2 border-pc-dark bg-pc-title p-1">
          <CoatOfArms class="h-8 w-8" />
        </div>
        <div class="min-w-0">
          {/* Zeile 1: Amtsbezeichnung ungekürzt (die Behörde nur, wo Platz ist), Zeile 2: Name, darf abschneiden. */}
          <div class="flex items-center gap-2">
            <span
              class="font-display text-base max-[1439px]:hidden min-[1900px]:hidden"
              title="Bundesamt für Mittelabfluss"
            >
              BAMA ·
            </span>
            <span class="hidden font-display text-base min-[1900px]:inline">
              Bundesamt für Mittelabfluss ·
            </span>
            <span
              class="font-display text-base"
              title={`${playerRankTitle(s)} · ${def.area}`}
              data-testid="topbar-rank"
            >
              {playerRankTitle(s)}
            </span>
            <span
              class="border border-pc-dark bg-pc-title px-1 font-pc text-xl leading-5 text-white"
              title={`${playerRankTitle(s)}, Besoldungsgruppe ${def.grade}`}
            >
              {def.grade}
            </span>
            <SeilschaftenChip game={game} />
          </div>
          <div class="flex min-w-0 items-center gap-2 font-pc text-base leading-5">
            <span
              class="min-w-0 truncate"
              title={`${playerFullName(s)}, ${playerRankTitle(s)} · ${def.area} · Dienstsitz Bonn`}
              data-testid="topbar-name"
            >
              {playerFormalName(s)}
              <span class="hidden min-[1900px]:inline"> · {def.areaShort}</span>
            </span>
            <AppraisalChip game={game} />
          </div>
        </div>
      </div>

      <div class="paper flex items-stretch">
        <div
          class={`flex min-w-16 flex-col items-center justify-center border-r-2 border-ink px-2 text-white ${
            december ? 'animate-pulse bg-fire' : 'bg-stamp-red'
          }`}
        >
          <span class="font-display text-base uppercase">{MONTH_NAMES[month]}</span>
          <span class="font-pc text-[40px] leading-8 tabular-nums">
            {dayOfMonth(s.year, s.elapsedInYear)}
          </span>
        </div>
        <div class="flex flex-col justify-center px-2 text-sm">
          <span>Haushaltsjahr {s.year}</span>
          <span class="text-ink-blue">
            {december ? 'Dezemberfieber! ×2' : `Noch ${daysLeft(s.year, s.elapsedInYear)} Tage`}
          </span>
        </div>
      </div>

      <div class="border-2 border-pc-dark bg-term-bg px-3 py-1 max-[1439px]:px-2">
        <div class="font-pc text-base text-term-green">HAUSHALTSMITTEL</div>
        <div class="font-pc text-[32px] leading-7 text-money tabular-nums">
          {formatMoney(s.cash)}
        </div>
      </div>

      <div
        class={`bevel-inset min-w-56 bg-pc-face px-3 py-1 max-[1439px]:min-w-48 max-[1439px]:px-2 ${
          explainQuota ? 'animate-pulse outline-4 outline-offset-2 outline-ember' : ''
        }`}
      >
        <div class="flex justify-between gap-2 font-pc text-lg leading-6">
          <span class="hidden min-[1900px]:inline">Mittelabfluss:</span>
          <span class="min-[1900px]:hidden">Abfluss:</span>
          <span class="tabular-nums">
            {formatMoney(s.spentThisYear)} ({formatPercent(q)})
          </span>
        </div>
        <BlockBar share={q} />
      </div>

      {/* Unter 2xl nur Symbole statt Beschriftung, damit die Kopfzeile bei 1440 px nicht umbricht. */}
      <div class="flex flex-col gap-1 font-pc text-xl leading-5">
        <span class="paper px-2 py-0.5 tabular-nums" title="Vorgänge">
          📁 <span class="hidden min-[1900px]:inline">Vorgänge: </span>
          {formatNumber(s.files)}
        </span>
        <span
          class="border-2 border-pc-dark bg-night px-2 py-0.5 text-ember tabular-nums"
          title="Verbrennung"
        >
          🔥 <span class="hidden min-[1900px]:inline">Verbrennung: </span>
          {formatRate(burnRate(s))}
        </span>
      </div>

      {orgAvailable(s) && (
        <button
          type="button"
          class="bevel relative ml-auto flex items-center gap-1 px-2 py-1 active:translate-x-px active:translate-y-px"
          onClick={() => game.openOrgPlan()}
          title={`Organigramm „ORGA-PLAN 2.0“: Sachgebiete anhängen, Stellen ausschreiben${attentionSuffix(orgNew)}`}
          aria-label={`Organigramm öffnen${attentionSuffix(orgNew)}`}
        >
          {orgNew.length > 0 && <AttentionDot silent />}
          <OrgChartIcon class="h-6 w-6" />
          <span class="hidden pl-1 font-display text-base min-[1900px]:inline">Organigramm</span>
        </button>
      )}

      <button
        type="button"
        class={`bevel flex items-center gap-1 px-2 py-1 active:translate-x-px active:translate-y-px ${
          orgAvailable(s) ? '' : 'ml-auto'
        }`}
        onClick={() => {
          akteTab.value = 'lebenslauf';
          game.openPersonalakte();
        }}
        title={`Personalakte: Lebenslauf, Vermerke, Verdienstorden (${orders}), Rekorde${attentionSuffix(akteNew)}`}
        aria-label={`Personalakte öffnen${attentionSuffix(akteNew)}`}
      >
        <span class="relative">
          <FolderIcon class="h-6 w-6" />
          {/* Neues in der Akte: roter Hinweis-Punkt mit Anzahl; sonst wie bisher die Zahl der Verdienstorden. */}
          {akteNew.length > 0 ? (
            <AttentionDot silent count={akteNew.length} class="-top-2 -right-2" />
          ) : (
            orders > 0 && (
              <span
                class="absolute -top-2 -right-2 border border-ink bg-ember px-0.5 font-pc text-base leading-3 tabular-nums"
                title="Verdienstorden"
              >
                {orders}
              </span>
            )
          )}
        </span>
        <span class="hidden pl-1 font-display text-base min-[1900px]:inline">Personalakte</span>
      </button>

      {/* Hilfe und Einstellungen übereinander, damit die Kopfzeile ab 1280 px einzeilig bleibt. */}
      <div class="flex flex-col gap-1">
        <button
          type="button"
          class="bevel w-8 font-pc text-xl leading-6 active:translate-x-px active:translate-y-px"
          onClick={() => game.openHelp()}
          title="Dienstanweisung: Hilfe zu allen Spielsystemen und Glossar"
          aria-label="Dienstanweisung: Hilfe und Glossar"
        >
          ?
        </button>
        <button
          type="button"
          class="bevel w-8 font-pc text-xl leading-6 active:translate-x-px active:translate-y-px"
          onClick={onOpenSettings}
          title="Dienstvorschrift: Einstellungen und Spielstand"
          aria-label="Dienstvorschrift: Einstellungen und Spielstand"
        >
          ⚙
        </button>
      </div>
    </header>
  );
}

/** Beurteilung in der Kopfzeile: Mini-Balken von 0 bis „herausragend“. Öffnet die Beurteilungen der Personalakte. */
function AppraisalChip({ game }: { game: GameController }) {
  const v = appraisalView(game.state);
  const title = `Dienstliche Beurteilung: „${v.label}“. Abfluss im Rang ${formatMoney(v.rankSpent)}${
    v.next ? `, „${v.next.short}“ ab ${formatMoney(v.next.from)}` : ''
  }.`;
  return (
    <button
      type="button"
      class="flex shrink-0 items-center gap-1 border border-pc-dark bg-paper px-1 text-ink hover:bg-folder-beige"
      onClick={() => {
        akteTab.value = 'beurteilungen';
        game.openPersonalakte();
      }}
      title={title}
      aria-label={title}
    >
      <MiniBar share={v.overall} level={v.level} />
      <span>{v.short}</span>
    </button>
  );
}

/** Verfügbare Seilschaften. Öffnet den Netzwerk-Baum. */
function SeilschaftenChip({ game }: { game: GameController }) {
  const n = game.state.seilschaften;
  const fresh = useAttention(game, ['netzwerk'], SEEN_ENTRY);
  const title = `Netzwerk: ${n} ${seilschaftenWord(n)} verfügbar${attentionSuffix(fresh)}`;
  return (
    <button
      type="button"
      class="relative flex items-center gap-1 border border-pc-dark bg-paper px-1 font-pc text-xl leading-5 text-ink hover:bg-folder-beige"
      onClick={() => game.openNetwork()}
      title={title}
      aria-label={title}
    >
      {fresh.length > 0 && <AttentionDot silent />}
      <SeilschaftIcon class="h-4 w-4" />
      <span class="tabular-nums">{n}</span>
    </button>
  );
}

/** Fünf Klötzchen für den Fortschritt bis „herausragend“, gefärbt nach erreichter Stufe. */
function MiniBar({ share, level }: { share: number; level: number }) {
  const blocks = 5;
  const filled = Math.min(blocks, Math.floor(share * blocks));
  const color = level >= 2 ? 'bg-ember' : level >= 1 ? 'bg-term-green' : 'bg-money';
  return (
    <span class="grid shrink-0 grid-cols-5 gap-px bg-term-bg p-px" aria-hidden="true">
      {Array.from({ length: blocks }, (_, i) => (
        <span class={`h-2 w-2 ${i < filled ? color : 'bg-pc-dark'}`} />
      ))}
    </span>
  );
}

/** Organigramm als Pixel-Icon (12 × 12 Pixel). */
export function OrgChartIcon({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="0" width="4" height="3" fill="#1E3A6E" />
      <rect x="5" y="3" width="2" height="2" fill="#2B2420" />
      <rect x="1" y="5" width="10" height="1" fill="#2B2420" />
      <rect x="1" y="6" width="1" height="2" fill="#2B2420" />
      <rect x="10" y="6" width="1" height="2" fill="#2B2420" />
      <rect x="5" y="6" width="2" height="2" fill="#2B2420" />
      <rect x="0" y="8" width="3" height="3" fill="#F3EBD8" />
      <rect x="9" y="8" width="3" height="3" fill="#F3EBD8" />
      <rect x="4" y="8" width="4" height="3" fill="#F3EBD8" />
      <rect x="0" y="11" width="12" height="1" fill="#2B2420" />
    </svg>
  );
}

/** Klötzchen-Fortschrittsbalken im AmtOS-Stil. */
export function BlockBar({
  share,
  blocks = 10,
  label = 'Mittelabflussquote',
}: {
  share: number;
  blocks?: number;
  label?: string;
}) {
  const filled = Math.min(blocks, Math.floor(share * blocks));
  return (
    <div
      class="mt-1 grid gap-1 border border-pc-dark bg-term-bg p-1"
      style={{ gridTemplateColumns: `repeat(${blocks}, 1fr)` }}
      role="progressbar"
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {Array.from({ length: blocks }, (_, i) => (
        <div class={`h-3 ${i < filled ? 'bg-term-green' : 'bg-pc-dark'}`} />
      ))}
    </div>
  );
}
