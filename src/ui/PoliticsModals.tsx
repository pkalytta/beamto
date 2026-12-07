import { useEffect, useState } from 'preact/hooks';
import { PARTY_BY_ID, PARTY_IDS, type PartyId } from '../content/politics';
import { formatPercent } from '../core/format';
import { needsCircular, needsElectionNight } from '../core/politics';
import type { ElectionResult } from '../core/politicsEffects';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';
import { CoatOfArms } from './icons';
import { MinisterPortrait } from './MinisterPortrait';
import {
  circularItems,
  contractView,
  electionStages,
  electionVerdict,
  othersShare,
  policyCutText,
  type ContractView,
} from './politicsView';

/** Wie lange eine Stufe der Hochrechnung stehen bleibt (ms). */
const STAGE_MS = 1400;

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Wahlen und Haushaltsereignisse (GDD 2.3): Wahlabend mit Hochrechnung und Koalitionsvertrag beim Jahresabschluss
 * des Wahljahrs, Haushaltsrundschreiben zu Jahresbeginn (die Uhr steht, bis es abgezeichnet ist).
 */
export function PoliticsModals({ game }: { game: GameController }) {
  void game.version.value;
  const s = game.state;
  if (needsElectionNight(s) && s.politics.lastElection) {
    return <ElectionNight game={game} result={s.politics.lastElection} />;
  }
  if (needsCircular(s)) return <Circular game={game} />;
  return null;
}

// --- Wahlabend ----------------------------------------------------------------------

function ElectionNight({ game, result }: { game: GameController; result: ElectionResult }) {
  const [step, setStep] = useState<'night' | 'contract'>('night');
  const contract = contractView(game.state.politics.leadership);

  return (
    <div
      class="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby={step === 'night' ? 'election-title' : 'contract-title'}
      data-politics={step === 'night' ? 'election' : 'contract'}
    >
      {step === 'night' || !contract ? (
        <ElectionChart
          game={game}
          result={result}
          onNext={() => (contract ? setStep('contract') : game.acknowledgeElection())}
        />
      ) : (
        <Contract game={game} contract={contract} />
      )}
    </div>
  );
}

function ElectionChart({
  game,
  result,
  onNext,
}: {
  game: GameController;
  result: ElectionResult;
  onNext: () => void;
}) {
  const stages = electionStages(result);
  const last = stages.length - 1;
  const [stage, setStage] = useState(() => (reducedMotion() ? last : -1));
  useEffect(() => {
    if (stage >= last) return;
    const t = window.setTimeout(() => setStage(stage + 1), stage < 0 ? 50 : STAGE_MS);
    return () => window.clearTimeout(t);
  }, [stage, last]);
  const current = stages[Math.max(stage, 0)]!;
  const done = stage >= last;
  const max = Math.max(...PARTY_IDS.map((id) => result.shares[id]), 0.3);
  const coalition = new Set<PartyId>(
    done ? [result.party, ...(result.partner ? [result.partner] : [])] : [],
  );

  return (
    <section class="bevel sheet flex max-h-full w-full max-w-3xl flex-col overflow-y-auto shadow-hard">
      <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
        <span class="h-4 w-4 border-2 border-white bg-scandal" aria-hidden="true" />
        <h2 id="election-title" class="flex-1 truncate font-display text-base">
          WAHLSTUDIO <span class="font-pc text-xl leading-4">95</span> – Wahlabend{' '}
          <span class="font-pc text-xl leading-4">{result.year}</span>
        </h2>
        <HelpTip game={game} chapter="politik" tone="pc" topic="Wahlen und Hausleitung" />
      </header>

      <div class="bevel-inset m-2 flex flex-wrap items-baseline justify-between gap-x-4 bg-term-bg px-3 py-1 font-pc text-xl leading-6 text-term-green">
        <p aria-live="polite">
          <span class="text-ember">{current.time}</span> Uhr ·{' '}
          {stage < 0 ? 'Wahllokale schließen' : current.label}
        </p>
        <p class="max-sm:hidden">Hausleitung des Ministeriums</p>
      </div>

      <div class="bevel-inset mx-2 bg-paper px-2 pt-2 pb-1">
        <div
          class="flex h-48 items-end gap-2 border-b-2 border-ink sm:gap-3"
          role="img"
          aria-label="Hochrechnung als Balkendiagramm"
        >
          {PARTY_IDS.map((id) => {
            const share = stage < 0 ? 0 : current.shares[id];
            const party = PARTY_BY_ID[id];
            return (
              <div
                class="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                data-party={id}
              >
                <span class="font-pc text-base leading-5 tabular-nums sm:text-xl">
                  {stage < 0 ? '–' : formatPercent(share, 1)}
                </span>
                <div
                  class={`w-full border-2 border-ink transition-[height] duration-700 ease-[steps(7,end)] motion-reduce:transition-none ${
                    coalition.has(id) ? 'outline-2 outline-offset-2 outline-ember' : ''
                  }`}
                  style={{
                    height: `${Math.round((share / max) * 100 * 0.85)}%`,
                    background: party.color,
                  }}
                />
              </div>
            );
          })}
          <div class="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span class="font-pc text-base leading-5 tabular-nums sm:text-xl">
              {stage < 0 ? '–' : formatPercent(othersShare(result), 1)}
            </span>
            <div
              class="w-full border-2 border-dashed border-pc-shadow bg-pc-face transition-[height] duration-700 ease-[steps(7,end)] motion-reduce:transition-none"
              style={{
                height: `${stage < 0 ? 0 : Math.round((othersShare(result) / max) * 100 * 0.85)}%`,
              }}
            />
          </div>
        </div>
        <div class="flex gap-2 pt-1 sm:gap-3">
          {PARTY_IDS.map((id) => (
            <span
              class="min-w-0 flex-1 truncate text-center font-display text-base leading-5"
              title={PARTY_BY_ID[id].name}
            >
              {PARTY_BY_ID[id].abbr}
            </span>
          ))}
          <span class="min-w-0 flex-1 truncate text-center text-sm leading-5">Sonst.</span>
        </div>
      </div>

      <div class="m-2 min-h-24 text-sm">
        {done ? (
          electionVerdict(result).map((line) => (
            <p class="mb-1">
              <Digits text={line} />
            </p>
          ))
        ) : (
          <p class="text-pc-dark italic">Die Hochrechnung wird hochgerechnet …</p>
        )}
      </div>

      <footer class="flex flex-wrap items-center justify-end gap-2 border-t-2 border-pc-shadow p-2">
        {!done && (
          <button
            type="button"
            class="bevel px-3 py-1 font-display text-base"
            onClick={() => setStage(last)}
          >
            Ergebnis sofort
          </button>
        )}
        <button type="button" class="stamp stamp-blue -rotate-1" disabled={!done} onClick={onNext}>
          <span>Zum Koalitionsvertrag</span>
        </button>
      </footer>
    </section>
  );
}

// --- Koalitionsvertrag ----------------------------------------------------------------

function Contract({ game, contract }: { game: GameController; contract: ContractView }) {
  const lead = contract.parties[0]!;
  return (
    <article
      class="folder sheet max-h-full w-full max-w-2xl overflow-y-auto p-3"
      aria-labelledby="contract-title"
    >
      <div class="paper p-4 shadow-none">
        <header class="mb-3 flex items-start justify-between gap-3 border-b-2 border-paper-line pb-2">
          <div class="min-w-0">
            <p class="text-sm text-ink-blue">Umlauf · z. K. an alle Titelverwalter:innen</p>
            <h2 id="contract-title" class="font-display text-[24px] leading-7">
              {contract.title}
            </h2>
            <p class="text-sm">
              Wahlperiode <span class="font-pc text-xl leading-4">{contract.term}</span> ·
              Bundesministerium für Haushaltsvollzug
            </p>
          </div>
          <HelpTip game={game} chapter="politik" topic="Parteien und Koalitionsvertrag" />
        </header>

        <div class="mb-3 flex items-start gap-3">
          <MinisterPortrait minister={contract.minister} color={lead.color} class="h-25 w-20" />
          <div class="min-w-0 text-sm">
            <p class="font-display text-base">{contract.minister.name}</p>
            <p>Neue Hausleitung des Ministeriums ({contract.ministerParty})</p>
            <p class="mt-1 text-ink-blue italic">„{contract.minister.quote}“</p>
          </div>
        </div>

        {contract.parties.map((p) => (
          <section
            class="mb-3 border-2 border-ink p-2"
            aria-label={p.name}
            data-contract-party={p.id}
          >
            <h3 class="mb-1 flex items-center gap-2">
              <span
                class="h-4 w-4 shrink-0 border-2 border-ink"
                style={{ background: p.color }}
                aria-hidden="true"
              />
              <span class="font-display text-base">
                {p.name} ({p.abbr})
              </span>
              {p.halved && (
                <span class="ml-auto shrink-0 border-2 border-ink-blue px-1 text-sm text-ink-blue">
                  zur Hälfte
                </span>
              )}
            </h3>
            <p class="mb-1 text-sm italic">
              „{p.motto}“ · Lieblingskanal: {p.favorite}
            </p>
            <EffectList title="Vorteile" tone="good" items={p.boosts} />
            <EffectList title="Nachteile" tone="bad" items={p.drawbacks} />
            {p.dropped.length > 0 && (
              <p class="mt-1 text-sm text-pc-dark">
                Im Kompromiss gestrichen: {p.dropped.map((d) => d.label).join(', ')}
              </p>
            )}
          </section>
        ))}

        <footer class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm text-ink-blue italic">
            Gilt ab 1. Januar. Die Behörde dankt für das Vertrauen.
          </p>
          <button
            type="button"
            class="stamp stamp-green rotate-1"
            onClick={() => game.acknowledgeElection()}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </footer>
      </div>
    </article>
  );
}

function EffectList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: 'good' | 'bad';
  items: readonly { label: string; value: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <dl class="text-sm">
      <dt class={`font-bold ${tone === 'good' ? 'text-stamp-green' : 'text-stamp-red'}`}>
        {title}
      </dt>
      {items.map((e) => (
        <dd class="flex items-baseline justify-between gap-2 border-b border-dashed border-paper-line">
          <span>{e.label}</span>
          <span
            class={`shrink-0 font-pc text-xl leading-5 tabular-nums ${tone === 'good' ? 'text-stamp-green' : 'text-stamp-red'}`}
          >
            {e.value}
          </span>
        </dd>
      ))}
    </dl>
  );
}

// --- Haushaltsrundschreiben -------------------------------------------------------------

function Circular({ game }: { game: GameController }) {
  const s = game.state;
  const items = circularItems(s);
  const cut = policyCutText(s);
  return (
    <div
      class="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="circular-title"
      data-politics="circular"
    >
      <article class="paper sheet relative max-h-full w-full max-w-xl overflow-y-auto p-6">
        <header class="mb-3 flex items-start justify-between gap-3">
          <div class="flex items-center gap-2">
            <CoatOfArms class="h-10 w-10" />
            <div class="text-sm">
              <p class="font-bold">Bundesministerium für Haushaltsvollzug</p>
              <p>
                Az.: HH-RS/<span class="font-pc text-xl leading-4">{s.year}</span>
              </p>
              <p>
                Bonn, <span class="font-pc text-xl leading-4">02.01.{s.year}</span>
              </p>
            </div>
          </div>
          <HelpTip game={game} chapter="politik" topic="Haushaltsrundschreiben" />
        </header>
        <h2 id="circular-title" class="font-display text-[24px] leading-7">
          Haushaltsrundschreiben <span class="font-pc text-[32px]">{s.year}</span>
        </h2>
        <p class="mb-3 text-sm">
          An alle Titelverwalter:innen. Bitte beachten Sie für das Haushaltsjahr{' '}
          <span class="font-pc text-xl leading-4">{s.year}</span> die folgenden Regelungen:
        </p>
        <ol class="mb-3 flex flex-col gap-2">
          {items.map((item, i) => (
            <li class="border-l-4 border-ink-blue pl-2" data-modifier={item.id}>
              <p class="font-display text-base">
                <span class="font-pc text-xl leading-4">{i + 1}.</span> <Digits text={item.title} />
              </p>
              <p class="text-sm">
                <Digits text={item.text} />
              </p>
            </li>
          ))}
        </ol>
        {cut && (
          <p class="mb-3 text-sm text-stamp-red">
            <Digits text={cut} />
          </p>
        )}
        <footer class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm text-ink-blue italic">Die Uhr steht, bis Sie abzeichnen.</p>
          <button
            type="button"
            class="stamp stamp-green -rotate-1"
            onClick={() => game.acknowledgeCircular()}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </footer>
      </article>
    </div>
  );
}
