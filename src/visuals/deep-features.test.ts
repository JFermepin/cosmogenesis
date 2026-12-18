import { ERA_IDS, GENERATORS_BY_ERA } from '@/engine';
import { FEATURE_SPOTS, featureId, featureLevel, featureSpot, isDeepEra } from './deep-features';

describe('features of the new eras', () => {
  it('only the four new eras are drawn by the deep program', () => {
    expect(ERA_IDS.filter(isDeepEra)).toEqual(['galactic', 'solar', 'planet', 'livingEarth']);
  });

  it('grows fast at first: 10 units 40 %, 25 units 60 %, 50 units 80 %, 100 units all', () => {
    expect(featureLevel(0)).toBe(0);
    expect(featureLevel(10)).toBeCloseTo(0.4);
    expect(featureLevel(25)).toBeCloseTo(0.6);
    expect(featureLevel(50)).toBeCloseTo(0.8);
    expect(featureLevel(100)).toBe(1);
    expect(featureLevel(5)).toBeCloseTo(0.2);
    expect(featureLevel(75)).toBeCloseTo(0.9);
    expect(featureLevel(5000)).toBe(1);
  });

  it('never breaks with a bad count', () => {
    expect(featureLevel(-3)).toBe(0);
    expect(featureLevel(Number.NaN)).toBe(0);
  });

  it('names the hidden feature after its generator', () => {
    expect(featureId('darkHalo')).toBe('feature:darkHalo');
  });

  it('gives every generator of the eras with a scene a spot inside the cosmos zone', () => {
    for (const id of [
      ...GENERATORS_BY_ERA.galactic,
      ...GENERATORS_BY_ERA.solar,
      ...GENERATORS_BY_ERA.planet,
      ...GENERATORS_BY_ERA.livingEarth,
    ]) {
      const spot = FEATURE_SPOTS[id]!;
      expect(spot.x).toBeGreaterThan(0.05);
      expect(spot.x).toBeLessThan(0.95);
      expect(spot.y).toBeGreaterThan(0.05);
      expect(spot.y).toBeLessThan(0.95);
    }
    expect(featureSpot('galaxyMerger')).toEqual(FEATURE_SPOTS.galaxyMerger);
  });
});
