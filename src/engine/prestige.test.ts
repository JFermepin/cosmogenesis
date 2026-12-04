import { D } from './decimal';
import { PERMANENT_UPGRADES, SINGULARITY_GAIN } from './content';
import { bigCrunch, canBigCrunch, singularityGain } from './prestige';
import { constantLevels, createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { isStateValid } from './validate';

/** floor(k · n^p) con el mismo redondeo a 15 cifras que snapDecimal. */
function expectedGain(stars: number, multiplier = 1): number {
  const k = D(SINGULARITY_GAIN.k).toNumber();
  const p = D(SINGULARITY_GAIN.p).toNumber();
  return Math.floor(Number((k * stars ** p * multiplier).toPrecision(15)));
}

/** Un universo avanzado: era estelar, recursos, mejoras, hitos y estrellas producidas. */
function advanced(stars = 10_000) {
  return makeState({
    resources: { ...eraResources('stellar'), energy: 500 },
    generators: { fluctuation: 20, quarkField: 3 },
    upgrades: ['strongerFluctuations'],
    starsProduced: stars,
  });
}

describe('singularityGain', () => {
  it('is 0 without stars', () => {
    expect(singularityGain(createInitialState()).eq(0)).toBe(true);
  });

  it.each([1, 2, 100, 12_345, 1e12])('is floor(k * stars^p) for %p stars', (stars) => {
    expect(singularityGain(makeState({ starsProduced: stars })).toNumber()).toBe(
      expectedGain(stars),
    );
  });

  it('is multiplied by singularity resonance', () => {
    const effect = PERMANENT_UPGRADES.singularityResonance.effect;
    if (effect.type !== 'singularityMultiplier') throw new Error('unexpected effect');
    const s = makeState({
      starsProduced: 1e6,
      prestige: { permanentUpgrades: ['singularityResonance'] },
    });
    expect(singularityGain(s).toNumber()).toBe(expectedGain(1e6, D(effect.factor).toNumber()));
  });
});

describe('canBigCrunch', () => {
  it('is false before the first star', () => {
    expect(canBigCrunch(createInitialState())).toBe(false);
    expect(canBigCrunch(makeState({ starsProduced: 0.5 }))).toBe(false);
  });

  it('is true once the gain reaches 1', () => {
    expect(canBigCrunch(makeState({ starsProduced: 1e6 }))).toBe(true);
  });
});

describe('bigCrunch', () => {
  it('returns the same state when it is not available', () => {
    const s = createInitialState();
    expect(bigCrunch(s)).toBe(s);
  });

  it('resets the universe', () => {
    const next = bigCrunch(advanced());
    const fresh = createInitialState();
    expect(next.resources).toEqual(fresh.resources);
    expect(next.generators).toEqual(fresh.generators);
    expect(next.upgrades).toEqual([]);
    expect(next.projects).toEqual([]);
    expect(next.unlocked).toEqual(fresh.unlocked);
    expect(next.stats.playTimeSeconds).toBe(0);
    expect(next.stats.starsProduced.eq(0)).toBe(true);
  });

  it('keeps the milestones (the journal survives)', () => {
    const before = advanced();
    expect(before.milestones.length).toBeGreaterThan(0);
    expect(bigCrunch(before).milestones).toEqual(before.milestones);
  });

  it('adds the gain to the singularities and counts the crunch', () => {
    const before = makeState({
      starsProduced: 10_000,
      prestige: { singularities: D(4), totalSingularities: D(9), crunches: 2 },
    });
    const gain = singularityGain(before);
    const next = bigCrunch(before);
    expect(next.prestige.singularities.eq(gain.add(4))).toBe(true);
    expect(next.prestige.totalSingularities.eq(gain.add(9))).toBe(true);
    expect(next.prestige.crunches).toBe(3);
  });

  it('turns the pending constants into the active ones', () => {
    const before = makeState({
      starsProduced: 10_000,
      prestige: {
        unlockedConstants: ['gravity'],
        constants: { active: constantLevels(), pending: constantLevels({ gravity: 2 }) },
      },
    });
    const next = bigCrunch(before);
    expect(next.prestige.constants.active).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.constants.pending).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.unlockedConstants).toEqual(['gravity']);
  });

  it('keeps the permanent upgrades and applies the starting generators', () => {
    const effect = PERMANENT_UPGRADES.cosmicInheritance.effect;
    if (effect.type !== 'startingGenerators') throw new Error('unexpected effect');
    const before = makeState({
      starsProduced: 10_000,
      prestige: { permanentUpgrades: ['cosmicInheritance'] },
    });
    const next = bigCrunch(before);
    expect(next.prestige.permanentUpgrades).toEqual(['cosmicInheritance']);
    expect(next.generators[effect.generator].eq(effect.count)).toBe(true);
  });

  it('leaves a valid state and does not mutate the input', () => {
    const before = advanced();
    const snapshot = JSON.stringify(before);
    expect(isStateValid(bigCrunch(before))).toBe(true);
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
