import { D } from './decimal';
import {
  CONSTANTS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERAS,
  ERA_IDS,
  UNIVERSE_HISTORY_LIMIT,
  PERMANENT_UPGRADES,
  SINGULARITY_GAIN,
  TIERED_UPGRADES,
  type EraId,
} from './content';
import { buyEra, canBuyEra, igniteBigBang } from './actions';
import { generatorMultiplier } from './formulas';
import { progressEvents } from './progress';
import {
  bigCrunch,
  buyPermanentUpgrade,
  buyTier,
  canBigCrunch,
  canBuyPermanentUpgrade,
  canBuyTier,
  canUnlockConstant,
  constantUnlockStatus,
  setPendingConstant,
  singularityGain,
  singularityGainExact,
  unlockConstant,
} from './prestige';
import {
  constantLevels,
  createInitialState,
  type PrestigeState,
  type UniverseRecord,
} from './state';
import { eraResources, gateUpgrades, makeState } from './testing';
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
    era: 'stellar',
    resources: { ...eraResources('stellar'), energy: 500 },
    generators: { fluctuation: 20, quarkField: 3, dwarfGalaxy: 1 },
    upgrades: ['strongerFluctuations'],
    starsProduced: stars,
  });
}

describe('singularityGain', () => {
  it('is 0 without stars', () => {
    expect(singularityGain(makeState()).eq(0)).toBe(true);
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
    expect(canBigCrunch(makeState())).toBe(false);
    expect(canBigCrunch(makeState({ starsProduced: 0.5 }))).toBe(false);
  });

  it('requires a first star even if the multiplied gain already reaches 1', () => {
    const s = makeState({
      starsProduced: 0.5,
      prestige: { permanentUpgrades: ['singularityResonance'] },
    });
    expect(singularityGain(s).gte(1)).toBe(true);
    expect(canBigCrunch(s)).toBe(false);
  });

  it.each([NaN, Infinity])('is false when the stars produced are %p', (stars) => {
    expect(canBigCrunch(makeState({ starsProduced: stars }))).toBe(false);
  });

  it('is false with stars but no dwarf galaxy yet', () => {
    expect(canBigCrunch(makeState({ starsProduced: 1e6 }))).toBe(false);
  });

  it('is true once the gain reaches 1 and there is a dwarf galaxy', () => {
    expect(canBigCrunch(makeState({ starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }))).toBe(
      true,
    );
  });
});

describe('bigCrunch', () => {
  it('returns the same state when it is not available', () => {
    const s = makeState();
    expect(bigCrunch(s)).toBe(s);
  });

  it.each([NaN, Infinity])('returns the same state when the stars produced are %p', (stars) => {
    const s = makeState({ starsProduced: stars });
    expect(bigCrunch(s)).toBe(s);
  });

  it('keeps the lifetime play time', () => {
    const s = makeState({
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: { lifetimeSeconds: 1234 },
    });
    expect(bigCrunch(s).prestige.lifetimeSeconds).toBe(1234);
  });

  it('resets the universe', () => {
    const next = bigCrunch(advanced());
    const fresh = createInitialState();
    expect(next.bigBangDone).toBe(false);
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
    expect(bigCrunch(before).milestones).toEqual([...before.milestones, 'cyclicUniverse']);
  });

  it('adds the gain to the singularities and counts the crunch', () => {
    const before = makeState({
      starsProduced: 10_000,
      generators: { dwarfGalaxy: 1 },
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
      generators: { dwarfGalaxy: 1 },
      prestige: {
        unlockedConstants: ['gravity'],
        constants: { active: constantLevels(), pending: constantLevels({ gravity: 2 }) },
      },
    });
    const next = bigCrunch(before);
    expect(next.prestige.constants.active).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.constants.pending).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.unlockedConstants).toEqual(['gravity']);
    expect(next.prestige.constants.active).not.toBe(next.prestige.constants.pending);
  });

  it('keeps the permanent upgrades and applies the starting generators', () => {
    const effect = PERMANENT_UPGRADES.cosmicInheritance.effect;
    if (effect.type !== 'startingGenerators') throw new Error('unexpected effect');
    const before = makeState({
      starsProduced: 10_000,
      generators: { dwarfGalaxy: 1 },
      prestige: { permanentUpgrades: ['cosmicInheritance'] },
    });
    const next = bigCrunch(before);
    expect(next.prestige.permanentUpgrades).toEqual(['cosmicInheritance']);
    expect(next.generators[effect.generator].eq(effect.count)).toBe(true);
    expect(isStateValid(next)).toBe(true);
  });

  it('only emits the first crunch entry across a crunch, and re-emits an era unlocked again', () => {
    const before = advanced();
    const next = bigCrunch(before);
    expect(progressEvents(before, next)).toEqual({ eras: [], milestones: ['cyclicUniverse'] });

    const era = ERA_IDS[1];
    const lit = igniteBigBang(next);
    const regrown = buyEra(
      {
        ...lit,
        upgrades: gateUpgrades('quantum'),
        resources: { ...lit.resources, ...makeState({ resources: eraResources(era) }).resources },
      },
      era,
    );
    expect(progressEvents(lit, regrown)).toEqual({ eras: [era], milestones: [] });

    // El segundo crunch no vuelve a emitir `cyclicUniverse`.
    const again = { ...advanced(), milestones: next.milestones, prestige: next.prestige };
    const after = bigCrunch(again);
    expect(after.prestige.crunches).toBe(2);
    expect(progressEvents(again, after)).toEqual({ eras: [], milestones: [] });
  });

  it('leaves a valid state and does not mutate the input', () => {
    const before = advanced();
    const snapshot = JSON.stringify(before);
    expect(isStateValid(bigCrunch(before))).toBe(true);
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

const rich = (singularities: number, extra: Partial<PrestigeState> = {}) =>
  makeState({ prestige: { singularities: D(singularities), ...extra } });

describe('constantUnlockStatus', () => {
  const gravityCost = D(CONSTANTS.gravity.unlockCost).toNumber();

  it('is available when the order and the balance allow it', () => {
    expect(constantUnlockStatus(rich(gravityCost), 'gravity')).toBe('available');
  });

  it('is unaffordable when only the balance is missing', () => {
    expect(constantUnlockStatus(rich(gravityCost / 2), 'gravity')).toBe('unaffordable');
  });

  it('needs the previous constant before checking the balance', () => {
    expect(constantUnlockStatus(rich(0), 'fineStructure')).toBe('needsPrevious');
    expect(constantUnlockStatus(rich(1e6), 'darkEnergy')).toBe('needsPrevious');
  });

  it('is unlocked once bought, whatever the balance', () => {
    const once = unlockConstant(rich(gravityCost), 'gravity');
    expect(constantUnlockStatus(once, 'gravity')).toBe('unlocked');
  });

  it('agrees with canUnlockConstant', () => {
    for (const s of [rich(0), rich(1e6), unlockConstant(rich(1e6), 'gravity')]) {
      for (const id of CONSTANT_IDS) {
        expect(constantUnlockStatus(s, id) === 'available').toBe(canUnlockConstant(s, id));
      }
    }
  });
});

describe('unlockConstant', () => {
  it('spends the unlock cost and records the constant', () => {
    const cost = D(CONSTANTS.gravity.unlockCost);
    const s = rich(cost.toNumber());
    expect(canUnlockConstant(s, 'gravity')).toBe(true);
    const next = unlockConstant(s, 'gravity');
    expect(next.prestige.unlockedConstants).toEqual(['gravity']);
    expect(next.prestige.singularities.eq(0)).toBe(true);
  });

  it('requires the previous constant', () => {
    const s = rich(1e6);
    expect(canUnlockConstant(s, 'fineStructure')).toBe(false);
    expect(unlockConstant(s, 'fineStructure')).toBe(s);
    const withGravity = unlockConstant(s, 'gravity');
    expect(unlockConstant(withGravity, 'fineStructure').prestige.unlockedConstants).toEqual([
      'gravity',
      'fineStructure',
    ]);
  });

  it('follows the order G -> alpha -> Lambda', () => {
    const withGravity = unlockConstant(rich(1e6), 'gravity');
    expect(canUnlockConstant(withGravity, 'darkEnergy')).toBe(false);
    expect(unlockConstant(withGravity, 'darkEnergy')).toBe(withGravity);
    const all = unlockConstant(unlockConstant(withGravity, 'fineStructure'), 'darkEnergy');
    expect(all.prestige.unlockedConstants).toEqual(['gravity', 'fineStructure', 'darkEnergy']);
  });

  it('returns the same state when unaffordable or already unlocked', () => {
    const poor = rich(D(CONSTANTS.gravity.unlockCost).toNumber() / 2);
    expect(unlockConstant(poor, 'gravity')).toBe(poor);
    const once = unlockConstant(rich(1e6), 'gravity');
    expect(unlockConstant(once, 'gravity')).toBe(once);
  });

  it('does not mutate the input', () => {
    const s = rich(1e6);
    const snapshot = JSON.stringify(s);
    unlockConstant(s, 'gravity');
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('setPendingConstant', () => {
  const unlocked = rich(0, { unlockedConstants: ['gravity'] });

  it('sets the pending level without touching the active one', () => {
    const next = setPendingConstant(unlocked, 'gravity', 2);
    expect(next.prestige.constants.pending.gravity).toBe(2);
    expect(next.prestige.constants.active.gravity).toBe(0);
  });

  it('returns a new pending object and does not mutate the input', () => {
    const snapshot = JSON.stringify(unlocked);
    const next = setPendingConstant(unlocked, 'gravity', 2);
    expect(next.prestige.constants.pending).not.toBe(unlocked.prestige.constants.pending);
    expect(next.prestige.constants.active).toBe(unlocked.prestige.constants.active);
    expect(JSON.stringify(unlocked)).toBe(snapshot);
  });

  it('clamps to the level range and rounds to an integer', () => {
    expect(setPendingConstant(unlocked, 'gravity', 99).prestige.constants.pending.gravity).toBe(
      CONSTANT_LEVELS.max,
    );
    expect(setPendingConstant(unlocked, 'gravity', -99).prestige.constants.pending.gravity).toBe(
      CONSTANT_LEVELS.min,
    );
    expect(setPendingConstant(unlocked, 'gravity', 1.6).prestige.constants.pending.gravity).toBe(2);
  });

  it('normalizes -0 to 0', () => {
    const atOne = setPendingConstant(unlocked, 'gravity', 1);
    expect(
      Object.is(setPendingConstant(atOne, 'gravity', -0.4).prestige.constants.pending.gravity, 0),
    ).toBe(true);
  });

  it('returns the same state for locked constants, NaN, Infinity or no change', () => {
    expect(setPendingConstant(unlocked, 'fineStructure', 1)).toBe(unlocked);
    expect(setPendingConstant(unlocked, 'gravity', NaN)).toBe(unlocked);
    expect(setPendingConstant(unlocked, 'gravity', Infinity)).toBe(unlocked);
    expect(setPendingConstant(unlocked, 'gravity', 0)).toBe(unlocked);
  });
});

describe('buyPermanentUpgrade', () => {
  it('spends the cost, records the upgrade and applies it right away', () => {
    const cost = D(PERMANENT_UPGRADES.eternalInflation.cost);
    const s = rich(cost.toNumber());
    expect(canBuyPermanentUpgrade(s, 'eternalInflation')).toBe(true);
    const next = buyPermanentUpgrade(s, 'eternalInflation');
    expect(next.prestige.permanentUpgrades).toEqual(['eternalInflation']);
    expect(next.prestige.singularities.eq(0)).toBe(true);
    expect(generatorMultiplier(next, 'fluctuation').gt(1)).toBe(true);
  });

  it('can only be bought once and needs enough singularities', () => {
    const once = buyPermanentUpgrade(rich(1e6), 'quantumFoam');
    expect(buyPermanentUpgrade(once, 'quantumFoam')).toBe(once);
    const poor = rich(0);
    expect(buyPermanentUpgrade(poor, 'quantumFoam')).toBe(poor);
  });

  it('keeps the total singularities (it is a statistic)', () => {
    const s = rich(1e6, { totalSingularities: D(1e6) });
    expect(buyPermanentUpgrade(s, 'quantumFoam').prestige.totalSingularities.eq(1e6)).toBe(true);
  });
});

describe('singularities of the new eras', () => {
  const gainAt = (era: EraId) => singularityGainExact(makeState({ era, starsProduced: 1e6 }));

  it('the first three eras do not change the gain', () => {
    expect(gainAt('nucleosynthesis').eq(gainAt('stellar'))).toBe(true);
  });

  it('each new era open multiplies it by its factor, and they accumulate', () => {
    const base = gainAt('stellar');
    let expected = D(1);
    for (const era of ['galactic', 'solar', 'planet', 'livingEarth'] as const) {
      expected = expected.mul(ERAS[era].singularityFactor!);
      expect(gainAt(era).div(base).toNumber()).toBeCloseTo(expected.toNumber(), 9);
    }
    expect(expected.toNumber()).toBeCloseTo(5.0625, 9);
  });
});

describe('buying the protoplanetary disk', () => {
  it('opens the way to the solar era right away', () => {
    const s = makeState({
      era: 'galactic',
      resources: { rareElement: ERAS.solar.cost!.amount },
      upgrades: gateUpgrades('galactic'),
      prestige: { singularities: D(PERMANENT_UPGRADES.protoplanetaryDisk.cost) },
    });
    expect(canBuyEra(s, 'solar')).toBe(false);
    const next = buyPermanentUpgrade(s, 'protoplanetaryDisk');
    expect(next.prestige.permanentUpgrades).toEqual(['protoplanetaryDisk']);
    expect(canBuyEra(next, 'solar')).toBe(true);
  });
});

describe('tiered upgrades (stellar forge)', () => {
  it('starts at level 0', () => {
    expect(makeState().prestige.tieredLevels.stellarForge).toBe(0);
  });

  it('buys the next tier with singularities', () => {
    const cost = TIERED_UPGRADES.stellarForge.tiers[0].cost;
    const s = makeState({ prestige: { singularities: D(cost), totalSingularities: D(cost) } });
    const next = buyTier(s, 'stellarForge');
    expect(next.prestige.tieredLevels.stellarForge).toBe(1);
    expect(next.prestige.singularities.eq(0)).toBe(true);
  });

  it('cannot buy without enough singularities or past the last tier', () => {
    const poor = makeState();
    expect(buyTier(poor, 'stellarForge')).toBe(poor);
    const max = TIERED_UPGRADES.stellarForge.tiers.length;
    const full = makeState({
      prestige: {
        singularities: D(1e9),
        totalSingularities: D(1e9),
        tieredLevels: { stellarForge: max },
      },
    });
    expect(canBuyTier(full, 'stellarForge')).toBe(false);
  });

  it('survives a Big Crunch', () => {
    const s = makeState({
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: { tieredLevels: { stellarForge: 2 } },
    });
    expect(bigCrunch(s).prestige.tieredLevels.stellarForge).toBe(2);
  });
});

describe('Big Crunch and the frente 1 state', () => {
  it('keeps phenomenaCaught and autobuyOff, and resets the phenomenon cycle', () => {
    const s = makeState({
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: { phenomenaCaught: { quantum: 3 }, autobuyOff: ['stellar'] },
    });
    const busy = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 100,
        phenomena: [
          { era: 'quantum' as const, appearedAt: 95, n: 3, slot: 1, echo: false },
          { era: 'quantum' as const, appearedAt: 96, n: 4, slot: 2, echo: false },
        ],
        nextPhenomenonAt: null,
        phenomenaSeen: 4,
      },
    };
    const next = bigCrunch(busy);
    expect(next.prestige.phenomenaCaught.quantum).toBe(3);
    expect(next.prestige.autobuyOff).toEqual(['stellar']);
    expect(next.stats.phenomena).toEqual([]);
    expect(next.stats.nextPhenomenonAt).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(0);
  });
});

describe('universe history', () => {
  /** Un universo que se puede cerrar, con el prestige que se pida. */
  function closable(prestige: Partial<PrestigeState> = {}, playTimeSeconds = 1234) {
    const s = makeState({
      era: 'stellar',
      starsProduced: 10_000,
      generators: { dwarfGalaxy: 1 },
      prestige,
    });
    return { ...s, stats: { ...s.stats, playTimeSeconds } };
  }

  const past = (count: number): UniverseRecord[] =>
    Array.from({ length: count }, (_, i) => ({
      number: i + 1,
      archetype: null,
      era: 'quantum',
      seconds: i,
      singularities: D(1),
    }));

  it('starts empty', () => {
    expect(createInitialState().prestige.history).toEqual([]);
  });

  it('records the closed universe with the state from before the reset', () => {
    const before = closable({
      crunches: 2,
      activeArchetype: 'luminous',
      unlockedConstants: ['gravity', 'fineStructure'],
      constants: {
        active: constantLevels(),
        pending: constantLevels({ gravity: 2, fineStructure: 2 }),
      },
    });
    const next = bigCrunch(before);
    expect(next.prestige.activeArchetype).not.toBe('luminous');
    expect(next.prestige.history).toEqual([
      {
        number: 3,
        archetype: 'luminous',
        era: 'stellar',
        seconds: 1234,
        singularities: singularityGain(before),
      },
    ]);
  });

  it('records the era opened in that universe, not the furthest of all', () => {
    const lastEra = ERAS[ERA_IDS[ERA_IDS.length - 1]].order;
    const next = bigCrunch(closable({ furthestEra: lastEra }));
    expect(next.prestige.history[0].era).toBe('stellar');
  });

  it('appends in order, with null when there was no archetype', () => {
    const first = bigCrunch(closable());
    const second = bigCrunch(closable(first.prestige, 99));
    expect(second.prestige.history.map((u) => [u.number, u.archetype, u.seconds])).toEqual([
      [1, null, 1234],
      [2, null, 99],
    ]);
  });

  it('drops the oldest beyond the limit', () => {
    const before = closable({
      crunches: UNIVERSE_HISTORY_LIMIT,
      history: past(UNIVERSE_HISTORY_LIMIT),
    });
    const { history } = bigCrunch(before).prestige;
    expect(history).toHaveLength(UNIVERSE_HISTORY_LIMIT);
    expect(history[0].number).toBe(2);
    expect(history[history.length - 1].number).toBe(UNIVERSE_HISTORY_LIMIT + 1);
  });

  it('adds nothing when the crunch is not available', () => {
    const s = makeState();
    expect(bigCrunch(s)).toBe(s);
    expect(s.prestige.history).toEqual([]);
  });

  it('leaves a valid state', () => {
    expect(isStateValid(bigCrunch(closable()))).toBe(true);
  });
});
