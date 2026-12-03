import { D } from '../decimal';
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  RESOURCES,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
} from './index';

describe('content integrity', () => {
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

  it('upgrades have positive cost and multiplier factors > 1', () => {
    for (const id of UPGRADE_IDS) {
      const def = UPGRADES[id];
      expect(D(def.cost.amount).gt(0)).toBe(true);
      expect(D(def.effect.factor).gt(1)).toBe(true);
    }
  });

  it('era order values are unique', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    expect(new Set(orders).size).toBe(orders.length);
  });
});
