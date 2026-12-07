/**
 * Dienstanweisung, Abschnitt 16a „Stellenplan und Laufbahnen“ und der Umlaufzettel dazu. Alle Zahlen aus
 * `STAFFING` (src/content/balance.ts) und den Planstellen (src/content/staffing.ts).
 */
import { BALANCE, STAFFING } from './balance';
import { CHANNEL_BY_ID } from './channels';
import { OWN_UNIT } from './org';
import {
  LAUFBAHNEN,
  OWN_POSTS,
  POST_BY_ID,
  UNIT_POSTS,
  type Laufbahn,
  type PostId,
} from './staffing';
import { formatMoney, formatNumber, formatPercent, formatRate } from '../core/format';
import { brakeActive, signingDiscount, staffingAvailable, workingCount } from '../core/staffing';
import type { GameState } from '../core/state';
import type { HelpChapter, HintDef } from './help';

const pct = (share: number): string => formatPercent(share, 0);
const months = (seconds: number): string => {
  const m = seconds / BALANCE.monthSeconds;
  return `${formatNumber(m)} ${m === 1 ? 'Monat' : 'Monate'}`;
};

function postFact(id: PostId): { label: string; value: string } {
  const p = POST_BY_ID[id];
  const tarif = p.tarif ? ` / ${p.tarif}` : '';
  const files = p.files > 0 ? ` · ${formatRate(p.files, 'V./s')}` : '';
  return {
    label: `${p.grade}${tarif} ${p.title}`,
    value: `${formatMoney(p.price)} · ${formatRate(p.rate)}${files}`,
  };
}

const LAUFBAHN_ORDER: readonly Laufbahn[] = ['einfach', 'mittel', 'gehoben', 'hoeher', 'b'];

const SACHBEARBEITUNG = CHANNEL_BY_ID.sachbearbeitung;

export const STAFFING_HELP_CHAPTER: HelpChapter = {
  id: 'stellenplan',
  number: '16a',
  title: 'Stellenplan und Laufbahnen',
  fromRank: STAFFING.minRank,
  intro: `Ab Rang ${STAFFING.minRank} besetzen Sie Planstellen im Organigramm. Der Stellenplan ersetzt den Kanal „${SACHBEARBEITUNG.name}“: Wer Vorgänge will, braucht Sachbearbeitung mit Besoldungsgruppe.`,
  sections: [
    {
      title: 'Laufbahnen',
      text: [
        'Jede Planstelle gehört zu einer Laufbahn. Je höher die Laufbahn, desto teurer die Stelle und desto mehr fließt pro Kopf ab.',
      ],
      facts: LAUFBAHN_ORDER.map((l) => ({
        label: `${LAUFBAHNEN[l].name} (${LAUFBAHNEN[l].range})`,
        value: LAUFBAHNEN[l].role,
      })),
    },
    {
      title: 'Wo die Planstellen hängen',
      text: [
        `Am eigenen Knoten (${OWN_UNIT[2].short}, ab Rang 3 ${OWN_UNIT[3].short}) sitzt der Innere Dienst mit Sonderstellen. Jedes Sachgebiet hat ${formatNumber(UNIT_POSTS.sachgebiet.length)} Planstellen, ab Rang 3 jedes Referat ${formatNumber(UNIT_POSTS.referat.length)}. Arbeitsgruppen haben keine, die sind ohnehin befristet.`,
        'Planstellen unter späteren Referaten kosten und verbrennen so viel mehr wie deren Sachgebiete. Eine Stelle arbeitet nur, solange ihre OE besetzt ist.',
      ],
      facts: [
        ...OWN_POSTS[2].map(postFact),
        ...OWN_POSTS[3].filter((id) => !OWN_POSTS[2].includes(id)).map(postFact),
        ...UNIT_POSTS.sachgebiet.map(postFact),
        ...UNIT_POSTS.referat.map(postFact),
      ],
    },
    {
      title: 'Ausschreiben oder befristen',
      text: [
        `Eine Beamtenstelle wird ausgeschrieben: Der Preis zählt sofort als Mittelabfluss, besetzt ist die Stelle nach der Bewerbungsfrist von ${months(STAFFING.advertSeconds)}. Dann bleibt sie bis zur Beförderung.`,
        `Tarifbeschäftigte (E-Gruppe) sind sofort da, aber befristet auf ${months(STAFFING.contractSeconds)}. Danach ist die Stelle wieder frei. Wer dieselbe Person erneut befristet einstellt, betreibt Kettenbefristung. Leitungsstellen der B-Besoldung gibt es nur verbeamtet.`,
        'Während einer Haushaltssperre gilt die Stellenbesetzungssperre: keine Ausschreibungen, befristete Verträge gehen trotzdem.',
      ],
      note: 'Der Sachgrund für die Befristung lautet seit 2009 „vorübergehender Mehrbedarf“.',
    },
    {
      title: 'Weiche Bremse: der einfache Dienst',
      text: [
        `Ohne Hausmeisterei laufen Öfen und Papierkörbe (Kategorie Büro & Beschaffung) ${pct(STAFFING.brake)} langsamer. Ohne Poststelle entstehen ${pct(STAFFING.brake)} weniger Vorgänge. Ohne Botendienst kosten Genehmigungen ${pct(STAFFING.brake)} mehr Vorgänge.`,
        'Das ist keine Sperre: Es geht alles, nur langsamer. Die drei Stellen sind die billigsten im Haus.',
      ],
      note: 'Der Hausmeister hat den einzigen Schlüssel zum Heizungskeller. Das weiß er.',
    },
    {
      title: 'Zeichnungsbefugnis',
      text: [
        `Jede besetzte Stelle des gehobenen Dienstes mit Zeichnungsbefugnis senkt die Vorgänge je Genehmigung um ${pct(STAFFING.signingDiscount)}, zusammen höchstens um ${pct(STAFFING.signingMax)}.`,
      ],
    },
    {
      title: 'Beförderung und alte Akten',
      text: [
        'Nach einer Beförderung wird der Stellenplan neu ausgeschrieben, wie die OEs selbst (Wiederbesetzungssperre). Mit „Vetternwirtschaft“ bleiben besetzte Beamtenstellen.',
        `Wer schon vor dem Stellenplan in Rang ${STAFFING.minRank} oder höher war, bekommt seine gekaufte Bürosachbearbeitung übergeleitet: je ${formatNumber(STAFFING.unitsPerPost)} Einheiten eine besetzte Planstelle im mittleren Dienst, der Rest geht in den Personalüberhang.`,
      ],
    },
  ],
  live: (s: GameState) =>
    staffingAvailable(s)
      ? [
          { label: 'Besetzte Stellen', value: formatNumber(workingCount(s)) },
          {
            label: 'Weiche Bremse',
            value:
              (['hausmeisterei', 'botendienst', 'poststelle'] as const)
                .filter((b) => brakeActive(s, b))
                .map((b) => POST_BY_ID[b].title)
                .join(', ') || 'keine',
          },
          { label: 'Zeichnungsbefugnis', value: `Genehmigungen −${pct(signingDiscount(s))}` },
        ]
      : [{ label: 'Stellenplan', value: `ab Rang ${STAFFING.minRank}` }],
};

export const STAFFING_HINT: HintDef = {
  id: 'stellenplan',
  title: 'Stellenplan',
  text: `Ab jetzt gibt es Planstellen statt Bürosachbearbeitung: Sachbearbeitung (mittlerer Dienst) bringt Vorgänge, Zeichnungsbefugnis macht Genehmigungen billiger, Referent:innen verbrennen viel. Ohne Hausmeisterei, Poststelle und Botendienst läuft alles ${pct(STAFFING.brake)} zäher. Ausschreiben dauert ${months(STAFFING.advertSeconds)}, befristet geht sofort.`,
  chapter: 'stellenplan',
};
