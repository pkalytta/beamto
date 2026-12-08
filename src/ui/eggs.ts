/**
 * Easter Eggs im UI (GDD 14, „Easter Eggs“): reine Hilfsfunktionen ohne Preact, damit testbar.
 * Datums-Gags hängen am echten Datum (nicht am Spielkalender) und ändern nur die Anzeige des Tickers.
 */

/** Konami-Code als `KeyboardEvent.key`-Folge (Buchstaben klein). */
export const KONAMI = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
] as const;

/** Merkt sich die letzten Tasten und prüft, ob eine Folge gerade vollständig eingetippt wurde. */
export class KeyTrail {
  private keys: string[] = [];

  constructor(private readonly max = 24) {}

  /** Taste anhängen (Buchstaben klein). */
  push(key: string): void {
    this.keys.push(key.length === 1 ? key.toLowerCase() : key);
    if (this.keys.length > this.max) this.keys.shift();
  }

  /** Endet die Folge der letzten Tasten mit `seq`? */
  endsWith(seq: readonly string[]): boolean {
    if (seq.length === 0 || seq.length > this.keys.length) return false;
    const offset = this.keys.length - seq.length;
    return seq.every((k, i) => this.keys[offset + i] === k);
  }

  /** Nur Buchstaben und Ziffern der letzten Tasten, groß geschrieben (für Aktenzeichen). */
  chars(): string {
    return this.keys
      .filter((k) => k.length === 1)
      .join('')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  }

  clear(): void {
    this.keys = [];
  }
}

/** Dienstjubiläen, die im Ticker gefeiert werden (abgeschlossene Haushaltsjahre). */
export const SERVICE_JUBILEES = [10, 25, 40] as const;

/** 1. April: Eine Meldung wird als „ausnahmsweise erfunden“ markiert. */
export function isAprilFools(date: Date): boolean {
  return date.getMonth() === 3 && date.getDate() === 1;
}

/** Zusätzliche Tickermeldungen zum echten Datum und zur Dienstzeit (Easter Eggs). */
export function dateGags(date: Date, serviceYears: number): string[] {
  const out: string[] = [];
  if (date.getMonth() === 1 && date.getDate() === 29) {
    out.push(
      'Schalttag im BAMA: Vorgänge vom 29.02. werden turnusgemäß am 29.02. in vier Jahren bearbeitet',
    );
  }
  if (date.getDay() === 5 && date.getDate() === 13) {
    out.push(
      'Freitag, der 13.: Faxgerät verweigert aus Aberglauben den Empfang, eingehende Faxe bitte am Montag erneut senden',
    );
  }
  if ((SERVICE_JUBILEES as readonly number[]).includes(serviceYears)) {
    out.push(
      `Dienstjubiläum: ${serviceYears} Jahre im BAMA. Urkunde und Blumenstrauß (Kunststoff) folgen auf dem Dienstweg`,
    );
  }
  return out;
}

/** Markiert die erste Meldung am 1. April als erfunden (alle anderen sind es sowieso). */
export function markAprilFools(items: readonly string[], date: Date): string[] {
  if (!isAprilFools(date) || items.length === 0) return [...items];
  return [`${items[0]} (Diese Meldung ist ausnahmsweise erfunden.)`, ...items.slice(1)];
}

/** So lange ohne Eingabe (ms), bis der Umlaufzettel „Sind Sie noch da?“ kommt. */
export const PRESENCE_IDLE_MS = 10 * 60_000;
