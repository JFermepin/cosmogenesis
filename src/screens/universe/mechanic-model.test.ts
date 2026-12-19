import { UPGRADES } from '@/engine';
import { MECHANIC_UPGRADES, mechanicsOfEra } from './mechanic-model';

describe('mechanicsOfEra', () => {
  it('returns only the selected era mechanic', () => {
    const eras = [...new Set(MECHANIC_UPGRADES.map((id) => UPGRADES[id].era))];
    expect(eras.length).toBeGreaterThan(1);
    const [a, b] = eras;
    const ofA = MECHANIC_UPGRADES.find((id) => UPGRADES[id].era === a)!;
    const ofB = MECHANIC_UPGRADES.find((id) => UPGRADES[id].era === b)!;
    expect(mechanicsOfEra([ofA, ofB], a)).toEqual(
      MECHANIC_UPGRADES.filter((id) => [ofA, ofB].includes(id) && UPGRADES[id].era === a),
    );
    expect(mechanicsOfEra([ofA, ofB], a)).not.toContain(ofB);
    expect(mechanicsOfEra([], a)).toEqual([]);
  });
});
