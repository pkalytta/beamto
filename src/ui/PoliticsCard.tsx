import { formatMoney, formatNumber, formatPercent } from '../core/format';
import { supplementaryAmount, supplementaryAvailable } from '../core/politics';
import type { GameState } from '../core/state';
import type { GameController } from '../game';
import { SEEN_DETAIL } from './attention';
import { AttentionDot, seenOnInteraction, useAttention } from './AttentionDot';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';
import {
  chronicle,
  jubileeOffers,
  leadershipView,
  modifierChips,
  type ChipTone,
  type JubileeOffer,
} from './politicsView';

/** Rahmen und Schrift je Ton (Chips und Chronik). */
const TONE: Record<ChipTone, string> = {
  info: 'border-ink-blue text-ink-blue',
  good: 'border-stamp-green text-stamp-green',
  warn: 'border-files text-ink',
  bad: 'border-stamp-red text-stamp-red',
};

const JUBILEE_REASON: Partial<Record<JubileeOffer['status'], string>> = {
  bought: 'beschafft',
  frozen: 'Haushaltssperre',
  'too-expensive': 'Kasse reicht nicht',
  'not-enough-files': 'zu wenig Vorgänge',
  'year-closed': 'Jahr abgeschlossen',
};

/** Farbfeld der Partei(en): ein oder zwei Pixelquadrate. */
function PartySwatch({ color, partner }: { color: string | null; partner: string | null }) {
  return (
    <span class="flex shrink-0" aria-hidden="true">
      <span
        class="block h-4 w-4 border-2 border-ink"
        style={{ background: color ?? 'var(--color-pc-face)' }}
      />
      {partner && (
        <span class="-ml-0.5 block h-4 w-4 border-2 border-ink" style={{ background: partner }} />
      )}
    </span>
  );
}

/**
 * Hausleitung und Haushaltsereignisse in der rechten Spalte (GDD 2.3): kompakte Anzeige mit Partei, nächster
 * Wahl und dem, was dieses Jahr gilt. Nachtragshaushalt und Jubiläumsbeschaffungen werden hier abgerufen.
 */
export function PoliticsCard({ game }: { game: GameController }) {
  const s = game.state;
  const lead = leadershipView(s);
  const chips = modifierChips(s);
  const offers = jubileeOffers(s);
  const supplementary = supplementaryAvailable(s);
  const fresh = useAttention(game, ['politik'], SEEN_DETAIL);

  return (
    <article
      class="paper relative p-3"
      aria-label="Hausleitung und Haushaltsereignisse"
      data-politics="card"
      {...seenOnInteraction(game, ['politik'], SEEN_DETAIL)}
    >
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <header class="mb-2 flex items-center justify-between gap-2 border-b-2 border-paper-line pb-1">
        <h2 class="font-display text-base uppercase">Hausleitung</h2>
        <HelpTip game={game} chapter="politik" topic="Haushaltsereignisse und Wahljahre" />
      </header>

      <div
        class="flex items-start gap-2 text-sm"
        data-party={s.politics.leadership.party ?? 'none'}
      >
        <PartySwatch color={lead.color} partner={lead.partnerColor} />
        <div class="min-w-0 flex-1" title={`${lead.name} · ${lead.minister}`}>
          <p class="flex flex-wrap items-baseline justify-between gap-x-2">
            <span class="font-bold">{lead.abbr}</span>
            <span class="text-ink-blue">
              Wahl <span class="font-pc text-xl leading-4">31.12.{lead.nextElection}</span>
            </span>
          </p>
          <p class="truncate text-xs opacity-80">
            {lead.coalition ? 'Große Koalition' : lead.name}
          </p>
        </div>
      </div>

      {chips.length > 0 && (
        <ul class="mt-2 flex flex-col gap-1">
          {chips.map((c) => (
            <li class={`border-2 px-1 py-0.5 text-sm ${TONE[c.tone]}`} data-modifier={c.id}>
              <span class="font-bold">
                <Digits text={c.label} />
              </span>
              <span class="block text-ink">
                <Digits text={c.detail} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {supplementary && (
        <div class="mt-3 flex justify-center">
          <button
            type="button"
            class="stamp stamp-green -rotate-1"
            onClick={() => game.callSupplementary()}
            title="Erhöht Ansatz und Kasse einmalig. Muss bis Silvester zusätzlich abfließen."
          >
            <span class="block">Nachtrag abrufen</span>
            <span class="block font-body text-sm normal-case tracking-normal">
              <Digits text={`+${formatMoney(supplementaryAmount(s))} Ansatz und Kasse`} />
            </span>
          </button>
        </div>
      )}

      {offers.length > 0 && (
        <ul class="mt-3 flex flex-col gap-2">
          {offers.map((o) => {
            const extra = [
              `${formatNumber(o.files)} Vorgänge`,
              ...(o.scandal > 0 ? [`Skandal +${formatPercent(o.scandal, 0)}`] : []),
            ].join(' · ');
            const cost = `${formatMoney(o.price)} · ${extra}`;
            const reason = JUBILEE_REASON[o.status];
            return (
              <li class="border-t border-paper-line pt-2 text-sm">
                <p class="font-bold">{o.name}</p>
                <p class="text-xs opacity-80">{o.flavor}</p>
                <div class="mt-1 flex items-center justify-between gap-2">
                  {reason ? (
                    <p class="text-ink-blue">{reason}</p>
                  ) : (
                    <p>
                      <Digits text={formatMoney(o.price)} />
                      <span class="block text-xs">
                        <Digits text={extra} class="font-pc text-base leading-4" />
                      </span>
                    </p>
                  )}
                  <button
                    type="button"
                    class="stamp stamp-blue shrink-0 rotate-1"
                    disabled={o.status !== 'ok'}
                    onClick={() => game.buyJubilee(o.id)}
                    title={cost}
                    data-jubilee={o.id}
                  >
                    {o.status === 'bought' ? 'Erledigt' : 'Beschaffen'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

/** Abschnitt „Wahlen und Haushaltsereignisse“ für den Lebenslauf in der Personalakte. */
export function PoliticsChronicle({ state }: { state: GameState }) {
  const rows = chronicle(state);
  return (
    <section class="mt-6" aria-label="Wahlen und Haushaltsereignisse">
      <h3 class="mb-1 font-display text-base uppercase">Wahlen und Haushaltsereignisse</h3>
      {rows.length === 0 ? (
        <p class="text-sm text-ink-blue italic">
          Bisher keine Vorkommnisse. Die {leadershipView(state).name} hält still.
        </p>
      ) : (
        <ol class="text-sm">
          {rows.map((r) => (
            <li class="flex items-baseline gap-2 border-b border-paper-line py-0.5">
              <span class="w-12 shrink-0 font-pc text-xl leading-6">{r.year}</span>
              <span class="w-20 shrink-0 opacity-80">{r.month}</span>
              <span class={TONE[r.tone].split(' ')[1]}>
                <Digits text={r.text} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
