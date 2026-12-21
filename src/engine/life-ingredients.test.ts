/** Las tres mejoras de los ingredientes de la vida: Zona habitable, Campo magnético y Mareas. */
import { ERAS, ERA_GATE_UPGRADES, UPGRADES, UPGRADE_IDS, type UpgradeId } from './content';
import { buyUpgrade } from './actions';
import { generatorMultiplier } from './formulas';
import { missingGateUpgrades } from './era-gate';
import { bigCrunch } from './prestige';
import { effectOf, gateUpgrades, makeState } from './testing';

const order = (era: keyof typeof ERAS) => ERAS[era].order;

describe('life ingredient upgrades', () => {
  it.each([
    ['habitableZone', 'splitComet'],
    ['magneticField', 'lateBombardment'],
    ['tides', 'primordialSoup'],
  ] as const)('%s follows %s in UPGRADE_IDS and is mandatory', (id, previous) => {
    expect(UPGRADE_IDS.indexOf(id)).toBe(UPGRADE_IDS.indexOf(previous) + 1);
    expect(ERA_GATE_UPGRADES).toContain(id);
  });

  it('copies the cost of the upgrade it is modelled on', () => {
    const same: [UpgradeId, UpgradeId][] = [
      ['habitableZone', 'nearbySupernova'],
      ['magneticField', 'theia'],
      ['tides', 'selfCopy'],
    ];
    for (const [id, model] of same) expect(UPGRADES[id].cost).toEqual(UPGRADES[model].cost);
  });

  it('habitableZone adds 2% of rainfall per planetary embryo', () => {
    const effect = effectOf('habitableZone', 'generatorSynergy');
    const generators = { planetEmbryo: 10, rainfall: 1 };
    const without = makeState({ era: 'solar', generators });
    const bought = makeState({ era: 'solar', generators, upgrades: ['habitableZone'] });
    const ratio = generatorMultiplier(bought, effect.target)
      .div(generatorMultiplier(without, effect.target))
      .toNumber();
    expect(ratio).toBeCloseTo(1.2, 9);
  });
});

describe('habitableZone waits for a universe that reached the Living Earth', () => {
  it('is not unlocked nor asked for in the universe that first reaches it, but is in the next', () => {
    const first = makeState({
      era: 'livingEarth',
      starsProduced: 1e6,
      generators: { dwarfGalaxy: 1 },
      prestige: { furthestEra: order('planet') },
    });
    // En ese universo, aun con la Tierra viva abierta, la furthestEra es la del universo anterior.
    expect(first.unlocked.upgrades).not.toContain('habitableZone');
    expect(missingGateUpgrades(first, 'solar')).not.toContain('habitableZone');

    const crunched = bigCrunch(first);
    expect(crunched.prestige.furthestEra).toBe(order('livingEarth'));
    const next = makeState({
      era: 'solar',
      upgrades: gateUpgrades('solar').filter((id) => id !== 'habitableZone'),
      prestige: { furthestEra: crunched.prestige.furthestEra },
    });
    expect(next.unlocked.upgrades).toContain('habitableZone');
    expect(missingGateUpgrades(next, 'solar')).toEqual(['habitableZone']);
    const cost = UPGRADES.habitableZone.cost;
    const rich = {
      ...next,
      resources: {
        ...next.resources,
        [cost.resource]: next.resources[cost.resource].add(cost.amount),
      },
    };
    expect(missingGateUpgrades(buyUpgrade(rich, 'habitableZone'), 'solar')).toEqual([]);
  });
});
