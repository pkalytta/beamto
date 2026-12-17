/**
 * Flurfunk (GDD 14, „Sprechblasen fürs Personal“): Was die Figuren in der Szene beiläufig in kleinen
 * Sprechblasen sagen. Drei Arten von Sprüchen:
 *
 *  - Themen je Tätigkeit (Sachbearbeitung, Reisestelle, Moderation …), ergänzt um die Sprüche der Namensschilder
 *    (`SAYINGS` in names.ts, siehe `TOPIC_SAYINGS`), damit nichts doppelt gepflegt wird,
 *  - Lagen (Dezember, leere Kasse, Presse vor der Tür, Skandal, Wahljahr …),
 *  - Reaktionen auf Spieleraktionen (Kauf, Organigramm, Projekte, Beratung, Lobby, Haushaltssperre …).
 *
 * Satire-Leitplanken (GDD 1.2): keine realen Personen, Parteien oder Firmen. Jeder Spruch passt in eine Blase:
 * höchstens zwei Zeilen zu je 28 Zeichen und nur Zeichen der Pixelschrift (ein Test prüft beides).
 */
import type { ChannelId } from './channels';
import type { NamedRole } from './names';

/** Worüber eine Figur von sich aus redet (aus Raum und Rolle, siehe `speakerTopic` in scene/chatter.ts). */
export type ChatterTopic =
  | 'sachbearbeitung'
  | 'sachgebiet'
  | 'vorzimmer'
  | 'leitung'
  | 'reisestelle'
  | 'antragsportal'
  | 'fortbildung'
  | 'fachtagung'
  | 'jahresempfang'
  | 'moderation'
  | 'leitbild'
  | 'imagefilm'
  | 'kamera'
  | 'teekueche'
  | 'arbeitsgruppe'
  | 'beratung'
  // Flurthemen, die jede:r vom Stammpersonal aufschnappt
  | 'ofen'
  | 'it'
  | 'berater'
  | 'flur';

export const CHATTER_TOPICS: Readonly<Record<ChatterTopic, readonly string[]>> = {
  sachbearbeitung: [
    'Zuständig? Ich?',
    'Bitte nur mit Aktenzeichen.',
    'Mahlzeit!',
    'Ist schon Freitag?',
    'Der Drucker hat Feierabend.',
    'Ich warte auf Rückmeldung.',
    'Das liegt beim Kollegen.',
    'Formblatt 7b ist alle.',
    'Noch 23 Jahre bis zur Pension.',
    'Wer hat meinen Locher?',
    'Vorgang angelegt. Ruht jetzt.',
    'Das ist eine Ermessensfrage.',
    'Bitte in dreifacher Ausfertigung.',
    'Stempel ist im Urlaub.',
  ],
  sachgebiet: [
    'Und wer ist jetzt zuständig?',
    'Wir zeichnen nur mit.',
    'Das ist ein Querschnittsthema.',
    'Zur Kenntnis genommen.',
    'Federführung liegt woanders.',
    'Ich schreibe einen Vermerk.',
    'Da braucht es eine Vorlage.',
    'Bitte über das Postfach.',
  ],
  vorzimmer: [
    'Die Leitung ist zu Tisch.',
    'Ich stelle Sie nicht durch.',
    'Die Unterschriftenmappe kommt.',
    'Kaffee gibt es nur für Gäste.',
    'Rufen Sie nach Ostern an.',
  ],
  leitung: [
    'Das ist Chefsache. Leider.',
    'Bitte bis gestern.',
    'Ich bin dann im Termin.',
    'Das eskaliere ich nach oben.',
    'Wir müssen sichtbarer werden.',
    'Machen Sie mal eine Vorlage.',
    'Wer hat das mitgezeichnet?',
  ],
  reisestelle: [
    'Bonn oder Berlin? Beides!',
    'Erste Klasse ist Pflicht.',
    'Mit Übernachtung, versteht sich.',
    'Der Zug hat 40 Minuten.',
    'Abrechnung in sechs Wochen.',
    'Der Termin dauert 20 Minuten.',
    'Bonusmeilen sind Privatsache.',
    'Das Hotel hat einen Spa.',
  ],
  antragsportal: [
    'Das Portal ist im Aufbau.',
    'Bitte den Antrag ausdrucken.',
    'Upload nur per Fax.',
    'Fördermittel? Schon weg.',
    'Seit drei Jahren in Beta.',
    'Passwort: 23 Zeichen, mind.',
  ],
  fortbildung: [
    'Heute: Resilienz.',
    'Mittags gibt es Buffet.',
    'Bitte Namensschilder tragen.',
    'Bescheinigung gibt es am Ende.',
    'Kurze Vorstellungsrunde ...',
    'Wer war noch nicht dran?',
  ],
  fachtagung: [
    'Nächste Folie, bitte.',
    'Können mich alle hören?',
    'Ich überziehe nur kurz.',
    'Fragen bitte am Ende.',
    'Das Mikro ist wieder aus.',
    'Ein wichtiges Signal!',
  ],
  jahresempfang: [
    'Sekt erst nach der Rede.',
    'Liebe Gäste, liebe Gäste ...',
    'Ein Haus im Aufbruch!',
    'Die Häppchen sind regional.',
    'Dank an das Catering-Team!',
  ],
  moderation: [
    'Ich nehme das mal mit.',
    'Gute Frage. Nächste Frage.',
    'Alle Stimmen sind wichtig.',
    'Zwei Klebepunkte pro Person.',
    'Wir sind im Zeitplan. Fast.',
    'Was nehmen wir heute mit?',
  ],
  leitbild: [
    'Wofür stehen wir eigentlich?',
    'Mehr Wir, weniger Amt.',
    'Agil, aber mit Aktenzeichen.',
    'Version 14 ist fast fertig.',
    'Wir sind Zukunft. Ab 2040.',
    'Werte bitte auf Post-its.',
  ],
  imagefilm: [
    'Und jetzt: Bürgernähe!',
    'Bitte nicht in die Kamera ...',
    'Noch mal, mit Drohne.',
    'Wir sind nahbar. Klappe!',
  ],
  kamera: [
    'Akku leer. Zum dritten Mal.',
    'Das machen wir in der Post.',
    'Das Licht ist zu ehrlich.',
  ],
  teekueche: [
    'Wer hat die Milch geöffnet?',
    'Die Kaffeekasse ist im Minus.',
    'Spülmaschine? Nicht meine.',
    'Kuchen? Wer hat Geburtstag?',
    'Haben Sie schon gehört ...?',
    'Das bleibt unter uns.',
  ],
  arbeitsgruppe: [
    'Die AG trifft sich zur AG.',
    'Abschlussbericht? Später.',
    'Unterarbeitsgruppe gegründet.',
    'Wir tagen bis Jahresende.',
    'Protokoll schreibt keiner.',
  ],
  beratung: [
    'Lassen Sie uns das mal aufmachen.',
    'Das ist ein Quick Win.',
    'Wir heben jetzt Synergien.',
    'Ich schicke Ihnen ein Deck.',
    'Das ist eher Phase 2.',
    'Kurz gesynct: alles gut.',
    'Low Hanging Fruits!',
    'Der Tagessatz läuft.',
    'Das skaliert.',
    'Wir denken das end-to-end.',
  ],
  ofen: [
    'Bitte nicht nachlegen ... doch.',
    'Hier riecht es nach Geld.',
    'Ist das Rauch oder Nebel?',
    'Der Ofen zieht gut heute.',
    'Rauchmelder? In Beschaffung.',
    'Wer heizt eigentlich im Juli?',
  ],
  it: [
    'Haben Sie es neu gestartet?',
    'Das Update läuft seit Montag.',
    'Ticket ist angelegt.',
    'Fax geht. Mail nicht.',
    'Passwort abgelaufen. Wieder.',
    'Excel ist auch eine Datenbank.',
    'Lizenz gekauft, nie benutzt.',
  ],
  berater: [
    'Die Berater haben WLAN.',
    'Was kostet so ein Tagessatz?',
    'Die haben Folien für alles.',
    'Im Glaskasten wird gesynct.',
  ],
  flur: [
    'Mahlzeit!',
    'Schon gehört?',
    'Ich sag nichts. Aber ...',
    'Ist das dienstlich?',
    'Gleich ist Mittag.',
    'Wer hat die Tür offen gelassen?',
    'Homeoffice wäre schöner.',
    'Ist das Ihre Tasse?',
  ],
};

/** Themen, zu denen die Sprüche der Namensschilder (SAYINGS) dazukommen. */
export const TOPIC_SAYINGS: Partial<Readonly<Record<ChatterTopic, NamedRole>>> = {
  sachbearbeitung: 'desk',
  sachgebiet: 'desk',
  vorzimmer: 'vorzimmer',
  leitung: 'chef',
  reisestelle: 'clerk',
  antragsportal: 'clerk',
  fortbildung: 'referent',
  fachtagung: 'speaker',
  moderation: 'moderatorin',
  imagefilm: 'presenter',
  kamera: 'camera',
  teekueche: 'coffee',
};

/** Lagen, die das ganze Haus färben. */
export type ChatterMood =
  | 'dezember'
  | 'rausch'
  | 'pleite'
  | 'presse'
  | 'skandal'
  | 'ausschuss'
  | 'befoerdert'
  | 'wahljahr'
  | 'sperre'
  | 'unfall'
  // Nur im Advent nach dem echten Datum (1. bis 26.12., src/ui/xmas.ts), unabhängig vom Spielkalender
  | 'weihnachten';

export const CHATTER_MOODS: Readonly<Record<ChatterMood, readonly string[]>> = {
  dezember: [
    'Muss bis Freitag raus!',
    'Noch drei Wochen. Noch Mittel!',
    'Alles muss raus!',
    'Haushaltsrest? Nicht mit mir.',
    'Schnell, bevor es verfällt!',
    'Was brauchen wir noch? Egal.',
    'Rechnung bitte noch dieses Jahr.',
    'Dezemberfieber. Ansteckend.',
  ],
  rausch: ['Es fließt! Es fließt!', 'Alle Mann an die Öfen!', 'Heute läuft es wie geschmiert.'],
  pleite: [
    'Mittel sind gesperrt.',
    'Kasse leer. Feierabend?',
    'Wir warten auf Mittel.',
    'Däumchendrehen nach Plan.',
    'Ohne Geld kein Feuer.',
    'Ich zähle Büroklammern.',
    'Endlich mal Ruhe.',
    'Kein Geld, keine Sorgen.',
  ],
  presse: [
    'Kein Kommentar.',
    'Psst! Die Presse!',
    'Rollos runter!',
    'Ich bin gar nicht hier.',
    'Nicht aus dem Fenster gucken.',
    'Dazu sagen wir nichts.',
    'Ist das ein Teleobjektiv?',
  ],
  skandal: [
    'Ich hab nur mitgezeichnet.',
    'Das war vor meiner Zeit.',
    'Schnell, Akten sortieren!',
    'Wo steht der Schredder?',
    'Ich war damals im Urlaub.',
    'Das stand so im Vermerk.',
    'Haben Sie das schriftlich?',
  ],
  ausschuss: [
    'Daran erinnere ich mich nicht.',
    'Die Akte ist verschollen.',
    'Ich muss in den Ausschuss.',
    'Erinnerungslücke? Gern.',
    'Zeugenstand? Ich bin krank.',
  ],
  befoerdert: [
    'Schon gehört? Befördert!',
    'Wer hat das wohl eingefädelt?',
    'Neue Leitung, neue Vermerke.',
    'Hoffentlich bleibt alles gleich.',
    'Neuer Besen, alte Akten.',
    'Kriegen wir jetzt Teppich?',
    'Seilschaft, sag ich nur.',
  ],
  wahljahr: [
    'Wer wird wohl Hausleitung?',
    'Bald gibt es neue Hausspitze.',
    'Parteibuch liegt bereit.',
    'Nach der Wahl kommt der Erlass.',
    'Neue Leitung, neues Leitbild.',
    'Abwarten und Tee trinken.',
    'Ich kenne da wen im Wahlkreis.',
  ],
  sperre: [
    'Dann eben nächstes Jahr.',
    'Sperre. Wir warten ab.',
    'Nichts geht. Wie immer.',
    'Gibt es ein Formblatt dafür?',
    'Gesperrt ist nicht gestrichen.',
  ],
  unfall: [
    'Kowalski! Wieder kaputt.',
    'Das war sehr effizient.',
    'Hat jemand den Hausmeister?',
    'Ich fass da nichts an.',
    'Störung gemeldet. 2019.',
  ],
  weihnachten: [
    'Wer hat meinen Wichtel?',
    'Lametta ist Verbrauchsmaterial.',
    'Glühwein erst ab 15 Uhr.',
    'Ist der Baum genehmigt?',
    'Frohe Feiertage! Vorbehaltlich.',
    'Plätzchen sind Gemeingut.',
    'Die Mütze ist Dienstkleidung.',
    'Baum brandschutzgeprüft?',
    'Wichteln bitte mit Beleg.',
    'Ab dem 24. bin ich im Urlaub.',
    'Kerzen? Nur LED, Vorschrift.',
    'Lichterkette ohne Prüfplakette.',
    'Wunschzettel in dreifacher Ausfertigung.',
    'Der Spekulatius ist inventarisiert.',
  ],
};

/** Reaktionen auf Spieleraktionen. Der Kauf eines Kanals hat eigene Sprüche (`CHATTER_PURCHASES`). */
export type ChatterReaction =
  | 'kauf'
  | 'kanalNeu'
  | 'genehmigung'
  | 'antrag'
  | 'sachgebiet'
  | 'referat'
  | 'arbeitsgruppe'
  | 'wiederbesetzung'
  | 'zustaendigkeit'
  | 'itProjekt'
  | 'bauProjekt'
  | 'changeRequest'
  | 'goLive'
  | 'projektAbbruch'
  | 'bauVerzug'
  | 'berater'
  | 'komet'
  | 'verlaengerung'
  | 'verlaengerung3'
  | 'kuendigung'
  | 'beraterAffaere'
  | 'lobbyAngenommen'
  | 'lobbyAbgelehnt'
  | 'haushaltssperre'
  | 'sondermittel'
  | 'gutachten'
  | 'arbeitskreis'
  | 'befoerderung'
  | 'netzwerk'
  | 'wahl'
  | 'weihnachtsfeier'
  | 'maut'
  | 'mautVertrag'
  | 'mautGekippt'
  | 'masken'
  | 'maskenAffaere'
  | 'dividende'
  | 'dividendePruefung'
  | 'ermittlung'
  | 'panzer'
  | 'panzerRunde'
  | 'schiff'
  | 'schiffNachtrag'
  | 'schiffIndienst';

export const CHATTER_REACTIONS: Readonly<Record<ChatterReaction, readonly string[]>> = {
  // Kauf ohne eigene Sprüche des Kanals (Rückfall)
  kauf: ['Schon wieder was bestellt?', 'Wer hat das unterschrieben?', 'Geld muss ja weg.'],
  kanalNeu: [
    'Was ist das denn Neues?',
    'Wer hat das bestellt?',
    'Gab es hier noch nie.',
    'Haben wir dafür Mittel? Ja.',
  ],
  genehmigung: [
    'Genehmigt? Von wem?',
    'Stempel drauf, fertig.',
    'Endlich die Genehmigung.',
    'Das ging ja schnell. Drei Wochen.',
  ],
  antrag: [
    'Antrag bewilligt. Gelesen?',
    'Bewilligt? Ohne Rückfrage?',
    'Neue Dienstanweisung. Super.',
    'Das gab es noch nie. Jetzt doch.',
  ],
  sachgebiet: [
    'Und wer ist jetzt zuständig?',
    'Neues Sachgebiet, neue Ablage.',
    'Noch ein Türschild.',
    'Mehr Kästchen im Organigramm!',
  ],
  referat: ['Ein Referat mehr. Toll.', 'Wer kriegt die Leitung?', 'Neues Referat, neue Vorlagen.'],
  arbeitsgruppe: ['Eine AG! Bis zum 31.12.', 'Wer schreibt das Protokoll?', 'Noch eine AG. Wozu?'],
  wiederbesetzung: [
    'Die Stelle ist wieder besetzt!',
    'Endlich wieder jemand da.',
    'Willkommen. Hier ist der Stempel.',
  ],
  zustaendigkeit: [
    'Jetzt sind wir zuständig?',
    'Zuständigkeit neu geregelt.',
    'Dafür sind wir jetzt da?',
  ],
  itProjekt: [
    'Diesmal klappt es bestimmt.',
    'Ein neues IT-Projekt. Hurra.',
    'Go-live in sechs Monaten. Ha.',
    'Wer schreibt das Lastenheft?',
    'Wir digitalisieren das Fax.',
  ],
  bauProjekt: [
    'Wir bauen! Fertig 2040.',
    'Spatenstich mit Presse?',
    'Brandschutz prüfen wir später.',
    'Kosten? Grob geschätzt.',
  ],
  changeRequest: [
    'Nur noch eine Kleinigkeit.',
    'Kleine Änderung. Zwei Jahre.',
    'Kann das Feld rot sein?',
    'Das war so nicht bestellt.',
  ],
  goLive: ['Es läuft! Oder?', 'Go-live! Wer hat Zugang?', 'Fertig? Wirklich fertig?'],
  projektAbbruch: ['Abgebrochen. Wieder.', 'Das war ein Lernprozess.', 'Ab in den Keller damit.'],
  bauVerzug: ['Der Brandschutz! Wieder.', 'Bauverzug? Überraschung.', 'Fertig wird das nie.'],
  berater: [
    'Ein weiterer Berater wird sicher helfen.',
    'Berater? Wir wissen es doch.',
    'Was kostet der am Tag?',
    'Die erklären uns unsere Arbeit.',
    'Neue Anzüge im Haus.',
  ],
  komet: [
    'Die haben einen Zeitplan?',
    'Die fragen, was wir brauchen!',
    'Berater ohne Folien? Neu.',
    'Komet? Nie gehört. Klingt gut.',
  ],
  verlaengerung: [
    'Verlängert? Schon wieder?',
    'Die bleiben wohl.',
    'Folgeauftrag, wie immer.',
    'Haben die ein Büro hier?',
  ],
  verlaengerung3: [
    'Die kennen sich hier besser aus als wir.',
    'Die haben schon Hausausweise.',
    'Gehören die jetzt zum Amt?',
    'Die duzen schon den Pförtner.',
  ],
  kuendigung: ['Gekündigt? Mal sehen.', 'Die kommen eh wieder.', 'Mündlich zugesagt ist zugesagt.'],
  beraterAffaere: [
    'Diensthandy? Welches Handy?',
    'Die SMS sind leider weg.',
    'Ich kenne keinen Berater.',
  ],
  lobbyAngenommen: [
    'War das nicht der vom Golfclub?',
    'Nur ein Informationsgespräch.',
    'Schöner Kugelschreiber!',
    'Ein Abendessen ist kein Vertrag.',
    'Steht der im Lobbyregister?',
  ],
  lobbyAbgelehnt: ['Abgelehnt? Mutig.', 'Der kommt wieder. Bestimmt.', 'Schade um das Buffet.'],
  haushaltssperre: [
    'Dann eben nächstes Jahr.',
    'Haushaltssperre. Kaffeepause.',
    'Gesperrt? Ich war eh im Urlaub.',
    'Alles auf Eis. Wie der Kaffee.',
  ],
  sondermittel: ['Sondermittel! Woher?', 'Geld vom Himmel. Ausgeben!', 'Wer hat da wen angerufen?'],
  gutachten: ['Wirtschaftlich. Steht da.', 'Gutachten sagt: alles gut.', 'Bestellt und bestätigt.'],
  arbeitskreis: [
    'Ein Arbeitskreis! Gelöst.',
    'Wir prüfen das. Gründlich.',
    'Erst mal einen Termin finden.',
  ],
  befoerderung: [
    'Befördert? Glückwunsch!',
    'Neue Leitung, neue Vermerke.',
    'Na, wer hat da Kontakte?',
    'Jetzt mit Dienstwagen?',
  ],
  netzwerk: ['Seilschaft geknüpft?', 'Man kennt sich, man hilft sich.', 'Kontakte sind alles.'],
  wahl: [
    'Neue Hausleitung, alte Akten.',
    'Wer regiert jetzt? Egal.',
    'Neues Türschild für oben.',
    'Die Bilder müssen umgehängt werden.',
  ],
  weihnachtsfeier: [
    'Weihnachtsfeier! Wer zahlt?',
    'Wer hält die Rede?',
    'Glühwein für alle!',
    'Bitte keine Fotos!',
    'Ich hab einen Locher gewichtelt.',
  ],
  // Affären und Sondervorhaben (src/core/affairs.ts)
  maut: [
    'Eine Abgabe nur für andere?',
    'Das hält vor Gericht. Sicher.',
    'Wer klagt denn da schon wieder?',
  ],
  mautVertrag: [
    'Vor dem Urteil unterschrieben?',
    'Die Betreiber freuen sich.',
    'Mutig. Sehr mutig.',
  ],
  mautGekippt: [
    'Höherrangiges Recht. Na so was.',
    'Entschädigung? Wie viel?',
    'Das Handy ist leider leer.',
  ],
  masken: [
    'Der Keller ist voll mit Kisten.',
    'Achtfacher Preis? Ist Krise!',
    'Wer kannte den Vermittler?',
  ],
  maskenAffaere: [
    'Provision? Für wen genau?',
    'Ein Bekannter. Nur ein Bekannter.',
    'Die Kisten bleiben im Keller.',
  ],
  dividende: [
    'Erstattet. Wofür eigentlich?',
    'Bürgernah ausgezahlt!',
    'Die Bank wusste, was sie will.',
  ],
  dividendePruefung: [
    'Wir prüfen. Gründlich.',
    'Die Prüfgruppe tagt.',
    'Antrag liegt beim Fachreferat.',
  ],
  ermittlung: [
    'Daran habe ich keine Erinnerung.',
    'Staatsanwalt im Haus!',
    'Wer hat das ausgezahlt?',
  ],
  panzer: ['Ein Panzer? Für uns?', 'Fährt der auch? Später.', 'Achtzehn Stück. Im Prinzip.'],
  panzerRunde: [
    'Wieder in der Werkstatt.',
    'Neuer Kabelbaum, alte Mängel.',
    'Einsatzbereit: bald.',
  ],
  schiff: [
    'Ein Segelschiff! Für die Ausbildung.',
    'Nur eine kleine Sanierung.',
    'Der Albatros kommt ins Dock.',
  ],
  schiffNachtrag: [
    'Noch ein Nachtrag. Klar.',
    'Der Rumpf! Wieder der Rumpf.',
    'Schöner als neu. Teurer auch.',
  ],
  schiffIndienst: [
    'Der Albatros segelt wieder!',
    'Nur das Zwanzigfache.',
    'Festakt mit Blaskapelle!',
  ],
};

/** Sprüche zum Kauf je Kanal (Reaktion `kauf`). */
export const CHATTER_PURCHASES: Readonly<Record<ChannelId, readonly string[]>> = {
  papierkorb: ['Noch ein Papierkorb? Gut.', 'Der Neue brennt schön.', 'Rauchmelder? Später.'],
  kanonenofen: ['Endlich wird es warm.', 'Noch ein Ofen. Im August.', 'Der zieht aber gut!'],
  sachbearbeitung: [
    'Wer kriegt den Fensterplatz?',
    'Willkommen. Hier ist Ihr Stempel.',
    'Einarbeitung? Machen Sie mal.',
  ],
  dienstreise: ['Wieder eine Dienstreise!', 'Koffer gepackt, Zweck offen.', 'Bitte mit Bahncard.'],
  fortbildung: ['Fortbildung am See? Gern.', 'Was lernen wir? Egal.', 'Endlich mal raus hier.'],
  gutachten: ['Noch ein Gutachten.', 'Das Ergebnis steht schon fest.', 'Wer liest das alles?'],
  fachtagung: ['Wieder eine Tagung. Toll.', 'Gibt es Häppchen?', 'Wer hält das Grußwort?'],
  lizenzen: [
    'Mehr Lizenzen, mehr Sicherheit.',
    'Brauchen wir die? Egal.',
    'Lizenz da. Software fehlt.',
  ],
  moderation: ['Externe Moderation? Super.', 'Jetzt wird moderiert.', 'Mehr Kärtchen!'],
  workshop: ['Noch ein Workshop!', 'Pinnwände! Endlich!', 'Was wir hier erarbeiten ...'],
  broschuere: ['Noch eine Broschüre.', 'Direkt ins Altpapier?', 'Hochglanz, wie bestellt.'],
  imagefilm: ['Wir drehen einen Film!', 'Wer spielt den Bürger?', 'Mit Drohne, bitte.'],
  messestand: ['Noch ein Messestand.', 'Kugelschreiber bestellt?', 'Wer steht da am Sonntag?'],
  dienstwagen: [
    'Neuer Dienstwagen? Mit Fahrer?',
    'Fährt der auch elektrisch?',
    'Der Parkplatz ist voll.',
  ],
  rahmenvertrag: [
    'Rahmenvertrag! Bis 2045.',
    'Abrufen kann man immer.',
    'Wer hat das ausgeschrieben?',
  ],
  jahresempfang: ['Noch ein Empfang?', 'Sekt ist kaltgestellt.', 'Wer steht auf der Gästeliste?'],
  leitbild: ['Ein neues Leitbild!', 'Wofür stehen wir? Neu!', 'Wieder mehr Wir.'],
  foerderprogramm: [
    'Neues Förderprogramm!',
    'Wer soll das beantragen?',
    'Antrag 40 Seiten, Förderung 50 €.',
  ],
  modellregion: [
    'Modellregion! Wofür?',
    'Pilot, Modell, Leuchtturm.',
    'Erst Modell, dann Regel. Nie.',
  ],
  interimsquartier: [
    'Container! Wie gemütlich.',
    'Interim. Für 15 Jahre.',
    'Wann ist der Umzug? Nie.',
  ],
  efuhrpark: ['Elektrisch! Und laden wo?', 'Akku leer. Wie immer.', 'Wer hat das Kabel?'],
  kantine: ['Noch eine Kantine!', 'Gibt es mittwochs Schnitzel?', 'Zweimal dieselbe Kantine.'],
  corporate: ['Neue Türschilder! Schon wieder.', 'Das Logo ist schief.', 'Ist das Petrol?'],
  rechenzentrum: ['Die Cloud ist im Keller.', 'Migration? Bitte per Fax.', 'Wo sind meine Akten?'],
  aussenstelle: [
    'Klein-Pendelitz? Wo ist das?',
    'Drei Stunden Zug. Pro Weg.',
    'Wer fährt mit raus?',
  ],
  digitaloffensive: ['Digital! Endlich!', 'Noch mehr Berater.', 'Offensive? Wir sind defensiv.'],
};
