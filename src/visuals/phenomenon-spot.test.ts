import { ERA_IDS, UPGRADES, phenomenaEra } from '@/engine';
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
  it('matches the engine: what it can generate on a scene is drawn and caught there', () => {
    for (const sceneEra of ERA_IDS) {
      for (const era of PHENOMENON_ERAS) {
        // Estado con esa era en escena y los fenómenos de `era` comprados (si esa era está abierta).
        const upgrade = Object.values(UPGRADES).find(
          (u) => u.effect.type === 'phenomena' && u.effect.era === era,
        )!;
        const state = makeState({ era: sceneEra, upgrades: [upgrade.id] });
        const generated = phenomenaEra(state);
        if (state.unlocked.eras.includes(era)) {
          // Con la mejora de `era` como única, el engine genera esos fenómenos en esa escena...
          expect(generated).toBe(era);
          // ...y la escena los dibuja y los caza.
          expect(phenomenonOnScene(era, sceneEra)).toBe(true);
        } else {
          // Una era que todavía no se abrió no genera nada, y su fenómeno no se dibuja antes.
          expect(generated).toBeNull();
          expect(phenomenonOnScene(era, sceneEra)).toBe(false);
        }
      }
    }
  });

  it('earlier phenomena stay on later scenes, later ones never show on earlier scenes', () => {
    expect(phenomenonOnScene('quantum', 'nucleosynthesis')).toBe(true);
    expect(phenomenonOnScene('nucleosynthesis', 'stellar')).toBe(true);
    expect(phenomenonOnScene('stellar', 'planet')).toBe(true);
    expect(phenomenonOnScene('quantum', 'planet')).toBe(true);
    expect(phenomenonOnScene('stellar', 'quantum')).toBe(false);
    expect(phenomenonOnScene('nucleosynthesis', 'quantum')).toBe(false);
  });
});
