import { XMAS_PARTY } from '../content/balance';
import { XMAS_PARTY_LEAKS, XMAS_PARTY_PROGRAM } from '../content/xmas';
import { isDecember } from '../core/calendar';
import { formatFactor, formatMoney, formatPercent } from '../core/format';
import { isXmasBoostActive, xmasPartyCost, xmasPartyHeld } from '../core/xmasParty';
import type { GameController } from '../game';
import { Digits } from './Digits';
import { HelpTip } from './HelpTip';

/** So viele Programmpunkte stehen auf der Einladung. */
const PROGRAM_ITEMS = 3;

/** Programm der Feier im Haushaltsjahr `year`: je Jahr eine andere Auswahl (nur Anzeige). */
export function partyProgram(year: number): string[] {
  const n = XMAS_PARTY_PROGRAM.length;
  const start = (((year * PROGRAM_ITEMS) % n) + n) % n;
  return Array.from({ length: PROGRAM_ITEMS }, (_, i) => XMAS_PARTY_PROGRAM[(start + i) % n]!);
}

/**
 * Weihnachtsfeier (GDD 14): Karte unter der Haushaltsüberwachung, nur im Dezember des Spielkalenders. Vorher
 * „beantragen“, danach das Programm und gegebenenfalls die Pressefotos.
 */
export function XmasPartyCard({ game }: { game: GameController }) {
  const s = game.state;
  if (s.yearEnd || !isDecember(s.elapsedInYear)) return null;
  const held = xmasPartyHeld(s);
  const cost = xmasPartyCost(s);
  const enough = s.cash >= cost;

  return (
    <article class="paper p-3" data-xmas="weihnachtsfeier" aria-labelledby="xmas-party-title">
      <header class="mb-2 flex items-end justify-between gap-2 border-b-2 border-paper-line pb-1">
        <div>
          <p class="text-sm text-ink-blue">Einladung · Hausmitteilung</p>
          <h2 id="xmas-party-title" class="font-display text-base uppercase">
            Weihnachtsfeier
          </h2>
        </div>
        <HelpTip game={game} chapter="dezember" topic="Weihnachtsfeier" />
      </header>
      {held ? (
        <>
          <p class="text-sm leading-5">
            Die Weihnachtsfeier <Digits text={String(s.year)} /> hat stattgefunden:
          </p>
          <ul class="my-1 list-none text-sm leading-5">
            {partyProgram(s.year).map((item) => (
              <li class="before:mr-1 before:content-['–']">
                <Digits text={item} />
              </li>
            ))}
          </ul>
          {s.xmasParty.leaked ? (
            <p class="-rotate-1 border-[3px] border-double border-stamp-red px-2 py-1 text-sm leading-5 text-stamp-red">
              <span class="font-display uppercase">Pressefotos</span> ·{' '}
              {XMAS_PARTY_LEAKS[s.year % XMAS_PARTY_LEAKS.length]}
            </p>
          ) : (
            <p class="text-sm leading-5 text-ink-blue italic">
              Keine Fotos aufgetaucht. Die Polonaise bleibt Verschlusssache.
            </p>
          )}
        </>
      ) : (
        <>
          <p class="mb-2 text-sm leading-5">
            Einmal je Haushaltsjahr: Glühwein, Wichteln, Catering und eine Rede der Leitung. Zählt
            als Mittelabfluss.
          </p>
          <div class="flex justify-center">
            <button
              type="button"
              class="stamp stamp-green -rotate-1"
              disabled={!enough}
              onClick={() => game.holdXmasParty()}
            >
              <span class="block">Weihnachtsfeier beantragen</span>
              <span class="block font-body text-sm normal-case tracking-normal">
                <Digits
                  class="font-pc text-base leading-4"
                  text={`${formatMoney(cost)} · danach ${formatFactor(XMAS_PARTY.boostMultiplier)} für ${XMAS_PARTY.boostSeconds} s`}
                />
              </span>
            </button>
          </div>
          <p class="mt-2 text-sm leading-5 text-pc-dark">
            Risiko Pressefotos: <Digits text={formatPercent(XMAS_PARTY.leakChance, 0)} />
            {!enough && ' · Kasse reicht nicht'}
          </p>
        </>
      )}
    </article>
  );
}

/** Banner, solange der Glühweinrausch nach der Weihnachtsfeier läuft (unter dem Mittelabfluss-Rausch). */
export function XmasBoostBanner({ game }: { game: GameController }) {
  const s = game.state;
  if (!isXmasBoostActive(s) || s.yearEnd) return null;
  const left = Math.ceil(s.xmasParty.boostUntil - s.playTime);
  return (
    <div
      class="pointer-events-none absolute top-16 left-1/2 z-10 -translate-x-1/2 rotate-1 border-[3px] border-double border-money bg-night px-4 py-1 whitespace-nowrap text-ember max-lg:top-14 max-lg:w-[calc(100%-32px)] max-lg:text-center max-lg:whitespace-normal"
      data-xmas="gluehweinrausch"
    >
      <span class="font-display text-[24px] leading-7 uppercase">Glühweinrausch</span>{' '}
      <span class="font-pc text-[32px] leading-7">
        {formatFactor(XMAS_PARTY.boostMultiplier)} · {left} s
      </span>
    </div>
  );
}
