/**
 * Dienstanweisung und Umlaufzettel zur Lobby (GDD 6.4). Eingebunden in src/content/help.ts.
 * Alle Zahlen kommen aus den Konstanten in src/content/lobby.ts, nie abgeschrieben.
 */
import { BALANCE } from './balance';
import { CHANNEL_BY_ID } from './channels';
import { LOBBY, LOBBY_LEVELS, LOBBY_OFFERS, type LobbyOfferDef } from './lobby';
import { RANKS } from './ranks';
import {
  affairTarget,
  blockSecondsLeft,
  durationText,
  effectText,
  lobbyLevel,
  registerCost,
  trainingCost,
} from '../core/lobby';
import { formatFactor, formatMoney, formatNumber, formatPercent } from '../core/format';
import type { HelpChapter, HintDef } from './help';

const NBSP = ' ';
const pct = (share: number): string => formatPercent(share, 0);
const seconds = (s: number): string => `${formatNumber(s)}${NBSP}s`;
const offers: readonly LobbyOfferDef[] = LOBBY_OFFERS;

function rankName(rank: number): string {
  return RANKS[rank - 1]?.title ?? `Rang ${rank}`;
}

export const LOBBY_HELP_CHAPTER: HelpChapter = {
  id: 'lobby',
  number: '6.1',
  title: 'Lobby und Lobbyaffäre',
  intro:
    'Interessenverbände wollen helfen. Beim Geldausgeben. Als Gegenleistung genügt ein Platz auf der Besucherliste am Empfang, und die wird irgendwann jemand lesen.',
  sections: [
    {
      title: 'Angebote am Empfang',
      text: [
        `Ab dem zweiten Haushaltsjahr (nach ${seconds(LOBBY.firstOfferAt)} Spielzeit) gibt ein Verband im Schnitt alle ${seconds(Math.round(1 / LOBBY.offerChancePerSecond))} eine Visitenkarte, einen Präsentkorb oder eine Einladung ab. Nach jedem Angebot ist ${seconds(LOBBY.cooldownSeconds)} Ruhe.`,
        `Ein Angebot liegt ${seconds(LOBBY.visibleSeconds)} am Empfang. Wer nichts tut, lässt es verfallen: kostet nichts, bringt nichts. Es kommen nur Verbände, deren Angebot gerade nützt, also etwa nur zu Kanälen, die Sie schon haben.`,
        `„Annehmen“ wirkt sofort und erhöht das Lobby-Meter. „Absage-Schreiben“ kostet ${formatNumber(LOBBY.declineFiles)} Vorgänge und senkt das Meter um ${pct(LOBBY.declineEffect)}.`,
      ],
      facts: offers.map((o) => ({
        label: o.sender,
        value: `${effectText(o.effect)} · Lobby +${pct(o.lobby)}${o.minRank && o.minRank > 1 ? ` · ab ${rankName(o.minRank)}` : ''}`,
      })),
      note: 'Alle Verbände sind frei erfunden. Ähnlichkeiten mit echten Präsentkörben sind unvermeidlich.',
    },
    {
      title: 'Lobby-Meter (Besucherliste)',
      text: [
        `Das Meter steht neben dem Skandal-Meter und klingt von selbst um ${formatPercent(LOBBY.decayPerSecond, 2)} je Sekunde ab, also etwa ${pct(LOBBY.decayPerSecond * BALANCE.monthSeconds * 12)} je Haushaltsjahr. Wer jedes Angebot annimmt, ist schnell bei ${pct(1)}.`,
        `Stufen: ${LOBBY_LEVELS[0]} unter ${pct(LOBBY.levelThresholds[0])}, ${LOBBY_LEVELS[1]} ab ${pct(LOBBY.levelThresholds[0])}, ${LOBBY_LEVELS[2]} ab ${pct(LOBBY.levelThresholds[1])}. Die Stufen ändern nichts an den Raten, sie sind eine Warnung.`,
      ],
    },
    {
      title: 'Lobbyaffäre',
      text: [
        `Bei ${pct(1)} wird die Besucherliste geleakt: Skandal +${pct(LOBBY.affairScandal)}, alle laufenden Vergünstigungen entfallen, und der größte Posten unter den Kanälen, um die es bei den Vergünstigungen ging, bekommt eine Vergabesperre für ${durationText(LOBBY.blockSeconds)}: Er verbrennt nichts und kann nicht gekauft werden. Ging es um keinen Kanal, trifft es den größten Posten überhaupt.`,
        `Danach steht das Meter bei ${pct(LOBBY.afterAffair)}, und ${seconds(LOBBY.affairCooldownSeconds)} lang traut sich kein Verband ins Haus. Die Affäre kommt als roter Vermerk in die Personalakte.`,
      ],
      note: 'Pressesprecher Glattzunge dementiert die Häppchen. Die Fotos dementiert er nicht.',
    },
    {
      title: 'Gegenmaßnahmen',
      text: [
        `Lobbyregister-Eintrag: ${formatNumber(LOBBY.registerFiles)} Vorgänge, Lobby −${pct(LOBBY.registerEffect)}.`,
        `Compliance-Schulung: ${pct(LOBBY.trainingBudgetShare)} des Ansatzes (mindestens ${formatMoney(LOBBY.trainingMinCost)}), Lobby −${pct(LOBBY.trainingEffect)}. Zählt als Mittelabfluss, findet natürlich im Tagungshotel statt.`,
        `Beide werden mit jeder Nutzung im selben Haushaltsjahr ${formatFactor(LOBBY.costGrowth)} teurer.`,
      ],
    },
  ],
  live: (s) => {
    const target = affairTarget(s);
    return [
      { label: 'Lobby-Meter', value: formatPercent(s.lobby.meter, 1) },
      { label: 'Stufe', value: LOBBY_LEVELS[lobbyLevel(s)] },
      { label: 'Laufende Vergünstigungen', value: formatNumber(s.lobby.boosts.length) },
      {
        label: 'Vergabesperre',
        value: s.lobby.block
          ? `${CHANNEL_BY_ID[s.lobby.block.channel].name}, noch ${seconds(Math.ceil(blockSecondsLeft(s)))}`
          : 'keine',
      },
      { label: 'Bei einer Affäre gesperrt', value: target ? CHANNEL_BY_ID[target].name : '–' },
      { label: 'Lobbyregister-Eintrag', value: `${formatNumber(registerCost(s))} Vorgänge` },
      { label: 'Compliance-Schulung', value: formatMoney(trainingCost(s)) },
      {
        label: 'Angenommen / Affären',
        value: `${formatNumber(s.lobby.accepted)} / ${formatNumber(s.lobby.affairs)}`,
      },
    ];
  },
};

export const LOBBY_HINT: HintDef = {
  id: 'lobby',
  title: 'Besuch am Empfang',
  text: `Ein Verband möchte helfen. Annehmen wirkt sofort, füllt aber die Besucherliste (Lobby-Meter). Bei ${pct(1)} kommt die Lobbyaffäre: Skandal +${pct(LOBBY.affairScandal)}, alle Vergünstigungen weg, ein Kanal ${durationText(LOBBY.blockSeconds)} gesperrt. Ignorieren kostet nichts, ein Absage-Schreiben ${formatNumber(LOBBY.declineFiles)} Vorgänge.`,
  chapter: 'lobby',
};
