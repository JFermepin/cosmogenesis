import { totalMs } from '../../sequence/timeline';
import {
  FINALE_CLOCK_FROM_MS,
  FINALE_CLOCK_TO_MS,
  finaleCover,
  finaleYears,
  lifeShown,
} from './finale';

const TOTAL = totalMs('finale', false);

describe('finale', () => {
  it('fades in and out in half a second and covers everything in between', () => {
    expect(finaleCover(0, -1)).toBe(0);
    expect(finaleCover(250, -1)).toBeCloseTo(0.5);
    expect(finaleCover(500, -1)).toBe(1);
    expect(finaleCover(TOTAL - 500, -1)).toBe(1);
    expect(finaleCover(TOTAL - 250, -1)).toBeCloseTo(0.5);
    expect(finaleCover(TOTAL, -1)).toBe(0);
  });

  it('a cut fades from whatever was covered', () => {
    expect(finaleCover(12000, 0)).toBe(1);
    expect(finaleCover(12000, 250)).toBeCloseTo(0.5);
    expect(finaleCover(12000, 500)).toBe(0);
    expect(finaleCover(250, 250)).toBeCloseTo(0.25);
  });

  it('runs the clock from the first life to today without going back', () => {
    expect(finaleYears(0)).toBe(9.8e9);
    expect(finaleYears(FINALE_CLOCK_FROM_MS)).toBe(9.8e9);
    expect(finaleYears(FINALE_CLOCK_TO_MS)).toBe(13.8e9);
    expect(finaleYears(TOTAL)).toBe(13.8e9);
    let last = 0;
    for (let ms = 0; ms <= TOTAL; ms += 50) {
      const y = finaleYears(ms);
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  });

  it('the green Earth waits under the ending, appears while it is covered and leaves at once', () => {
    expect(lifeShown(0, 1, 0.1, 300)).toBe(0); // todavía se ve la Tierra de antes
    expect(lifeShown(0, 1, 0.1, 1000)).toBe(1); // tapada: ya puede cambiar
    expect(lifeShown(0, 1, 0.1, -1)).toBeCloseTo(0.2); // sin final (movimiento reducido): medio segundo
    expect(lifeShown(0.95, 1, 0.1, -1)).toBe(1);
    expect(lifeShown(1, 0, 0.016, -1)).toBe(0); // universo nuevo
  });
});
