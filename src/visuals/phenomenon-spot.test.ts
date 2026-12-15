import { ERA_IDS, PHENOMENON_SLOTS, UPGRADES, phenomenaEra } from '@/engine';
import { makeState } from '@/engine/testing';
import { COSMOS_SKSL } from './cosmos/scene-shader';
import {
  PHENOMENON_BODY_RADIUS_DP,
  PHENOMENON_BODY_SCALE,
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

  it('derives a stable, unique id from the universe and the number of the phenomenon', () => {
    expect(phenomenonSeed(0, 3)).toBe(phenomenonSeed(0, 3));
    expect(phenomenonSeed(0, 3)).not.toBe(phenomenonSeed(1, 3));
    expect(phenomenonSeed(0, 3)).not.toBe(phenomenonSeed(0, 4));
    // Único dentro de cada universo, y entre universos mientras no pasen de 100003 fenómenos.
    const ids = new Set<number>();
    for (let crunches = 0; crunches < 40; crunches++) {
      for (let n = 1; n <= 500; n++) ids.add(phenomenonSeed(crunches, n));
    }
    expect(ids.size).toBe(40 * 500);
    for (const id of ids) {
      expect(Number.isInteger(id)).toBe(true);
      // Sin signo: las vistas previas usan negativos y no chocan.
      expect(id).toBeGreaterThanOrEqual(0);
    }
  });

  /** La zona más angosta y baja razonable (dp). */
  const ZONE = { width: 360, height: 560 };
  const spotsOf = (seed: number) =>
    Array.from({ length: PHENOMENON_SLOTS }, (_, slot) => ({
      slot,
      ...phenomenonSpot(phenomenonSeed(seed % 7, seed), slot),
    }));

  it('places each phenomenon inside its own quadrant', () => {
    const range = (slot: number) => ({
      x: slot % 2 === 0 ? [0.18, 0.34] : [0.66, 0.82],
      y: slot < 2 ? [0.25, 0.4] : [0.6, 0.75],
    });
    for (let seed = 0; seed < 400; seed++) {
      for (const spot of spotsOf(seed)) {
        const r = range(spot.slot);
        expect(spot.x).toBeGreaterThanOrEqual(r.x[0] - 1e-9);
        expect(spot.x).toBeLessThanOrEqual(r.x[1] + 1e-9);
        expect(spot.y).toBeGreaterThanOrEqual(r.y[0] - 1e-9);
        expect(spot.y).toBeLessThanOrEqual(r.y[1] + 1e-9);
      }
    }
    expect(phenomenonSpot(42, 1)).toEqual(phenomenonSpot(42, 1));
    expect(phenomenonSpot(42, 1)).not.toEqual(phenomenonSpot(43, 1));
    expect(phenomenonSpot(42, 1)).not.toEqual(phenomenonSpot(42, 2));
  });

  it('the body size used for the layout is the cloud body of the shader', () => {
    const scale = Number(COSMOS_SKSL.match(/PHEN_SCALE_CLOUD = ([\d.]+);/)![1]);
    const body = Number(COSMOS_SKSL.match(/smoothstep\(r \* 0\.45, r \* ([\d.]+), dist\)/)![1]);
    expect(PHENOMENON_BODY_SCALE).toBeCloseTo(scale * body);
    expect(PHENOMENON_BODY_RADIUS_DP).toBeCloseTo(PHENOMENON_RADIUS_DP * scale * body);
  });

  it('centres of neighbouring quadrants are always farther apart than one cloud body radius', () => {
    // Un fenómeno nunca tiene el centro de otro dentro de su cuerpo, así que no se ven como uno.
    for (let seed = 0; seed < 600; seed++) {
      const spots = spotsOf(seed);
      for (let a = 0; a < spots.length; a++) {
        for (let b = a + 1; b < spots.length; b++) {
          const dx = (spots[a].x - spots[b].x) * ZONE.width;
          const dy = (spots[a].y - spots[b].y) * ZONE.height;
          expect(Math.hypot(dx, dy)).toBeGreaterThan(PHENOMENON_BODY_RADIUS_DP);
        }
      }
    }
  });

  it('nothing is cut at the edges of a 360 dp wide zone: the body fits inside', () => {
    for (let seed = 0; seed < 600; seed++) {
      for (const spot of spotsOf(seed)) {
        expect(spot.x * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
        expect((1 - spot.x) * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
        expect(spot.y * ZONE.height).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
        expect((1 - spot.y) * ZONE.height).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
      }
    }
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
