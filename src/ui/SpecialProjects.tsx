import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { MAUT, PANZER, SCHIFF, SHIP_PHASES } from '../content/affairs';
import {
  canApproveNachtrag,
  canCommissionMaut,
  canCommissionPanzer,
  canCommissionSchiff,
  canSignMaut,
  mautPlanCost,
  mautSignCost,
  mautVerdictLeft,
  panzerCost,
  panzerDefects,
  panzerReady,
  panzerRoundCost,
  schiffEstimate,
  shipCostFactor,
  shipNachtragFiles,
  shipPhaseCost,
  type AffairResult,
} from '../core/affairs';
import { formatFactor, formatMoney, formatNumber, formatPercent } from '../core/format';
import type { GameController } from '../game';

/*
 * Reiter „Sondervorhaben“ im PROJEKT-PORTAL: Infrastrukturabgabe (ab Rang 3), Schützenpanzer „Igel“ (ab Rang 4) und
 * Segelschulschiff „Albatros“ (ab Rang 2). Jedes Vorhaben gibt es einmal je Laufbahn. Logik in src/core/affairs.ts.
 */

const num = formatNumber;

const REASON: Readonly<Record<AffairResult, string>> = {
  ok: '',
  'not-possible': '',
  'too-expensive': 'Kasse reicht nicht',
  'not-enough-files': 'Vorgänge fehlen',
};

function Card({
  title,
  subtitle,
  id,
  children,
}: {
  title: string;
  subtitle: string;
  id: string;
  children: ComponentChildren;
}) {
  return (
    <li class="flex min-w-0 flex-col border-2 border-pc-shadow p-2 break-words" data-sonder={id}>
      <div class="flex flex-wrap items-baseline justify-between gap-x-3">
        <p class="min-w-0 text-xl leading-6 text-ink">{title}</p>
        <p class="shrink-0 text-ink-blue">{subtitle}</p>
      </div>
      {children}
    </li>
  );
}

function Locked({ rank }: { rank: number }) {
  return (
    <p class="text-base text-pc-shadow">Ab Rang {num(rank)}. Stellenplan noch nicht genehmigt.</p>
  );
}

function Action({
  label,
  cost,
  check,
  color = 'stamp-red',
  onClick,
  title,
  data,
}: {
  label: string;
  cost: string;
  check: AffairResult;
  color?: string;
  onClick: () => void;
  title?: string;
  data?: string;
}) {
  return (
    <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
      <span class="text-base text-stamp-red">{REASON[check]}</span>
      <button
        type="button"
        class={`stamp ${color}`}
        disabled={check !== 'ok'}
        onClick={onClick}
        title={title}
        data-sonder-action={data}
      >
        <span>{label}</span>
        <span class="ml-1 font-pc text-lg leading-4 normal-case">({cost})</span>
      </button>
    </div>
  );
}

export function SpecialProjects({ game }: { game: GameController }) {
  useEffect(() => {
    game.showHint('affaeren');
  }, [game]);
  return (
    <div class="flex flex-col gap-3">
      <p class="text-base leading-5 text-pc-dark">
        Vorhaben von besonderer politischer Bedeutung. Jedes gibt es einmal je Laufbahn,
        Erstattungsanträge und Krisenbeschaffung kommen von selbst.
      </p>
      <ul class="grid min-w-0 grid-cols-1 gap-2 lg:grid-cols-2">
        <Schiff game={game} />
        <Maut game={game} />
        <Panzer game={game} />
      </ul>
    </div>
  );
}

function Maut({ game }: { game: GameController }) {
  const s = game.state;
  const m = s.affairs.maut;
  const sub = 'Bau-Großvorhaben';
  if (s.rank < MAUT.minRank && !m) {
    return (
      <Card title="Infrastrukturabgabe" subtitle={sub} id="maut">
        <Locked rank={MAUT.minRank} />
      </Card>
    );
  }
  if (!m) {
    const cost = mautPlanCost(s);
    return (
      <Card title="Infrastrukturabgabe" subtitle={sub} id="maut">
        <p class="text-base leading-5 text-pc-dark">
          Eine Abgabe, die nur Durchreisende zahlen. Die Nachbarländer klagen sofort, das Gericht
          braucht {num(MAUT.courtSeconds)} s. Bis dahin dürfen Sie die Betreiberverträge schon
          unterschreiben.
        </p>
        <Action
          label="Abgabe beschließen"
          cost={`${formatMoney(cost)} · ${num(MAUT.planFiles)} V.`}
          check={canCommissionMaut(s)}
          onClick={() => game.commissionMaut()}
          data="maut"
        />
      </Card>
    );
  }
  if (m.status === 'klage') {
    const sign = canSignMaut(s);
    return (
      <Card title="Infrastrukturabgabe" subtitle="Klage anhängig" id="maut">
        <p class="text-base leading-5">
          Urteil in <span class="text-ink">{num(Math.ceil(mautVerdictLeft(s)))} s</span>.
          Erfahrungsgemäß kippt das Gericht {formatPercent(MAUT.failChance, 0)} solcher Abgaben.
        </p>
        {m.signed ? (
          <p class="mt-1 text-base leading-5 text-stamp-red">
            Betreiberverträge unterschrieben. Kippt das Gericht, werden die Betreiber entschädigt (
            {formatPercent(MAUT.compensationShare, 0)} des Ansatzes) und der Untersuchungsausschuss
            tagt.
          </p>
        ) : (
          <>
            <p class="mt-1 text-base leading-5 text-pc-dark">
              Jetzt unterschreiben: sofort {formatPercent(MAUT.signShare, 0)} des Ansatzes, bei
              Bestätigung weitere {formatPercent(MAUT.launchShare, 0)}. Abwarten: bei Bestätigung
              nur {formatPercent(MAUT.lateShare, 0)}, aber kein Risiko.
            </p>
            <Action
              label="Betreiberverträge unterschreiben"
              cost={`${formatMoney(mautSignCost(s))} · ${num(MAUT.signFiles)} V.`}
              check={sign}
              onClick={() => game.signMaut()}
              title={`Skandal +${formatPercent(MAUT.signScandal, 0)}. Kippt das Gericht: Entschädigung und U-Ausschuss.`}
              data="maut-sign"
            />
          </>
        )}
      </Card>
    );
  }
  return (
    <Card
      title="Infrastrukturabgabe"
      subtitle={m.status === 'eingefuehrt' ? 'eingeführt' : 'vom Gericht gekippt'}
      id="maut"
    >
      <p class="text-base leading-5 text-pc-dark">
        {m.status === 'eingefuehrt'
          ? 'Die Mautbrücken stehen. Die Einnahmen decken fast ein Zehntel der Verwaltungskosten.'
          : m.signedEarly
            ? '„Nicht vereinbar mit höherrangigem Recht.“ Die Betreiber wurden entschädigt, die Diensthandys gelöscht.'
            : '„Nicht vereinbar mit höherrangigem Recht.“ Zum Glück war noch nichts unterschrieben.'}
      </p>
    </Card>
  );
}

function Panzer({ game }: { game: GameController }) {
  const s = game.state;
  const p = s.affairs.panzer;
  const sub = 'Rüstungsbeschaffung';
  if (s.rank < PANZER.minRank && !p) {
    return (
      <Card title="Schützenpanzer „Igel“" subtitle={sub} id="panzer">
        <Locked rank={PANZER.minRank} />
      </Card>
    );
  }
  if (!p) {
    return (
      <Card title="Schützenpanzer „Igel“" subtitle={sub} id="panzer">
        <p class="text-base leading-5 text-pc-dark">
          {num(PANZER.fleet)} Fahrzeuge, Lastenheft 1.400 Seiten. Nach der Auslieferung folgt alle{' '}
          {num(PANZER.roundSeconds)} s eine Nachrüstungsrunde ({formatPercent(PANZER.roundShare, 1)}{' '}
          des Ansatzes, zählt als Abfluss).
        </p>
        <Action
          label="Beschaffen"
          cost={`${formatMoney(panzerCost(s))} · ${num(PANZER.files)} V.`}
          check={canCommissionPanzer(s)}
          onClick={() => game.commissionPanzer()}
          data="panzer"
        />
      </Card>
    );
  }
  const defects = panzerDefects(s);
  const left = Math.max(Math.ceil(p.nextAt - s.playTime), 0);
  return (
    <Card
      title="Schützenpanzer „Igel“"
      subtitle={
        p.status === 'zulauf'
          ? `Auslieferung in ${num(left)} s`
          : p.status === 'ausgemustert'
            ? 'ausgemustert'
            : `Nachrüstung ${num(p.rounds)}`
      }
      id="panzer"
    >
      <p class="bg-term-bg px-2 text-2xl leading-7 text-term-green" data-readiness>
        EINSATZBEREIT: {num(panzerReady(s))} VON {num(PANZER.fleet)}
      </p>
      {p.status !== 'ausgemustert' && (
        <>
          <p class="mt-1 text-base leading-5 text-pc-dark">
            Mängelliste ({num(defects.length)} offen):
          </p>
          <ul class="list-inside list-disc text-base leading-5">
            {defects.slice(0, 4).map((d) => (
              <li class="truncate">{d}</li>
            ))}
            {defects.length > 4 && (
              <li class="list-none text-pc-shadow">und {num(defects.length - 4)} weitere</li>
            )}
          </ul>
          {p.status === 'nachruestung' && (
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span class="text-base text-pc-dark">
                Nächste Runde in {num(left)} s · {formatMoney(panzerRoundCost(s))}
              </span>
              <button
                type="button"
                class="bevel px-2 text-base"
                disabled={!!s.yearEnd}
                onClick={() => game.decommissionPanzer()}
                title={`Nachrüstung endet. Skandal +${formatPercent(PANZER.decommissionScandal, 0)}`}
              >
                Ausmustern
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Schiff({ game }: { game: GameController }) {
  const s = game.state;
  const sh = s.affairs.schiff;
  const sub = 'Werftsanierung';
  if (s.rank < SCHIFF.minRank && !sh) {
    return (
      <Card title="Segelschulschiff „Albatros“" subtitle={sub} id="schiff">
        <Locked rank={SCHIFF.minRank} />
      </Card>
    );
  }
  if (!sh) {
    return (
      <Card title="Segelschulschiff „Albatros“" subtitle={sub} id="schiff">
        <p class="text-base leading-5 text-pc-dark">
          Ein bisschen Farbe, ein paar Planken. Der Kostenansatz ist großzügig gerechnet. Die Werft
          meldet sich mit Nachträgen.
        </p>
        <Action
          label="Sanierung beauftragen"
          cost={`${formatMoney(schiffEstimate(s))} · ${num(SCHIFF.files)} V.`}
          check={canCommissionSchiff(s)}
          onClick={() => game.commissionSchiff()}
          data="schiff"
        />
      </Card>
    );
  }
  const phase = SHIP_PHASES[sh.phase];
  const left = sh.endsAt === null ? 0 : Math.max(Math.ceil(sh.endsAt - s.playTime), 0);
  return (
    <Card
      title="Segelschulschiff „Albatros“"
      subtitle={
        sh.done
          ? 'in Dienst gestellt'
          : `Werftphase ${num(sh.phase + 1)} von ${num(SHIP_PHASES.length)}`
      }
      id="schiff"
    >
      <ol class="mt-1 grid grid-cols-8 gap-1" aria-label="Werftphasen">
        {SHIP_PHASES.map((ph, i) => (
          <li title={ph.name} class="bevel-inset h-3 min-w-0 bg-pc-face">
            <div
              class={`h-full ${i < sh.phase || sh.done ? 'bg-stamp-green' : i === sh.phase ? 'bg-ember' : ''}`}
              style={{
                width:
                  i < sh.phase || sh.done
                    ? '100%'
                    : i === sh.phase && sh.endsAt !== null
                      ? `${Math.round((1 - left / SCHIFF.phaseSeconds) * 100)}%`
                      : '0%',
              }}
            />
          </li>
        ))}
      </ol>
      <p class="mt-1 text-base leading-5">
        Kostenansatz {formatMoney(sh.estimate)} · bisher {formatMoney(sh.paid)} (
        {formatFactor(Math.round(shipCostFactor(s) * 10) / 10)})
      </p>
      {!sh.done && phase && (
        <p class="text-base leading-5 text-pc-dark">
          {phase.name}: {phase.flavor}
          {sh.endsAt !== null && ` Noch ${num(left)} s.`}
        </p>
      )}
      {!sh.done && sh.endsAt === null && (
        <Action
          label="Nachtrag bewilligen"
          cost={`${formatMoney(shipPhaseCost(sh.estimate, sh.phase))} · ${num(shipNachtragFiles(sh.phase))} V.`}
          check={canApproveNachtrag(s)}
          color="stamp-green"
          onClick={() => game.approveNachtrag()}
          title={`Skandal +${formatPercent(SCHIFF.nachtragScandal, 0)}`}
          data="nachtrag"
        />
      )}
    </Card>
  );
}
