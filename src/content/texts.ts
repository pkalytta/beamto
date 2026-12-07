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
