/**
 * Einarbeitungs-Mappe (GDD 5.1): Umlaufschreiben „Einarbeitung neuer Bediensteter“.
 * Die Schritte werden der Reihe nach abgezeichnet. Die Bedingungen stehen in src/core/tutorial.ts.
 */
import { BALANCE } from './balance';

export type TutorialStepId = 'burn' | 'buy' | 'quota' | 'approve' | 'december' | 'yearEnd';

export interface TutorialStepDef {
  readonly id: TutorialStepId;
  readonly title: string;
  readonly task: string;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'burn',
    title: 'Erstkontakt mit Haushaltsmitteln',
    task: 'Einen Geldschein verbrennen: Stempel unter der Szene oder Klick auf einen Ofen.',
  },
  {
    id: 'buy',
    title: 'Erstausstattung',
    task: `Ein Papierkorb-Feuer anschaffen. Jeder Kauf kostet Vorgänge (Vergabevermerk: einer je angefangene ${BALANCE.eurosPerFile} €).`,
  },
  {
    id: 'quota',
    title: 'Mittelabflussquote',
    task: 'Die Leiste „Mittelabfluss“ oben zeigt die Quote. Ziel: 100 % bis zum 31.12. Wer Reste lässt, wird gekürzt.',
  },
  {
    id: 'approve',
    title: 'Genehmigungsverfahren',
    task: 'Einen Kanal mit Genehmigung freischalten, z. B. „Gutachten (klein)“. Kostet Vorgänge, also nicht jeden Vorgang für Käufe ausgeben.',
  },
  {
    id: 'december',
    title: 'Dezemberfieber',
    task: 'Den ersten Dezember erleben. Dann verbrennen alle Kanäle doppelt.',
  },
  {
    id: 'yearEnd',
    title: 'Jahresabschluss',
    task: 'Den Haushaltsabschlussbericht abzeichnen und das neue Haushaltsjahr beginnen.',
  },
];

export const TUTORIAL_STEP_COUNT = TUTORIAL_STEPS.length;
