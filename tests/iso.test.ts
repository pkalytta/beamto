import { describe, expect, it } from 'vitest';
import { integerZoom, isoDepth, isoToScreen, screenToIso } from '../src/scene/iso';

describe('Iso-Projektion', () => {
  it('projiziert Kacheln auf 32×16-Rauten', () => {
    expect(isoToScreen(0, 0)).toEqual({ x: 0, y: 0 });
    expect(isoToScreen(1, 0)).toEqual({ x: 16, y: 8 });
    expect(isoToScreen(0, 1)).toEqual({ x: -16, y: 8 });
    expect(isoToScreen(1, 1, 4)).toEqual({ x: 0, y: 12 });
  });

  it('rechnet Bildschirm- in Kachelkoordinaten zurück', () => {
    const p = isoToScreen(3, 5);
    const back = screenToIso(p.x, p.y);
    expect(back.x).toBeCloseTo(3);
    expect(back.y).toBeCloseTo(5);
  });

  it('sortiert weiter vorne liegende Kacheln nach hinten im Zeichenstapel', () => {
    expect(isoDepth(2, 2)).toBeGreaterThan(isoDepth(1, 2));
    expect(isoDepth(1, 1, 1)).toBeGreaterThan(isoDepth(1, 1, 0));
  });

  it('wählt den größten ganzzahligen Zoom', () => {
    expect(integerZoom(800, 600, 256, 160)).toBe(3);
    expect(integerZoom(100, 100, 256, 160)).toBe(1);
  });
});
