import { AUDIT } from '../content/balance';
import { CHANNEL_BY_ID } from '../content/channels';
import { counterReportCost, counterReportRisk } from '../core/events';
import { formatMoney, formatNumber } from '../core/format';
import type { AuditAnswer } from '../core/events';
import type { GameController } from '../game';
import { HelpTip } from './HelpTip';
import { CoatOfArms } from './icons';

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

/** Rechnungshof-Prüfung als amtliches Schreiben mit Frist (GDD 6.2). Die Zeit läuft weiter! */
export function AuditModal({ game }: { game: GameController }) {
  const s = game.state;
  const audit = s.audit;
  if (!audit || s.yearEnd) return null;

  const left = Math.max(Math.ceil(audit.deadline - s.playTime), 0);
  const counter = counterReportCost(s);
  const month = MONTHS[Math.min(Math.floor(s.elapsedInYear / 60), 11)];

  const options: {
    answer: AuditAnswer;
    label: string;
    cost: string;
    note: string;
    disabled: boolean;
    color: string;
  }[] = [
    {
      answer: 'shred',
      label: 'Akten schreddern',
      cost: `−${formatNumber(AUDIT.shredFiles)} Vorgänge`,
      note: `Risiko ${Math.round(AUDIT.shredRisk * 100)} %: Skandal`,
      disabled: s.files < AUDIT.shredFiles,
      color: 'stamp-blue',
    },
    {
      answer: 'counter-report',
      label: 'Gegengutachten beauftragen',
      cost: `−${formatMoney(counter)}`,
      note: `zählt als Abfluss · Risiko ${Math.round(counterReportRisk(s) * 100)} %: Gefälligkeitsgutachten`,
      disabled: s.cash < counter,
      color: 'stamp-green',
    },
    {
      answer: 'postpone',
      label: 'Zuständigkeit klären',
      cost: `−${formatNumber(AUDIT.postponeFiles)} Vorgänge`,
      note: 'verschiebt um 2 Monate',
      disabled: s.files < AUDIT.postponeFiles,
      color: 'stamp-blue',
    },
    {
      answer: 'ignore',
      label: 'Ignorieren',
      cost: 'Folge: Rüge',
      note: 'Skandal +20 %, nächster Ansatz −5 %',
      disabled: false,
      color: 'stamp-red',
    },
  ];

  return (
    <div
      class="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 max-lg:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-title"
    >
      <article class="paper sheet relative w-full max-w-xl p-6">
        {/* Büroklammer */}
        <div class="absolute -top-3 left-8 h-8 w-4 border-2 border-pc-shadow" aria-hidden="true" />
        <div class="mb-4 flex items-start justify-between gap-4">
          <div class="flex items-center gap-2">
            <CoatOfArms class="h-10 w-10" />
            <div class="text-sm">
              <p class="font-bold">Rechnungshof – Prüfungsgebiet III</p>
              <p>
                Az.: RH-III/{s.year}-{String(Math.floor(s.playTime) % 10000).padStart(4, '0')}
              </p>
              <p>
                Bonn, {month}.{s.year}
              </p>
            </div>
          </div>
          <p class="rotate-6 border-[3px] border-double border-stamp-red px-2 font-display text-[24px] leading-7 text-stamp-red">
            EILT!
          </p>
        </div>

        <h2 id="audit-title" class="mb-2 flex items-start gap-2 font-display text-base">
          <span>Ankündigung einer Prüfung der Haushalts- und Wirtschaftsführung</span>
          <HelpTip game={game} chapter="rechnungshof" topic="Rechnungshof-Prüfung" />
        </h2>
        <p class="mb-4 text-sm">
          Sehr geehrte Damen und Herren, im Rahmen unserer Prüfungstätigkeit haben wir
          Auffälligkeiten bei Titel 526 01, Position „{CHANNEL_BY_ID[audit.target].name}“
          festgestellt. Wir bitten um Stellungnahme.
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
          {options.map((o, i) => (
            <button
              type="button"
              class={`stamp ${o.color} text-left ${i % 2 ? 'rotate-1' : '-rotate-1'}`}
              disabled={o.disabled}
              onClick={() => game.answerAudit(o.answer)}
            >
              <span class="block">{o.label}</span>
              <span class="block font-body text-sm normal-case tracking-normal">
                {o.cost} · {o.note}
              </span>
            </button>
          ))}
        </div>
      </article>
    </div>
  );
}
