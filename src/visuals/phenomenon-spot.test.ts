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
  PHENOMENON_DRIFT_SECONDS,
  PLANET_SPOT_RADIUS,
  phenomenonDrift,
  phenomenonMoves,
  phenomenonOnScene,
  phenomenonSeed,
  phenomenonSpot,
} from './phenomenon-spot';

describe('phenomenon-spot', () => {
  it('every era has phenomena with a visual kind the shader draws', () => {
    expect(PHENOMENON_ERAS).toEqual(ERA_IDS);
    // Cada era tiene el suyo: el cuásar, el cometa, el meteorito y la tormenta en las nuevas.
    expect(ERA_IDS.map((era) => PHENOMENON_KIND[era])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(phenomenonMoves(PHENOMENON_KIND.livingEarth)).toBe(false);
    expect(new Set(ERA_IDS.slice(0, 3).map((era) => PHENOMENON_KIND[era])).size).toBe(3);
  });

  it('the comet falls towards the centre along at most 90 dp, centred on its spot, inside the touch radius', () => {
    expect(phenomenonMoves(PHENOMENON_KIND.solar)).toBe(true);
    expect(phenomenonMoves(PHENOMENON_KIND.galactic)).toBe(false);
    expect(phenomenonDrift(PHENOMENON_KIND.galactic, 3)).toBe(0);
    const comet = PHENOMENON_KIND.solar;
    const start = phenomenonDrift(comet, 0) * PHENOMENON_RADIUS_DP;
    const end = phenomenonDrift(comet, PHENOMENON_DRIFT_SECONDS) * PHENOMENON_RADIUS_DP;
    expect(end - start).toBeLessThanOrEqual(90);
    expect(start).toBeCloseTo(-end);
    expect(Math.max(-start, end)).toBeLessThan(PHENOMENON_HIT_DP);
    expect(phenomenonDrift(comet, PHENOMENON_DRIFT_SECONDS / 2)).toBe(0);
    expect(phenomenonDrift(comet, 99)).toBe(phenomenonDrift(comet, PHENOMENON_DRIFT_SECONDS));
  });

  it('the meteorite also falls, along the same path as the comet', () => {
    expect(phenomenonMoves(PHENOMENON_KIND.planet)).toBe(true);
    expect(phenomenonDrift(PHENOMENON_KIND.planet, 0)).toBe(
      phenomenonDrift(PHENOMENON_KIND.solar, 0),
    );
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

  describe('on the planet scene', () => {
    const planetSpots = (seed: number) =>
      Array.from({ length: PHENOMENON_SLOTS }, (_, slot) => ({
        slot,
        ...phenomenonSpot(phenomenonSeed(seed % 7, seed), slot, 'planet'),
      }));
    /** Del centro de la zona, en dp. */
    const offset = (s: { x: number; y: number }) => ({
      x: (s.x - 0.5) * ZONE.width,
      y: (s.y - 0.5) * ZONE.height,
    });

    it('the four spots sit on the rim of the globe, so the meteorite ends its fall over it', () => {
      const rim = PLANET_SPOT_RADIUS * ZONE.width;
      for (let seed = 0; seed < 400; seed++) {
        for (const spot of planetSpots(seed)) {
          const o = offset(spot);
          expect(Math.hypot(o.x, o.y)).toBeCloseTo(rim, 6);
          const end =
            Math.hypot(o.x, o.y) -
            phenomenonDrift(PHENOMENON_KIND.planet, 99) * PHENOMENON_RADIUS_DP;
          expect(end).toBeLessThan(rim - 30);
        }
      }
    });

    it('each spot stays in its own quadrant, apart from the others and away from the edges', () => {
      for (let seed = 0; seed < 600; seed++) {
        const spots = planetSpots(seed);
        for (const spot of spots) {
          const o = offset(spot);
          expect(o.x < 0).toBe(spot.slot % 2 === 0);
          expect(o.y < 0).toBe(spot.slot < 2);
          expect(spot.x * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
          expect((1 - spot.x) * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
          expect(spot.y).toBeGreaterThanOrEqual(0.25);
        }
        for (let a = 0; a < spots.length; a++) {
          for (let b = a + 1; b < spots.length; b++) {
            const oa = offset(spots[a]);
            const ob = offset(spots[b]);
            expect(Math.hypot(oa.x - ob.x, oa.y - ob.y)).toBeGreaterThan(PHENOMENON_BODY_RADIUS_DP);
          }
        }
      }
    });

    it('on the living Earth all four fall on the planet, below the horizon, each in its quadrant', () => {
      for (let seed = 0; seed < 600; seed++) {
        const spots = Array.from({ length: PHENOMENON_SLOTS }, (_, slot) => ({
          slot,
          ...phenomenonSpot(phenomenonSeed(seed % 7, seed), slot, 'livingEarth'),
        }));
        for (const spot of spots) {
          expect(spot.y).toBeGreaterThan(0.54);
          expect(spot.y).toBeLessThan(0.8);
          expect(spot.x < 0.5).toBe(spot.slot % 2 === 0);
          expect(spot.y < 0.6).toBe(spot.slot < 2);
          expect(spot.x * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
          expect((1 - spot.x) * ZONE.width).toBeGreaterThanOrEqual(PHENOMENON_BODY_RADIUS_DP);
        }
        for (let a = 0; a < spots.length; a++) {
          for (let b = a + 1; b < spots.length; b++) {
            const dx = (spots[a].x - spots[b].x) * ZONE.width;
            const dy = (spots[a].y - spots[b].y) * ZONE.height;
            expect(Math.hypot(dx, dy)).toBeGreaterThan(PHENOMENON_BODY_RADIUS_DP);
          }
        }
      }
    });

    it('on the living Earth the whole storm cloud stays over the planet in tall and wide zones', () => {
      // El horizonte del shader (en fracción de la zona) sube con el ancho/alto; la nube de la tormenta
      // se extiende unos 50 dp sobre su centro. Con el peor caso (factor 1) todo tiene que seguir abajo.
      const CLOUD_REACH_DP = 50;
      for (const zone of [
        { width: 360, height: 500 },
        { width: 360, height: 560 },
        { width: 360, height: 720 },
        { width: 411, height: 890 },
      ]) {
        const horizon = 0.5 - 0.153 * (zone.width / zone.height);
        for (let seed = 0; seed < 600; seed++) {
          for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
            const spot = phenomenonSpot(phenomenonSeed(seed % 7, seed), slot, 'livingEarth');
            expect(spot.y * zone.height - CLOUD_REACH_DP).toBeGreaterThan(horizon * zone.height);
          }
        }
      }
    });

    it('other scenes keep the quadrants', () => {
      expect(phenomenonSpot(42, 1, 'solar')).toEqual(phenomenonSpot(42, 1));
    });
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
    expect(phenomenonOnScene('stellar', 'galactic')).toBe(true);
    expect(phenomenonOnScene('planet', 'livingEarth')).toBe(true);
    expect(phenomenonOnScene('solar', 'galactic')).toBe(false);
    expect(phenomenonOnScene('quantum', 'planet')).toBe(true);
    expect(phenomenonOnScene('stellar', 'quantum')).toBe(false);
    expect(phenomenonOnScene('nucleosynthesis', 'quantum')).toBe(false);
  });
});
