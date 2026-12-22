import { D, type DecimalSource } from '../decimal';
import {
  ARCHETYPES,
  ARCHETYPE_IDS,
  CONSTANTS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  GENERATOR_THRESHOLDS,
  MILESTONES,
  MILESTONE_EVENTS,
  MILESTONE_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECTS,
  PROJECT_IDS,
  RESOURCES,
  RESOURCE_IDS,
  SINGULARITY_GAIN,
  THRESHOLD_FACTOR,
  TIERED_UPGRADES,
  TIERED_UPGRADE_IDS,
  UPGRADES,
  UPGRADE_IDS,
} from './index';

/** Las mecánicas propias de las eras nuevas (frente 5). */
const MECHANICS = ['merge', 'orbit', 'pressure', 'selfCopy'];

describe('content integrity', () => {
  it('has at most one cost growth upgrade per generator', () => {
    // `generatorGrowth` se queda con la última comprada: dos para el mismo generador se pisarían.
    const seen = new Set<string>();
    for (const id of UPGRADE_IDS) {
      const effect = UPGRADES[id].effect;
      if (effect.type !== 'generatorCostGrowth') continue;
      expect(seen.has(effect.generator)).toBe(false);
      seen.add(effect.generator);
    }
    expect(seen.size).toBeGreaterThan(0);
  });

  // Las mejoras no cuentan como consumo: son compras únicas, no un sumidero sostenido del recurso.
  it('every resource is spent by some generator or project (no dead-end resources)', () => {
    const spent = new Set([
      ...GENERATOR_IDS.map((id) => GENERATORS[id].cost.resource),
      ...PROJECT_IDS.map((id) => PROJECTS[id].cost.resource),
    ]);
    expect(RESOURCE_IDS.filter((id) => !spent.has(id))).toEqual([]);
  });

  it('ERA_IDS is listed in era order (updateUnlocks relies on it)', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    orders.forEach((order, i) => {
      if (i > 0) expect(order).toBeGreaterThan(orders[i - 1]);
    });
  });

  it('projects are keyed by id, cost something and are payable', () => {
    const produced = new Set(GENERATOR_IDS.map((id) => GENERATORS[id].produces.resource));
    for (const id of PROJECT_IDS) {
      expect(PROJECTS[id].id).toBe(id);
      expect(D(PROJECTS[id].cost.amount).gt(0)).toBe(true);
      expect(produced.has(PROJECTS[id].cost.resource)).toBe(true);
    }
  });

  it('every cost is payable: its resource is produced by some generator', () => {
    const produced = new Set(GENERATOR_IDS.map((id) => GENERATORS[id].produces.resource));
    for (const id of GENERATOR_IDS) expect(produced.has(GENERATORS[id].cost.resource)).toBe(true);
    for (const id of UPGRADE_IDS) expect(produced.has(UPGRADES[id].cost.resource)).toBe(true);
  });

  it('every definition is keyed by its own id', () => {
    for (const id of ERA_IDS) expect(ERAS[id].id).toBe(id);
    for (const id of RESOURCE_IDS) expect(RESOURCES[id].id).toBe(id);
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of UPGRADE_IDS) expect(UPGRADES[id].id).toBe(id);
  });

  it('generators have positive cost, growth > 1 and positive production', () => {
    for (const id of GENERATOR_IDS) {
      const def = GENERATORS[id];
      expect(D(def.cost.base).gt(0)).toBe(true);
      expect(D(def.cost.growth).gt(1)).toBe(true);
      expect(D(def.produces.perSecond).gt(0)).toBe(true);
    }
  });

  it('upgrades have a positive cost, and multiplier factors > 1', () => {
    for (const id of UPGRADE_IDS) {
      const def = UPGRADES[id];
      expect(D(def.cost.amount).gt(0)).toBe(true);
      if ('factor' in def.effect) expect(D(def.effect.factor).gt(1)).toBe(true);
    }
  });

  it('each era has a full ladder of its own: tap, heat, phenomena, autobuy', () => {
    const ladder = ['eraTapMultiplier', 'eraHeatCap', 'phenomena', 'autobuy'];
    for (const era of ERA_IDS) {
      const steps = UPGRADE_IDS.filter((id) => {
        const effect = UPGRADES[id].effect;
        return ladder.includes(effect.type) && 'era' in effect && effect.era === era;
      });
      expect(steps.map((id) => UPGRADES[id].effect.type).sort()).toEqual([...ladder].sort());
      for (const id of steps) expect(UPGRADES[id].era).toBe(era);
    }
    expect(UPGRADE_IDS.filter((id) => UPGRADES[id].effect.type === 'redHotBurst')).toEqual([
      'redHot',
    ]);
  });

  it('each era has three identity upgrades, the last ones of the era', () => {
    const identity = [
      'generatorSynergy',
      'generatorCostGrowth',
      'phenomenonEcho',
      'phenomenonTrace',
      'phenomenonSurge',
      ...MECHANICS,
    ];
    for (const era of ERA_IDS) {
      // Las tres de los ingredientes de la vida (frente 8) van aparte: esperan un universo que llegó a la Tierra viva.
      const ids = UPGRADE_IDS.filter(
        (id) =>
          UPGRADES[id].era === era &&
          UPGRADES[id].unlock.type !== 'furthestEraAtLeast' &&
          id !== 'tides',
      );
      const own = ids.filter((id) => identity.includes(UPGRADES[id].effect.type));
      expect(own).toHaveLength(3);
      expect(ids.slice(-3)).toEqual(own);
    }
  });

  it('each era after the stellar one has exactly one mechanic, built on its own generators', () => {
    for (const era of ERA_IDS) {
      const own = UPGRADE_IDS.filter(
        (id) => UPGRADES[id].era === era && MECHANICS.includes(UPGRADES[id].effect.type),
      );
      expect(own).toHaveLength(ERAS[era].order > ERAS.stellar.order ? 1 : 0);
      for (const id of own) {
        const { effect } = UPGRADES[id];
        if (effect.type === 'merge') {
          expect(GENERATORS[effect.generator].era).toBe(era);
          expect(effect.era).toBe(era);
          expect(effect.first).toBeGreaterThanOrEqual(2);
          expect(effect.step).toBeGreaterThan(0);
          expect(effect.bonus).toBeGreaterThan(0);
        } else if (effect.type === 'orbit') {
          expect(GENERATORS[effect.inner].era).toBe(era);
          expect(GENERATORS[effect.outer].era).toBe(era);
          expect(effect.inner).not.toBe(effect.outer);
          expect(effect.boost).toBeGreaterThan(1);
          expect(effect.penalty).toBeGreaterThan(0);
          expect(effect.penalty).toBeLessThan(1);
          expect(effect.cooldownSeconds).toBeGreaterThan(0);
        } else if (effect.type === 'pressure') {
          expect(effect.fullSeconds).toBeGreaterThan(0);
          expect(effect.rewardSeconds).toBeGreaterThan(0);
          expect(effect.minFraction).toBeGreaterThan(0);
          expect(effect.minFraction).toBeLessThan(1);
        } else if (effect.type === 'selfCopy') {
          expect(GENERATORS[effect.generator].era).toBe(era);
          expect(effect.era).toBe(era);
          expect(effect.max).toBeGreaterThan(1);
          expect(effect.fullSeconds).toBeGreaterThan(effect.catchSeconds);
          expect(effect.catchSeconds).toBeGreaterThan(0);
        }
      }
    }
  });

  it('every era after the first is paid with a resource of an earlier era', () => {
    for (const id of ERA_IDS.slice(1)) {
      const { resource } = ERAS[id].cost!;
      expect(ERAS[RESOURCES[resource].era].order).toBeLessThan(ERAS[id].order);
    }
  });

  it('each new era multiplies the singularity gain, the first three do not', () => {
    for (const id of ERA_IDS) {
      const factor = ERAS[id].singularityFactor;
      if (ERAS[id].order > ERAS.stellar.order) expect(factor).toBeGreaterThan(1);
      else expect(factor).toBeUndefined();
    }
  });

  it('identity effects make sense: positive bonuses, cheaper growth, own-era phenomena', () => {
    for (const id of UPGRADE_IDS) {
      const { effect, era } = UPGRADES[id];
      if (effect.type === 'generatorSynergy') {
        expect(effect.perUnit).toBeGreaterThan(0);
        expect(effect.source).not.toBe(effect.target);
      } else if (effect.type === 'generatorCostGrowth') {
        expect(D(effect.growth).gt(1)).toBe(true);
        expect(D(effect.growth).lt(GENERATORS[effect.generator].cost.growth)).toBe(true);
      } else if (effect.type === 'phenomenonTrace') {
        expect(effect.era).toBe(era);
        expect(effect.perCatch).toBeGreaterThan(0);
        expect(Number.isInteger(effect.maxCatches) && effect.maxCatches > 0).toBe(true);
      } else if (effect.type === 'phenomenonSurge') {
        expect(effect.era).toBe(era);
        expect(effect.seconds).toBeGreaterThan(0);
      } else if (effect.type === 'phenomenonEcho') {
        expect(effect.era).toBe(era);
      }
    }
  });

  it('milestones are keyed by id, with exactly one milestone per event', () => {
    for (const id of MILESTONE_IDS) expect(MILESTONES[id].id).toBe(id);
    const events = MILESTONE_IDS.map((id) => MILESTONES[id].event).filter(Boolean);
    expect(events.sort()).toEqual([...MILESTONE_EVENTS].sort());
  });

  it('has 26 milestones without repeats, in era order', () => {
    expect(MILESTONE_IDS).toHaveLength(26);
    expect(new Set(MILESTONE_IDS).size).toBe(26);
    const orders = MILESTONE_IDS.map((id) => ERAS[MILESTONES[id].era].order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it('only the first era opens by itself; the rest have a positive cost', () => {
    expect(ERAS[ERA_IDS[0]].cost).toBeNull();
    for (const id of ERA_IDS.slice(1)) {
      const cost = ERAS[id].cost;
      expect(cost).not.toBeNull();
      expect(D(cost!.amount).gt(0)).toBe(true);
    }
  });

  it('generator thresholds are increasing positive integers and the factor is > 1', () => {
    GENERATOR_THRESHOLDS.forEach((t, i) => {
      expect(Number.isInteger(t) && t > 0).toBe(true);
      if (i > 0) expect(t).toBeGreaterThan(GENERATOR_THRESHOLDS[i - 1]);
    });
    expect(D(THRESHOLD_FACTOR).gt(1)).toBe(true);
  });

  it('every archetype has at least one condition and a known effect', () => {
    for (const id of ARCHETYPE_IDS) {
      const { condition, effect } = ARCHETYPES[id];
      expect(ARCHETYPES[id].id).toBe(id);
      const hasLevels = condition.levels !== undefined && Object.keys(condition.levels).length > 0;
      expect(hasLevels || condition.allUnlockedAbsAtLeast !== undefined).toBe(true);
      if (effect.type === 'projectCost') expect(PROJECT_IDS).toContain(effect.project);
      if (effect.type === 'generatorMultiplier') {
        for (const g of effect.generators) expect(GENERATOR_IDS).toContain(g);
      }
    }
  });

  it('tiered upgrades cost more and move their value further from 1 at each tier', () => {
    for (const id of TIERED_UPGRADE_IDS) {
      const { tiers, effect } = TIERED_UPGRADES[id];
      // El intervalo de los fenómenos baja con cada nivel; el techo del calor sube.
      const down = effect === 'phenomenonInterval';
      const better = (a: DecimalSource, b: DecimalSource) => (down ? D(a).lt(b) : D(a).gt(b));
      expect(tiers.length).toBeGreaterThan(0);
      tiers.forEach((tier, i) => {
        expect(D(tier.cost).gt(0)).toBe(true);
        expect(better(tier.value, 1)).toBe(true);
        if (i > 0) {
          expect(D(tier.cost).gt(tiers[i - 1].cost)).toBe(true);
          expect(better(tier.value, tiers[i - 1].value)).toBe(true);
        }
      });
    }
  });

  it('era order values are unique', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    expect(new Set(orders).size).toBe(orders.length);
  });
});

describe('prestige content', () => {
  /** Un efecto ayuda si sube una tasa o baja un costo. */
  const helps = (type: string, factor: number) =>
    type === 'generatorCost' ? factor < 1 : factor > 1;

  it('constants are keyed by id and cost strictly more in unlock order', () => {
    let previous = D(0);
    for (const id of CONSTANT_IDS) {
      expect(CONSTANTS[id].id).toBe(id);
      const cost = D(CONSTANTS[id].unlockCost);
      expect(cost.gt(previous)).toBe(true);
      previous = cost;
    }
  });

  it('every constant is a trade-off: at level +1 it helps something and hurts something', () => {
    for (const id of CONSTANT_IDS) {
      const effects = CONSTANTS[id].effects;
      expect(effects.some((e) => helps(e.type, e.perLevel))).toBe(true);
      expect(effects.some((e) => !helps(e.type, e.perLevel))).toBe(true);
      for (const e of effects) {
        expect(e.perLevel).toBeGreaterThan(0);
        expect(e.perLevel).not.toBe(1);
        if (e.type !== 'offlineEfficiency') expect(e.generators.length).toBeGreaterThan(0);
      }
    }
  });

  it('permanent upgrades are keyed by id, cost something and only help', () => {
    for (const id of PERMANENT_UPGRADE_IDS) {
      const def = PERMANENT_UPGRADES[id];
      expect(def.id).toBe(id);
      expect(D(def.cost).gt(0)).toBe(true);
      const effect = def.effect;
      if (effect.type === 'startingGenerators') expect(D(effect.count).gt(0)).toBe(true);
      else if (effect.type === 'unlocksProject') expect(PROJECT_IDS).toContain(effect.project);
      else if (effect.type === 'unlocksEra') expect(ERA_IDS).toContain(effect.era);
      else expect(D(effect.factor).gt(1)).toBe(true);
    }
  });

  it('a project unlocked by a permanent upgrade is gated by owning exactly that upgrade', () => {
    const unlockers = PERMANENT_UPGRADE_IDS.filter(
      (id) => PERMANENT_UPGRADES[id].effect.type === 'unlocksProject',
    );
    for (const id of unlockers) {
      const effect = PERMANENT_UPGRADES[id].effect;
      if (effect.type !== 'unlocksProject') continue;
      expect(PROJECTS[effect.project]).toBeDefined();
      expect(PROJECTS[effect.project].unlock).toEqual({ type: 'permanentOwned', upgrade: id });
    }
    // Y al revés: todo proyecto gateado por una permanente lo declara en esa permanente.
    for (const id of PROJECT_IDS) {
      const unlock = PROJECTS[id].unlock;
      if (unlock.type !== 'permanentOwned') continue;
      expect(PERMANENT_UPGRADES[unlock.upgrade].effect).toEqual({
        type: 'unlocksProject',
        project: id,
      });
    }
  });

  it('an era unlocked by a permanent upgrade is gated by owning exactly that upgrade', () => {
    const declared = PERMANENT_UPGRADE_IDS.flatMap((id) => {
      const effect = PERMANENT_UPGRADES[id].effect;
      return effect.type === 'unlocksEra' ? [{ id, era: effect.era }] : [];
    });
    expect(declared.length).toBeGreaterThan(0);
    for (const { id, era } of declared) {
      expect(ERAS[era].unlock).toEqual({ type: 'permanentOwned', upgrade: id });
    }
    const gated = ERA_IDS.filter((id) => ERAS[id].unlock !== undefined);
    expect(gated).toEqual(declared.map((d) => d.era));
  });

  it('starting generators belong to the first era (available right after a Big Crunch)', () => {
    for (const id of PERMANENT_UPGRADE_IDS) {
      const effect = PERMANENT_UPGRADES[id].effect;
      if (effect.type === 'startingGenerators') {
        expect(GENERATORS[effect.generator].era).toBe(ERA_IDS[0]);
      }
    }
  });

  it('constant levels are a symmetric-ish integer range around 0', () => {
    expect(Number.isInteger(CONSTANT_LEVELS.min)).toBe(true);
    expect(Number.isInteger(CONSTANT_LEVELS.max)).toBe(true);
    expect(CONSTANT_LEVELS.min).toBeLessThan(0);
    expect(CONSTANT_LEVELS.max).toBeGreaterThan(0);
  });

  it('the singularity gain grows with production but sublinearly', () => {
    expect(D(SINGULARITY_GAIN.k).gt(0)).toBe(true);
    expect(D(SINGULARITY_GAIN.p).gt(0)).toBe(true);
    expect(D(SINGULARITY_GAIN.p).lte(1)).toBe(true);
  });
});
