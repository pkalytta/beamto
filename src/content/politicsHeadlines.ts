import type { HeadlineLevel, HeadlineParam, HeadlineTemplate } from './headlines';

/**
 * Eilmeldungen zu Wahlen und Haushaltsereignissen (GDD 2.3). Werden in content/headlines.ts eingehängt.
 * Alle Parteien, Kürzel und Personen sind erfunden (siehe content/politics.ts).
 */

export const POLITICS_TRIGGERS = [
  'campaign-start',
  'election-psm',
  'election-bzd',
  'election-lhd',
  'election-lws',
  'election-udt',
  'election-bne',
  'election-groko',
  'party-psm',
  'party-bzd',
  'party-lhd',
  'party-lws',
  'party-udt',
  'party-bne',
  'party-groko',
  'circular-provisional',
  'provisional-end',
  'circular-supplementary',
  'supplementary-funds',
  'circular-debt-brake',
  'debt-brake-reward',
  'budget-freeze',
  'budget-freeze-end',
  'circular-jubilee',
  'jubilee-festschrift',
  'jubilee-festakt',
] as const;

export type PoliticsTrigger = (typeof POLITICS_TRIGGERS)[number];

export const POLITICS_TRIGGER_PARAMS: Readonly<Record<PoliticsTrigger, readonly HeadlineParam[]>> =
  {
    'campaign-start': [],
    'election-psm': [],
    'election-bzd': [],
    'election-lhd': [],
    'election-lws': [],
    'election-udt': [],
    'election-bne': [],
    'election-groko': [],
    'party-psm': [],
    'party-bzd': [],
    'party-lhd': [],
    'party-lws': [],
    'party-udt': [],
    'party-bne': [],
    'party-groko': [],
    'circular-provisional': [],
    'provisional-end': [],
    'circular-supplementary': [],
    'supplementary-funds': ['betrag'],
    'circular-debt-brake': ['betrag'],
    'debt-brake-reward': ['n'],
    'budget-freeze': [],
    'budget-freeze-end': [],
    'circular-jubilee': [],
    'jubilee-festschrift': ['betrag'],
    'jubilee-festakt': ['betrag'],
  };

const ALL: readonly HeadlineLevel[] = [0, 1, 2, 3];

function group(
  name: string,
  trigger: PoliticsTrigger,
  texts: readonly string[],
): HeadlineTemplate[] {
  return texts.map((text, i) => ({
    id: `${name}-${i + 1}`,
    triggers: [trigger],
    levels: ALL,
    text,
  }));
}

export const POLITICS_HEADLINES: readonly HeadlineTemplate[] = [
  ...group('wahlkampf', 'campaign-start', [
    'Wahlkampfauftakt: Ministerium hängt Plakate an jede Laterne, BAMA zahlt die Laternen',
    'Heißer Wahlkampf: Jede Verschwendung im BAMA zählt ab sofort doppelt, sagt die Opposition',
    'Wahlkampf beginnt: {sprecher} bittet alle Ämter, „bis Silvester möglichst unauffällig zu verbrennen“',
  ]),

  // Wahlabend (gewählt wird am 31.12.)
  ...group('wahl-psm', 'election-psm', [
    'Wahlabend: Partei der Sachlichen Mitte gewinnt, erstes Gutachten zum Wahlergebnis beauftragt',
    'PSM übernimmt das Ministerium: „Wir werden alles sorgfältig prüfen lassen, extern“',
    'Neue Hausleitung von der PSM verspricht Ruhe, Augenmaß und eine Beraterquote von 80 Prozent',
  ]),
  ...group('wahl-bzd', 'election-bzd', [
    'Wahlabend: Bündnis Zukunft Digital siegt, Wahlparty fällt wegen Serverausfall aus',
    'BZD übernimmt das Ministerium: Lizenzen für {zahl} Arbeitsplätze vor Amtsantritt bestellt',
    'Digitalpartei gewinnt Wahl, Ergebnis wird per Fax an alle Bundesämter verteilt',
  ]),
  ...group('wahl-lhd', 'election-lhd', [
    'Wahlabend: Liga für Haushaltsdisziplin gewinnt, im BAMA gehen die Lichter aus',
    'LHD übernimmt das Ministerium: Neue Ministerin streicht als Erstes die Wahlparty',
    'Schock in Bonn: Sparpartei an der Macht, Kerstin Kassenwart nimmt Sonderurlaub',
  ]),
  ...group('wahl-lws', 'election-lws', [
    'Wahlabend: Liste Warme Stube gewinnt, Ministerium bestellt Briketts für vier Jahre',
    'LWS übernimmt das Ministerium: „Ab sofort brennt in jedem Dienstzimmer ein Ofen“',
    'Gemütlichkeit siegt: Neue Hausleitung erklärt den Kanonenofen zum Leitbild der Verwaltung',
  ]),
  ...group('wahl-udt', 'election-udt', [
    'Wahlabend: Union der Tagungsfreunde gewinnt, Siegesfeier als dreitägige Fachtagung geplant',
    'UdT übernimmt das Ministerium: Neue Ministerin bei der Amtsübergabe leider auf Dienstreise',
    'Tagungsfreunde an der Macht: Hotels in {ort} melden Vollbelegung bis zur nächsten Wahl',
  ]),
  ...group('wahl-bne', 'election-bne', [
    'Wahlabend: Bewegung Neue Ehrlichkeit gewinnt, BAMA-Pressestelle sucht neue Ausreden',
    'BNE übernimmt das Ministerium: Sondermittel ab sofort gesperrt, Haushaltsreferat in Schockstarre',
    'Neue Ehrlichkeit regiert: Minister kündigt an, Gutachten künftig „auch zu lesen“',
  ]),
  ...group('wahl-groko', 'election-groko', [
    'Wahlabend ohne Sieger: Große Koalition einigt sich auf halbe Sachen',
    'Große Koalition steht: Koalitionsvertrag hat {zahl} Seiten und keinen Inhalt',
    'Patt an der Urne: Zwei Parteien teilen sich das Ministerium und die Wirkung',
  ]),

  // Ticker-Schwerpunkt zu Jahresbeginn
  ...group('partei-psm', 'party-psm', [
    'PSM-Ministerin lässt prüfen, ob die letzte Prüfung geprüft wurde',
    'Ministerium vergibt Rahmenvertrag „Beratung zur Beratung“, Laufzeit bis zur nächsten Wahl',
  ]),
  ...group('partei-bzd', 'party-bzd', [
    'Ministerium führt digitale Akte ein, druckt sie zur Sicherheit aus',
    'BZD-Minister: „Die Cloud ist im Prinzip ein Aktenschrank, nur teurer“',
  ]),
  ...group('partei-lhd', 'party-lhd', [
    'Ministerium verordnet globale Minderausgabe, BAMA verbrennt aus Protest schneller',
    'LHD-Ministerin lässt Bleistifte zählen, Ergebnis: {zahl}, Zählung kostete mehr als die Stifte',
  ]),
  ...group('partei-lws', 'party-lws', [
    'Ministerium erklärt Dienstofen zum Kulturgut, Rauchmelder werden abgehängt',
    'LWS-Minister besucht BAMA, wärmt sich am Haushalt',
  ]),
  ...group('partei-udt', 'party-udt', [
    'Ministerium lädt zur Auftakttagung für die Vorbereitungstagung der Jahrestagung',
    'UdT-Ministerin ist diese Woche in {ort}, nächste Woche auch',
  ]),
  ...group('partei-bne', 'party-bne', [
    'Ministerium veröffentlicht ehrlichen Haushaltsplan, Leser:innen brauchen psychologische Betreuung',
    'BNE-Minister: „Wir verschwenden nicht, wir dokumentieren nur sehr gründlich“',
  ]),
  ...group('partei-groko', 'party-groko', [
    'Koalitionsausschuss tagt zum {zahl}. Mal, Ergebnis: Man bleibt im Gespräch',
    'Große Koalition beschließt, sich nicht zu einigen, dafür aber gemeinsam',
  ]),

  // Haushaltsrundschreiben
  ...group('vorlaeufig', 'circular-provisional', [
    'Haushalt noch nicht beschlossen: Vorläufige Haushaltsführung bis März, nur „unabweisbare Ausgaben“',
    'Kein Haushalt, kein Problem: BAMA erklärt jeden Ofen für unabweisbar',
    'Vorläufige Haushaltsführung: {sprecher} bittet um Verständnis, die Öfen brennen trotzdem',
  ]),
  ...group('vorlaeufig-ende', 'provisional-end', [
    'Haushalt {jahr} endlich beschlossen: BAMA darf wieder neue Dummheiten beginnen',
    'Ende der vorläufigen Haushaltsführung, Beschaffung meldet {zahl} vorbereitete Bestellungen',
  ]),
  ...group('nachtrag-angekuendigt', 'circular-supplementary', [
    'Haushaltsrundschreiben: Nachtragshaushalt ab Juli abrufbar, Kerstin Kassenwart bestellt schon mal vor',
    'Ministerium plant Nachtrag für den Sommer, „damit die Ämter nicht aus der Übung kommen“',
  ]),
  ...group('nachtrag', 'supplementary-funds', [
    'Nachtragshaushalt beschlossen: {betrag} zusätzlich, und die müssen bis Silvester weg',
    'Sommer-Nachtrag: BAMA erhält {betrag} extra, Begründung passt auf einen Bierdeckel',
    'Haushaltsausschuss bewilligt Nachtrag über {betrag} in einer Sitzung von {zahl} Sekunden',
  ]),
  ...group('schuldenbremse', 'circular-debt-brake', [
    'Schuldenbremse greift: BAMA-Ansatz um {betrag} gekürzt, Amtsleitung ringt um Fassung',
    'Haushaltsrundschreiben: Schuldenbremse! Wer spart, bekommt dieses Jahr ausnahmsweise Anerkennung',
    'Ministerium zieht die Schuldenbremse, BAMA sucht den Rückwärtsgang',
  ]),
  ...group('schuldenbremse-lob', 'debt-brake-reward', [
    'Unerhört: BAMA spart unter der Schuldenbremse und bekommt dafür {n} Seilschaften',
    'Ministerium lobt Sparsamkeit im BAMA, Amtsleitung bittet um Diskretion',
  ]),
  ...group('sperre', 'budget-freeze', [
    'Haushaltssperre verhängt! Nach Presseberichten darf das BAMA zwei Monate nichts kaufen',
    'Finanzministerium zieht die Notbremse: Haushaltssperre fürs BAMA, die Öfen dürfen weiterbrennen',
    'Haushaltssperre: Beschaffung schließt, Kowalski hortet Briketts. {zitat}',
  ]),
  ...group('sperre-ende', 'budget-freeze-end', [
    'Haushaltssperre aufgehoben: BAMA darf wieder kaufen, Beschaffung bricht in Jubel aus',
    'Ende der Haushaltssperre, aufgestaute Bestellungen legen das Faxgerät lahm',
  ]),
  ...group('jubilaeum', 'circular-jubilee', [
    'Jubiläumsjahr {jahr}: Das BAMA feiert sich selbst und plant Festschrift und Festakt',
    'Rundschreiben zum Jubiläum: „Feiern Sie angemessen, also teuer“',
  ]),
  ...group('festschrift', 'jubilee-festschrift', [
    'Festschrift zum Jubiläum erschienen: {betrag}, Auflage 5.000, Leserschaft 3',
    'BAMA-Festschrift für {betrag}: Kapitel 12 erklärt, warum Kapitel 1 bis 11 nötig waren',
  ]),
  ...group('festakt', 'jubilee-festakt', [
    'Festakt im BAMA: {betrag} für Streichquartett, Häppchen und elf Grußworte',
    'Jubiläumsempfang für {betrag}: Steuerzahlerverein schickt Glückwunschkarte und Rechnung',
  ]),
];
