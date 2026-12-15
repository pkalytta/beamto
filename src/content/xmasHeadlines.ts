import type { HeadlineLevel, HeadlineParam, HeadlineTemplate } from './headlines';

/**
 * Eilmeldungen zur Weihnachtsfeier (GDD 14, „Weihnachts-Gimmicks“). Werden in content/headlines.ts eingehängt.
 * Alles erfunden, keine religiösen Spitzen: Es geht um Glühwein, Wichteln, Catering und die Rede der Leitung.
 */

export const XMAS_TRIGGERS = ['xmas-party', 'xmas-leak'] as const;

export type XmasTrigger = (typeof XMAS_TRIGGERS)[number];

export const XMAS_TRIGGER_PARAMS: Readonly<Record<XmasTrigger, readonly HeadlineParam[]>> = {
  'xmas-party': ['betrag'],
  'xmas-leak': ['betrag'],
};

const ALL: readonly HeadlineLevel[] = [0, 1, 2, 3];

function group(name: string, trigger: XmasTrigger, texts: readonly string[]): HeadlineTemplate[] {
  return texts.map((text, i) => ({
    id: `${name}-${i + 1}`,
    triggers: [trigger],
    levels: ALL,
    text,
  }));
}

export const XMAS_HEADLINES: readonly HeadlineTemplate[] = [
  ...group('weihnachtsfeier', 'xmas-party', [
    'BAMA feiert Weihnachten für {betrag}: Glühwein zählt laut Vermerk als „Teambildungsmaßnahme“',
    'Weihnachtsfeier im Bundesamt: Rede der Leitung dauert 47 Minuten, Buffet 12',
    'Wichteln im BAMA: Höchstbetrag 5 €, Verwaltungsaufwand je Geschenk {betrag} geteilt durch Belegschaft',
    '{spieler} lädt zur Weihnachtsfeier, Catering per Direktvergabe „wegen Dringlichkeit der Plätzchen“',
    'Feier im Foyer: {betrag} abgeflossen, Lebkuchen trägt Inventarnummer',
    '{sprecher}: „Die Weihnachtsfeier dient ausschließlich der Mittelbindung im Dezember“',
    'BAMA-Weihnachtsfeier endet pünktlich um 15:59 Uhr, Überstunden für Aufräumen beantragt',
  ]),
  ...group('weihnachtsfeier-presse', 'xmas-leak', [
    'Fotos von BAMA-Weihnachtsfeier aufgetaucht: Abteilungsleitung mit Lametta am Kopierer',
    'Glühwein-Gate: Weihnachtsfeier des Bundesamts kostete {betrag}, Rechnungshof bestellt Fotoabzüge',
    'Leserreporter schickt Bilder: {spieler} beim Wichteln mit Aktenvernichter',
    '„Das war ein Arbeitstermin“: BAMA erklärt Polonaise durch die Registratur',
    'Weihnachtsfeier für {betrag}: Opposition fordert Akteneinsicht in die Plätzchenliste',
    'Skandalfotos aus dem Foyer: Rentierpullover mit Behördenlogo, Glühwein aus dem Kaffeeautomaten',
  ]),
];
