import {
  ERA_RESOURCES,
  GENERATORS_BY_ERA,
  PROJECTS_BY_ERA,
  TAP_RESOURCE_BY_ERA,
  UPGRADES_BY_ERA,
} from './by-era';
import { GENERATOR_IDS, UPGRADE_IDS } from './ids';
import { UPGRADES } from './upgrades';

describe('content grouped by era', () => {
  it('taps the first resource of each era', () => {
    expect(TAP_RESOURCE_BY_ERA).toEqual({
      quantum: 'energy',
      nucleosynthesis: 'hydrogen',
      stellar: 'gas',
      galactic: 'darkMatter',
      solar: 'dust',
      planet: 'magma',
      livingEarth: 'water',
    });
  });

  it('groups generators by era in content order', () => {
    expect(GENERATORS_BY_ERA.quantum).toEqual(['fluctuation', 'quarkField', 'confinement']);
    expect(GENERATORS_BY_ERA.planet).toEqual(['bombardment', 'ironCore', 'crust', 'volcano']);
    const all = Object.values(GENERATORS_BY_ERA).flat();
    expect(all.sort()).toEqual([...GENERATOR_IDS].sort());
  });

  it('groups upgrades and projects by era', () => {
    expect(UPGRADES_BY_ERA.galactic[0]).toBe('rProcess');
    expect(UPGRADES_BY_ERA.galactic).toContain('kilonova');
    expect(Object.values(UPGRADES_BY_ERA).flat().length).toBe(UPGRADE_IDS.length);
    expect(PROJECTS_BY_ERA.planet).toEqual(['rockyPlanet']);
    expect(PROJECTS_BY_ERA.quantum).toEqual([]);
  });

  it('lists the resources each era spends or produces, in content order', () => {
    expect(ERA_RESOURCES.quantum).toEqual(['energy', 'quark', 'hadron']);
    expect(ERA_RESOURCES.nucleosynthesis).toEqual(['hadron', 'hydrogen', 'helium', 'atom']);
    expect(ERA_RESOURCES.stellar).toEqual([
      'atom',
      'gas',
      'star',
      'carbon',
      'oxygen',
      'heavyElement',
    ]);
    expect(ERA_RESOURCES.planet).toEqual(['protoplanet', 'magma', 'iron', 'rock', 'vapor']);
  });

  it("shows every upgrade's cost resource in its era's resource bar", () => {
    for (const id of UPGRADE_IDS) {
      expect(ERA_RESOURCES[UPGRADES[id].era]).toContain(UPGRADES[id].cost.resource);
    }
  });
});
