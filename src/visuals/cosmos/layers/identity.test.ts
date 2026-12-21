// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import type { UpgradeId } from '@/engine';
import type { Actor } from '../../actors';
import { LAYER_FADE_SECONDS, SCENE_LAYERS } from '../../scene-layers';
import { createBatches } from '../points';
import {
  COSMOS_SKSL,
  IDENTITY_LIGHTS,
  IDENTITY_UNIFORM_FLOATS,
  LAYER_TIME_PERIOD,
} from '../scene-shader';
import { INITIAL_SCENE_INPUT, type SceneInput } from '../types';
import { SCRATCH_SIZE, createEchoes, drawSceneLayers, type LayerTarget } from './index';
import {
  CLUSTER_HOMES,
  EMBER_HOMES,
  createIdentityTrack,
  fillIdentityUniforms,
  noteFusionCatch,
  startPoreWave,
  surgeStrength,
  syncSurge,
  syncTraces,
} from './identity';

const LIGHTS = 12;

function target(time = 100): LayerTarget {
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 100,
    k: 0,
    wCells: 90,
    hCells: 200,
    zx: 0,
    zy: 20,
    zw: 90,
    zh: 160,
    clock: { time, spin: time },
    layerAt: {},
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    echo: createEchoes(),
    identity: createIdentityTrack(),
  };
}

const scene = (id: UpgradeId, over: Partial<SceneInput> = {}): SceneInput => ({
  ...INITIAL_SCENE_INPUT,
  era: SCENE_LAYERS[id]!.era,
  layers: [id],
  ...over,
});

function fill(r: LayerTarget, s: SceneInput, actors: Actor[] = [], rm = false, keep = 1) {
  const u = new Array<number>(IDENTITY_UNIFORM_FLOATS + 2).fill(7);
  fillIdentityUniforms(u, 1, r, s, actors, rm, keep);
  // No escribe fuera de su bloque.
  expect(u[0]).toBe(7);
  expect(u[u.length - 1]).toBe(7);
  return u.slice(1, -1);
}
const light = (u: number[], i: number) => u.slice(LIGHTS + i * 3, LIGHTS + i * 3 + 3);

const star = (n: number, phase: number): Actor => ({
  id: `star:${n}`,
  x: (n % 10) / 10,
  y: (n % 7) / 7,
  phase,
  speed: 0,
  kind: 'star',
  generator: 'stellarCollapse',
});

describe('identity uniforms', () => {
  it('are all zero without these upgrades, in the prologue and with everything turned off', () => {
    const zero = (u: number[]) => expect(u.every((v) => v === 0)).toBe(true);
    zero(fill(target(), scene('vacuumResonance')));
    zero(fill(target(), scene('cosmicInflation', { layers: [] })));
    zero(fill(target(), scene('cosmicInflation', { prologue: true })));
    zero(fill(target(), scene('cosmicInflation'), [], false, 0));
    // Una mejora de otra era no enciende nada.
    zero(fill(target(), scene('cosmicInflation', { era: 'stellar' })));
  });

  it.each([
    ['cosmicInflation', 0],
    ['materialization', 1],
    ['foamCascade', 2],
    ['reactionNetwork', 0],
    ['baryonAsymmetry', 1],
    ['primordialLithium', 2],
    ['reionization', 0],
    ['shockWaves', 1],
    ['starburst', 2],
  ] as const)('%s turns on its own intensity and the zone height', (id, slot) => {
    const r = target();
    const u = fill(r, scene(id));
    expect(u.slice(0, 3)).toEqual([0, 1, 2].map((i) => (i === slot ? 1 : 0)));
    expect(u[5]).toBe(r.zh);
    // `keep` la apaga con los actores.
    expect(fill(target(), scene(id), [], false, 0.4)[slot]).toBeCloseTo(0.4);
  });

  it('grows with its layer and flashes once when it is born, never with reduced motion', () => {
    const at = (age: number, rm = false) => {
      const r = target();
      r.layerAt.cosmicInflation = r.clock.time - age;
      return fill(r, scene('cosmicInflation'), [], rm);
    };
    expect(at(0.3)[0]).toBeCloseTo(0.25);
    expect(at(0.3)[3]).toBeGreaterThan(0.1);
    expect(at(4)[0]).toBe(1);
    expect(at(4)[3]).toBeLessThan(0.001);
    expect(at(0.3, true).slice(0, 4)).toEqual([1, 0, 0, 0]);
    // Cargada con la partida (sin nacimiento): completa y sin destello.
    expect(fill(target(), scene('cosmicInflation')).slice(0, 4)).toEqual([1, 0, 0, 0]);
  });
});

describe('pore wave', () => {
  it('goes from the caught bubble to the echo and ends on its own', () => {
    const r = target();
    startPoreWave(r.identity, 100, 10, 20, 60, 90);
    r.clock.time = 100.5;
    const u = fill(r, scene('foamCascade'));
    expect(u[4]).toBeCloseTo(0.5);
    expect(u.slice(8, 12)).toEqual([10, 20, 60, 90]);
    expect(fill(r, scene('foamCascade'), [], true)[4]).toBe(0);
    r.clock.time = 103;
    expect(fill(r, scene('foamCascade')).slice(8, 12)).toEqual([0, 0, 0, 0]);
  });
});

describe('embers', () => {
  const lithium = (traces: number) => scene('primordialLithium', { traces });

  it('are already in their groups after loading, one light per trace up to the cap', () => {
    const r = target();
    const u = fill(r, lithium(7));
    for (let i = 0; i < 7; i++) expect(light(u, i)[2]).toBeCloseTo(0.85);
    expect(light(u, 7)).toEqual([0, 0, 0]);
    // Las 5 primeras, cada una en el centro de su grupo.
    EMBER_HOMES.forEach(([x, y], i) => {
      expect(light(u, i)[0]).toBeCloseTo(r.zx + x * r.zw);
      expect(light(u, i)[1]).toBeCloseTo(r.zy + y * r.zh);
    });
    const full = fill(target(), lithium(IDENTITY_LIGHTS + 10));
    expect(light(full, IDENTITY_LIGHTS - 1)[2]).toBeCloseTo(0.85);
  });

  it('the new one is born where the flash was caught and travels to its group', () => {
    const r = target();
    fill(r, lithium(3));
    noteFusionCatch(r.identity, r.clock.time, 70, 150);
    fill(r, lithium(4));
    const home = light(fill(target(), lithium(4)), 3);
    r.clock.time += 0.4;
    const early = light(fill(r, lithium(4)), 3);
    expect(early.slice(0, 2)).toEqual([70, 150]);
    expect(early[2]).toBeGreaterThan(home[2]);
    r.clock.time += 1;
    const middle = light(fill(r, lithium(4)), 3);
    expect(Math.hypot(middle[0] - 70, middle[1] - 150)).toBeGreaterThan(5);
    expect(Math.hypot(middle[0] - home[0], middle[1] - home[1])).toBeGreaterThan(5);
    r.clock.time += 5;
    const late = light(fill(r, lithium(4)), 3);
    expect(late[0]).toBeCloseTo(home[0]);
    expect(late[1]).toBeCloseTo(home[1]);
    expect(late[2]).toBeCloseTo(home[2], 2);
  });

  it('does not travel with reduced motion nor without a recent catch', () => {
    const home = light(fill(target(), lithium(4)), 3);
    const still = target();
    fill(still, lithium(3));
    noteFusionCatch(still.identity, still.clock.time, 70, 150);
    expect(light(fill(still, lithium(4), [], true), 3)).toEqual(home);
    const old = target();
    fill(old, lithium(3));
    noteFusionCatch(old.identity, old.clock.time - 10, 70, 150);
    expect(light(fill(old, lithium(4)), 3)).toEqual(home);
  });

  it('forgets the trip when the count goes down (Big Crunch)', () => {
    const track = createIdentityTrack();
    syncTraces(track, 3, 1);
    noteFusionCatch(track, 2, 5, 6);
    syncTraces(track, 4, 2);
    expect(track.journeys.map((j) => j.index)).toEqual([3]);
    syncTraces(track, 0, 3);
    expect(track.journeys).toEqual([]);
  });

  it('two catches less than a trip apart keep each ember on its own way', () => {
    const r = target();
    fill(r, lithium(3));
    noteFusionCatch(r.identity, r.clock.time, 70, 150);
    fill(r, lithium(4));
    r.clock.time += 1;
    noteFusionCatch(r.identity, r.clock.time, 20, 60);
    fill(r, lithium(5));
    const homes = fill(target(), lithium(5));
    r.clock.time += 0.2;
    const u = fill(r, lithium(5));
    // La primera sigue saliendo de donde se cazó, sin saltar a su grupo ni al origen de la segunda.
    const first = light(u, 3);
    const k = Math.min(1, Math.max(0, (1.2 - 0.5) / 1.8));
    const eased = k * k * (3 - 2 * k);
    expect(first[0]).toBeCloseTo(70 + (light(homes, 3)[0] - 70) * eased, 3);
    expect(first[1]).toBeCloseTo(150 + (light(homes, 3)[1] - 150) * eased, 3);
    // La segunda nace donde se cazó la suya.
    expect(light(u, 4).slice(0, 2)).toEqual([20, 60]);
  });
});

describe('lit gas', () => {
  const cap = SCENE_LAYERS.reionization!.cap;
  const stars = Array.from({ length: 30 }, (_, i) => star(i, (i * 0.37) % 1));

  it('lights the gas around real stars of the scene', () => {
    const r = target();
    const u = fill(r, scene('reionization'), stars);
    const spots = stars.map((s) => `${r.zx + s.x * r.zw},${r.zy + s.y * r.zh}`);
    for (let i = 0; i < cap; i++) {
      const [x, y, strength] = light(u, i);
      expect(spots).toContain(`${x},${y}`);
      expect(strength).toBeGreaterThanOrEqual(0.75);
      expect(strength).toBeLessThanOrEqual(1.25);
    }
    expect(light(u, cap)).toEqual([0, 0, 0]);
  });

  it('does not move when more stars are bought, and has a place even without stars', () => {
    const before = fill(target(), scene('reionization'), stars);
    const more = [star(90, 0.99), ...stars, star(91, 0.98)];
    expect(fill(target(), scene('reionization'), more)).toEqual(before);
    const none = fill(target(), scene('reionization'));
    for (let i = 0; i < cap; i++) expect(light(none, i)[2]).toBeGreaterThan(0);
  });
});

describe('surge', () => {
  const surge = (endsAt: number, left: number) => ({ endsAt, left, total: 20 });

  it('rises fast, fades as it runs out and ends at zero', () => {
    const track = createIdentityTrack();
    syncSurge(track, surge(50, 20), 100);
    expect(surgeStrength(track, 100, false)).toBe(0);
    const full = surgeStrength(track, 100.3, false);
    expect(full).toBeGreaterThan(0.9);
    const half = surgeStrength(track, 110, false);
    expect(half).toBeLessThan(full);
    expect(half).toBeGreaterThan(0.4);
    expect(surgeStrength(track, 119.9, false)).toBeLessThan(0.1);
    expect(surgeStrength(track, 120, false)).toBe(0);
    // Movimiento reducido: un brillo fijo mientras dura.
    expect(surgeStrength(track, 101, true)).toBe(surgeStrength(track, 118, true));
    expect(surgeStrength(track, 121, true)).toBe(0);
  });

  it('catching another cloud extends it without a dip', () => {
    const track = createIdentityTrack();
    syncSurge(track, surge(50, 20), 100);
    const before = surgeStrength(track, 110, false);
    syncSurge(track, surge(60, 20), 110);
    expect(surgeStrength(track, 110, false)).toBeGreaterThanOrEqual(before);
    expect(surgeStrength(track, 125, false)).toBeGreaterThan(0);
  });

  it('resumes halfway after loading or after the canvas was paused', () => {
    const loaded = createIdentityTrack();
    syncSurge(loaded, surge(50, 5), 100);
    expect(surgeStrength(loaded, 100, false)).toBeGreaterThan(0.3);
    expect(surgeStrength(loaded, 105, false)).toBe(0);
    const paused = createIdentityTrack();
    syncSurge(paused, surge(50, 20), 100);
    syncSurge(paused, surge(50, 4), 101);
    expect(surgeStrength(paused, 105.5, false)).toBe(0);
    // El mismo objeto en cada frame no estira nada.
    syncSurge(paused, surge(50, 4), 103);
    expect(surgeStrength(paused, 105.5, false)).toBe(0);
    syncSurge(paused, null, 103);
    expect(surgeStrength(paused, 103, false)).toBe(0);
  });
});

describe('clusters', () => {
  const used = (r: LayerTarget) => r.batches.reduce((n, b) => n + b.used, 0);

  it('draws 25 stars at rest and up to 50 (plus their glints) in a surge', () => {
    const rest = target();
    drawSceneLayers(rest, 'stellar', ['starburst'], [], 10, 1, 1, false);
    expect(used(rest)).toBe(SCENE_LAYERS.starburst!.cap);
    const live = target();
    syncSurge(live.identity, { endsAt: 50, left: 20, total: 20 }, 99.7);
    drawSceneLayers(live, 'stellar', ['starburst'], [], 10, 1, 1, false);
    expect(used(live)).toBeGreaterThan(45);
    expect(used(live)).toBeLessThanOrEqual(50 + CLUSTER_HOMES.length * 5);
  });

  it('puts the light of the shader on the same centers', () => {
    const glow = COSMOS_SKSL.slice(
      COSMOS_SKSL.indexOf('float clusterGlow'),
      COSMOS_SKSL.indexOf('float identityLight'),
    );
    const centers = [...glow.matchAll(/float2\((0\.\d+), (0\.\d+)\)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(centers).toEqual(CLUSTER_HOMES.map((c) => [...c]));
  });
});

describe('galactic identity uniforms', () => {
  it('puts satellites, spiral arms and the jet in the three identity slots', () => {
    const r = target();
    const u = fill(r, {
      ...scene('galacticCannibalism'),
      layers: ['galacticCannibalism', 'spiralArms', 'relativisticJet'],
    });
    expect(u.slice(0, 3)).toEqual([1, 1, 1]);
  });

  it('the jet grows with the surge of a caught quasar', () => {
    const r = target(100);
    const surge = { endsAt: 120, left: 20, total: 20 };
    fill(r, scene('relativisticJet', { surge }));
    // El brote sube de a poco desde que empieza.
    r.clock.time = 102;
    const u = fill(r, scene('relativisticJet', { surge: { ...surge, left: 18 } }));
    expect(u[6]).toBeGreaterThan(0);
    expect(fill(target(100), scene('relativisticJet'))[6]).toBe(0);
  });
});

describe('living Earth identity uniforms', () => {
  it('puts the bigger seas, the swirls and the warm pools in the three identity slots', () => {
    const u = fill(target(), {
      ...scene('cometWater'),
      layers: ['cometWater', 'selfCopy', 'primordialSoup'],
    });
    expect(u.slice(0, 3)).toEqual([1, 1, 1]);
  });

  it('the warm pools glow with the surge of a caught storm', () => {
    const r = target(100);
    const surge = { endsAt: 120, left: 20, total: 20 };
    fill(r, scene('primordialSoup', { surge }));
    r.clock.time = 102;
    const late = fill(r, scene('primordialSoup', { surge: { ...surge, left: 18 } }));
    expect(late[6]).toBeGreaterThan(0);
    expect(fill(target(100), scene('primordialSoup'))[6]).toBe(0);
  });
});

describe('planet identity uniforms', () => {
  const bombed = (traces: number) => scene('lateBombardment', { traces });

  it('puts the cracks, the Moon and the craters in the three identity slots', () => {
    const u = fill(target(), {
      ...scene('plateTectonics'),
      layers: ['plateTectonics', 'theia', 'lateBombardment'],
    });
    expect(u.slice(0, 3)).toEqual([1, 1, 1]);
  });

  it('the craters after loading: as many as the meteorites caught, each in its own fixed place', () => {
    const u = fill(target(), bombed(6));
    expect(u[7]).toBe(6);
    for (let i = 0; i < 6; i++) expect(light(u, i)[2]).toBe(-1);
    expect(fill(target(), bombed(40))[7]).toBe(25);
  });

  it('a crater caught now keeps the place where its meteorite fell, also after later catches', () => {
    const r = target(100);
    fill(r, bombed(2));
    noteFusionCatch(r.identity, r.clock.time, 30, 90);
    fill(r, bombed(3));
    r.clock.time += 20;
    noteFusionCatch(r.identity, r.clock.time, 60, 110);
    const u = fill(r, bombed(4));
    expect(light(u, 2)).toEqual([30, 90, 100 % LAYER_TIME_PERIOD]);
    expect(light(u, 3)).toEqual([60, 110, 120 % LAYER_TIME_PERIOD]);
    expect(light(u, 1)[2]).toBe(-1);
  });

  it('forgets the places of the craters when the count goes down (Big Crunch)', () => {
    const r = target(100);
    fill(r, bombed(2));
    noteFusionCatch(r.identity, r.clock.time, 30, 90);
    fill(r, bombed(3));
    fill(r, bombed(0));
    r.clock.time += 30;
    expect(light(fill(r, bombed(3)), 2)[2]).toBe(-1);
  });
});

describe('era gate identity layers (fade in the fourth place)', () => {
  it.each([
    ['habitableZone', 'solar'],
    ['magneticField', 'planet'],
    ['tides', 'livingEarth'],
  ] as const)('%s writes its fade in u[at + 4] and leaves the three slots alone', (id, era) => {
    expect(SCENE_LAYERS[id]!.era).toBe(era);
    const none = fill(target(), scene(id, { layers: [] }));
    expect(none[4]).toBe(0);
    const r = target();
    r.layerAt[id] = r.clock.time - 0.3;
    const young = fill(r, scene(id));
    expect(young[4]).toBeCloseTo(0.3 / LAYER_FADE_SECONDS);
    expect(young.slice(0, 3)).toEqual([0, 0, 0]);
    const full = fill(target(), scene(id));
    expect(full[4]).toBe(1);
    expect(full.slice(0, 3)).toEqual([0, 0, 0]);
    expect(full[5]).toBe(target().zh);
    // Con movimiento reducido aparece entera; `keep` la apaga con los actores.
    expect(fill(r, scene(id), [], true)[4]).toBe(1);
    expect(fill(target(), scene(id), [], false, 0.5)[4]).toBeCloseTo(0.5);
  });

  it('stays at zero with the layer of another era', () => {
    expect(fill(target(), scene('habitableZone', { era: 'planet' }))[4]).toBe(0);
    expect(fill(target(), scene('magneticField', { era: 'solar' }))[4]).toBe(0);
    expect(fill(target(), scene('tides', { era: 'planet' }))[4]).toBe(0);
  });

  it('does not disturb the other three layers of its era', () => {
    const u = fill(target(), {
      ...scene('cometWater'),
      layers: ['cometWater', 'selfCopy', 'primordialSoup', 'tides'],
    });
    expect(u.slice(0, 3)).toEqual([1, 1, 1]);
    expect(u[4]).toBe(1);
  });
});
