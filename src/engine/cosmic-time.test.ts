import {
  COSMIC_NOW_SECONDS,
  ERA_COSMIC_START_SECONDS,
  ERA_IDS,
  FIRST_LIFE_SECONDS,
} from './content';
import { cosmicTimeSeconds } from './cosmic-time';
import { makeState } from './testing';
import { createInitialState } from './state';

describe('cosmicTimeSeconds', () => {
  it('is 0 before the Big Bang', () => {
    expect(cosmicTimeSeconds(createInitialState())).toBe(0);
  });

  it('starts an era at its real start and grows with purchases', () => {
    const none = cosmicTimeSeconds(makeState({ era: 'nucleosynthesis' }));
    expect(none).toBeCloseTo(ERA_COSMIC_START_SECONDS.nucleosynthesis);
    const some = cosmicTimeSeconds(
      makeState({ era: 'nucleosynthesis', generators: { protonCapture: 5 } }),
    );
    expect(some).toBeGreaterThan(none);
  });

  it('never reaches the start of the next era', () => {
    for (let i = 0; i < ERA_IDS.length - 1; i += 1) {
      const era = ERA_IDS[i];
      const next = ERA_IDS[i + 1];
      const huge = cosmicTimeSeconds(
        makeState({ era, generators: { fluctuation: 1e12, protonCapture: 1e12, gasCloud: 1e12 } }),
      );
      expect(huge).toBeLessThan(ERA_COSMIC_START_SECONDS[next]);
    }
  });

  it('jumps to the exact start of the next era on buying it', () => {
    const before = cosmicTimeSeconds(
      makeState({ era: 'quantum', generators: { fluctuation: 50 } }),
    );
    const after = cosmicTimeSeconds(makeState({ era: 'nucleosynthesis' }));
    expect(after).toBeGreaterThan(before);
    expect(after).toBeCloseTo(ERA_COSMIC_START_SECONDS.nucleosynthesis);
  });

  it('stays below today in the last era', () => {
    const t = cosmicTimeSeconds(makeState({ era: 'planet', generators: { gasCloud: 1e9 } }));
    expect(t).toBeLessThan(COSMIC_NOW_SECONDS);
  });

  it('waits for the first life in the living Earth, whatever is bought', () => {
    const t = cosmicTimeSeconds(
      makeState({ era: 'livingEarth', generators: { rainfall: 1e9, hydrothermalVent: 1e9 } }),
    );
    expect(t).toBeGreaterThan(ERA_COSMIC_START_SECONDS.livingEarth);
    expect(t).toBeLessThan(FIRST_LIFE_SECONDS);
  });

  it('is exactly today once the first cell is bought', () => {
    expect(cosmicTimeSeconds(makeState({ era: 'livingEarth', projects: ['firstCell'] }))).toBe(
      COSMIC_NOW_SECONDS,
    );
  });
});
