import { D } from '../decimal';
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  MILESTONES,
  MILESTONE_IDS,
  PROJECTS,
  PROJECT_IDS,
  RESOURCES,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
} from './index';

describe('content integrity', () => {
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

  it('upgrades have positive cost and multiplier factors > 1', () => {
    for (const id of UPGRADE_IDS) {
      const def = UPGRADES[id];
      expect(D(def.cost.amount).gt(0)).toBe(true);
      expect(D(def.effect.factor).gt(1)).toBe(true);
    }
  });

  it('milestones are keyed by id, with exactly one recombination and one mvpComplete event', () => {
    for (const id of MILESTONE_IDS) expect(MILESTONES[id].id).toBe(id);
    const events = MILESTONE_IDS.map((id) => MILESTONES[id].event).filter(Boolean);
    expect(events.sort()).toEqual(['mvpComplete', 'recombination']);
  });

  it('era order values are unique', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    expect(new Set(orders).size).toBe(orders.length);
  });
});
