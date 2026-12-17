import {
  DIVIDENDEN,
  MASKEN,
  MAUT,
  SCHIFF,
  SHIP_INSOLVENCY_PHASE,
  SHIP_PHASES,
} from '../content/affairs';
import { AUDIT } from '../content/balance';
import { MONTH_NAMES, monthIndex } from '../core/calendar';
import {
  dividendCheckFiles,
  dividendPayout,
  dividendRisky,
  dividendSecondsLeft,
} from '../core/affairs';
import type { AffairNotice } from '../core/affairsState';
import { formatMoney, formatNumber, formatPercent } from '../core/format';
import type { FileNote } from '../core/state';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/*
 * Ereignis-Modale der Affären (src/core/affairs.ts): der Erstattungsantrag im Dividendenkarussell (mit Frist, die
 * Zeit läuft weiter) und die Umläufe zu Urteil, Maskenaffäre, Staatsanwaltschaft und Werftinsolvenz. Gestaltet wie
 * das Schreiben des Rechnungshofs und der Umlauf zur Lobbyaffäre.
 */

/** Klicks nicht bis zur Szene durchreichen (die Modale liegen über ihr). */
const swallow = {
  onPointerDown: (e: Event) => e.stopPropagation(),
  onMouseDown: (e: Event) => e.stopPropagation(),
  onTouchStart: (e: Event) => e.stopPropagation(),
};

/** Erstattungsantrag „Dividendenkarussell“: prüfen oder bürgernah auszahlen. Nach Fristablauf wird ausgezahlt. */
export function DividendModal({ game }: { game: GameController }) {
  const s = game.state;
  const claim = s.affairs.dividends.claim;
  if (!claim || s.yearEnd) return null;
  const left = Math.ceil(dividendSecondsLeft(s));
  const files = dividendCheckFiles(s);
  const payout = dividendPayout(s);
  const risky = dividendRisky(s);
  const fund = `Fonds Karussell ${String.fromCharCode(65 + (claim.index % 26))} Ltd.`;

  return (
    <div
      class="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dividend-title"
      data-dividend-claim
      {...swallow}
    >
      <article class="paper sheet relative w-full max-w-xl p-6 max-lg:h-full max-lg:overflow-y-auto max-lg:p-4">
        <div
          class="absolute -top-3 left-8 h-8 w-4 border-2 border-pc-shadow max-lg:hidden"
          aria-hidden="true"
        />
        <div class="mb-3 flex items-start justify-between gap-4">
          <div class="text-sm">
            <p class="font-bold">{fund} – Steuerabteilung</p>
            <p>
              per Boten · {MONTH_NAMES[monthIndex(s.elapsedInYear)]}{' '}
              <Digits text={String(s.year)} />
            </p>
          </div>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-[24px] leading-7 text-stamp-red uppercase">
            Eilt
          </p>
        </div>
        <h2 id="dividend-title" class="mb-2 flex items-start gap-2 font-display text-base">
          <span>Antrag auf Erstattung von Kapitalertragsteuer</span>
          <HelpTip game={game} chapter="affaeren" topic="Dividendenkarussell" />
        </h2>
        <p class="mb-2 text-sm">
          Wir beantragen die Erstattung der Kapitalertragsteuer auf die beigefügten Aktien. Die
          Steuer wurde zwar nie gezahlt, aber dafür gleich von drei Depotbanken bescheinigt. Die
          Aktien haben am Stichtag mehrfach den Besitzer gewechselt, alle Besitzer beantragen
          getrennt.
        </p>
        <p class="mb-3 text-sm italic text-ink-blue">
          Ohne Bescheid bis Fristablauf gilt der Antrag als genehmigt (Genehmigungsfiktion).
        </p>
        <p
          class={`mb-4 inline-block border-2 px-2 py-1 font-pc text-xl ${
            left <= 10
              ? 'border-stamp-red bg-stamp-red text-white'
              : 'border-stamp-red text-stamp-red'
          }`}
        >
          Frist: 0:{String(left).padStart(2, '0')}
        </p>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            class="stamp stamp-blue -rotate-1 text-left"
            disabled={s.files < files}
            onClick={() => game.answerDividendClaim('check')}
            data-dividend="check"
          >
            <span class="block">Gründlich prüfen</span>
            <span class="block font-body text-sm normal-case tracking-normal">
              <Digits
                text={`−${formatNumber(files)} Vorgänge · Prüfgruppe ${formatNumber(DIVIDENDEN.checkSeconds)} s gebunden (Vorgänge −${formatPercent(1 - DIVIDENDEN.checkFilesFactor, 0)})`}
              />
            </span>
          </button>
          <button
            type="button"
            class="stamp stamp-green rotate-1 text-left"
            onClick={() => game.answerDividendClaim('pay')}
            data-dividend="pay"
          >
            <span class="block">Bürgernah auszahlen</span>
            <span class="block font-body text-sm normal-case tracking-normal">
              <Digits text={`−${formatMoney(payout)} · zählt als Abfluss`} />
              {risky && (
                <span class="block font-bold text-stamp-red">
                  Die Staatsanwaltschaft zählt mit.
                </span>
              )}
            </span>
          </button>
        </div>
      </article>
    </div>
  );
}

const STAMP: Readonly<Record<AffairNotice['kind'], string>> = {
  maut: 'Gekippt',
  masken: 'Maskenaffäre',
  dividenden: 'Ermittlung',
  werft: 'Insolvenz',
};

const SENDER: Readonly<Record<AffairNotice['kind'], string>> = {
  maut: 'Gerichtshof der Länderunion – Urteil',
  masken: 'Pressestelle des BAMA – Umlauf',
  dividenden: 'Staatsanwaltschaft – Vernehmungsprotokoll',
  werft: 'Insolvenzgericht – Mitteilung an die Gläubiger',
};

function NoticeBody({ notice }: { notice: AffairNotice }) {
  switch (notice.kind) {
    case 'maut':
      return (
        <>
          <h2 id="affair-title" class="mb-2 font-display text-base">
            Infrastrukturabgabe nicht vereinbar mit höherrangigem Recht
          </h2>
          <p class="mb-3 text-sm">
            Das Gericht hat die Abgabe gekippt. Die Betreiberverträge waren schon unterschrieben.
            Die Diensthandys der Leitung wurden „routinemäßig“ zurückgesetzt, bevor jemand fragen
            konnte.
          </p>
          <ul class="mb-4 space-y-1 text-sm">
            <li>
              <Digits
                text={`· Entschädigung der Betreiber: ${formatMoney(notice.amount)} (Mittelabfluss ohne Gegenleistung)`}
              />
            </li>
            <li>· Untersuchungsausschuss Infrastrukturabgabe eingesetzt.</li>
            <li>· Vermerk in der Personalakte.</li>
          </ul>
        </>
      );
    case 'masken':
      return (
        <>
          <h2 id="affair-title" class="mb-2 font-display text-base">
            Provision für Schutzausrüstung an die Presse gelangt
          </h2>
          <p class="mb-3 text-sm">
            Der gut vernetzte Vermittler hat eine Provision an einen Bekannten weitergereicht. Der
            Bekannte ist bekannt. Pressesprecher Jens Glattzunge: „In der Krise zählte jede Stunde.
            Gezählt hat dabei niemand.“
          </p>
          <ul class="mb-4 space-y-1 text-sm">
            <li>
              <Digits text={`· Provision: ${formatMoney(notice.amount)}`} />
            </li>
            <li>
              <Digits
                text={`· Skandal +${formatPercent(MASKEN.affairScandal, 0)}, Lobby-Meter +${formatPercent(MASKEN.affairLobby, 0)}`}
              />
            </li>
            <li>· Die Ware bleibt im Keller, die Lagerkosten auch.</li>
          </ul>
        </>
      );
    case 'dividenden':
      return (
        <>
          <h2 id="affair-title" class="mb-2 font-display text-base">
            Ermittlungen wegen Erstattung nie gezahlter Steuern
          </h2>
          <p class="mb-2 text-sm">Aus dem Protokoll der Befragung der Amtsleitung:</p>
          <blockquote class="mb-3 border-l-4 border-ink-blue pl-2 text-sm italic">
            Frage: Haben Sie die Erstattungen veranlasst?
            <br />
            Antwort: Daran habe ich keine Erinnerung.
            <br />
            Frage: An keine einzige?
            <br />
            Antwort: Auch daran habe ich keine Erinnerung.
          </blockquote>
          <ul class="mb-4 space-y-1 text-sm">
            <li>
              <Digits
                text={`· Rechnungshof: ${formatNumber(DIVIDENDEN.investigationReprimands)} Rügen (je −${formatPercent(AUDIT.reprimandBudgetCut, 0)} auf den nächsten Ansatz)`}
              />
            </li>
            <li>
              <Digits text={`· Skandal +${formatPercent(DIVIDENDEN.investigationScandal, 0)}`} />
            </li>
            <li>· Vermerk in der Personalakte.</li>
          </ul>
        </>
      );
    case 'werft':
      return (
        <>
          <h2 id="affair-title" class="mb-2 font-display text-base">
            Werft insolvent, Segelschulschiff „Albatros“ im Verfahren
          </h2>
          <p class="mb-3 text-sm">
            {SHIP_PHASES[SHIP_INSOLVENCY_PHASE]?.flavor} Bisher gezahlt:{' '}
            <Digits text={formatMoney(notice.amount)} />. Die Vorauszahlungen waren „Ausdruck des
            Vertrauens in die Seefahrt“.
          </p>
          <ul class="mb-4 space-y-1 text-sm">
            <li>· Der nächste Nachtrag sichert die Teile und sucht eine neue Werft.</li>
            <li>
              <Digits text={`· Skandal +${formatPercent(SCHIFF.insolvencyScandal, 0)}`} />
            </li>
          </ul>
        </>
      );
  }
}

/** Umlauf zur ältesten Affäre: erscheint, bis er abgezeichnet ist. Die Zeit läuft weiter. */
export function AffairNoticeModal({ game }: { game: GameController }) {
  const s = game.state;
  const notice = s.affairs.notices[0];
  if (!notice || s.yearEnd || s.affairs.dividends.claim) return null;
  return (
    <div
      class="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="affair-title"
      data-affair-notice={notice.kind}
      {...swallow}
    >
      <article class="paper sheet relative w-full max-w-lg p-6 max-lg:h-full max-lg:overflow-y-auto max-lg:p-4">
        <div
          class="absolute -top-3 left-8 h-8 w-4 border-2 border-pc-shadow max-lg:hidden"
          aria-hidden="true"
        />
        <div class="mb-3 flex items-start justify-between gap-4">
          <div class="text-sm">
            <p class="font-bold">{SENDER[notice.kind]}</p>
            <p>
              {MONTH_NAMES[notice.month]} <Digits text={String(notice.year)} /> · z. K. Amtsleitung
            </p>
          </div>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-[24px] leading-7 text-stamp-red uppercase">
            {STAMP[notice.kind]}
          </p>
        </div>
        <NoticeBody notice={notice} />
        <div class="flex items-center justify-between gap-2">
          <HelpTip game={game} chapter="affaeren" topic="Affären und Sondervorhaben" />
          <button
            type="button"
            class="stamp stamp-red -rotate-1"
            onClick={() => game.acknowledgeAffairNotice()}
          >
            <span>Zur Kenntnis genommen</span>
          </button>
        </div>
      </article>
    </div>
  );
}

/** Text des Vermerks „Affäre“ in der Personalakte. */
export function affairNoteText(note: FileNote): string {
  switch (note.affair) {
    case 'maut':
      return `Infrastrukturabgabe vom Gericht gekippt, Betreiber entschädigt (${formatPercent(MAUT.compensationShare, 0)} des Ansatzes). Diensthandy zurückgesetzt.`;
    case 'masken':
      return 'Maskenaffäre: Provision für Schutzausrüstung an einen Bekannten. Die Ware liegt noch im Keller.';
    case 'dividenden':
      return `Ermittlungen im Dividendenkarussell. Befragt, ohne Erinnerung. ${formatNumber(DIVIDENDEN.investigationReprimands)} Rügen des Rechnungshofs.`;
    default:
      return 'Werftinsolvenz beim Segelschulschiff. Vorauszahlungen aus Vertrauen in die Seefahrt.';
  }
}

/** Stempel des Vermerks in der Personalakte. */
export function affairNoteStamp(note: FileNote): string {
  return note.affair ? STAMP[note.affair] : 'Affäre';
}
