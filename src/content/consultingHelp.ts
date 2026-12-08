/**
 * Dienstanweisung und Umlaufzettel zur Beratung (GDD 14, Beratungsfirmen). Eingebunden in src/content/help.ts.
 * Alle Zahlen kommen aus den Konstanten in src/content/consulting.ts und src/content/network.ts.
 */
import { BALANCE, SCANDAL } from './balance';
import {
  CONSULTING,
  CONSULTING_FIRMS,
  CONSULTING_LEVELS,
  type ConsultingFirmDef,
} from './consulting';
import { NETWORK_BY_ID } from './network';
import { ORG, RESPONSIBILITIES } from './org';
import { RANKS } from './ranks';
import {
  backdateCost,
  consultingBaseRate,
  consultingLevel,
  consultingRiskRate,
  deliverableText,
  periodText,
  resetCost,
} from '../core/consulting';
import {
  formatChange,
  formatFactor,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRate,
} from '../core/format';
import type { HelpChapter, HintDef } from './help';

const NBSP = ' ';
const pct = (share: number): string => formatPercent(share, 0);
const seconds = (s: number): string => `${formatNumber(s)}${NBSP}s`;
/** Die üblichen Häuser; das seltene Haus (Easter Egg „Komet“) steht nur als Gerücht im Randvermerk. */
const firms: readonly ConsultingFirmDef[] = (
  CONSULTING_FIRMS as readonly ConsultingFirmDef[]
).filter((f) => !f.rare);

function rankName(rank: number): string {
  return RANKS[rank - 1]?.title ?? `Rang ${rank}`;
}

function networkFactor(id: 'golfclub' | 'drehtuer'): number {
  const e = NETWORK_BY_ID[id].effect;
  return 'factor' in e ? e.factor : 1;
}

export const CONSULTING_HELP_CHAPTER: HelpChapter = {
  id: 'beratung',
  number: '18a',
  title: 'Beratung und Berateraffäre',
  fromRank: CONSULTING.minRank,
  intro:
    'Externe Beratung ist die eleganteste Art, Geld auszugeben: Sie fällt kaum auf, verlängert sich von selbst und hinterlässt Foliensätze. Nur das Diensthandy merkt sich alles.',
  sections: [
    {
      title: 'Rahmenvertrag Beratungsleistungen',
      text: [
        `Ab ${rankName(CONSULTING.minRank)} gibt es den Rahmenvertrag mit einem Starterangebot, ab ${rankName(CONSULTING.fullRank)} alle Beratungshäuser. Je Haus läuft höchstens ein Vertrag.`,
        'Beauftragen kostet das Honorar (zählt als Mittelabfluss) und Vorgänge für den Vergabevermerk. Danach verbrennt der Vertrag seinen Tagessatz je Sekunde, bis die Laufzeit endet.',
        `Freihändige Vergabe: nur ${pct(CONSULTING.directFilesShare)} der Vorgänge, dafür springt der Diensthandy-Speicher um weitere ${pct(CONSULTING.directRisk)}, und der Vertrag schickt ${formatFactor(CONSULTING.directRiskRate)} so viele SMS.`,
        `Tagessätze zählen zur Grundrate (Bedarfsanmeldung), fallen der Presse aber kaum auf: Sie zählen mit ${pct(CONSULTING.visibilityWeight)} ihrer Rate in den Skandal, Kanäle mit niedriger Sichtbarkeit mit ${pct(SCANDAL.visibilityWeight[1])}.`,
        ...CONSULTING.priceTiers.map(
          (t) =>
            `${t.label}: Ab ${rankName(t.fromRank)} kosten Honorare und Tagessätze ${formatFactor(t.factor)} der unten genannten Preise. Laufende Verträge rechnen nach der Beförderung ebenfalls danach ab.`,
        ),
      ],
      facts: firms.map((f) => ({
        label: `${f.name}: ${f.product}`,
        value: `${formatMoney(f.fee)} · ${formatRate(f.rate)} · ${periodText(f.seconds)} · ${deliverableText(f.deliverable)}${f.minRank > CONSULTING.minRank ? ` · ab ${rankName(f.minRank)}` : ''}`,
      })),
      note: 'Alle Beratungshäuser sind frei erfunden. Ähnlichkeiten mit echten Foliensätzen sind unvermeidlich. Gerüchten zufolge bewirbt sich in manchen Quartalen ein kleines Haus, das tatsächlich liefert.',
    },
    {
      title: 'Ergebnis und Folgeauftrag-Automatik',
      text: [
        'Am Ende jeder Laufzeit liefert der Vertrag sein Ergebnis: einen Foliensatz (alle Raten kurz höher), ein Testat (Skandal und Diensthandy sinken), eine Prozesslandkarte (Vorgänge) oder eine Schlussrechnung (einmaliger Abfluss).',
        'Danach verlängert er sich von selbst („Anschlussberatung zur Umsetzung der Beratungsergebnisse“). Jede Verlängerung erhöht den Tagessatz und die SMS je Sekunde, ganz ohne neuen Vergabevermerk.',
        `Kündigen geht nur bis ${seconds(CONSULTING.noticeSeconds)} vor Laufzeitende (Kündigungsfrist). Manche Häuser verlängern trotzdem: „Anschlussauftrag bereits mündlich zugesagt“.`,
      ],
      facts: firms.map((f) => ({
        label: f.name,
        value: `Tagessatz +${pct(f.rateGrowth)} je Verlängerung · trotz Kündigung verlängert: ${pct(f.stickiness)}`,
      })),
    },
    {
      title: 'Diensthandy-Speicher und Berateraffäre',
      text: [
        `Jeder Vertrag füllt den Speicher des Diensthandys: einmal bei der Beauftragung, dann laufend (je Verlängerung +${pct(CONSULTING.riskGrowthPerGeneration)} SMS) und mit jeder Verlängerung. Von selbst sinkt er um ${formatPercent(CONSULTING.decayPerSecond, 2)} je Sekunde, also etwa ${pct(CONSULTING.decayPerSecond * BALANCE.monthSeconds * 12)} je Haushaltsjahr.`,
        `Stufen: ${CONSULTING_LEVELS[0]} unter ${pct(CONSULTING.levelThresholds[0])}, ${CONSULTING_LEVELS[1]} ab ${pct(CONSULTING.levelThresholds[0])}, ${CONSULTING_LEVELS[2]} ab ${pct(CONSULTING.levelThresholds[1])}.`,
        `Bei ${pct(1)} kommt die Berateraffäre: Skandal +${pct(CONSULTING.affairScandal)} und damit der Untersuchungsausschuss „Diensthandy“, in dem die Erinnerungslücke „Handydaten leider gelöscht“ heißt. Alle Verträge enden, ${seconds(CONSULTING.affairCooldownSeconds)} lang vergibt das Haus keine Beratung, das neue Handy beginnt bei ${pct(CONSULTING.afterAffair)}. Vermerk in der Personalakte.`,
      ],
      note: 'Pressesprecher Glattzunge: „Das Handy wurde aus Datenschutzgründen gelöscht. Wir nehmen Datenschutz sehr ernst.“',
    },
    {
      title: 'Gegenmaßnahmen',
      text: [
        `Diensthandy zurücksetzen: ${formatNumber(CONSULTING.resetFiles)} Vorgänge, Speicher −${pct(CONSULTING.resetEffect)}, aber die Löschung fällt auf: Skandal +${pct(CONSULTING.resetScandal)}.`,
        `Vergabevermerk nachträglich anlegen: ${pct(CONSULTING.backdateShare)} der Vorgänge aller laufenden Verträge (mindestens ${formatNumber(CONSULTING.backdateMinFiles)}), Speicher −${pct(CONSULTING.backdateEffect)}.`,
        `Beide werden mit jeder Nutzung im selben Haushaltsjahr ${formatFactor(CONSULTING.costGrowth)} teurer. Die beste Gegenmaßnahme bleibt die rechtzeitige Kündigung.`,
      ],
    },
    {
      title: 'Netzwerk und Organigramm',
      text: [
        `Golfclub: Honorare ${formatChange(networkFactor('golfclub'))}, und der Speicher füllt sich ${formatChange(CONSULTING.networkRisk.golfclub ?? 1)} so schnell (Absprachen auf dem Green statt per SMS).`,
        `Drehtür in die Wirtschaft: Tagessätze ${formatChange(networkFactor('drehtuer'))}.`,
        `Zuständigkeit „${RESPONSIBILITIES.beratung.label}“ im Organigramm: Tagessätze +${pct(ORG.responsibilityBonus)}, jede weitere zuständige Einheit +${pct(ORG.duplicateBonusEarly)} (ab Rang ${ORG.duplicateBonusFromRank} +${pct(ORG.duplicateBonus)}).`,
      ],
    },
  ],
  live: (s) => [
    { label: 'Diensthandy-Speicher', value: formatPercent(s.consulting.meter, 1) },
    { label: 'Stufe', value: CONSULTING_LEVELS[consultingLevel(s)] },
    { label: 'Laufende Verträge', value: formatNumber(s.consulting.engagements.length) },
    { label: 'Tagessätze (Grundrate)', value: formatRate(consultingBaseRate(s)) },
    { label: 'SMS je Sekunde', value: formatPercent(consultingRiskRate(s), 2) },
    { label: 'Diensthandy zurücksetzen', value: `${formatNumber(resetCost(s))} Vorgänge` },
    { label: 'Vergabevermerk nachträglich', value: `${formatNumber(backdateCost(s))} Vorgänge` },
    {
      label: 'Beauftragt / Folgeaufträge / Affären',
      value: `${formatNumber(s.consulting.stats.commissioned)} / ${formatNumber(s.consulting.stats.renewals)} / ${formatNumber(s.consulting.stats.affairs)}`,
    },
  ],
};

export const CONSULTING_HINT: HintDef = {
  id: 'beratung',
  title: 'Rahmenvertrag Beratungsleistungen',
  text: `Beraterverträge verbrennen einen Tagessatz, fallen kaum auf und verlängern sich von selbst. Kündigen geht nur bis ${seconds(CONSULTING.noticeSeconds)} vor Laufzeitende. Jeder Vertrag füllt das Diensthandy; bei ${pct(1)} kommt die Berateraffäre mit Untersuchungsausschuss.`,
  chapter: 'beratung',
};
