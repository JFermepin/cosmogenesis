import { D, type Decimal } from './decimal';
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  PROJECTS,
  PROLOGUE_TAPS,
  RED_HOT_BURST,
  TAP_BASE_BY_ERA,
  TIERED_UPGRADES,
  UPGRADES,
  type EraId,
  type UpgradeId,
} from './content';
import {
  bulkCost,
  generatorCost,
  maxAffordable,
  resourceRatePerSecond,
  tapValue,
} from './formulas';
import { canAfford } from './afford';
import { bigCrunch } from './prestige';
import { tick } from './tick';
import {
  buyGenerator,
  buyGeneratorMany,
  buyProject,
  buyEra,
  buyUpgrade,
  canBuyEra,
  canBuyGenerator,
  canBuyGeneratorMany,
  canBuyProject,
  canBuyUpgrade,
  canRedHotBurst,
  igniteBigBang,
  isEraLocked,
  nextEra,
  prologueTaps,
  redHotBurst,
  tap,
} from './actions';
import { createInitialState } from './state';
import { eraResources, gateUpgrades, makeState } from './testing';
import { isStateValid } from './validate';

describe('tap', () => {
  it('adds tapValue energy', () => {
    const base = Number(TAP_BASE_BY_ERA.quantum);
    expect(tap(makeState()).resources.energy.toNumber()).toBeCloseTo(base, 12);
    expect(
      tap(makeState({ upgrades: ['vacuumResonance'] })).resources.energy.toNumber(),
    ).toBeCloseTo(3 * base, 12);
  });

  it('can unlock things', () => {
    const s = tap(makeState({ resources: { energy: 200 - Number(TAP_BASE_BY_ERA.quantum) / 2 } }));
    expect(s.unlocked.generators).toContain('quarkField');
  });
});

describe('tap in every unlocked era', () => {
  const base = (era: EraId) => D(TAP_BASE_BY_ERA[era] ?? 0);
  const factor = (id: UpgradeId) => {
    const effect = UPGRADES[id].effect;
    if (!('factor' in effect)) throw new Error(`${id} has no factor`);
    return D(effect.factor);
  };

  it('pays the fixed base of each unlocked era at once, without choosing an era', () => {
    const s = tap(makeState({ era: 'stellar' }));
    expect(s.resources.energy.eq(base('quantum'))).toBe(true);
    expect(s.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    expect(s.resources.gas.eq(base('stellar'))).toBe(true);
  });

  it('pays nothing for eras that are still locked', () => {
    const s = tap(makeState({ era: 'nucleosynthesis' }));
    expect(s.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    expect(s.resources.gas.eq(0)).toBe(true);
  });

  it('does not scale with production: the base stays fixed as generators grow', () => {
    const state = makeState({
      era: 'nucleosynthesis',
      generators: { fluctuation: 100, protonCapture: 400 },
    });
    const gained = tap(state).resources.hydrogen.sub(state.resources.hydrogen);
    expect(gained.eq(base('nucleosynthesis'))).toBe(true);
  });

  it('the ladder multiplies only its era, and heat only up to the cap of that era', () => {
    const state = makeState({ era: 'nucleosynthesis', upgrades: ['vacuumResonance'] });
    const cold = tap(state, 0);
    expect(cold.resources.energy.eq(base('quantum').mul(factor('vacuumResonance')))).toBe(true);
    expect(cold.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    // Sin el paso 2 ni la Forja, el calor no suma nada.
    expect(tap(state, 1).resources.energy.eq(cold.resources.energy)).toBe(true);
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    const hot = tap(glowing, 1);
    const expected = base('quantum').mul(factor('vacuumResonance')).mul(factor('glowingVacuum'));
    expect(hot.resources.energy.sub(expected).abs().lt(1e-9)).toBe(true);
  });
});

describe('buyGenerator', () => {
  it('spends the cost and adds one generator', () => {
    const s = buyGenerator(makeState({ resources: { energy: 40 } }), 'fluctuation');
    expect(s.generators.fluctuation.toNumber()).toBe(1);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('returns the same state when unaffordable', () => {
    const s = makeState({ resources: { energy: 39 } });
    expect(buyGenerator(s, 'fluctuation')).toBe(s);
    expect(canBuyGenerator(s, 'fluctuation')).toBe(false);
  });

  it('returns the same state when the generator is locked', () => {
    const base = makeState();
    const rich = { ...base, resources: { ...base.resources, energy: D(1000) } };
    expect(rich.unlocked.generators).not.toContain('quarkField');
    expect(buyGenerator(rich, 'quarkField')).toBe(rich);
    expect(canBuyGenerator(rich, 'quarkField')).toBe(false);
  });

  it('raises the next cost', () => {
    const s = buyGenerator(makeState({ resources: { energy: 400 } }), 'fluctuation');
    expect(s.resources.energy.toNumber()).toBeCloseTo(360);
    const s2 = buyGenerator(s, 'fluctuation');
    expect(s2.resources.energy.toNumber()).toBeCloseTo(314);
  });

  it('applies unlocks after buying', () => {
    const s = buyGenerator(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: 4 } }),
      'fluctuation',
    );
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('buyGenerator (extra)', () => {
  it("pays with the generator's own cost resource", () => {
    const s = buyGenerator(makeState({ resources: { quark: 100, energy: 7 } }), 'confinement');
    expect(s.resources.quark.eq(0)).toBe(true);
    expect(s.resources.energy.eq(7)).toBe(true);
    expect(s.generators.confinement.eq(1)).toBe(true);
  });

  it('buys at the exact grown cost and leaves exactly zero', () => {
    const s = makeState({ resources: { energy: 52.9 }, generators: { fluctuation: 2 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('does not mutate the input', () => {
    const before = makeState({ resources: { energy: 100 }, generators: { fluctuation: 5 } });
    buyGenerator(before, 'fluctuation');
    buyUpgrade(before, 'strongerFluctuations');
    expect(before.resources.energy.eq(100)).toBe(true);
    expect(before.generators.fluctuation.eq(5)).toBe(true);
    expect(before.upgrades).toEqual([]);
  });
});

describe('buyUpgrade', () => {
  const cost = Number(UPGRADES.strongerFluctuations.cost?.amount);
  const ready = makeState({ resources: { energy: cost }, generators: { fluctuation: 5 } });

  it('spends the cost and records the upgrade', () => {
    expect(canBuyUpgrade(ready, 'strongerFluctuations')).toBe(true);
    const s = buyUpgrade(ready, 'strongerFluctuations');
    expect(s.upgrades).toEqual(['strongerFluctuations']);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('cannot be bought twice', () => {
    const once = buyUpgrade(
      makeState({ resources: { energy: 5 * cost }, generators: { fluctuation: 5 } }),
      'strongerFluctuations',
    );
    expect(canBuyUpgrade(once, 'strongerFluctuations')).toBe(false);
    expect(buyUpgrade(once, 'strongerFluctuations')).toBe(once);
  });

  it('returns the same state when locked or unaffordable', () => {
    const locked = makeState({ resources: { energy: 1000 } });
    expect(buyUpgrade(locked, 'strongerFluctuations')).toBe(locked);
    const poor = makeState({ resources: { energy: cost - 1 }, generators: { fluctuation: 5 } });
    expect(buyUpgrade(poor, 'strongerFluctuations')).toBe(poor);
  });
});

describe('buyUpgrade and autobuy', () => {
  const autobuyEntries = Object.values(UPGRADES).filter((u) => u.effect.type === 'autobuy');
  const quantum = autobuyEntries.find((u) => u.era === 'quantum')!;

  function ready(autobuyOff: EraId[]) {
    return makeState({
      resources: { [quantum.cost.resource]: D(quantum.cost.amount).mul(2) },
      prestige: { autobuyOff },
    });
  }

  it('buying the autobuy upgrade turns that era back on, leaving the others off', () => {
    const start = ready(['quantum', 'stellar']);
    expect(canBuyUpgrade(start, quantum.id)).toBe(true);
    const s = buyUpgrade(start, quantum.id);
    expect(s.upgrades).toContain(quantum.id);
    expect(s.prestige.autobuyOff).toEqual(['stellar']);
  });

  it('keeps the same autobuyOff reference when the era was already on', () => {
    const start = ready(['stellar']);
    const s = buyUpgrade(start, quantum.id);
    expect(s.prestige.autobuyOff).toBe(start.prestige.autobuyOff);
  });

  it('buying an unrelated upgrade does not touch autobuyOff', () => {
    const start = makeState({
      resources: { energy: 400 },
      generators: { fluctuation: 5 },
      prestige: { autobuyOff: ['quantum'] },
    });
    const s = buyUpgrade(start, 'strongerFluctuations');
    expect(s.prestige.autobuyOff).toBe(start.prestige.autobuyOff);
  });
});

describe('buying with floating-point noise', () => {
  it('buys a generator when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({ resources: { energy: 40 - 1e-12 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.generators.fluctuation.eq(1)).toBe(true);
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('buys an upgrade when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({
      resources: { energy: Number(UPGRADES.strongerFluctuations.cost?.amount) - 1e-12 },
      generators: { fluctuation: 5 },
    });
    expect(canBuyUpgrade(s, 'strongerFluctuations')).toBe(true);
    const r = buyUpgrade(s, 'strongerFluctuations');
    expect(r.upgrades).toEqual(['strongerFluctuations']);
    expect(r.resources.energy.eq(0)).toBe(true);
  });
});

describe('buyProject', () => {
  const cost = D(PROJECTS.rockyPlanet.cost.amount);
  const withRock = (amount: Decimal) =>
    makeState({ era: 'planet', resources: { ...eraResources('planet'), rock: amount } });

  it('spends the cost and records the project', () => {
    const s = withRock(cost);
    expect(canBuyProject(s, 'rockyPlanet')).toBe(true);
    const r = buyProject(s, 'rockyPlanet');
    expect(r.projects).toEqual(['rockyPlanet']);
    expect(r.resources.rock.eq(0)).toBe(true);
  });

  it('can only be bought once', () => {
    const once = buyProject(withRock(cost.mul(3)), 'rockyPlanet');
    expect(canBuyProject(once, 'rockyPlanet')).toBe(false);
    expect(buyProject(once, 'rockyPlanet')).toBe(once);
  });

  it('returns the same state when unaffordable', () => {
    const s = withRock(cost.div(2));
    expect(canBuyProject(s, 'rockyPlanet')).toBe(false);
    expect(buyProject(s, 'rockyPlanet')).toBe(s);
  });

  it('returns the same state when the project is not unlocked yet', () => {
    const base = makeState();
    const rich = {
      ...base,
      resources: { ...base.resources, heavyElement: cost.mul(10), rock: D(0) },
    };
    expect(rich.unlocked.projects).toEqual([]);
    expect(buyProject(rich, 'rockyPlanet')).toBe(rich);
  });

  it('tolerates floating-point noise', () => {
    const s = withRock(cost.mul(1 - 1e-12));
    expect(buyProject(s, 'rockyPlanet').projects).toEqual(['rockyPlanet']);
  });
});

describe('Big Bang', () => {
  it('a new universe starts before the Big Bang, with no era open', () => {
    const s = createInitialState();
    expect(s.bigBangDone).toBe(false);
    expect(s.unlocked.eras).toEqual([]);
  });

  it('igniteBigBang opens the first era', () => {
    const s = igniteBigBang(createInitialState());
    expect(s.bigBangDone).toBe(true);
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('igniteBigBang twice returns the same state', () => {
    const s = igniteBigBang(createInitialState());
    expect(igniteBigBang(s)).toBe(s);
  });

  it('a tap before the Big Bang does nothing', () => {
    const s = createInitialState();
    expect(tap(s)).toBe(s);
  });

  it('asks for more taps in the first universe than after a crunch', () => {
    const first = createInitialState();
    const later = makeState({ prestige: { crunches: 1 } });
    expect(prologueTaps(first)).toBe(PROLOGUE_TAPS.first);
    expect(prologueTaps(later)).toBe(PROLOGUE_TAPS.afterCrunch);
  });
});

describe('buyEra', () => {
  it('eras no longer open by reaching their cost', () => {
    const s = makeState({ resources: eraResources('nucleosynthesis') });
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('the next era is the one after the newest open era', () => {
    expect(nextEra(makeState())).toBe('nucleosynthesis');
    expect(nextEra(makeState({ era: 'stellar' }))).toBe('galactic');
    expect(nextEra(makeState({ era: 'livingEarth' }))).toBeNull();
    expect(nextEra(createInitialState())).toBeNull();
  });

  it('buys the next era and spends its cost', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = makeState({
      resources: { [cost.resource]: D(cost.amount).mul(3) },
      upgrades: gateUpgrades('quantum'),
    });
    expect(canBuyEra(s, 'nucleosynthesis')).toBe(true);
    const next = buyEra(s, 'nucleosynthesis');
    expect(next.unlocked.eras).toEqual(['quantum', 'nucleosynthesis']);
    expect(next.resources[cost.resource].eq(D(cost.amount).mul(2))).toBe(true);
  });

  it('a locked era cannot be bought, however rich, until its permanent upgrade is owned', () => {
    const rich = makeState({
      era: 'galactic',
      resources: { rareElement: 1e12 },
      upgrades: gateUpgrades('galactic'),
    });
    expect(nextEra(rich)).toBe('solar');
    expect(isEraLocked(rich, 'solar')).toBe(true);
    expect(canBuyEra(rich, 'solar')).toBe(false);
    expect(buyEra(rich, 'solar')).toBe(rich);
    const withDisk = makeState({
      era: 'galactic',
      resources: { rareElement: 1e12 },
      upgrades: gateUpgrades('galactic'),
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });
    expect(isEraLocked(withDisk, 'solar')).toBe(false);
    expect(buyEra(withDisk, 'solar').unlocked.eras).toContain('solar');
  });

  it('only the solar era has a lock', () => {
    const s = makeState();
    expect(ERA_IDS.filter((id) => isEraLocked(s, id))).toEqual(['solar']);
  });

  it('cannot buy an era it cannot afford, out of order, twice or the first one', () => {
    const poor = makeState();
    expect(buyEra(poor, 'nucleosynthesis')).toBe(poor);
    const rich = makeState({
      resources: eraResources('planet'),
      upgrades: gateUpgrades('quantum'),
    });
    expect(canBuyEra(rich, 'stellar')).toBe(false);
    expect(canBuyEra(rich, 'quantum')).toBe(false);
    const bought = buyEra(rich, 'nucleosynthesis');
    expect(canBuyEra(bought, 'nucleosynthesis')).toBe(false);
  });

  it('buying an era unlocks its generators', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = buyEra(
      makeState({ resources: { [cost.resource]: cost.amount }, upgrades: gateUpgrades('quantum') }),
      'nucleosynthesis',
    );
    expect(s.unlocked.generators).toContain('protonCapture');
  });
});

describe('tap with heat', () => {
  it('without the forge, heat does not change the tap', () => {
    const s = makeState();
    expect(tap(s, 1).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
  });

  it('with the forge, the tap grows linearly with heat up to the cap', () => {
    const s = makeState({ prestige: { tieredLevels: { stellarForge: 2 } } });
    const cap = D(TIERED_UPGRADES.stellarForge.tiers[1].value);
    const base = tapValue(s).mul(TAP_BASE_BY_ERA.quantum ?? 0);
    expect(tap(s, 0).resources.energy.eq(base)).toBe(true);
    expect(tap(s, 1).resources.energy.eq(base.mul(cap))).toBe(true);
    const half = cap.sub(1).mul(0.5).add(1);
    expect(tap(s, 0.5).resources.energy.eq(base.mul(half))).toBe(true);
  });

  it('clamps heat to [0, 1] and treats NaN as 0', () => {
    const s = makeState({ prestige: { tieredLevels: { stellarForge: 1 } } });
    expect(tap(s, 7).resources.energy.eq(tap(s, 1).resources.energy)).toBe(true);
    expect(tap(s, -2).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
    expect(tap(s, NaN).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
  });
});

describe('red-hot burst', () => {
  const producing = () => makeState({ upgrades: ['redHot'], generators: { fluctuation: 5 } });

  it('gives RED_HOT_BURST.seconds of current production at once', () => {
    const s = producing();
    const rate = resourceRatePerSecond(s, 'energy');
    const next = redHotBurst(s);
    expect(next.resources.energy.eq(s.resources.energy.add(rate.mul(RED_HOT_BURST.seconds)))).toBe(
      true,
    );
    expect(next.stats.lastBurstAt).toBe(s.stats.playTimeSeconds);
  });

  it('waits for the cooldown before paying again', () => {
    const first = redHotBurst(producing());
    expect(canRedHotBurst(first)).toBe(false);
    expect(redHotBurst(first)).toBe(first);
    const later = tick(first, RED_HOT_BURST.cooldownSeconds).state;
    expect(canRedHotBurst(later)).toBe(true);
  });

  it('counts burst stars for the Big Crunch', () => {
    const s = makeState({
      era: 'stellar',
      upgrades: ['redHot'],
      generators: { stellarCollapse: 10 },
    });
    const next = redHotBurst(s);
    expect(next.stats.starsProduced.gt(s.stats.starsProduced)).toBe(true);
  });

  it('does nothing before the Big Bang', () => {
    const s = makeState({ bigBangDone: false });
    expect(redHotBurst(s)).toBe(s);
  });

  it('needs the redHot upgrade', () => {
    const s = makeState({ generators: { fluctuation: 5 } });
    expect(canRedHotBurst(s)).toBe(false);
    expect(redHotBurst(s)).toBe(s);
  });

  it('returns the same state when nothing is produced', () => {
    const s = makeState();
    const next = redHotBurst(s);
    expect(next).toBe(s);
    expect(next.stats.lastBurstAt).toBeNull();
  });

  it('a Big Crunch resets the cooldown', () => {
    const s = redHotBurst(
      makeState({
        starsProduced: 1e6,
        upgrades: ['redHot'],
        generators: { fluctuation: 5, dwarfGalaxy: 1 },
      }),
    );
    expect(bigCrunch(s).stats.lastBurstAt).toBeNull();
  });
});

describe('bulkCost and maxAffordable', () => {
  it('bulkCost(1) is the unit cost and bulkCost(n) the sum of buying one by one', () => {
    const s = makeState({ generators: { fluctuation: 3 } });
    expect(bulkCost(s, 'fluctuation', 1).eq(generatorCost(s, 'fluctuation'))).toBe(true);
    let sum = D(0);
    let t = s;
    for (let i = 0; i < 10; i++) {
      sum = sum.add(generatorCost(t, 'fluctuation'));
      t = { ...t, generators: { ...t.generators, fluctuation: t.generators.fluctuation.add(1) } };
    }
    expect(bulkCost(s, 'fluctuation', 10).toNumber()).toBeCloseTo(sum.toNumber(), 6);
  });

  it('bulkCost of less than one unit is 0', () => {
    expect(bulkCost(makeState(), 'fluctuation', 0).eq(0)).toBe(true);
  });

  it('maxAffordable is the most units the balance pays', () => {
    const s = makeState({ resources: { energy: 1000 } });
    const n = maxAffordable(s, 'fluctuation');
    expect(n).toBeGreaterThan(1);
    expect(canAfford(s.resources.energy, bulkCost(s, 'fluctuation', n))).toBe(true);
    expect(canAfford(s.resources.energy, bulkCost(s, 'fluctuation', n + 1))).toBe(false);
    expect(maxAffordable(makeState({ resources: { energy: 39 } }), 'fluctuation')).toBe(0);
  });
});

describe('buyGeneratorMany', () => {
  it('buys ×10 only if the ten are affordable', () => {
    const cost10 = bulkCost(makeState(), 'fluctuation', 10);
    const poor = makeState({ resources: { energy: cost10.mul(0.99) } });
    expect(buyGeneratorMany(poor, 'fluctuation', 10)).toBe(poor);
    const rich = makeState({ resources: { energy: cost10 } });
    const next = buyGeneratorMany(rich, 'fluctuation', 10);
    expect(next.generators.fluctuation.toNumber()).toBe(10);
    expect(next.resources.energy.toNumber()).toBeCloseTo(0, 6);
  });

  it("'max' buys everything the balance pays, and nothing when it pays none", () => {
    const s = makeState({ resources: { energy: 1000 } });
    const n = maxAffordable(s, 'fluctuation');
    expect(buyGeneratorMany(s, 'fluctuation', 'max').generators.fluctuation.toNumber()).toBe(n);
    const broke = makeState();
    expect(buyGeneratorMany(broke, 'fluctuation', 'max')).toBe(broke);
  });

  it('rejects counts that are not whole and positive, and locked generators', () => {
    const s = makeState({ resources: { energy: 1e6 } });
    expect(buyGeneratorMany(s, 'fluctuation', 0)).toBe(s);
    expect(buyGeneratorMany(s, 'fluctuation', 1.5)).toBe(s);
    expect(canBuyGeneratorMany(s, 'fluctuation', -1)).toBe(false);
    expect(s.unlocked.generators).not.toContain('protonCapture');
    expect(buyGeneratorMany(s, 'protonCapture', 'max')).toBe(s);
  });
});

describe('bulkCost and maxAffordable edge cases', () => {
  it('maxAffordable terminates with an astronomically large balance', () => {
    const s = makeState({ resources: { energy: D('1e1e20') } });
    const n = maxAffordable(s, 'fluctuation');
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
  });

  it('bulkCost with growth 1 is unit times count, without dividing by zero', () => {
    const def = GENERATORS.fluctuation as { cost: { growth: unknown } };
    const original = def.cost.growth;
    def.cost.growth = 1;
    try {
      const s = makeState();
      const cost = bulkCost(s, 'fluctuation', 7);
      expect(cost.eq(generatorCost(s, 'fluctuation').mul(7))).toBe(true);
    } finally {
      def.cost.growth = original;
    }
  });
});

describe('maxAffordable with growth 1', () => {
  it('is floor(balance / unit), verified with canAfford', () => {
    const def = GENERATORS.fluctuation as { cost: { growth: unknown } };
    const original = def.cost.growth;
    def.cost.growth = 1;
    try {
      const unit = generatorCost(makeState(), 'fluctuation');
      const s = makeState({ resources: { energy: unit.mul(10.5) } });
      expect(maxAffordable(s, 'fluctuation')).toBe(10);
      expect(
        maxAffordable(makeState({ resources: { energy: unit.mul(0.5) } }), 'fluctuation'),
      ).toBe(0);
    } finally {
      def.cost.growth = original;
    }
  });
});
