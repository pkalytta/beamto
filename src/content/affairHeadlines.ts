import type { HeadlineLevel, HeadlineParam, HeadlineTemplate } from './headlines';

/**
 * Eilmeldungen zu den Affären und Sondervorhaben (src/content/affairs.ts). Werden in content/headlines.ts eingehängt.
 * Wiedererkennbar, aber erfunden: keine echten Personen, Parteien, Firmen, Ministerien, Gerichte, Orte oder
 * Schiffsnamen, keine Zitate realer Personen. Gerichte heißen nur „das Gericht“ oder „Gerichtshof der Länderunion“.
 */

export const AFFAIR_TRIGGERS = [
  'maut-start',
  'maut-vertrag',
  'maut-gekippt',
  'maut-eingefuehrt',
  'maut-glueck',
  'krise',
  'masken-kauf',
  'masken-lager',
  'masken-entsorgung',
  'masken-affaere',
  'dividende-antrag',
  'dividende-pruefung',
  'dividende-auszahlung',
  'dividende-ermittlung',
  'panzer-start',
  'panzer-runde',
  'panzer-bereitschaft',
  'panzer-ausmusterung',
  'schiff-start',
  'schiff-nachtrag',
  'schiff-insolvenz',
  'schiff-rumpf',
  'schiff-indienst',
] as const;

export type AffairTrigger = (typeof AFFAIR_TRIGGERS)[number];

export const AFFAIR_TRIGGER_PARAMS: Readonly<Record<AffairTrigger, readonly HeadlineParam[]>> = {
  'maut-start': ['betrag'],
  'maut-vertrag': ['betrag'],
  'maut-gekippt': ['betrag'],
  'maut-eingefuehrt': ['betrag'],
  'maut-glueck': [],
  krise: [],
  'masken-kauf': ['betrag'],
  'masken-lager': ['betrag'],
  'masken-entsorgung': ['betrag'],
  'masken-affaere': [],
  'dividende-antrag': [],
  'dividende-pruefung': [],
  'dividende-auszahlung': ['betrag', 'n'],
  'dividende-ermittlung': [],
  'panzer-start': ['betrag'],
  'panzer-runde': ['betrag', 'n'],
  'panzer-bereitschaft': ['n'],
  'panzer-ausmusterung': [],
  'schiff-start': ['betrag'],
  'schiff-nachtrag': ['betrag', 'n'],
  'schiff-insolvenz': [],
  'schiff-rumpf': [],
  'schiff-indienst': ['betrag'],
};

const ALL: readonly HeadlineLevel[] = [0, 1, 2, 3];

function group(name: string, trigger: AffairTrigger, texts: readonly string[]): HeadlineTemplate[] {
  return texts.map((text, i) => ({
    id: `${name}-${i + 1}`,
    triggers: [trigger],
    levels: ALL,
    text,
  }));
}

export const AFFAIR_HEADLINES: readonly HeadlineTemplate[] = [
  // --- Infrastrukturabgabe ------------------------------------------------------
  ...group('abgabe-start', 'maut-start', [
    'Infrastrukturabgabe beschlossen: Planung kostet {betrag}, Einnahmen „mittelfristig sehr wahrscheinlich“',
    '{spieler} stellt Infrastrukturabgabe vor: Nur wer nicht von hier ist, zahlt. Juristen räuspern sich',
    'Abgabe auf Straßen beschlossen, Nachbarländer kündigen Klage an. BAMA: „Reine Formsache“',
  ]),
  ...group('abgabe-vertrag', 'maut-vertrag', [
    'Betreiberverträge unterschrieben, bevor das Gericht entschieden hat: „Zeit ist Geld, und Geld muss weg“',
    'BAMA bindet sich für {betrag} an Betreiberkonsortium. Urteil? „Kommt ja noch“',
    '{sprecher}: „Ein Gericht hat noch nie etwas gekippt, das schon unterschrieben war“',
  ]),
  ...group('abgabe-gekippt', 'maut-gekippt', [
    'Gerichtshof der Länderunion kippt Infrastrukturabgabe: „Nicht vereinbar mit höherrangigem Recht“',
    'Abgabe gescheitert, Betreiber erhalten {betrag} Entschädigung. Gegenleistung: keine',
    'Diensthandy-Nachrichten zur Infrastrukturabgabe gelöscht. „Routinemäßig“, sagt die Pressestelle',
    'Untersuchungsausschuss Infrastrukturabgabe: Akten geschwärzt, SMS verschwunden, Erinnerung lückenhaft',
    '{betrag} für eine Abgabe, die es nie gab: Graubuch reserviert eine Doppelseite',
  ]),
  ...group('abgabe-eingefuehrt', 'maut-eingefuehrt', [
    'Gericht nickt Infrastrukturabgabe ab, Einführung kostet {betrag}. Erste Vignette klebt schief',
    'Abgabe kommt: Mautbrücken aufgestellt, Erhebungssoftware im Pilotbetrieb',
    'Infrastrukturabgabe startet. Einnahmen decken die Verwaltungskosten fast zu einem Zehntel',
  ]),
  ...group('abgabe-glueck', 'maut-glueck', [
    'Gericht kippt Infrastrukturabgabe. Gut, dass das BAMA noch nichts unterschrieben hatte',
    'Abgabe gescheitert, Schaden begrenzt: Nur die Planung ist weg. Opposition enttäuscht',
  ]),
  // --- Schutzausrüstung per Direktvergabe -----------------------------------------
  ...group('krise', 'krise', [
    'Lage von besonderer Tragweite ausgerufen: Vergaberecht „vorübergehend sehr flexibel“',
    'Krisenjahr {jahr}: Beschaffung ab sofort per Zuruf, Preise per Bauchgefühl',
    'Notlage festgestellt. Wer jetzt Schutzausrüstung hat, hat plötzlich sehr viele Freunde',
  ]),
  ...group('masken-kauf', 'masken-kauf', [
    'BAMA kauft Schutzausrüstung für {betrag} per Direktvergabe. Vermittler „kennt jemanden“',
    'Masken zum achtfachen Preis: „In der Krise zählt jede Stunde, nicht jeder Euro“',
    'Gut vernetzter Vermittler liefert Paletten ins BAMA. Provision geht an einen Bekannten, Name „unerheblich“',
    '{spieler} sichert Schutzausrüstung für {betrag}. Keller voll, Haltbarkeit „bis auf Weiteres“',
  ]),
  ...group('masken-lager', 'masken-lager', [
    'Lagerkosten für Schutzausrüstung: {betrag} im Jahr {jahr}. Die Masken liegen gut',
    'Keller-Inventur im BAMA: 40 Paletten Masken, 0 Abnehmer, {betrag} Miete',
    'Schutzausrüstung kostet weiter: {betrag} für ein Lager, das niemand betritt',
  ]),
  ...group('masken-entsorgung', 'masken-entsorgung', [
    'Haltbarkeit abgelaufen: BAMA entsorgt Schutzausrüstung für {betrag}',
    'Masken aus dem Krisenjahr werden verbrannt. Endlich passend zum Haus',
    'Entsorgung kostet {betrag}. Die Masken wurden nie ausgepackt, aber sie wurden ordnungsgemäß gezählt',
  ]),
  ...group('masken-affaere', 'masken-affaere', [
    'Maskenaffäre: Provision für Schutzausrüstung floss an Bekannten aus der Hausleitung',
    'Vermittler kassierte Millionenprovision. BAMA: „Wir wussten nur, dass er jemanden kennt“',
    'Maskendeal geleakt: Rechnung, Provision und ein Weinkeller tauchen in den Akten auf',
    'Opposition fordert Aufklärung der Maskenaffäre. {sprecher}: „Es war eine sehr schnelle Krise“',
  ]),
  // --- Dividendenkarussell -------------------------------------------------------
  ...group('dividende-antrag', 'dividende-antrag', [
    'Fonds beantragt Erstattung von Kapitalertragsteuer, die nie gezahlt wurde. Zum dritten Mal. Für dieselben Aktien',
    'Erstattungsantrag im BAMA: Aktien wechseln um den Stichtag so schnell den Besitzer, dass niemand mitzählt',
    'Steuererstattung beantragt, Bescheinigung liegt bei. Die Bescheinigung bescheinigt sich selbst',
  ]),
  ...group('dividende-pruefung', 'dividende-pruefung', [
    'BAMA prüft Erstattungsantrag gründlich. Fonds zieht ihn zurück und reicht ihn woanders ein',
    'Prüfgruppe Dividenden tagt. Ergebnis: Die Aktien hat es nie gegeben, die Anwälte schon',
  ]),
  ...group('dividende-auszahlung', 'dividende-auszahlung', [
    'BAMA erstattet {betrag} Kapitalertragsteuer, die nie gezahlt wurde. „Bürgernah und unbürokratisch“',
    'Dividendenkarussell dreht sich: Erstattung Nr. {n} über {betrag} angewiesen',
    'Fonds bedankt sich für {betrag}. Steuerberater nennen das BAMA „sehr kundenorientiert“',
  ]),
  ...group('dividende-ermittlung', 'dividende-ermittlung', [
    'Staatsanwaltschaft ermittelt im Dividendenkarussell. Befragung der Leitung: „Daran habe ich keine Erinnerung“',
    'Razzia wegen Steuererstattungen: Ermittler beschlagnahmen Akten, die Akten erinnern sich auch nicht',
    'Rechnungshof rügt Erstattungen doppelt. Die Leitung kann sich an keine einzige erinnern',
    'Dividenden-Ermittlung: Terminkalender der Leitung zeigt Lücken genau an den Stichtagen',
  ]),
  // --- Schützenpanzer „Igel“ -------------------------------------------------------
  ...group('igel-start', 'panzer-start', [
    'BAMA beschafft 18 Schützenpanzer „Igel“ für {betrag}. Zuständigkeit: „ergibt sich“',
    'Rüstungsbeschaffung im Bundesamt: Igel bestellt, Lieferung „ab Werk, irgendwann“',
    '{spieler} unterschreibt Panzer-Beschaffung. Lastenheft hat 1.400 Seiten, Probefahrt keine',
  ]),
  ...group('igel-runde', 'panzer-runde', [
    'Nachrüstung Nr. {n} am Schützenpanzer „Igel“: {betrag}. Kabelbaum jetzt verlegt, Klimaanlage nicht',
    'Igel bekommt neues Funkgerät. Es funkt nur mit dem alten Funkgerät, das ausgebaut wurde',
    'Mängelliste „Igel“ wächst: Runde {n}, ein Mangel behoben, zwei neue entdeckt',
    'Klimaanlage im „Igel“ weiter nicht für Schwangere zugelassen. Nachrüstung kostet {betrag}',
    'Schützenpanzer in der Werkstatt, Werkstatt im Neubau, Neubau im Brandschutzgutachten',
  ]),
  ...group('igel-bereitschaft', 'panzer-bereitschaft', [
    'Einsatzbereitschaft Schützenpanzer „Igel“: {n} von 18',
    'Truppe meldet: {n} von 18 Igeln fahrbereit. Der Rest steht, aber vorbildlich',
    'Manöver abgesagt: Einsatzbereitschaft {n} von 18. Übung findet per Videokonferenz statt',
  ]),
  ...group('igel-aus', 'panzer-ausmusterung', [
    'Schützenpanzer „Igel“ ausgemustert, bevor er je einsatzbereit war. Er steht jetzt als Denkmal im Hof',
    'Igel außer Dienst gestellt. Die Nachfolgebeschaffung beginnt mit einem Lastenheft',
  ]),
  // --- Segelschulschiff „Albatros“ -------------------------------------------------
  ...group('albatros-start', 'schiff-start', [
    'Segelschulschiff „Albatros“ geht ins Dock. Kostenansatz {betrag}, „großzügig gerechnet“',
    'Sanierung „Albatros“ beginnt: Ein bisschen Farbe, ein paar Planken, fertig im Frühjahr',
    '{spieler} schickt den „Albatros“ zur Überholung. Gutachter: „Wird nicht teurer als nötig“',
  ]),
  ...group('albatros-nachtrag', 'schiff-nachtrag', [
    'Nachtrag Nr. {n} für den „Albatros“: {betrag}. Unter den Muscheln waren weitere Muscheln',
    'Werftkosten „Albatros“ steigen um {betrag}. Ministerium spricht von „Präzisierung des Ansatzes“',
    'Segelschulschiff kostet inzwischen ein Vielfaches. {sprecher}: „Tradition hat ihren Preis“',
  ]),
  ...group('albatros-pleite', 'schiff-insolvenz', [
    'Werft insolvent, „Albatros“ liegt im Insolvenzverfahren. Masten bei einem Gläubiger aufgetaucht',
    'Segelschulschiff ohne Werft: Insolvenzverwalter prüft, ob der Rumpf zur Masse gehört',
    'Werftpleite: BAMA hatte Vorauszahlungen geleistet „aus Vertrauen in die Seefahrt“',
  ]),
  ...group('albatros-rumpf', 'schiff-rumpf', [
    'Gutachten: Rumpf des „Albatros“ jetzt schöner als neu. Teurer als neu ohnehin',
    '„Albatros“ glänzt: Rumpf schöner als neu, Takelage folgt, Mast passt nicht mehr',
  ]),
  ...group('albatros-dienst', 'schiff-indienst', [
    'Indienststellung: „Albatros“ segelt wieder. Gesamtkosten {betrag}, das Zwanzigfache des Ansatzes',
    'Segelschulschiff in Dienst gestellt. Erste Ausbildungsfahrt führt bis zur Hafeneinfahrt und zurück',
    'Festakt am Kai: „Albatros“ nach {betrag} wieder seetüchtig. Blaskapelle pünktlicher als die Werft',
  ]),
];
