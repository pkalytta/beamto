import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { audio as defaultAudio, type AudioController } from '../audio/AudioController';
import { MONTH_NAMES } from '../core/calendar';
import {
  CONSULTING,
  CONSULTING_LEVELS,
  consultingPriceTier,
  type AwardMode,
  type ConsultingFirmDef,
  type ConsultingFirmId,
} from '../content/consulting';
import {
  availableFirms,
  backdateAwardNote,
  backdateCost,
  canCommissionConsulting,
  cancelFollowUp,
  commissionConsulting,
  commissionRisk,
  consultingAvailable,
  consultingBaseRate,
  consultingLevel,
  consultingRiskRate,
  deliverableText,
  engagementBaseRate,
  engagementFee,
  engagementFiles,
  engagementSecondsLeft,
  isHandyInquiry,
  isRareFirm,
  lockedFirms,
  noticeSecondsLeft,
  periodText,
  resetCost,
  resetPhone,
  revokeCancellation,
  runningEngagement,
  acknowledgeConsultingAffair,
  type ConsultingCheck,
} from '../core/consulting';
import { firmOf, firmRate, type Engagement } from '../core/consultingState';
import { globalMultiplier } from '../core/economy';
import { formatFactor, formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import type { FileNote } from '../core/state';
import type { GameController } from '../game';
import { SEEN_DETAIL, SEEN_ENTRY } from './attention';
import { AttentionDot, attentionSuffix, useAttention, useSeenWhile } from './AttentionDot';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/*
 * „BERATUNGSPORTAL“ (GDD 14, Beratungsfirmen): AmtOS-Fenster zum Rahmenvertrag Beratungsleistungen mit den
 * Beratungshäusern, den laufenden Verträgen (Laufzeit, Folgeauftrag, Kündigungsfrist), dem Diensthandy-Speicher
 * und den Gegenmaßnahmen. Dazu eine kleine Karte im Haushaltsüberblick und der Umlauf zur Berateraffäre.
 * Mobil (unter 1024 px) ist das Fenster ein Vollbild-Blatt; die Karte steckt im Reiter „Haushalt“.
 */

/** Ist das Portal geöffnet? (eigener Zustand, damit game.ts unverändert bleibt) */
export const consultingPortalOpen = signal(false);

export function openConsultingPortal(game: GameController): void {
  consultingPortalOpen.value = true;
  game.showHint('beratung');
}

export function closeConsultingPortal(): void {
  consultingPortalOpen.value = false;
}

const num = formatNumber;
const pct = (x: number): string => formatPercent(x, 0);

/** Aktuelle Rate eines Vertrags in €/s (mit allen globalen Faktoren, wie sie gerade abfließt). */
function liveRate(game: GameController, e: Engagement): number {
  return engagementBaseRate(game.state, e) * globalMultiplier(game.state);
}

const CHECK_TEXT: Readonly<Record<Exclude<ConsultingCheck, 'ok'>, string>> = {
  'year-closed': 'Jahresabschluss läuft',
  locked: 'noch nicht freigegeben',
  running: 'Vertrag läuft bereits',
  cooldown: 'Vergabestopp nach der Affäre',
  'too-expensive': 'Kasse reicht nicht',
  'not-enough-files': 'zu wenige Vorgänge',
};

// --- Diensthandy ---------------------------------------------------------------------

/** Speicheranzeige als Balken aus 20 Kästchen, mit Markierungen an den Stufengrenzen. */
function PhoneBar({ value }: { value: number }) {
  const slots = 20;
  const v = Math.min(Math.max(value, 0), 1);
  const filled = Math.round(v * slots);
  return (
    <div
      class="relative flex h-4 gap-px border-2 border-ink bg-night p-px"
      role="meter"
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Diensthandy-Speicher"
      data-phone-meter
    >
      {Array.from({ length: slots }, (_, i) => (
        <span
          class={`flex-1 ${
            i < filled
              ? i / slots >= CONSULTING.levelThresholds[1]
                ? 'bg-stamp-red'
                : i / slots >= CONSULTING.levelThresholds[0]
                  ? 'bg-fire'
                  : 'bg-term-green'
              : 'bg-pc-dark'
          }`}
        />
      ))}
      {CONSULTING.levelThresholds.map((t) => (
        <span
          class="absolute inset-y-0 border-l-2 border-dashed border-paper-line"
          style={{ left: `${t * 100}%` }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

// --- Einstieg im Haushaltsüberblick -----------------------------------------------

/** Kleine Karte in der rechten Spalte (mobil: Reiter „Haushalt“), ab dem Rang mit Rahmenvertrag. */
export function ConsultingCard({ game }: { game: GameController }) {
  const s = game.state;
  if (!consultingAvailable(s)) return null;
  const c = s.consulting;
  const level = consultingLevel(s);
  const fresh = useAttention(game, ['beratung'], SEEN_ENTRY);
  return (
    <article class="paper relative p-3" aria-label="Beratung" data-consulting-card>
      {fresh.length > 0 && <AttentionDot items={fresh} />}
      <header class="mb-2 flex items-center justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div class="min-w-0">
          <h2 class="flex items-center gap-2 font-display text-base uppercase">
            Beratung
            <HelpTip game={game} chapter="beratung" topic="Beratung und Berateraffäre" />
          </h2>
          <p class="text-sm leading-4 text-ink-blue">Rahmenvertrag Beratungsleistungen</p>
        </div>
        <span
          class={`px-1 font-pc text-xl leading-6 text-white tabular-nums ${
            level === 2 ? 'bg-stamp-red' : 'bg-ink-blue'
          }`}
          title="Diensthandy-Speicher"
        >
          {formatPercent(c.meter, 1)}
        </span>
      </header>
      <PhoneBar value={c.meter} />
      <p class="mt-1 truncate text-sm">
        Diensthandy:{' '}
        <span class={level === 2 ? 'text-stamp-red' : 'font-bold'}>{CONSULTING_LEVELS[level]}</span>
      </p>
      {c.engagements.length === 0 ? (
        <p class="mt-1 text-sm text-pc-dark">Keine Berater:innen im Haus. Noch.</p>
      ) : (
        <ul class="mt-1 text-sm">
          {c.engagements.map((e) => (
            <li
              class="flex justify-between gap-2 border-b border-paper-line py-1"
              data-engagement-row
            >
              <span class="min-w-0 truncate">
                <span class="font-pc text-lg leading-4">{firmOf(e).short}</span>
                {e.generation > 0 && (
                  <span class="text-pc-dark">
                    {' '}
                    · Folgeauftrag{' '}
                    <span class="font-pc text-lg leading-4">{num(e.generation)}</span>
                  </span>
                )}
              </span>
              <span class="shrink-0 font-pc text-lg leading-5">
                {Math.ceil(engagementSecondsLeft(e))} s
              </span>
            </li>
          ))}
        </ul>
      )}
      <p class="mt-1 flex justify-between gap-2 text-sm">
        <span>Tagessätze</span>
        <span class="font-pc text-lg leading-5">
          {formatRate(consultingBaseRate(s) * globalMultiplier(s))}
        </span>
      </p>
      <div class="mt-2 flex justify-center">
        <button
          type="button"
          class="stamp stamp-blue"
          onClick={() => openConsultingPortal(game)}
          title={fresh.length > 0 ? attentionSuffix(fresh).trim() : undefined}
          data-open-consulting
        >
          <span>Beratungsportal öffnen</span>
        </button>
      </div>
    </article>
  );
}

// --- Fenster -----------------------------------------------------------------

export function ConsultingPortal({
  game,
  audio = defaultAudio,
}: {
  game: GameController;
  audio?: AudioController;
}) {
  if (!consultingPortalOpen.value) return null;
  return <PortalWindow game={game} audio={audio} />;
}

function PortalWindow({ game, audio }: { game: GameController; audio: AudioController }) {
  void game.version.value;
  useSeenWhile(game, ['beratung'], SEEN_DETAIL);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeConsultingPortal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => audio.openDialog(), [audio]);

  const s = game.state;
  const c = s.consulting;
  const cooldown = Math.max(Math.ceil(c.cooldownUntil - s.playTime), 0);

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consulting-title"
      data-consulting-portal
    >
      <section class="bevel sheet relative flex max-h-full w-full max-w-6xl flex-col shadow-hard lg:h-[min(88vh,900px)]">
        <header class="flex items-center gap-2 bg-pc-title px-1 py-0.5 text-white">
          <BriefcaseIcon />
          <h2 id="consulting-title" class="min-w-0 flex-1 truncate font-display text-base">
            <span class="max-lg:hidden">BERATUNGSPORTAL – Rahmenvertrag Beratungsleistungen</span>
            <span class="lg:hidden">BERATUNGSPORTAL</span>
          </h2>
          <HelpTip game={game} chapter="beratung" tone="pc" />
          <button
            type="button"
            class="bevel h-5 w-5 font-pc text-base leading-3 text-ink"
            aria-label="Beratungsportal schließen"
            onClick={closeConsultingPortal}
          >
            ×
          </button>
        </header>

        <div class="mx-2 mt-1 grid min-h-0 flex-1 gap-2 max-lg:mx-0 max-lg:auto-rows-max max-lg:overflow-y-auto lg:grid-cols-[1fr_340px]">
          <div class="bevel-inset bg-white lg:min-h-0 p-3 font-pc text-lg leading-5 max-lg:p-2 lg:overflow-x-hidden lg:overflow-y-auto">
            <h3 class="mb-2 font-display text-base uppercase">Laufende Verträge</h3>
            <Engagements game={game} />
            <h3 class="mt-4 mb-2 font-display text-base uppercase">Beratungshäuser</h3>
            {cooldown > 0 && (
              <p
                class="mb-2 border-2 border-stamp-red px-2 text-stamp-red"
                data-consulting-cooldown
              >
                Vergabestopp nach der Berateraffäre: noch {num(cooldown)} s.
              </p>
            )}
            <Catalog game={game} />
          </div>
          <PhonePanel game={game} />
        </div>

        <footer class="flex gap-1 px-2 py-1 font-pc text-base leading-5 text-ink">
          <p class="bevel-inset min-w-0 flex-1 truncate px-2" aria-live="polite">
            {isHandyInquiry(s)
              ? 'U-Ausschuss „Diensthandy“ tagt. Handydaten leider gelöscht.'
              : c.engagements.length > 0
                ? `${num(c.engagements.length)} ${c.engagements.length === 1 ? 'Haus' : 'Häuser'} unter Vertrag. Synergien werden gehoben.`
                : 'Bereit. Das Haus ist beratungsfrei (vorübergehend).'}
          </p>
          <p class="bevel-inset shrink-0 px-2 max-lg:hidden">
            Tagessätze {formatRate(consultingBaseRate(s) * globalMultiplier(s))}
          </p>
        </footer>
      </section>
    </div>
  );
}

// --- Laufende Verträge ------------------------------------------------------------

function Engagements({ game }: { game: GameController }) {
  const s = game.state;
  const list = s.consulting.engagements;
  if (list.length === 0) {
    return (
      <p class="text-pc-dark">
        Kein Vertrag läuft. Die Glaskästen im 3. Stock stehen leer, die Flipcharts warten.
      </p>
    );
  }
  return (
    <ul class="flex flex-col gap-2">
      {list.map((e) => (
        <EngagementRow key={e.uid} game={game} e={e} />
      ))}
    </ul>
  );
}

function EngagementRow({ game, e }: { game: GameController; e: Engagement }) {
  const s = game.state;
  const def = firmOf(e);
  const left = engagementSecondsLeft(e);
  const notice = noticeSecondsLeft(e);
  const fill = Math.min(e.elapsed / def.seconds, 1);
  const busy = s.yearEnd !== null;
  return (
    <li class="border-2 border-pc-shadow p-2" data-engagement={def.id}>
      <div class="flex flex-wrap items-baseline justify-between gap-x-3">
        <p class="min-w-0 text-xl leading-6 text-ink">{def.name}</p>
        <p class="shrink-0 text-ink-blue">{formatRate(liveRate(game, e))}</p>
      </div>
      <p class="text-base leading-5 text-pc-dark">
        {def.product}
        {e.generation > 0
          ? ` · Folgeauftrag Nr. ${num(e.generation)} („Umsetzung der Beratungsergebnisse“)`
          : ' · Erstauftrag'}
        {e.direct && ' · freihändig vergeben'}
      </p>
      <div class="bevel-inset relative mt-1 h-3 bg-pc-face" aria-label="Laufzeit">
        <div
          class={`h-full ${e.cancelled ? 'bg-pc-shadow' : 'bg-ember'}`}
          style={{ width: `${Math.round(fill * 100)}%` }}
        />
        <span
          class="absolute top-0 h-full w-0.5 bg-stamp-red"
          style={{ left: `${(1 - CONSULTING.noticeSeconds / def.seconds) * 100}%` }}
          title="Kündigungsfrist"
          aria-hidden="true"
        />
      </div>
      <p class="mt-1 text-base leading-5">
        Laufzeitende in {num(Math.ceil(left))} s · Ergebnis: {deliverableText(def.deliverable)}
      </p>
      {isRareFirm(e.firm) ? (
        <p class="mt-1 text-base leading-5 text-stamp-green" data-komet-engagement>
          Endet mit der Lieferung. Kein Folgeauftrag, keine SMS, keine Kündigung nötig.
        </p>
      ) : (
        <div class="mt-1 flex flex-wrap items-center gap-2">
          {e.cancelled ? (
            <>
              <span class="border-2 border-stamp-green px-1 text-base leading-5 text-stamp-green">
                Gekündigt zum Laufzeitende
              </span>
              {notice > 0 && (
                <button
                  type="button"
                  class="bevel px-2 text-base leading-5"
                  disabled={busy}
                  onClick={() => game.run((st) => revokeCancellation(st, e.uid))}
                >
                  Kündigung zurückziehen
                </button>
              )}
            </>
          ) : notice > 0 ? (
            <>
              <button
                type="button"
                class="stamp stamp-red"
                disabled={busy}
                onClick={() => game.run((st) => cancelFollowUp(st, e.uid))}
                data-cancel-followup={def.id}
              >
                <span>Folgeauftrag kündigen</span>
              </button>
              <span class="text-base leading-5 text-pc-dark">
                Kündigungsfrist noch {num(Math.ceil(notice))} s
              </span>
            </>
          ) : (
            <span class="text-base leading-5 text-stamp-red">
              Kündigungsfrist verstrichen: verlängert sich automatisch
            </span>
          )}
        </div>
      )}
    </li>
  );
}

// --- Katalog -----------------------------------------------------------------

function Catalog({ game }: { game: GameController }) {
  const s = game.state;
  const firms = availableFirms(s);
  const locked = lockedFirms(s);
  const tier = consultingPriceTier(s.rank);
  return (
    <div class="flex flex-col gap-3">
      {tier && (
        <p class="text-base text-pc-shadow">
          {tier.label} (ab Rang {num(tier.fromRank)}): Honorare und Tagessätze{' '}
          {formatFactor(tier.factor)}. Laufende Verträge rechnen ebenfalls danach ab.
        </p>
      )}
      <ul class="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
        {firms.map((f) => (
          <FirmCard game={game} firm={f} />
        ))}
      </ul>
      {locked.length > 0 && (
        <>
          <p class="text-base text-pc-shadow">
            Weitere Häuser im Rahmenvertrag, freigegeben ab Rang {num(CONSULTING.fullRank)}:
          </p>
          <ul class="grid gap-1 lg:grid-cols-2">
            {locked.map((f) => (
              <li class="flex justify-between gap-2 border border-pc-face bg-pc-face/40 px-2 text-base leading-6 text-pc-shadow">
                <span class="min-w-0 truncate">{f.name}</span>
                <span class="shrink-0">ab Rang {num(f.minRank)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function FirmCard({ game, firm }: { game: GameController; firm: ConsultingFirmDef }) {
  const s = game.state;
  const id = firm.id as ConsultingFirmId;
  const running = runningEngagement(s, id);
  const check = canCommissionConsulting(s, id, 'ausschreibung');
  const checkDirect = canCommissionConsulting(s, id, 'freihaendig');
  const fee = engagementFee(s, id);
  const commission = (mode: AwardMode): void => {
    game.run((st) => commissionConsulting(st, id, mode));
  };
  const reason = check !== 'ok' && checkDirect !== 'ok' ? CHECK_TEXT[checkDirect] : null;
  const rare = firm.rare === true;
  const stats: [string, string][] = rare
    ? [
        ['Honorar', formatMoney(fee)],
        ['Tagessatz', formatRate(firm.rate)],
        ['Laufzeit', periodText(firm.seconds)],
        [
          'Vorgänge',
          `${num(engagementFiles(id, 'ausschreibung'))} / ${num(engagementFiles(id, 'freihaendig'))} freih.`,
        ],
        ['Folgeauftrag', 'keiner (wirklich)'],
        ['Diensthandy', 'keine SMS'],
        ['Im Haus', 'nur dieses Quartal'],
      ]
    : [
        ['Honorar', formatMoney(fee)],
        ['Tagessatz', formatRate(firmRate(s, firm))],
        ['Laufzeit', periodText(firm.seconds)],
        [
          'Vorgänge',
          `${num(engagementFiles(id, 'ausschreibung'))} / ${num(engagementFiles(id, 'freihaendig'))} freih.`,
        ],
        ['Folgeauftrag', `Tagessatz +${pct(firm.rateGrowth)}`],
        ['Trotz Kündigung', `${pct(firm.stickiness)} verlängert`],
        [
          'Diensthandy',
          `+${pct(commissionRisk(s, id, 'ausschreibung'))} / +${pct(commissionRisk(s, id, 'freihaendig'))} freih.`,
        ],
      ];
  return (
    <li
      class={`paper flex flex-col p-2 font-body ${running ? 'opacity-70' : ''} ${
        rare ? 'border-ink-blue' : ''
      }`}
      data-firm={firm.id}
    >
      <p class="flex items-baseline justify-between gap-2 font-display text-base leading-5">
        <Digits text={firm.name} />
        {rare && (
          <span class="-rotate-2 border-2 border-double border-ink-blue px-1 text-sm leading-4 text-ink-blue uppercase">
            Selten
          </span>
        )}
      </p>
      <p class="text-sm leading-4 text-ink-blue">Ansprechperson: {firm.contact}</p>
      <p class="mb-1 text-sm leading-4 text-pc-dark italic">
        <Digits text={firm.tagline} class="font-pc text-base leading-3" />
      </p>
      <p class="text-sm leading-4">
        <Digits text={firm.product} class="font-pc text-base leading-3" />
      </p>
      <dl class="mt-1 font-pc text-base leading-5">
        {stats.map(([label, value]) => (
          <div class="flex justify-between gap-2 border-b border-paper-line">
            <dt>{label}</dt>
            <dd class="text-right">{value}</dd>
          </div>
        ))}
      </dl>
      <p class="mt-1 text-sm leading-4">
        Ergebnis: <Digits text={firm.result} class="font-pc text-base leading-3" />
      </p>
      <p class="text-sm leading-4 text-ink-blue">
        → <Digits text={deliverableText(firm.deliverable)} class="font-pc text-base leading-3" />
      </p>
      <div class="mt-auto flex flex-wrap items-center justify-end gap-2 pt-2">
        {running ? (
          <span class="text-sm text-ink-blue">Unter Vertrag</span>
        ) : (
          <>
            {reason && <span class="mr-auto text-sm text-stamp-red">{reason}</span>}
            <button
              type="button"
              class="bevel px-2 font-pc text-base leading-5"
              disabled={checkDirect !== 'ok'}
              onClick={() => commission('freihaendig')}
              title="Weniger Vorgänge, mehr SMS aufs Diensthandy"
              data-commission-direct={firm.id}
            >
              Freihändig
            </button>
            <button
              type="button"
              class="stamp stamp-green"
              disabled={check !== 'ok'}
              onClick={() => commission('ausschreibung')}
              data-commission-firm={firm.id}
            >
              <span>Ausschreiben</span>
            </button>
          </>
        )}
      </div>
    </li>
  );
}

// --- Diensthandy und Gegenmaßnahmen ---------------------------------------------------

function PhonePanel({ game }: { game: GameController }) {
  const s = game.state;
  const c = s.consulting;
  const level = consultingLevel(s);
  const reset = resetCost(s);
  const backdate = backdateCost(s);
  const busy = s.yearEnd !== null;
  return (
    <aside
      class="paper flex flex-col gap-2 p-3 max-lg:mx-0"
      aria-label="Diensthandy"
      data-phone-panel
    >
      <div class="flex items-center justify-between gap-2 border-b-2 border-paper-line pb-1">
        <h3 class="flex items-center gap-2 font-display text-base uppercase">
          Diensthandy
          <HelpTip game={game} chapter="beratung" topic="Diensthandy-Speicher und Berateraffäre" />
        </h3>
        <span
          class={`px-1 font-pc text-xl leading-6 text-white tabular-nums ${
            level === 2 ? 'bg-stamp-red' : 'bg-ink-blue'
          }`}
        >
          {formatPercent(c.meter, 1)}
        </span>
      </div>
      <div class="flex items-center gap-3">
        <PhoneIcon level={level} />
        <div class="min-w-0 flex-1">
          <PhoneBar value={c.meter} />
          <p class="mt-1 text-sm">
            →{' '}
            <span class={level === 2 ? 'text-stamp-red' : 'font-bold'}>
              {CONSULTING_LEVELS[level]}
            </span>
          </p>
          <p class="text-sm">
            SMS: <Digits text={`${formatPercent(consultingRiskRate(s) * 60, 1)} je Minute`} />
          </p>
          <p class="text-sm">
            Abklingen:{' '}
            <Digits text={`−${formatPercent(CONSULTING.decayPerSecond * 60, 1)} je Minute`} />
          </p>
        </div>
      </div>
      <p class="text-sm text-ink-blue italic">
        Bei <Digits text="100 %" /> kommt die Berateraffäre: Untersuchungsausschuss, alle Verträge
        enden.
      </p>
      <h4 class="mt-1 font-display text-base uppercase">Gegenmaßnahmen</h4>
      <button
        type="button"
        class="stamp stamp-blue -rotate-1 text-left"
        disabled={busy || c.meter <= 0 || s.files < reset}
        onClick={() => game.run((st) => resetPhone(st))}
        data-phone-reset
      >
        <span class="block">Diensthandy zurücksetzen</span>
        <span class="block font-body text-sm normal-case tracking-normal">
          <Digits
            text={`Speicher −${pct(CONSULTING.resetEffect)} · Skandal +${pct(CONSULTING.resetScandal)} · ${num(reset)} Vorgänge`}
          />
        </span>
      </button>
      <button
        type="button"
        class="stamp stamp-blue rotate-1 text-left"
        disabled={busy || c.meter <= 0 || s.files < backdate}
        onClick={() => game.run((st) => backdateAwardNote(st))}
        data-phone-backdate
      >
        <span class="block">Vergabevermerk nachträglich</span>
        <span class="block font-body text-sm normal-case tracking-normal">
          <Digits
            text={`Speicher −${pct(CONSULTING.backdateEffect)} · ${num(backdate)} Vorgänge`}
          />
        </span>
      </button>
      <p class="mt-auto text-sm text-pc-dark">
        Beauftragt <Digits text={num(c.stats.commissioned)} /> · Folgeaufträge{' '}
        <Digits text={num(c.stats.renewals)} /> · Affären <Digits text={num(c.stats.affairs)} />
      </p>
    </aside>
  );
}

// --- Umlauf zur Berateraffäre ------------------------------------------------------

export function ConsultingAffairModal({ game }: { game: GameController }) {
  const s = game.state;
  const notice = s.consulting.notice;
  if (!notice || s.yearEnd) return null;

  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consulting-affair-title"
      data-consulting-affair
    >
      <article class="paper sheet relative w-full max-w-lg p-6 max-lg:h-full max-lg:overflow-y-auto">
        <div
          class="absolute -top-3 left-8 h-8 w-4 border-2 border-pc-shadow max-lg:hidden"
          aria-hidden="true"
        />
        <div class="mb-3 flex items-start justify-between gap-4">
          <div class="text-sm">
            <p class="font-bold">Pressestelle des BAMA – Umlauf</p>
            <p>
              {MONTH_NAMES[notice.month]} <Digits text={`${notice.year}`} /> · z. K. Amtsleitung
            </p>
          </div>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-[24px] leading-7 text-stamp-red uppercase">
            Berateraffäre
          </p>
        </div>
        <h2 id="consulting-affair-title" class="mb-2 flex items-start gap-2 font-display text-base">
          <span>Diensthandy voll, Presse liest mit</span>
          <HelpTip game={game} chapter="beratung" topic="Berateraffäre" />
        </h2>
        <p class="mb-3 text-sm">
          SMS zwischen Amtsleitung und Beratungshäusern sind an die Hauptstadtpresse gelangt,
          Vergabevermerke fehlen. Pressesprecher Jens Glattzunge: „Das Handy wurde aus
          Datenschutzgründen gelöscht. Wir nehmen Datenschutz sehr ernst.“ Mit sofortiger Wirkung
          gilt:
        </p>
        <ul class="mb-4 space-y-1 text-sm">
          <li>
            <Digits text={`· Skandal +${pct(CONSULTING.affairScandal)}`} />
            {notice.inquiry && ': Untersuchungsausschuss „Diensthandy“ tagt.'}
          </li>
          <li>
            <Digits
              text={
                notice.ended > 0
                  ? `· Alle ${num(notice.ended)} Beraterverträge enden sofort, ohne Ergebnis.`
                  : '· Alle Beraterverträge enden sofort.'
              }
            />
          </li>
          <li>
            <Digits
              text={`· Vergabestopp für Beratung: ${num(CONSULTING.affairCooldownSeconds)} s.`}
            />
          </li>
          <li>
            <Digits
              text={`· Neues Diensthandy, Speicher schon bei ${pct(CONSULTING.afterAffair)} (Kontakte übernommen).`}
            />
          </li>
          {notice.inquiry && (
            <li>· Statt einer Erinnerungslücke gilt: „Handydaten leider gelöscht“.</li>
          )}
          <li>· Vermerk in der Personalakte.</li>
        </ul>
        <div class="flex justify-end">
          <button
            type="button"
            class="stamp stamp-red -rotate-1"
            onClick={() => game.run((st) => acknowledgeConsultingAffair(st))}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </div>
      </article>
    </div>
  );
}

/** Text für den Vermerk in der Personalakte. */
export function consultingNoteText(_note: FileNote): string {
  return 'Berateraffäre: Diensthandy-Speicher voll, SMS an die Presse gelangt, alle Beraterverträge beendet. Die Daten wurden leider gelöscht.';
}

// --- Symbole ------------------------------------------------------------------------

function BriefcaseIcon() {
  return (
    <svg
      class="h-4 w-4 shrink-0"
      viewBox="0 0 16 16"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="6" y="2" width="4" height="1" fill="#3A3A3A" />
      <rect x="5" y="3" width="1" height="2" fill="#3A3A3A" />
      <rect x="10" y="3" width="1" height="2" fill="#3A3A3A" />
      <rect x="1" y="5" width="14" height="9" fill="#5A3A22" />
      <rect x="1" y="5" width="14" height="1" fill="#7A5232" />
      <rect x="7" y="8" width="2" height="2" fill="#FFCF3F" />
      <rect x="1" y="9" width="14" height="1" fill="#3A2414" />
    </svg>
  );
}

/** Diensthandy als Pixel-Symbol; der Bildschirm färbt sich mit der Stufe. */
function PhoneIcon({ level }: { level: 0 | 1 | 2 }) {
  const screen = level === 2 ? '#C8312B' : level === 1 ? '#FF8A1E' : '#46E06A';
  return (
    <svg
      class="h-16 w-10 shrink-0"
      viewBox="0 0 10 16"
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="10" height="16" fill="#1A1A1A" />
      <rect x="1" y="2" width="8" height="10" fill="#0E140F" />
      <rect x="2" y="3" width="6" height="1" fill={screen} />
      <rect x="2" y="5" width="4" height="1" fill={screen} />
      <rect x="2" y="7" width="5" height="1" fill={screen} />
      <rect x="2" y="9" width="3" height="1" fill={screen} />
      <rect x="4" y="13" width="2" height="2" fill="#808080" />
    </svg>
  );
}
