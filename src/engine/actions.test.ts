import { D, snapDecimal, type Decimal } from './decimal';
import {
  ERAS,
  GENERATOR_SCALE,
  PROJECTS,
  PROLOGUE_TAPS,
  RED_HOT_BURST,
  TAP_RATE_FRACTION,
  TIERED_UPGRADES,
} from './content';
import { generatorCost, resourceRatePerSecond, tapValue } from './formulas';
import { bigCrunch } from './prestige';
import { tick } from './tick';
import {
  buyGenerator,
  buyProject,
  buyEra,
  buyUpgrade,
  canBuyEra,
  canBuyGenerator,
  canBuyProject,
  canBuyUpgrade,
  canRedHotBurst,
  igniteBigBang,
  nextEra,
  prologueTaps,
  redHotBurst,
  tap,
} from './actions';
import { createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { isStateValid } from './validate';

/** Generadores que piden las mejoras de generador para desbloquearse (5 × escala). */
const UNLOCK_COUNT = 5 * GENERATOR_SCALE;

describe('tap', () => {
  it('adds tapValue energy', () => {
    expect(tap(makeState()).resources.energy.toNumber()).toBe(1);
    expect(tap(makeState({ upgrades: ['vacuumResonance'] })).resources.energy.toNumber()).toBe(3);
  });

  it('can unlock things', () => {
    const s = tap(makeState({ resources: { energy: 199 } }));
    expect(s.unlocked.generators).toContain('quarkField');
  });
});

describe('tap in every unlocked era', () => {
  it('pays the base resource of each unlocked era at once, without choosing an era', () => {
    const s = tap(makeState({ era: 'stellar' }));
    expect(s.resources.energy.toNumber()).toBe(1);
    expect(s.resources.hydrogen.toNumber()).toBe(1);
    expect(s.resources.gas.toNumber()).toBe(1);
  });

  it('pays nothing for eras that are still locked', () => {
    const s = tap(makeState({ era: 'nucleosynthesis' }));
    expect(s.resources.hydrogen.toNumber()).toBe(1);
    expect(s.resources.gas.toNumber()).toBe(0);
  });

  it('scales with the production of each resource once it is worth more than 1', () => {
    const state = makeState({
      era: 'nucleosynthesis',
      generators: { fluctuation: 100, protonCapture: 400 },
    });
    const after = tap(state);
    for (const resource of ['energy', 'hydrogen'] as const) {
      const rate = resourceRatePerSecond(state, resource);
      expect(rate.gt(20)).toBe(true);
      const gained = after.resources[resource].sub(state.resources[resource]);
      expect(gained.eq(snapDecimal(rate.mul(TAP_RATE_FRACTION)))).toBe(true);
    }
  });

  it('applies the tap multipliers and the heat to every era', () => {
    const state = makeState({
      era: 'nucleosynthesis',
      upgrades: ['vacuumResonance'],
      prestige: { tieredLevels: { stellarForge: 1 } },
    });
    const cold = tap(state, 0);
    expect(cold.resources.hydrogen.toNumber()).toBe(3);
    const hot = tap(state, 1);
    expect(hot.resources.hydrogen.gt(cold.resources.hydrogen)).toBe(true);
    expect(hot.resources.hydrogen.eq(hot.resources.energy)).toBe(true);
  });
});

describe('buyGenerator', () => {
  it('spends the cost and adds one generator', () => {
    const cost = generatorCost(makeState(), 'fluctuation');
    const s = buyGenerator(makeState({ resources: { energy: cost } }), 'fluctuation');
    expect(s.generators.fluctuation.toNumber()).toBe(1);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('returns the same state when unaffordable', () => {
    const cost = generatorCost(makeState(), 'fluctuation');
    const s = makeState({ resources: { energy: cost.sub(1) } });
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
    const first = generatorCost(makeState(), 'fluctuation').toNumber();
    const second = generatorCost(
      makeState({ generators: { fluctuation: 1 } }),
      'fluctuation',
    ).toNumber();
    expect(second).toBeGreaterThan(first);
    const s = buyGenerator(makeState({ resources: { energy: 400 } }), 'fluctuation');
    expect(s.resources.energy.toNumber()).toBeCloseTo(400 - first);
    const s2 = buyGenerator(s, 'fluctuation');
    expect(s2.resources.energy.toNumber()).toBeCloseTo(400 - first - second);
  });

  it('applies unlocks after buying', () => {
    const s = buyGenerator(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: UNLOCK_COUNT - 1 } }),
      'fluctuation',
    );
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('buyGenerator (extra)', () => {
  it("pays with the generator's own cost resource", () => {
    const cost = generatorCost(makeState(), 'confinement');
    const s = buyGenerator(makeState({ resources: { quark: 100, energy: 7 } }), 'confinement');
    expect(s.resources.quark.eq(snapDecimal(D(100).sub(cost)))).toBe(true);
    expect(s.resources.energy.eq(7)).toBe(true);
    expect(s.generators.confinement.eq(1)).toBe(true);
  });

  it('buys at the exact grown cost and leaves exactly zero', () => {
    const grown = makeState({ generators: { fluctuation: 2 } });
    const s = makeState({
      resources: { energy: generatorCost(grown, 'fluctuation') },
      generators: { fluctuation: 2 },
    });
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
  const ready = makeState({
    resources: { energy: 400 },
    generators: { fluctuation: UNLOCK_COUNT },
  });

  it('spends the cost and records the upgrade', () => {
    expect(canBuyUpgrade(ready, 'strongerFluctuations')).toBe(true);
    const s = buyUpgrade(ready, 'strongerFluctuations');
    expect(s.upgrades).toEqual(['strongerFluctuations']);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('cannot be bought twice', () => {
    const once = buyUpgrade(
      makeState({ resources: { energy: 2000 }, generators: { fluctuation: UNLOCK_COUNT } }),
      'strongerFluctuations',
    );
    expect(canBuyUpgrade(once, 'strongerFluctuations')).toBe(false);
    expect(buyUpgrade(once, 'strongerFluctuations')).toBe(once);
  });

  it('returns the same state when locked or unaffordable', () => {
    const locked = makeState({ resources: { energy: 1000 } });
    expect(buyUpgrade(locked, 'strongerFluctuations')).toBe(locked);
    const poor = makeState({
      resources: { energy: 399 },
      generators: { fluctuation: UNLOCK_COUNT },
    });
    expect(buyUpgrade(poor, 'strongerFluctuations')).toBe(poor);
  });
});

describe('buying with floating-point noise', () => {
  it('buys a generator when the balance is the cost minus 1e-12 and leaves zero', () => {
    const cost = generatorCost(makeState(), 'fluctuation').toNumber();
    const s = makeState({ resources: { energy: cost - 1e-12 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.generators.fluctuation.eq(1)).toBe(true);
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('buys an upgrade when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({
      resources: { energy: 400 - 1e-12 },
      generators: { fluctuation: UNLOCK_COUNT },
    });
    expect(canBuyUpgrade(s, 'strongerFluctuations')).toBe(true);
    const r = buyUpgrade(s, 'strongerFluctuations');
    expect(r.upgrades).toEqual(['strongerFluctuations']);
    expect(r.resources.energy.eq(0)).toBe(true);
  });
});

describe('buyProject', () => {
  const cost = D(PROJECTS.rockyPlanet.cost.amount);
  const withHeavy = (amount: Decimal) =>
    makeState({
      era: 'planet',
      resources: { ...eraResources('planet'), heavyElement: amount },
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });

  it('spends the cost and records the project', () => {
    const s = withHeavy(cost);
    expect(canBuyProject(s, 'rockyPlanet')).toBe(true);
    const r = buyProject(s, 'rockyPlanet');
    expect(r.projects).toEqual(['rockyPlanet']);
    expect(r.resources.heavyElement.eq(0)).toBe(true);
  });

  it('can only be bought once', () => {
    const once = buyProject(withHeavy(cost.mul(3)), 'rockyPlanet');
    expect(canBuyProject(once, 'rockyPlanet')).toBe(false);
    expect(buyProject(once, 'rockyPlanet')).toBe(once);
  });

  it('returns the same state when unaffordable', () => {
    const s = withHeavy(cost.div(2));
    expect(canBuyProject(s, 'rockyPlanet')).toBe(false);
    expect(buyProject(s, 'rockyPlanet')).toBe(s);
  });

  it('returns the same state when the project is not unlocked yet', () => {
    const base = makeState();
    const rich = { ...base, resources: { ...base.resources, heavyElement: cost.mul(10) } };
    expect(rich.unlocked.projects).toEqual([]);
    expect(buyProject(rich, 'rockyPlanet')).toBe(rich);
  });

  it('tolerates floating-point noise', () => {
    const s = withHeavy(cost.mul(1 - 1e-12));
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
    expect(nextEra(makeState({ era: 'stellar' }))).toBe('planet');
    expect(nextEra(makeState({ era: 'planet' }))).toBeNull();
    expect(nextEra(createInitialState())).toBeNull();
  });

  it('buys the next era and spends its cost', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = makeState({ resources: { [cost.resource]: D(cost.amount).mul(3) } });
    expect(canBuyEra(s, 'nucleosynthesis')).toBe(true);
    const next = buyEra(s, 'nucleosynthesis');
    expect(next.unlocked.eras).toEqual(['quantum', 'nucleosynthesis']);
    expect(next.resources[cost.resource].eq(D(cost.amount).mul(2))).toBe(true);
  });

  it('cannot buy an era it cannot afford, out of order, twice or the first one', () => {
    const poor = makeState();
    expect(buyEra(poor, 'nucleosynthesis')).toBe(poor);
    const rich = makeState({ resources: eraResources('planet') });
    expect(canBuyEra(rich, 'stellar')).toBe(false);
    expect(canBuyEra(rich, 'quantum')).toBe(false);
    const bought = buyEra(rich, 'nucleosynthesis');
    expect(canBuyEra(bought, 'nucleosynthesis')).toBe(false);
  });

  it('buying an era unlocks its generators', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = buyEra(makeState({ resources: { [cost.resource]: cost.amount } }), 'nucleosynthesis');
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
    const base = tapValue(s);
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
  const producing = () => makeState({ generators: { fluctuation: 5 } });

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
    const s = makeState({ era: 'stellar', generators: { stellarCollapse: 10 } });
    const next = redHotBurst(s);
    expect(next.stats.starsProduced.gt(s.stats.starsProduced)).toBe(true);
  });

  it('does nothing before the Big Bang', () => {
    const s = makeState({ bigBangDone: false });
    expect(redHotBurst(s)).toBe(s);
  });

  it('returns the same state when nothing is produced', () => {
    const s = makeState();
    const next = redHotBurst(s);
    expect(next).toBe(s);
    expect(next.stats.lastBurstAt).toBeNull();
  });

  it('a Big Crunch resets the cooldown', () => {
    const s = redHotBurst(makeState({ starsProduced: 1e6, generators: { fluctuation: 5 } }));
    expect(bigCrunch(s).stats.lastBurstAt).toBeNull();
  });
});
