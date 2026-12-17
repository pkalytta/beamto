/**
 * Verdienstorden (GDD 10.1). Alle Orden sind erfunden, ebenso ihre Gestaltung
 * (src/ui/medals.tsx): keine Abbildungen echter staatlicher Orden.
 *
 * Die Bedingungen stehen in src/core/achievements.ts, die Schwellen hier.
 */

/** Ehrennadel (Bronze), Verdienstmedaille (Silber), Verdienstkreuz am Bande (Gold). */
export type OrderTier = 'nadel' | 'medaille' | 'kreuz';

export const ORDER_TIER_NAMES: Readonly<Record<OrderTier, string>> = {
  nadel: 'Ehrennadel',
  medaille: 'Verdienstmedaille',
  kreuz: 'Verdienstkreuz am Bande',
};

/** Bandfarben der Ordensspange. Fantasiefarben aus der Spielpalette, keine echten Ordensbänder. */
export type RibbonColors = readonly [outer: string, inner: string];

export interface OrderDef {
  readonly id: string;
  readonly name: string;
  readonly tier: OrderTier;
  /** Bedingung in einem Satz, wie sie in der Personalakte steht. */
  readonly text: string;
  /** Begründung in der Verleihungsurkunde. */
  readonly flavor: string;
  /** Schwelle für Zählerorden (Klicks, Euro, Jahre …). */
  readonly goal: number;
  readonly ribbon: RibbonColors;
  /** Versteckter Orden (Easter Egg): Name und Bedingung erst nach der Verleihung sichtbar. */
  readonly secret?: boolean;
  /** Sondereffekt eines Verdienstkreuzes (nur Stufe `kreuz`, berechnet in src/core/orderEffects.ts). */
  readonly effect?: CrossEffect;
}

/**
 * Sondereffekte der Verdienstkreuze am Bande. Ehrennadeln und Verdienstmedaillen geben feste Prozentsätze
 * (`ORDER_BONUS` in balance.ts); jedes Kreuz hat einen eigenen Effekt, passend zu seiner Bedingung.
 */
export type CrossEffect =
  /** Zusätzlicher Dezember-Multiplikator (addiert sich zum Dezemberfieber). */
  | { readonly kind: 'december'; readonly bonus: number }
  /** Faktor auf alle Kanalpreise (< 1 = Nachlass). */
  | { readonly kind: 'channelPrice'; readonly factor: number }
  /** Zusätzliches Budgetwachstum bei vollständigem Abfluss (addiert sich zu `budgetGrowth`). */
  | { readonly kind: 'budgetGrowth'; readonly bonus: number }
  /** Zusätzliche Effizienz im Homeoffice (addiert sich zu `OFFLINE.efficiency`). */
  | { readonly kind: 'offlineEfficiency'; readonly bonus: number }
  /** Faktor auf die Dauer eines Untersuchungsausschusses (< 1 = kürzer). */
  | { readonly kind: 'inquiryDuration'; readonly factor: number }
  /** Faktor auf die Tagessätze der Beratungshäuser (> 1 = mehr Verbrennung). */
  | { readonly kind: 'consultingRate'; readonly factor: number };

export const ORDERS = [
  // --- Ehrennadeln ----------------------------------------------------------
  {
    id: 'kenntnisnahme',
    name: 'Kenntnisnahme ohne Lektüre',
    tier: 'nadel',
    text: 'Die Einarbeitungs-Mappe übersprungen.',
    flavor: 'Für die zügige Abzeichnung eines Umlaufschreibens, das niemand gelesen hat.',
    goal: 1,
    ribbon: ['#cdbf9f', '#24408e'],
  },
  {
    id: 'handarbeit',
    name: 'Ehrennadel für Handarbeit',
    tier: 'nadel',
    text: '1.000 Geldscheine von Hand verbrannt.',
    flavor: 'Für persönlichen Einsatz am Ofen, auch nach Dienstschluss.',
    goal: 1_000,
    ribbon: ['#f07a22', '#2b2420'],
  },
  {
    id: 'nachschlag',
    name: 'Nachschlag',
    tier: 'nadel',
    text: 'Zum ersten Mal Sondermittel beantragt.',
    flavor: 'Für den Mut, um mehr Geld zu bitten, obwohl das alte schon weg ist.',
    goal: 1,
    ribbon: ['#7faf5a', '#2a4a36'],
  },
  {
    id: 'graubuch',
    name: 'Im Graubuch erwähnt',
    tier: 'nadel',
    text: 'Ein Haushaltsjahr mit Hauptstadtpresse abgeschlossen.',
    flavor: 'Für herausragende Sichtbarkeit im Graubuch der Steuerverschwendung.',
    goal: 1,
    ribbon: ['#808080', '#2b2420'],
  },
  {
    id: 'ergebnisoffen',
    name: 'Ergebnisoffen',
    tier: 'nadel',
    text: '5 Arbeitskreise gegründet.',
    flavor: 'Für die Prüfung von Vorwürfen ohne absehbares Ergebnis.',
    goal: 5,
    ribbon: ['#3f6b4f', '#d9c49a'],
  },
  {
    id: 'brandschutz',
    name: 'Brandschutzbeauftragte:r',
    tier: 'nadel',
    text: '25 Papierkorb-Feuer gleichzeitig in Betrieb.',
    flavor: 'Der Rauchmelder ist weiterhin in Beschaffung.',
    goal: 25,
    ribbon: ['#d7263d', '#ffcf3f'],
  },
  {
    id: 'reisswolf',
    name: 'Reißwolf-Nadel',
    tier: 'nadel',
    text: '5 Prüfungen des Rechnungshofs mit dem Reißwolf beantwortet.',
    flavor: 'Für vorausschauende Aktenpflege im Vorfeld einer Prüfung.',
    goal: 5,
    ribbon: ['#c3c3c3', '#3a3a3a'],
  },
  {
    id: 'offenesohr',
    name: 'Offenes Ohr',
    tier: 'nadel',
    text: '10 Angebote von Verbänden angenommen.',
    flavor: 'Für eine Tür, die für Präsentkörbe immer offen steht.',
    goal: 10,
    ribbon: ['#d9c49a', '#b8322a'],
  },

  // --- Verdienstmedaillen ---------------------------------------------------
  {
    id: 'punktlandung',
    name: 'Punktlandung',
    tier: 'medaille',
    text: 'Ein Jahr mit genau 100,00 % abgeschlossen, Kasse erst in der letzten Dezemberwoche leer.',
    flavor: 'Für die Kunst, den letzten Euro am 24.12. oder später auszugeben.',
    goal: 1,
    ribbon: ['#2f7a44', '#f3ebd8'],
  },
  {
    id: 'teflon',
    name: 'Teflon-Beamt:in',
    tier: 'medaille',
    text: 'Einen Untersuchungsausschuss ohne Erinnerungslücke überstanden.',
    flavor: 'An Ihnen bleibt nichts haften. Nicht einmal eine Erinnerung.',
    goal: 1,
    ribbon: ['#c3c3c3', '#d7263d'],
  },
  {
    id: 'hattrick',
    name: 'Rügen-Hattrick',
    tier: 'medaille',
    text: '3 Rügen des Rechnungshofs in einem Haushaltsjahr.',
    flavor: 'Für beharrliche Beratungsresistenz gegenüber dem Rechnungshof.',
    goal: 3,
    ribbon: ['#b8322a', '#2b2420'],
  },
  {
    id: 'pendler',
    name: 'Pendler:in des Jahres',
    tier: 'medaille',
    text: '20 Dienstreisen Bonn–Berlin gleichzeitig unterwegs.',
    flavor: 'Für den gelebten Doppelsitz. Erste Klasse, mit Übernachtung.',
    goal: 20,
    ribbon: ['#24408e', '#d9c49a'],
  },
  {
    id: 'foerdermittel',
    name: 'Fördermittel-Fänger:in',
    tier: 'medaille',
    text: '10 Fördermittelbescheide rechtzeitig abgerufen.',
    flavor: 'Für schnelle Reflexe bei fremdem Geld.',
    goal: 10,
    ribbon: ['#ffcf3f', '#3f6b4f'],
  },
  {
    id: 'schippe',
    name: 'Silberne Schippe',
    tier: 'medaille',
    text: '10.000 € in einem einzigen Dezember abfließen lassen.',
    flavor: 'Für vorbildliches Dezemberfieber.',
    goal: 10_000,
    ribbon: ['#f07a22', '#f3ebd8'],
  },
  {
    id: 'radar',
    name: 'Unter dem Radar',
    tier: 'medaille',
    text: 'Vollständiger Abfluss ohne Rüge, Skandal nie über 30 %.',
    flavor: 'Für Verschwendung, die niemandem aufgefallen ist.',
    goal: 1,
    ribbon: ['#23262b', '#7faf5a'],
  },
  {
    id: 'landschaftspflege',
    name: 'Landschaftspflege',
    tier: 'medaille',
    text: 'Eine Lobbyaffäre ausgelöst.',
    flavor: 'Für die Pflege gewachsener Beziehungen, bis sie in der Zeitung standen.',
    goal: 1,
    ribbon: ['#7faf5a', '#b8322a'],
  },

  // --- Verdienstkreuze am Bande -----------------------------------------------
  {
    id: 'schaufel',
    name: 'Goldene Schaufel',
    tier: 'kreuz',
    text: '100.000 € in einem einzigen Dezember abfließen lassen.',
    flavor: 'Für das Ausheben einer Haushaltsgrube in Rekordzeit.',
    goal: 100_000,
    ribbon: ['#ffcf3f', '#b8322a'],
    effect: { kind: 'december', bonus: 0.25 },
  },
  {
    id: 'million',
    name: 'Millionengrab',
    tier: 'kreuz',
    text: 'Insgesamt 1 Mio. € abfließen lassen.',
    flavor: 'Für die erste Million. Die nächste geht schneller.',
    goal: 1_000_000,
    ribbon: ['#7faf5a', '#ffcf3f'],
    effect: { kind: 'channelPrice', factor: 0.95 },
  },
  {
    id: 'lueckenlos',
    name: 'Lückenloser Mittelabfluss',
    tier: 'kreuz',
    text: 'Fünf Haushaltsjahre in Folge vollständig abgeflossen.',
    flavor: 'Für fünf Jahre ohne einen einzigen Euro Haushaltsrest.',
    goal: 5,
    ribbon: ['#2f7a44', '#ffcf3f'],
    effect: { kind: 'budgetGrowth', bonus: 0.2 },
  },
  {
    id: 'jubilaeum',
    name: 'Dienstjubiläum',
    tier: 'kreuz',
    text: '10 Haushaltsjahre abgeschlossen.',
    flavor: 'Für zehn Jahre treue Dienste am selben Titel. Eine Beförderung ist in Prüfung.',
    goal: 10,
    ribbon: ['#1e3a6e', '#ffcf3f'],
    effect: { kind: 'offlineEfficiency', bonus: 0.1 },
  },
  {
    id: 'stammgast',
    name: 'Stammgast im Ausschuss',
    tier: 'kreuz',
    text: '3 Untersuchungsausschüsse überstanden.',
    flavor: 'Der Ausschuss hat inzwischen einen Stuhl mit Ihrem Namen.',
    goal: 3,
    ribbon: ['#d7263d', '#ffcf3f'],
    effect: { kind: 'inquiryDuration', factor: 0.75 },
  },
  // --- Projekte (GDD 4.3, 4.3a) ---------------------------------------------
  {
    id: 'einweihung',
    name: 'Ehrennadel am roten Band',
    tier: 'nadel',
    text: 'Ein Bauprojekt fertiggestellt und eingeweiht.',
    flavor:
      'Für eine Fertigstellung, mit der niemand mehr gerechnet hatte. Am wenigsten die Baufirma.',
    goal: 1,
    ribbon: ['#b8322a', '#f3ebd8'],
  },
  {
    id: 'ewigerpilot',
    name: 'Ewiger Pilot',
    tier: 'medaille',
    text: '12 Change Requests für ein einziges IT-Projekt eingereicht.',
    flavor: 'Für die zwölfte Verlängerung der Pilotphase. Der Go-Live bleibt Vision.',
    goal: 12,
    ribbon: ['#46e06a', '#1e3a6e'],
  },
  {
    id: 'keller',
    name: 'Keller voller Altlasten',
    tier: 'medaille',
    text: '10 Altsysteme gleichzeitig im Keller.',
    flavor: 'Für die lückenlose Pflege von zehn Systemen, die niemand mehr bedienen kann.',
    goal: 10,
    ribbon: ['#3a3a3a', '#c9a227'],
  },
  // --- Beratung (GDD 14) -----------------------------------------------------
  {
    id: 'werkseinstellung',
    name: 'Werkseinstellung',
    tier: 'nadel',
    text: 'Das Diensthandy zum ersten Mal zurückgesetzt.',
    flavor: 'Für vorbildliche Datensparsamkeit bei der Kommunikation mit externen Dienstleistern.',
    goal: 1,
    ribbon: ['#3a3a3a', '#7faf5a'],
  },
  {
    id: 'folgeauftrag',
    name: 'Folgeauftrag in dritter Generation',
    tier: 'medaille',
    text: 'Ein Beratervertrag hat sich dreimal von selbst verlängert.',
    flavor: 'Für die Umsetzung der Beratung zur Umsetzung der Beratungsergebnisse.',
    goal: 3,
    ribbon: ['#24408e', '#cdbf9f'],
  },
  {
    id: 'beraterrepublik',
    name: 'Beraterrepublik',
    tier: 'kreuz',
    text: 'Fünf Beratungshäuser gleichzeitig unter Vertrag.',
    flavor: 'Für ein Amt, das so gut beraten ist, dass es selbst nichts mehr entscheiden muss.',
    goal: 5,
    ribbon: ['#2b2420', '#ffcf3f'],
    effect: { kind: 'consultingRate', factor: 1.2 },
  },
  {
    id: 'komet',
    name: 'Ein Komet im Behördenhimmel',
    tier: 'nadel',
    text: 'Ein seltenes Beratungshaus beauftragt, das tatsächlich liefert.',
    flavor:
      'Für die Sichtung eines Himmelskörpers, der pünktlich und ohne Folgeauftrag wieder verschwand.',
    goal: 1,
    ribbon: ['#24408e', '#f07a22'],
  },
  // --- Verschlusssachen (Easter Eggs, GDD 14) --------------------------------
  {
    id: 'erledigt',
    name: 'Vorgang erledigt',
    tier: 'nadel',
    text: 'Das Aktenzeichen der eigenen Personalakte rückwärts eingetippt.',
    flavor: 'Für die Erkenntnis, dass sich manche Vorgänge nur von hinten erledigen lassen.',
    goal: 1,
    ribbon: ['#b8322a', '#f3ebd8'],
    secret: true,
  },
  {
    id: 'fussnoten',
    name: 'Sie lesen das wirklich?',
    tier: 'nadel',
    text: 'Die Fußnoten der Dienstanweisung bis zur letzten gelesen.',
    flavor:
      'Für gründliche Lektüre über das Kleingedruckte hinaus, ohne erkennbaren dienstlichen Anlass.',
    goal: 1,
    ribbon: ['#f3ebd8', '#24408e'],
    secret: true,
  },
  {
    id: 'engel',
    name: 'Engel des Mittelabflusses',
    tier: 'nadel',
    text: 'Im Advent 24-mal auf den Weihnachtsbaum vor dem Amt geklickt.',
    flavor:
      'Für unermüdlichen Einsatz am Lametta, auch nach Dienstschluss und ohne Haushaltsstelle dafür.',
    goal: 1,
    ribbon: ['#3f6b4f', '#ffcf3f'],
    secret: true,
  },
  {
    id: 'systemrelevant',
    name: 'Systemrelevant',
    tier: 'nadel',
    text: 'An mindestens drei der fünf Affären beteiligt (Abgabe vorab unterschrieben, Direktvergabe, Erstattung, Panzer, Segelschulschiff).',
    flavor:
      'Für ein Amt, das bei jeder Affäre des Jahrzehnts einen Platz im Untersuchungsausschuss sicher hat. Zu groß, um zu scheitern.',
    goal: 3,
    ribbon: ['#2b2420', '#b8322a'],
    secret: true,
  },
  // --- Affären und Sondervorhaben ---------------------------------------------
  {
    id: 'albatros',
    name: 'Schöner als neu',
    tier: 'nadel',
    text: 'Das Segelschulschiff „Albatros“ nach der Sanierung in Dienst gestellt.',
    flavor:
      'Für eine Sanierung, die nur das Zwanzigfache des Ansatzes gekostet hat. Der Rumpf glänzt.',
    goal: 1,
    ribbon: ['#24408e', '#f3ebd8'],
  },
  // --- Rang 3: Abteilungsleitung ----------------------------------------------
  {
    id: 'eckbuero',
    name: 'Eckbüro mit Vorzimmer',
    tier: 'nadel',
    text: 'Zur Abteilungsleitung befördert.',
    flavor:
      'Für den Aufstieg in eine Etage, auf der Termine nur noch über das Vorzimmer vergeben werden.',
    goal: 1,
    ribbon: ['#6b2a2a', '#f3ebd8'],
  },
  {
    id: 'vollausbau',
    name: 'Vollausbau der Linie',
    tier: 'medaille',
    text: 'Vier besetzte Referate unter der eigenen Abteilung.',
    flavor: 'Für eine Leitungsspanne, die nur noch im Querformat ausgedruckt werden kann.',
    goal: 4,
    ribbon: ['#ffcf3f', '#24408e'],
  },
] as const satisfies readonly OrderDef[];

export type OrderId = (typeof ORDERS)[number]['id'];

export const ORDER_IDS: readonly OrderId[] = ORDERS.map((o) => o.id);

export const ORDER_BY_ID: Readonly<Record<OrderId, OrderDef>> = Object.fromEntries(
  ORDERS.map((o) => [o.id, o]),
) as Record<OrderId, OrderDef>;
