import { describe, expect, it } from 'vitest';
import { ORDER_BY_ID } from '../src/content/achievements';
import { KOMET_TEAM } from '../src/content/consulting';
import { HELP_BY_ID, HELP_CHAPTERS } from '../src/content/help';
import { checkOrders } from '../src/core/achievements';
import {
  awardSecretOrder,
  isKafka,
  personnelFileNumber,
  reversedFileNumber,
  SECRET_ORDERS,
} from '../src/core/eggs';
import { deserialize, serialize } from '../src/core/save';
import { fitsBubble } from '../src/scene/chatter';
import { kometSaying, kometTag, nameTagText } from '../src/scene/nameTexts';
import { toPixelSafe } from '../src/scene/pixelFont';
import {
  dateGags,
  isAprilFools,
  KeyTrail,
  KONAMI,
  markAprilFools,
  SERVICE_JUBILEES,
} from '../src/ui/eggs';
import { quietState } from './helpers';

describe('Easter Eggs: Aktenzeichen und versteckte Orden', () => {
  it('liest das Aktenzeichen der Personalakte rückwärts', () => {
    const s = quietState();
    s.year = 2031;
    expect(personnelFileNumber(s)).toBe('P-526 01/2031');
    expect(reversedFileNumber(s)).toBe('130210625P');
  });

  it('verleiht versteckte Orden genau einmal, ohne Wirkung auf Kasse und Zufall', () => {
    const s = quietState();
    const { cash, rng } = s;
    for (const id of SECRET_ORDERS) {
      expect(ORDER_BY_ID[id].secret).toBe(true);
      expect(awardSecretOrder(s, id)).toBe(true);
      expect(awardSecretOrder(s, id)).toBe(false);
      expect(s.orders[id]).toBe(s.year);
    }
    expect(checkOrders(s)).not.toContain('erledigt');
    expect(s.cash).toBe(cash);
    expect(s.rng).toBe(rng);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.orders.erledigt).toBe(s.year);
    expect(loaded.orders.fussnoten).toBe(s.year);
  });

  it('erkennt die Spielfigur Kafka', () => {
    const s = quietState();
    s.names.player = { form: 'herr', first: 'Josef', last: 'K.', title: '' };
    expect(isKafka(s)).toBe(false);
    s.names.player.last = 'Kafka';
    expect(isKafka(s)).toBe(true);
    s.names.player.last = 'Stempelmann-Kafka';
    expect(isKafka(s)).toBe(true);
  });
});

describe('Easter Eggs: Tastenfolgen', () => {
  it('erkennt Konami-Code und Aktenzeichen in der Tastenspur', () => {
    const t = new KeyTrail();
    for (const k of ['x', ...KONAMI.slice(0, -1), 'A']) t.push(k);
    expect(t.endsWith(KONAMI)).toBe(true);
    t.clear();
    for (const k of '6202/10 625-p') t.push(k);
    expect(t.chars().endsWith('620210625P')).toBe(true);
    t.push('Shift');
    expect(t.chars().endsWith('620210625P')).toBe(true);
  });
});

describe('Easter Eggs: Datums-Gags', () => {
  it('markiert am 1. April eine Meldung als ausnahmsweise erfunden', () => {
    const april = new Date(2027, 3, 1);
    expect(isAprilFools(april)).toBe(true);
    expect(markAprilFools(['A', 'B'], april)[0]).toContain('ausnahmsweise erfunden');
    expect(markAprilFools(['A', 'B'], new Date(2027, 3, 2))).toEqual(['A', 'B']);
  });

  it('kennt Schalttag, Freitag den 13. und Dienstjubiläen', () => {
    expect(dateGags(new Date(2028, 1, 29), 3).join()).toContain('Schalttag');
    // 13.08.2027 ist ein Freitag
    expect(dateGags(new Date(2027, 7, 13), 3).join()).toContain('Fax');
    expect(dateGags(new Date(2027, 7, 12), 3)).toEqual([]);
    for (const years of SERVICE_JUBILEES) {
      expect(dateGags(new Date(2027, 7, 12), years).join()).toContain(`${years} Jahre`);
    }
  });
});

describe('Easter Eggs: Dienstanweisung', () => {
  it('hat den Anhang „Unerledigte Vorgänge“ mit Fußnoten-Kaskade am Ende', () => {
    const chapter = HELP_BY_ID.unerledigt;
    expect(HELP_CHAPTERS.at(-1)).toBe(chapter);
    const notes = chapter.sections.flatMap((s) => s.footnotes ?? []);
    expect(notes.length).toBeGreaterThanOrEqual(5);
    expect(notes.at(-1)).toBe('Sie lesen das wirklich?');
  });
});

describe('Easter Eggs: Komet in der Szene', () => {
  it('Namensschilder: Erkennungsspruch zuerst und jedes zweite Mal', () => {
    const waldo = KOMET_TEAM.find((m) => m.id === 'anti-kanow')!;
    expect(kometSaying(waldo, 0)).toBe('Ich bin sicher nicht vom KGB.');
    expect(kometSaying(waldo, 2)).toBe('Ich bin sicher nicht vom KGB.');
    expect(kometSaying(waldo, 1)).not.toBe('Ich bin sicher nicht vom KGB.');
    const tag = kometTag('komet:anti-kanow');
    expect(tag?.name).toBe('Waldo Anti-Kanow');
    expect(tag?.role).toContain('Komet');
    expect(nameTagText(tag!)).not.toContain('?');
    expect(kometTag('berater:MCK:0')).toBeNull();
  });

  it('alle Sprüche passen in eine Blase und in die Pixelschrift', () => {
    for (const m of KOMET_TEAM) {
      for (const line of [m.signature, ...m.sayings]) {
        expect(fitsBubble(line), line).toBe(true);
        expect(toPixelSafe(line), line).toBe(line);
      }
      expect(toPixelSafe(`${m.first} ${m.last} ${m.role}`)).toBe(`${m.first} ${m.last} ${m.role}`);
    }
  });
});
