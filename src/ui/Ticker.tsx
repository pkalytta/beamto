const HEADLINES = [
  'Bundesamt veröffentlicht Jahresbericht (148 Seiten)',
  'Bonner wundern sich über Rauch aus Bundesbehörde',
  'Dienstreise nach Berlin für 20-Minuten-Termin',
  'Rauchmelder weiterhin „in Beschaffung“',
];

/** Nachrichtenticker. In M4 hängen die Schlagzeilen vom Skandal-Meter ab. */
export function Ticker() {
  return (
    <footer class="flex items-center gap-3 overflow-hidden border-t-2 border-pc-dark bg-term-bg px-3 py-2 text-term-green">
      <span class="shrink-0 bg-scandal px-2 py-0.5 font-display text-base text-white uppercase">
        Eilmeldung
      </span>
      <p class="font-pc text-xl whitespace-nowrap">+++ {HEADLINES.join(' +++ ')} +++</p>
    </footer>
  );
}
