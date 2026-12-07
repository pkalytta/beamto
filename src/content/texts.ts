import type { ChannelCategory } from './channels';

/** Effizienz-Unfälle je Kanal-Kategorie (GDD 6.3). */
export const ACCIDENTS: Readonly<
  Record<ChannelCategory, readonly { text: string; fix: string }[]>
> = {
  buero: [
    {
      text: 'Der Hausmeister hat die Ofenklappe abgedichtet. Der Ofen heizt jetzt effizient.',
      fix: 'Klappe wieder lockern',
    },
    {
      text: 'Jemand hat das Fenster geschlossen. Die Heizkosten sinken drastisch.',
      fix: 'Stoßlüften anordnen',
    },
  ],
  reisen: [
    {
      text: 'Die Besprechung in Berlin fand per Videokonferenz statt.',
      fix: 'Präsenztermin anberaumen',
    },
    { text: 'Die Dienstreise wurde mit dem Sparpreis gebucht.', fix: 'Auf Flexpreis umbuchen' },
  ],
  personal: [
    {
      text: 'Eine Mitarbeiterin hat eine Abkürzung im Verfahren entdeckt.',
      fix: 'Abkürzung verbieten',
    },
    {
      text: 'Die Fortbildung war tatsächlich nützlich. Alle arbeiten jetzt schneller.',
      fix: 'Folgefortbildung buchen',
    },
  ],
  beratung: [
    {
      text: 'Der Berater hat eine kurze, verständliche Empfehlung abgegeben.',
      fix: 'Anschlussauftrag vergeben',
    },
    { text: 'Das Gutachten kommt zu einem eindeutigen Ergebnis.', fix: 'Gegengutachten anfordern' },
  ],
  it: [
    {
      text: 'Ein Praktikant hat das Fachverfahren versehentlich fertiggestellt.',
      fix: 'Change Request einreichen',
    },
    { text: 'Die Software ist kompatibel zur Nachbarbehörde.', fix: 'Update einspielen' },
  ],
  bau: [
    { text: 'Die Baustelle ist termingerecht fertig geworden!', fix: 'Mängel feststellen' },
    { text: 'Der Neubau bleibt im Kostenrahmen.', fix: 'Planänderung beauftragen' },
  ],
  oeffentlichkeit: [
    {
      text: 'Ein Bürger hat einen Verbesserungsvorschlag eingereicht, der 40 % spart.',
      fix: 'An Arbeitskreis überweisen',
    },
    {
      text: 'Die Fachtagung wurde kurzerhand als Webinar abgehalten.',
      fix: 'Catering nachbestellen',
    },
  ],
};

/** Ticker-Schlagzeilen je Skandal-Stufe: ruhig, Lokalpresse, Hauptstadtpresse, Untersuchungsausschuss. */
export const HEADLINES: readonly (readonly string[])[] = [
  [
    'Bundesamt veröffentlicht Jahresbericht (148 Seiten)',
    'Kantine in Bonn führt vegetarischen Donnerstag ein',
    'Rauchmelder weiterhin „in Beschaffung“',
    'Behörde lobt eigene Bürgernähe',
  ],
  [
    'Bonner wundern sich über Rauch aus Bundesbehörde',
    'Lokalblatt fragt: Was macht eigentlich das Bundesamt für Mittelabfluss?',
    'Anwohner beschweren sich über Aschewolken',
    'Dienstreise nach Berlin für 20-Minuten-Termin',
  ],
  [
    'Haushaltsausschuss will Antworten',
    'Talkshow-Thema: Wo ist das Geld hin?',
    'Opposition fordert Akteneinsicht',
    'Hauptstadtpresse belagert den Dienstsitz Bonn',
  ],
  [
    'U-Ausschuss: Amtsleitung kann sich an nichts erinnern',
    'Akten im Untersuchungsausschuss „versehentlich“ geschwärzt',
    'Zeugin: „Das Feuer war schon da, als ich kam“',
  ],
];

/** Kurze Rückmeldungen des Rechnungshofs bei einer Rüge. */
export const REPRIMANDS = [
  'Der Rechnungshof rügt die Haushaltsführung.',
  'Rüge: Die Wirtschaftlichkeit wurde nicht nachgewiesen.',
  'Der Rechnungshof vermisst einen Vermerk.',
] as const;
