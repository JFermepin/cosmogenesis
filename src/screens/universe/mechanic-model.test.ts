import { UPGRADES } from '@/engine';
import { MECHANIC_UPGRADES, mechanicsOfEra } from './mechanic-model';

describe('mechanicsOfEra', () => {
  it('returns only the selected era mechanic', () => {
    const galactic = MECHANIC_UPGRADES.find((id) => UPGRADES[id].era === 'galactic')!;
    const solar = MECHANIC_UPGRADES.find((id) => UPGRADES[id].era === 'solar')!;
    const owned = [galactic, solar];
    const forSolar = mechanicsOfEra(owned, 'solar');
    expect(forSolar.length).toBeGreaterThan(0);
    expect(forSolar.every((id) => UPGRADES[id].era === 'solar')).toBe(true);
    expect(forSolar).toContain(solar);
    expect(forSolar).not.toContain(galactic);
    expect(mechanicsOfEra(owned, 'galactic')).not.toContain(solar);
    expect(mechanicsOfEra([], 'solar')).toEqual([]);
  });
});
