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
import { buyEra, buyProject, buyUpgrade, canBuyEra, canBuyProject, canBuyUpgrade } from './actions';
import { missingGateUpgrades } from './era-gate';
import { eraResources, gateUpgrades, makeState } from './testing';

const order = (era: EraId) => ERAS[era].order;

const lastEra = ERA_IDS[ERA_IDS.length - 1];

describe('ERA_GATE_UPGRADES', () => {
  it('has no repeats and follows the order of UPGRADE_IDS', () => {
    expect(new Set(ERA_GATE_UPGRADES).size).toBe(ERA_GATE_UPGRADES.length);
    expect(ERA_GATE_UPGRADES).toEqual(UPGRADE_IDS.filter((id) => ERA_GATE_UPGRADES.includes(id)));
  });

  /** La era que pide una condición (null si no depende de contenido de una era). Exhaustivo. */
  const conditionEra = (c: Condition): EraId | null => {
    switch (c.type) {
      case 'generatorAtLeast':
        return GENERATORS[c.generator].era;
      case 'resourceAtLeast':
        return RESOURCES[c.resource].era;
      case 'upgradeOwned':
        return UPGRADES[c.upgrade].era;
      case 'always':
      case 'permanentOwned':
      case 'projectOwned':
      case 'furthestEraAtLeast':
        return null;
    }
  };

  it('every upgrade needs only its own era or an earlier one, and no permanent or project', () => {
    for (const id of ERA_GATE_UPGRADES) {
      const def = UPGRADES[id];
      expect(['permanentOwned', 'projectOwned']).not.toContain(def.unlock.type);
      const unlockEra = conditionEra(def.unlock);
      if (unlockEra !== null) expect(order(unlockEra)).toBeLessThanOrEqual(order(def.era));
      expect(order(RESOURCES[def.cost.resource].era)).toBeLessThanOrEqual(order(def.era));
    }
  });

  it('no unlock chain reaches an upgrade that waits for a later universe', () => {
    for (const id of ERA_GATE_UPGRADES) {
      const seen = new Set<UpgradeId>();
      // Se sigue la cadena de lo que la mejora pide, no su propio desbloqueo.
      const own: Condition = UPGRADES[id].unlock;
      let current: UpgradeId | null = own.type === 'upgradeOwned' ? own.upgrade : null;
      while (current !== null && !seen.has(current)) {
        seen.add(current);
        const unlock: Condition = UPGRADES[current].unlock;
        expect(unlock.type).not.toBe('furthestEraAtLeast');
        current = unlock.type === 'upgradeOwned' ? unlock.upgrade : null;
      }
    }
  });

  it('a gate upgrade that is still locked is listed, becomes buyable inside its era, and then opens the next', () => {
    const id: UpgradeId = 'strongerFluctuations';
    const cost = UPGRADES[id].cost;
    const rest = gateUpgrades('quantum').filter((u) => u !== id);
    const resources = { ...eraResources('nucleosynthesis'), [cost.resource]: cost.amount };
    // Sin su desbloqueo (5 fluctuaciones): se pide igual, y no se puede comprar.
    let s = makeState({ era: 'quantum', resources, upgrades: rest });
    expect(s.unlocked.upgrades).not.toContain(id);
    expect(missingGateUpgrades(s, 'quantum')).toEqual([id]);
    expect(canBuyEra(s, 'nucleosynthesis')).toBe(false);
    expect(canBuyUpgrade(s, id)).toBe(false);
    // Se cumple su desbloqueo sin salir de la era: se puede comprar, y con eso se abre la siguiente.
    s = makeState({ era: 'quantum', resources, upgrades: rest, generators: { fluctuation: 5 } });
    expect(canBuyUpgrade(s, id)).toBe(true);
    s = buyUpgrade(s, id);
    expect(missingGateUpgrades(s, 'quantum')).toEqual([]);
    expect(canBuyEra(s, 'nucleosynthesis')).toBe(true);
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
    const id: UpgradeId = 'habitableZone';
    expect(UPGRADES[id].unlock).toEqual({ type: 'furthestEraAtLeast', era: 'livingEarth' });
    const fresh = makeState({
      era: 'solar',
      upgrades: gateUpgrades('solar').filter((u) => u !== id),
    });
    expect(missingGateUpgrades(fresh, 'solar')).toEqual([]);
    const veteran = makeState({
      era: 'solar',
      upgrades: gateUpgrades('solar').filter((u) => u !== id),
      prestige: { furthestEra: order('livingEarth') },
    });
    expect(missingGateUpgrades(veteran, 'solar')).toEqual([id]);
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
