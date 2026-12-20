import { PHENOMENON } from '../content';
import {
  LADDER_ERAS,
  decisionsPerWindow,
  ladderOf,
  minTapShare,
  simulateArc,
  type ArcReport,
} from './arc';

// Aparte de `balance.test.ts` para que corran en paralelo: cada uno simula horas de juego.
describe('first universe arc (frente 1)', () => {
  let arc: ArcReport;

  beforeAll(() => {
    arc = simulateArc(3 * 3600);
  }, 360_000);

  it('rejects a dt above visibleSeconds: the phenomena would switch off', () => {
    expect(() => simulateArc(60, PHENOMENON.visibleSeconds + 1)).toThrow();
  });

  it('buys the first upgrade within 60 s', () => {
    expect(Math.min(...(Object.values(arc.upgradeAt) as number[]))).toBeLessThanOrEqual(60);
  });

  it('buys at least one upgrade or era in each 3-min window of the first 15 min', () => {
    const windows = decisionsPerWindow(arc, 180, 900);
    expect(windows.map((n) => n > 0)).toEqual([true, true, true, true, true]);
  });

  it.each(LADDER_ERAS)('the tap share drops below 20 %% in the %s era', (era) => {
    // Con calor al máximo (tarea 4 del frente 3) el mínimo medido es ~19 % en nucleosíntesis y
    // estelar; la tarea 9 recalibra los números y esta cota.
    const min = minTapShare(arc, era);
    expect(min).not.toBeNull();
    expect(min!).toBeLessThan(0.2);
  });

  it.each(LADDER_ERAS)('completes the %s ladder in the first universe', (era) => {
    const missing = ladderOf(era).filter((id) => arc.upgradeAt[id] === undefined);
    expect(missing).toEqual([]);
  });
});
