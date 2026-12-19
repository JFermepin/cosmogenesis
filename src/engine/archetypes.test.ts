import {
  activeArchetype,
  archetypeFor,
  archetypeGeneratorFactor,
  pendingArchetype,
} from './archetypes';
import { CONSTANT_IDS, type ConstantId } from './content';
import { offlineEfficiency, productionPerSecond, projectCost, tapValue } from './formulas';
import { bigCrunch, unlockConstant } from './prestige';
import { updateProgress } from './progress';
import { constantLevels } from './state';
import { makeState } from './testing';
import { D } from './decimal';

const ALL: ConstantId[] = [...CONSTANT_IDS];
const lv = (g = 0, a = 0, l = 0) => constantLevels({ gravity: g, fineStructure: a, darkEnergy: l });

describe('archetypeFor', () => {
  it('fine-tuned: all three unlocked and within ±1', () => {
    expect(archetypeFor(lv(1, -1, 0), ALL)).toBe('fineTuned');
    expect(archetypeFor(lv(0, 0, 0), ['gravity', 'fineStructure'])).toBeNull();
    expect(archetypeFor(lv(2, 0, 0), ALL)).toBeNull();
  });

  it('extreme: every unlocked constant at ±3 (needs at least one)', () => {
    expect(archetypeFor(lv(3), ['gravity'])).toBe('extreme');
    expect(archetypeFor(lv(-3), ['gravity'])).toBe('extreme');
    expect(archetypeFor(lv(3, 2), ['gravity', 'fineStructure'])).toBe('fiery');
    expect(archetypeFor(lv(), [])).toBeNull();
  });

  it('extreme wins over the great collapse and the fiery universe (priority)', () => {
    expect(archetypeFor(lv(3, 3, -3), ALL)).toBe('extreme');
    expect(archetypeFor(lv(3, 0, -2), ALL)).toBe('greatCollapse');
  });

  it('the other archetypes', () => {
    expect(archetypeFor(lv(2, 2, 0), ALL)).toBe('fiery');
    expect(archetypeFor(lv(-1, 0, 2), ALL)).toBe('bigFreeze');
    expect(archetypeFor(lv(0, 2, 1), ALL)).toBe('luminous');
  });

  it('a condition on a locked constant is never met', () => {
    expect(archetypeFor(lv(2, 2, 0), ['gravity'])).toBeNull();
  });
});

describe('active and pending archetype', () => {
  it('active reads the active levels; pending reads the pending ones', () => {
    const s = makeState({
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(2, 2, 0), pending: lv(0, 2, 1) },
      },
    });
    expect(activeArchetype(s)).toBe('fiery');
    expect(pendingArchetype(s)).toBe('luminous');
  });
});

describe('discovery', () => {
  it('records the active archetype as discovered, once', () => {
    const s = makeState({
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(2, 2, 0), pending: lv(2, 2, 0) },
      },
    });
    expect(s.prestige.discoveredArchetypes).toEqual(['fiery']);
  });

  it('a Big Crunch into a new archetype discovers it and keeps the old ones', () => {
    const s = makeState({
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(2, 2, 0), pending: lv(0, 2, 1) },
        discoveredArchetypes: ['fiery'],
      },
    });
    const next = bigCrunch(s);
    expect(next.prestige.discoveredArchetypes).toEqual(['fiery', 'luminous']);
  });
});

describe('archetype effects', () => {
  const withActive = (active: ReturnType<typeof lv>, extra = {}) =>
    makeState({
      ...extra,
      prestige: { unlockedConstants: ALL, constants: { active, pending: active } },
    });

  it('fine-tuned halves the cost of the first cell, the end of the game', () => {
    const base = withActive(lv(2, 0, 0));
    const tuned = withActive(lv(0, 0, 0));
    expect(projectCost(tuned, 'firstCell').eq(projectCost(base, 'firstCell').div(2))).toBe(true);
    expect(projectCost(tuned, 'rockyPlanet').eq(projectCost(base, 'rockyPlanet'))).toBe(true);
  });

  it('fiery doubles supernovas only', () => {
    const fiery = withActive(lv(2, 2, 0));
    expect(archetypeGeneratorFactor(fiery, 'supernova').eq(2)).toBe(true);
    expect(archetypeGeneratorFactor(fiery, 'gasCloud').eq(1)).toBe(true);
  });

  it('extreme multiplies every generator', () => {
    const extreme = withActive(lv(3, -3, 3));
    expect(archetypeGeneratorFactor(extreme, 'fluctuation').eq(1.5)).toBe(true);
    const s = withActive(lv(3, -3, 3), { generators: { fluctuation: 1 } });
    const plain = withActive(lv(0, 0, 2), { generators: { fluctuation: 1 } });
    expect(
      productionPerSecond(s, 'fluctuation').eq(productionPerSecond(plain, 'fluctuation').mul(1.5)),
    ).toBe(true);
  });

  it('luminous triples the tap', () => {
    const plain = withActive(lv(0, 2, 0));
    const luminous = withActive(lv(0, 2, 1));
    expect(tapValue(luminous).eq(tapValue(plain).mul(3))).toBe(true);
  });

  it('offline efficiency never goes above 1', () => {
    const frozen = withActive(lv(-3, 0, 3));
    expect(offlineEfficiency(frozen).lte(1)).toBe(true);
    expect(offlineEfficiency(frozen).eq(1)).toBe(true);
  });
});

describe('the archetype is fixed for the universe', () => {
  it('unlocking a constant mid-universe does not lose extreme', () => {
    const s = makeState({
      prestige: {
        singularities: D(1e9),
        unlockedConstants: ['gravity'],
        constants: { active: lv(3), pending: lv(3) },
      },
    });
    expect(activeArchetype(s)).toBe('extreme');
    const next = unlockConstant(s, 'fineStructure');
    expect(next.prestige.unlockedConstants).toContain('fineStructure');
    expect(activeArchetype(next)).toBe('extreme');
  });

  it('unlocking a constant mid-universe does not win fine-tuned nor discover it', () => {
    const s = makeState({
      prestige: {
        singularities: D(1e9),
        unlockedConstants: ['gravity', 'fineStructure'],
        constants: { active: lv(0, 1), pending: lv(0, 1) },
      },
    });
    expect(activeArchetype(s)).toBeNull();
    const next = updateProgress(unlockConstant(s, 'darkEnergy'));
    expect(next.prestige.unlockedConstants).toContain('darkEnergy');
    expect(activeArchetype(next)).toBeNull();
    expect(next.prestige.discoveredArchetypes).toEqual([]);
  });

  it('the Big Crunch fixes the archetype with the constants unlocked at that moment', () => {
    const s = makeState({
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(), pending: lv(0, 1) },
      },
    });
    const next = bigCrunch(s);
    expect(activeArchetype(next)).toBe('fineTuned');
    expect(next.prestige.discoveredArchetypes).toEqual(['fineTuned']);
  });
});
