import { phaseStart, totalMs } from '../../sequence/timeline';
import { OCEAN_DISSOLVE_SECONDS, OCEAN_SWAP_AT, oceanEntry, oceanPhaseAt } from './ocean';

const TOTAL = totalMs('ocean', false);

describe('ocean', () => {
  it('cools the lava, raises the steam and then the seas', () => {
    expect(oceanPhaseAt(0)).toBe('cool');
    expect(oceanPhaseAt(phaseStart('ocean', 'steam'))).toBe('steam');
    expect(oceanPhaseAt(phaseStart('ocean', 'seas'))).toBe('seas');
    expect(oceanPhaseAt(TOTAL + 100)).toBe('seas');
  });

  it('the Earth starts as the lava globe and ends as its seas, without going back', () => {
    expect(oceanEntry(0)).toBe(0);
    expect(oceanEntry(TOTAL)).toBe(1);
    let last = 0;
    for (let ms = 0; ms <= TOTAL; ms += 50) {
      const e = oceanEntry(ms);
      expect(e).toBeGreaterThanOrEqual(last);
      last = e;
    }
  });

  it('swaps the scenes right away, while both still show the same lava globe', () => {
    expect(OCEAN_SWAP_AT).toBeLessThan(200);
    expect(oceanEntry(OCEAN_SWAP_AT + OCEAN_DISSOLVE_SECONDS * 1000)).toBeLessThan(0.05);
  });
});
