import { ERA_IDS, frontierEra } from '@/engine';
import { makeState } from '@/engine/testing';
import {
  PHENOMENON_ERAS,
  PHENOMENON_HIT_DP,
  PHENOMENON_KIND,
  PHENOMENON_RADIUS_DP,
  isOnPhenomenon,
  isPhenomenonEra,
  phenomenonOnScene,
  phenomenonSeed,
  phenomenonSpot,
} from './phenomenon-spot';

describe('phenomenon-spot', () => {
  it('has one visual kind per era with generators, and none for the planet', () => {
    expect(PHENOMENON_ERAS).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(new Set(PHENOMENON_ERAS.map((era) => PHENOMENON_KIND[era])).size).toBe(3);
    expect(isPhenomenonEra('stellar')).toBe(true);
    expect(isPhenomenonEra('planet')).toBe(false);
  });

  it('touches generously: the hit radius is at least 48 dp and wider than the drawn glow', () => {
    expect(PHENOMENON_HIT_DP).toBeGreaterThanOrEqual(48);
    expect(PHENOMENON_HIT_DP).toBeGreaterThan(PHENOMENON_RADIUS_DP);
  });

  it('derives a stable seed from the universe and the moment it appeared', () => {
    expect(phenomenonSeed(0, 33)).toBe(phenomenonSeed(0, 33));
    expect(phenomenonSeed(0, 33)).not.toBe(phenomenonSeed(1, 33));
    expect(phenomenonSeed(0, 33)).not.toBe(phenomenonSeed(0, 34));
    expect(Number.isInteger(phenomenonSeed(5, 1234.5678))).toBe(true);
    expect(phenomenonSeed(5, 1234.5678)).toBeGreaterThanOrEqual(0);
  });

  it('places the phenomenon away from the edges and the HUD, the same way every time', () => {
    for (let seed = 0; seed < 500; seed++) {
      const spot = phenomenonSpot(phenomenonSeed(seed % 7, seed * 13.7));
      expect(spot.x).toBeGreaterThanOrEqual(0.2);
      expect(spot.x).toBeLessThanOrEqual(0.8);
      expect(spot.y).toBeGreaterThanOrEqual(0.25);
      expect(spot.y).toBeLessThanOrEqual(0.75);
    }
    expect(phenomenonSpot(42)).toEqual(phenomenonSpot(42));
    expect(phenomenonSpot(42)).not.toEqual(phenomenonSpot(43));
  });

  it('a tap catches it within the hit radius and not outside', () => {
    const center = { x: 100, y: 200 };
    expect(isOnPhenomenon({ x: 100, y: 200 }, center)).toBe(true);
    expect(isOnPhenomenon({ x: 100 + PHENOMENON_HIT_DP - 1, y: 200 }, center)).toBe(true);
    expect(isOnPhenomenon({ x: 100, y: 200 + PHENOMENON_HIT_DP + 1 }, center)).toBe(false);
  });
});

describe('phenomenonOnScene', () => {
  it('matches the engine: the frontier-era phenomenon belongs to the scene of each era', () => {
    for (const sceneEra of ERA_IDS) {
      const frontier = frontierEra(makeState({ era: sceneEra }));
      expect(frontier).not.toBeNull();
      // Lo que el engine genera en esa escena se dibuja y se caza en ella...
      expect(phenomenonOnScene(frontier!, sceneEra)).toBe(true);
      // ...y ningún otro fenómeno.
      for (const era of ERA_IDS) {
        if (era !== frontier) expect(phenomenonOnScene(era, sceneEra)).toBe(false);
      }
    }
  });

  it('the planet scene keeps the stellar phenomena, and nothing else crosses scenes', () => {
    expect(phenomenonOnScene('stellar', 'planet')).toBe(true);
    expect(phenomenonOnScene('quantum', 'nucleosynthesis')).toBe(false);
    expect(phenomenonOnScene('stellar', 'quantum')).toBe(false);
  });
});
