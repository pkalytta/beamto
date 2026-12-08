import type { HeadlineLevel, HeadlineParam, HeadlineTemplate } from './headlines';

/**
 * Eilmeldungen zur Beratung (GDD 14, Beratungsfirmen). Werden in content/headlines.ts eingehängt.
 * Alle Firmen und Personen sind erfunden (siehe content/consulting.ts); {firma} ist eins der Häuser von dort.
 */

export const CONSULTING_TRIGGERS = [
  'consulting-start',
  'consulting-deliver',
  'consulting-renew',
  'consulting-sticky',
  'consulting-end',
  'consulting-affair',
  'consulting-reset',
  'consulting-backdate',
  // Easter Egg „Komet“: eigene, freundliche Meldungen (Komet taucht nie in den übrigen auf).
  'komet-start',
  'komet-deliver',
] as const;

export type ConsultingTrigger = (typeof CONSULTING_TRIGGERS)[number];

export const CONSULTING_TRIGGER_PARAMS: Readonly<
  Record<ConsultingTrigger, readonly HeadlineParam[]>
> = {
  'consulting-start': ['firma', 'betrag'],
  'consulting-deliver': ['firma'],
  'consulting-renew': ['firma', 'n'],
  'consulting-sticky': ['firma', 'n'],
  'consulting-end': ['firma'],
  'consulting-affair': [],
  'consulting-reset': [],
  'consulting-backdate': [],
  'komet-start': ['betrag'],
  'komet-deliver': [],
};

const ALL: readonly HeadlineLevel[] = [0, 1, 2, 3];

function group(
  name: string,
  trigger: ConsultingTrigger,
  texts: readonly string[],
): HeadlineTemplate[] {
  return texts.map((text, i) => ({
    id: `${name}-${i + 1}`,
    triggers: [trigger],
    levels: ALL,
    text,
  }));
}

export const CONSULTING_HEADLINES: readonly HeadlineTemplate[] = [
  ...group('berater-start', 'consulting-start', [
    'BAMA beauftragt {firma} für {betrag}, Ziel des Auftrags wird im Auftrag erarbeitet',
    '{firma} zieht ins BAMA ein: Glaskasten im 3. Stock heißt jetzt „Projektraum“',
    'Rahmenvertrag Beratung: {firma} erhält Zuschlag, einziger Bieter war {firma}',
    '{betrag} für {firma}. {sprecher}: „Externe Expertise ist unverzichtbar, intern weiß das keiner“',
    'Neuer Beratervertrag mit {firma}: Erste Rechnung kam vor dem Angebot',
  ]),
  ...group('berater-ergebnis', 'consulting-deliver', [
    '{firma} legt Ergebnis vor: 312 Folien, Kernaussage auf Folie 311',
    '{firma} übergibt Abschlussbericht, Empfehlung: Anschlussberatung',
    'Ergebnis von {firma}: Das BAMA solle „mehr BAMA wagen“',
    '{firma} empfiehlt Synergien. Welche, steht im Anhang, der Anhang ist ein Anschlussangebot',
    'Beratungsergebnis liegt vor, wird jetzt von {firma} für die Leitungsebene übersetzt',
  ]),
  ...group('berater-folgeauftrag', 'consulting-renew', [
    'Folgeauftrag Nr. {n} für {firma}: „Umsetzung der Beratungsergebnisse“ beginnt',
    '{firma} berät das BAMA bei der Umsetzung der Beratung zur Umsetzung ({n}. Verlängerung)',
    'Anschlussberatung für {firma} verlängert sich automatisch, niemand fühlt sich zuständig',
    '{n}. Folgeauftrag: Berater:innen von {firma} haben jetzt eigene Parkplätze',
    'Vertrag mit {firma} verlängert. {zitat}',
  ]),
  ...group('berater-klebrig', 'consulting-sticky', [
    'Kündigung an {firma} lag im falschen Postfach: Folgeauftrag Nr. {n} läuft trotzdem',
    '{firma}: Anschlussauftrag „bereits mündlich zugesagt“, Kündigung leider zu spät gelesen',
    'Vertrag mit {firma} sollte enden, verlängert sich aber „aus vergaberechtlichen Gründen“',
  ]),
  ...group('berater-ende', 'consulting-end', [
    '{firma} verlässt das BAMA, Flipchart „Synergien“ bleibt als Mahnmal stehen',
    'Beratervertrag mit {firma} beendet, Projektraum wird zum Projektraum für den nächsten Projektraum',
    'Abschied von {firma}: Nur die Laptoptaschen bleiben, aus Gewohnheit',
  ]),
  ...group('berater-affaere', 'consulting-affair', [
    'Eilmeldung: Berateraffäre im BAMA – Diensthandy-Daten „versehentlich“ gelöscht',
    'Berateraffäre: Untersuchungsausschuss verlangt SMS, BAMA liefert ein leeres Handy',
    'Beraterverträge ohne Vergabevermerk: Opposition zählt {zahl} Folgeaufträge',
    'Berateraffäre in Bonn: Alle Verträge gekündigt, Glaskasten geräumt, Flipchart beschlagnahmt',
    'Recherche in {ort}: Beratungshäuser schrieben die Vergabevermerke gleich selbst',
  ]),
  ...group('berater-reset', 'consulting-reset', [
    'Diensthandy der Amtsleitung auf Werkseinstellungen zurückgesetzt, „routinemäßig“',
    'IT bestätigt: Handy nach Update leer. Update hieß „Alle Daten löschen“',
    'Diensthandy zurückgesetzt. {sprecher}: „Das war ein ganz normaler Speicherfehler“',
  ]),
  ...group('berater-vermerk', 'consulting-backdate', [
    'Vergabevermerke für Beraterverträge nachträglich angelegt, Datum „etwa damals“',
    'BAMA findet fehlende Vergabevermerke, Druckdatum: heute',
    'Vergabeakte Beratung jetzt vollständig, Tinte noch feucht',
  ]),
  ...group('komet-start', 'komet-start', [
    'Kleines Haus „Komet“ erhält Auftrag über {betrag}, Angebot hatte nur zwei Seiten',
    'Komet zieht in den Glaskasten: fünf Leute, kein Flipchart, ein Zeitplan',
    'BAMA beauftragt Komet. {sprecher}: „Wir wissen auch nicht genau, wie das passiert ist“',
    'Komet startet im BAMA, Projektplan passt auf eine Seite und wird eingehalten',
  ]),
  ...group('komet-ergebnis', 'komet-deliver', [
    'Komet liefert pünktlich. Amt ratlos, Abnahme ohne Mängel',
    'Sensation in Bonn: Beratungshaus liefert, was bestellt war',
    'Komet übergibt laufendes Fachverfahren und geht. Kein Folgeauftrag, kein Anschlussangebot',
    'Komet räumt den Glaskasten auf und verabschiedet sich. Pförtner gerührt',
    'Projekt von Komet fertig, Dokumentation liegt bei. {sprecher}: „Das ist neu für uns“',
  ]),
];
