import {
  ERAS,
  ERA_GATE_UPGRADES,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATORS,
  PROJECTS,
  RESOURCES,
  UPGRADES,
  UPGRADE_IDS,
  type Condition,
  type EraId,
  type UpgradeId,
} from './content';
import { buyEra, buyProject, canBuyEra, canBuyProject } from './actions';
import { missingGateUpgrades } from './era-gate';
import { eraResources, gateUpgrades, makeState } from './testing';

const order = (era: EraId) => ERAS[era].order;

const lastEra = ERA_IDS[ERA_IDS.length - 1];

describe('ERA_GATE_UPGRADES', () => {
  it('has no repeats and follows the order of UPGRADE_IDS', () => {
    expect(new Set(ERA_GATE_UPGRADES).size).toBe(ERA_GATE_UPGRADES.length);
    expect(ERA_GATE_UPGRADES).toEqual(UPGRADE_IDS.filter((id) => ERA_GATE_UPGRADES.includes(id)));
  });

  it('every upgrade needs only its own era or an earlier one, and is reachable without opening the next', () => {
    const eraOf = {
      generator: (id: keyof typeof GENERATORS) => GENERATORS[id].era,
      resource: (id: keyof typeof RESOURCES) => RESOURCES[id].era,
      upgrade: (id: UpgradeId) => UPGRADES[id].era,
    };
    const condition = (c: Condition): EraId | null => {
      switch (c.type) {
        case 'generatorAtLeast':
          return eraOf.generator(c.generator);
        case 'resourceAtLeast':
          return eraOf.resource(c.resource);
        case 'upgradeOwned':
          return eraOf.upgrade(c.upgrade);
        default:
          return null;
      }
    };
    for (const id of ERA_GATE_UPGRADES) {
      const def = UPGRADES[id];
      expect(['permanentOwned', 'projectOwned']).not.toContain(def.unlock.type);
      const unlockEra = condition(def.unlock);
      if (unlockEra !== null) expect(order(unlockEra)).toBeLessThanOrEqual(order(def.era));
      expect(order(eraOf.resource(def.cost.resource))).toBeLessThanOrEqual(order(def.era));
    }
  });
});

describe('missingGateUpgrades', () => {
  const all = (...except: UpgradeId[]) =>
    gateUpgrades('stellar').filter((id) => !except.includes(id));

  it('lists the mandatory upgrades of the era that are not owned', () => {
    const s = makeState({ era: 'stellar', upgrades: all('starburst') });
    expect(missingGateUpgrades(s, 'stellar')).toEqual(['starburst']);
    expect(missingGateUpgrades(makeState({ era: 'stellar', upgrades: all() }), 'stellar')).toEqual(
      [],
    );
  });

  it('counts one whose own unlock is not met yet', () => {
    const s = makeState({ era: 'stellar' });
    expect(s.unlocked.upgrades).not.toContain('starburst');
    expect(missingGateUpgrades(s, 'stellar')).toContain('starburst');
  });

  it('skips one whose unlock is a furthestEraAtLeast not met, and asks for it once met', () => {
    const id = 'starburst';
    const original = UPGRADES[id];
    const patched = { ...original, unlock: { type: 'furthestEraAtLeast', era: 'livingEarth' } };
    (UPGRADES as Record<string, unknown>)[id] = patched;
    try {
      const fresh = makeState({ era: 'stellar', upgrades: all(id) });
      expect(missingGateUpgrades(fresh, 'stellar')).toEqual([]);
      const veteran = makeState({
        era: 'stellar',
        upgrades: all(id),
        prestige: { furthestEra: order('livingEarth') },
      });
      expect(missingGateUpgrades(veteran, 'stellar')).toEqual([id]);
    } finally {
      (UPGRADES as Record<string, unknown>)[id] = original;
    }
  });
});

describe('canBuyEra with mandatory upgrades', () => {
  const rich = (upgrades: UpgradeId[]) =>
    makeState({ era: 'stellar', resources: eraResources('galactic'), upgrades });

  it('needs every mandatory upgrade of the previous era, however rich', () => {
    const missing = gateUpgrades('stellar').filter((id) => id !== 'starburst');
    expect(canBuyEra(rich(missing), 'galactic')).toBe(false);
    const state = rich(missing);
    expect(buyEra(state, 'galactic')).toBe(state);
    expect(canBuyEra(rich(gateUpgrades('stellar')), 'galactic')).toBe(true);
  });

  it('the first era has no previous era to gate: opening the second needs its own upgrades only', () => {
    const resources = eraResources('nucleosynthesis');
    expect(canBuyEra(makeState({ era: 'quantum', resources }), 'nucleosynthesis')).toBe(false);
    const open = makeState({ era: 'quantum', resources, upgrades: gateUpgrades('quantum') });
    expect(canBuyEra(open, 'nucleosynthesis')).toBe(true);
    expect(canBuyEra(open, ERA_IDS[0])).toBe(false);
  });
});

describe('canBuyProject with mandatory upgrades', () => {
  const cost = PROJECTS[FINAL_PROJECT].cost;
  const state = (upgrades: UpgradeId[]) =>
    makeState({ era: lastEra, resources: { [cost.resource]: cost.amount }, upgrades });

  it('is the first cell, and needs the last era upgrades', () => {
    expect(FINAL_PROJECT).toBe('firstCell');
    const missing = gateUpgrades(lastEra).filter((id) => id !== 'primordialSoup');
    expect(state(missing).unlocked.projects).toContain(FINAL_PROJECT);
    expect(canBuyProject(state(missing), FINAL_PROJECT)).toBe(false);
    const s = state(missing);
    expect(buyProject(s, FINAL_PROJECT)).toBe(s);
    expect(canBuyProject(state(gateUpgrades(lastEra)), FINAL_PROJECT)).toBe(true);
  });
});
