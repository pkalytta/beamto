import { describe, expect, it } from 'vitest';
import {
  layoutPixelText,
  PIXEL_FONT_ASCENT,
  PIXEL_FONT_CHARS,
  PIXEL_FONT_LINE,
  pixelLineWidth,
} from '../src/scene/pixelFont';

describe('Pixelschrift der Szene', () => {
  it('kennt alle Zeichen der Schilder', () => {
    const used =
      'BAMA Bundesamt für Mittelabfluss Wiederbesetzungssperre Z 4 HR 1 SG Z 4.4 KELLER · 3 Altsysteme 100 %';
    for (const ch of new Set(used)) expect(PIXEL_FONT_CHARS).toContain(ch);
  });

  it('hat einheitliche Zeilenlängen je Zeichen und höchstens Unterlänge', () => {
    for (const ch of PIXEL_FONT_CHARS) {
      const { pixels } = layoutPixelText(ch);
      for (const [, y] of pixels) expect(y).toBeLessThan(PIXEL_FONT_LINE);
    }
  });

  it('setzt Breite und Höhe mit Zeichenabstand', () => {
    expect(pixelLineWidth('')).toBe(0);
    expect(pixelLineWidth('A')).toBe(5);
    expect(pixelLineWidth('AA')).toBe(11);
    expect(layoutPixelText('AB').height).toBe(PIXEL_FONT_ASCENT);
    expect(layoutPixelText('gB').height).toBe(PIXEL_FONT_LINE);
  });

  it('zentriert mehrzeilige Schilder', () => {
    const l = layoutPixelText('I\nIII');
    expect(l.width).toBe(pixelLineWidth('III'));
    const firstLine = l.pixels.filter(([, y]) => y < PIXEL_FONT_LINE);
    const minX = Math.min(...firstLine.map(([x]) => x));
    expect(minX).toBe(Math.floor((l.width - 3) / 2));
  });

  it('ersetzt Unbekanntes durch ein Fragezeichen', () => {
    expect(layoutPixelText('§').pixels).toEqual(layoutPixelText('?').pixels);
  });
});
