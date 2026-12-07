import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS } from '../src/content/balance';
import { TUTORIAL_STEP_COUNT } from '../src/content/tutorial';
import { checkMeta } from '../src/core/achievements';
import {
  advanceTicks,
  approveChannel,
  buyChannel,
  clickBurn,
  startNextYear,
} from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import {
  acknowledgeQuota,
  advanceTutorial,
  closeTutorial,
  currentTutorialStep,
  isTutorialComplete,
  reopenTutorial,
  resetTutorial,
  skipTutorial,
} from '../src/core/tutorial';
import { GameController } from '../src/game';
import { quietState } from './helpers';

describe('Einarbeitungs-Mappe', () => {
  it('liegt bei einem neuen Spiel offen auf dem Schreibtisch', () => {
    const s = createInitialState();
    expect(s.tutorial).toEqual({ step: 0, open: true, skipped: false, quotaSeen: false });
    expect(currentTutorialStep(s)?.id).toBe('burn');
  });

  it('zeichnet die sechs Schritte der Reihe nach ab', () => {
    const s = quietState();
    const step = () => currentTutorialStep(s)?.id ?? null;

    expect(advanceTutorial(s)).toBe(false);
    clickBurn(s);
    advanceTutorial(s);
    expect(step()).toBe('buy');

    s.files = 5;
    expect(buyChannel(s, 'papierkorb')).toBe('ok');
    advanceTutorial(s);
    expect(step()).toBe('quota');

    // Die Quote muss ausdrücklich abgezeichnet werden
    advanceTicks(s, 2);
    expect(step()).toBe('quota');
    acknowledgeQuota(s);
    expect(step()).toBe('approve');

    s.files = 100;
    expect(approveChannel(s, 'gutachten')).toBe('ok');
    advanceTutorial(s);
    expect(step()).toBe('december');

    s.elapsedInYear = 11 * 60 - 0.5;
    advanceTicks(s, 1);
    expect(step()).toBe('yearEnd');

    advanceTicks(s, YEAR_SECONDS);
    expect(s.yearEnd).not.toBeNull();
    // Erst das Abzeichnen des Abschlussberichts erledigt den letzten Schritt
    expect(step()).toBe('yearEnd');
    startNextYear(s);
    advanceTutorial(s);
    expect(step()).toBeNull();
    expect(isTutorialComplete(s)).toBe(true);
    expect(s.tutorial.step).toBe(TUTORIAL_STEP_COUNT);
  });

  it('reicht Stempel nach, wenn vorgegriffen wurde, blockiert aber nichts', () => {
    const s = quietState();
    s.files = 100;
    expect(approveChannel(s, 'gutachten')).toBe('ok');
    advanceTutorial(s);
    expect(s.tutorial.step).toBe(0);

    clickBurn(s);
    s.files = 5;
    buyChannel(s, 'papierkorb');
    acknowledgeQuota(s);
    expect(currentTutorialStep(s)?.id).toBe('december');
  });

  it('läuft in der Simulation von selbst mit (einmal je Sekunde)', () => {
    const s = quietState();
    clickBurn(s);
    advanceTicks(s, 1.5);
    expect(s.tutorial.step).toBe(1);
  });

  it('lässt sich überspringen und bringt dafür die Ehrennadel', () => {
    const s = createInitialState();
    expect(skipTutorial(s)).toBe(true);
    expect(s.tutorial.open).toBe(false);
    expect(checkMeta(s)).toContain('kenntnisnahme');

    // Wieder aufrufen behält den Fortschritt
    clickBurn(s);
    reopenTutorial(s);
    advanceTutorial(s);
    expect(s.tutorial.open).toBe(true);
    expect(s.tutorial.step).toBe(1);
  });

  it('kann eine fertige Mappe nicht überspringen, wohl aber neu beginnen', () => {
    const s = quietState();
    s.tutorial.step = TUTORIAL_STEP_COUNT;
    expect(skipTutorial(s)).toBe(false);
    expect(checkMeta(s)).not.toContain('kenntnisnahme');

    closeTutorial(s);
    expect(s.tutorial.open).toBe(false);
    reopenTutorial(s);
    expect(s.tutorial.open).toBe(true);
    expect(s.tutorial.step).toBe(0);

    clickBurn(s);
    s.tutorial.quotaSeen = true;
    resetTutorial(s);
    expect(s.tutorial.quotaSeen).toBe(false);
    expect(s.tutorial.step).toBe(1);
  });

  it('wird über den GameController sofort nach Aktionen abgezeichnet', () => {
    const game = new GameController({ storage: null, seed: () => 3 });
    game.clickBurn();
    expect(game.state.tutorial.step).toBe(1);
    game.skipTutorial();
    expect(game.state.tutorial.open).toBe(false);
    game.reopenTutorial();
    expect(game.state.tutorial.open).toBe(true);
    game.resetTutorial();
    expect(game.state.tutorial.step).toBe(1);
  });
});
