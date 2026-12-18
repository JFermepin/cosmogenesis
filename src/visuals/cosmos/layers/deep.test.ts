// points.ts importa Skia (ESM); acá no se dibujan puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import {
  DEEP_B_AT,
  MECH_A_AT,
  BOOST_A_AT,
  BOOST_B_AT,
  BOOST_P_AT,
  DEEP_A_AT,
  DEEP_UNIFORM_COUNT,
  FEAT_A_AT,
  FEAT_B_AT,
  LAYER_TIME_PERIOD,
} from '../scene-uniforms';
import { INITIAL_SCENE_INPUT, type SceneInput } from '../types';
import { createEchoes } from './common';
import {
  FEATURE_EASE_SECONDS,
  FEATURE_PULSE_SECONDS,
  LENS_SECONDS,
  MERGE_SECONDS,
  ORBIT_TRAVEL_SECONDS,
  PRESSURE_EASE_SECONDS,
  RELEASE_SECONDS,
  createDeepTrack,
  fillDeepUniforms,
  type DeepTarget,
} from './deep';
import { createIdentityTrack } from './identity';
import { SCRATCH_SIZE } from './index';

function target(): DeepTarget {
  return {
    zx: 0,
    zy: 0,
    zw: 90,
    zh: 140,
    cx: 45,
    cy: 70,
    cell: 4,
    clock: { time: 10, spin: 0, planetBorn: -Infinity },
    layerAt: {},
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    echo: createEchoes(),
    identity: createIdentityTrack(),
    hidden: [],
    born: [],
    deepTrack: createDeepTrack(),
    lensAt: -1e9,
  } as unknown as DeepTarget;
}

const galactic = (features: number[], layers: SceneInput['layers'] = []): SceneInput => ({
  ...INITIAL_SCENE_INPUT,
  era: 'galactic',
  features,
  layers,
});

function fill(r: DeepTarget, scene: SceneInput, rm = false) {
  const d = new Array<number>(DEEP_UNIFORM_COUNT).fill(7);
  fillDeepUniforms(d, r, scene, 0.75, rm, 1);
  return d;
}
const feat = (d: number[]) => d.slice(FEAT_A_AT, FEAT_A_AT + 4);
const boost = (d: number[]) => d.slice(BOOST_A_AT, BOOST_A_AT + 4);
const pulse = (d: number[]) => d.slice(BOOST_P_AT, BOOST_P_AT + 4);

describe('the deep block', () => {
  it('writes the pixel scale, the wrapped clock, the sway and a finished entry', () => {
    const r = target();
    r.clock.time = LAYER_TIME_PERIOD + 5;
    const d = fill(r, galactic([0, 0, 0, 0]));
    expect(d.slice(DEEP_A_AT, DEEP_A_AT + 4)).toEqual([0.75, 5, 1, 1]);
    // Con movimiento reducido la cámara queda quieta.
    expect(fill(r, galactic([0, 0, 0, 0]), true)[DEEP_A_AT + 2]).toBe(0);
  });

  it('runs the wrapped clock at a quarter of the speed with reduced motion', () => {
    const r = target();
    r.clock.time = 8;
    expect(fill(r, galactic([0, 0, 0, 0]))[DEEP_A_AT + 1]).toBe(8);
    expect(fill(r, galactic([0, 0, 0, 0]), true)[DEEP_A_AT + 1]).toBe(2);
  });

  it('starts a new era at the level of its units, without growing', () => {
    const r = target();
    expect(feat(fill(r, galactic([10, 25, 50, 100])))).toEqual([0.4, 0.6, 0.8, 1]);
  });

  it('grows a feature slowly to its new level when units arrive', () => {
    const r = target();
    fill(r, galactic([0, 0, 0, 0]));
    r.clock.time += FEATURE_EASE_SECONDS * 0.25;
    const half = feat(fill(r, galactic([10, 0, 0, 0])))[0];
    expect(half).toBeGreaterThan(0.1);
    expect(half).toBeLessThan(0.4);
    r.clock.time += FEATURE_EASE_SECONDS;
    expect(feat(fill(r, galactic([10, 0, 0, 0])))[0]).toBeCloseTo(0.4);
  });

  it('does not grow a feature while its purchase is still flying', () => {
    const r = target();
    fill(r, galactic([0, 0, 0, 0]));
    r.hidden = [{ id: 'feature:darkHalo', until: 1e9 }];
    r.clock.time += 5;
    expect(feat(fill(r, galactic([10, 0, 0, 0])))[0]).toBe(0);
    r.hidden = [];
    r.born = [{ id: 'feature:darkHalo', at: r.clock.time }];
    r.clock.time += 0.1;
    const d = fill(r, galactic([10, 0, 0, 0]));
    expect(feat(d)[0]).toBeGreaterThan(0);
    // El pulso de luz al llegar el proyectil, que se apaga.
    expect(pulse(d)[0]).toBeGreaterThan(0.8);
    r.clock.time += FEATURE_PULSE_SECONDS;
    expect(pulse(fill(r, galactic([10, 0, 0, 0])))[0]).toBe(0);
  });

  it('fades each ×2 in its slot with a light pulse while it appears', () => {
    const r = target();
    r.layerAt = { tidalTails: r.clock.time - 0.6, kilonova: r.clock.time - 5 };
    const d = fill(r, galactic([0, 0, 0, 0], ['tidalTails', 'kilonova']));
    const [b0, b1, b2, b3] = boost(d);
    expect([b0, b2, b3]).toEqual([0, 0, 1]);
    expect(b1).toBeCloseTo(0.5);
    expect(pulse(d)[1]).toBeCloseTo(1);
    expect(pulse(d)[3]).toBe(0);
  });

  it('keeps the levels of the era it leaves for the dissolve', () => {
    const r = target();
    r.layerAt = {};
    fill(r, galactic([100, 50, 0, 0], ['coldDarkMatter']));
    const d = fill(r, { ...galactic([0, 0, 0, 0]), era: 'solar' });
    expect(d.slice(FEAT_B_AT, FEAT_B_AT + 4)).toEqual([1, 0.8, 0, 0]);
    expect(d.slice(BOOST_B_AT, BOOST_B_AT + 4)).toEqual([1, 0, 0, 0]);
    expect(feat(d)).toEqual([0, 0, 0, 0]);
  });

  it('with reduced motion jumps to the level and never pulses', () => {
    const r = target();
    fill(r, galactic([0, 0, 0, 0]), true);
    r.born = [{ id: 'feature:darkHalo', at: r.clock.time }];
    const d = fill(r, galactic([50, 0, 0, 0], ['coldDarkMatter']), true);
    expect(feat(d)[0]).toBeCloseTo(0.8);
    expect(pulse(d)).toEqual([0, 0, 0, 0]);
  });
});

describe('the deep block mechanics', () => {
  const merged = (merges: number): SceneInput => ({
    ...galactic([0, 0, 0, 0]),
    mechanics: { merges, orbitOuter: false, pressure: 0, copy: 0 },
  });

  it('a loaded game with merges made does not replay a merge', () => {
    const r = target();
    expect(fill(r, merged(5))[DEEP_B_AT + 1]).toBe(0);
  });

  it('a new merge makes the next satellite fall for a while', () => {
    const r = target();
    fill(r, merged(1));
    r.clock.time += 0.5;
    fill(r, merged(2));
    r.clock.time += 1;
    const d = fill(r, merged(2));
    expect(d[DEEP_B_AT + 1]).toBeCloseTo(1);
    // El que cae va rotando entre los tres satélites.
    expect(d[MECH_A_AT]).toBe(1);
    expect(fill(r, merged(3))[MECH_A_AT]).toBe(2);
    expect(fill(r, merged(4))[MECH_A_AT]).toBe(0);
    r.clock.time += MERGE_SECONDS;
    expect(fill(r, merged(4))[DEEP_B_AT + 1]).toBe(0);
  });

  it('a new universe (fewer merges) replays nothing', () => {
    const r = target();
    fill(r, merged(3));
    r.clock.time += 1;
    fill(r, merged(0));
    r.clock.time += 1;
    expect(fill(r, merged(0))[DEEP_B_AT + 1]).toBe(0);
  });

  it('shows the gravitational lens for a few seconds after its event', () => {
    const r = target();
    r.lensAt = r.clock.time - 1;
    expect(fill(r, galactic([1, 0, 0, 0]))[DEEP_B_AT]).toBeCloseTo(1);
    r.lensAt = r.clock.time - LENS_SECONDS;
    expect(fill(r, galactic([1, 0, 0, 0]))[DEEP_B_AT]).toBe(0);
  });

  const orbiting = (orbitOuter: boolean): SceneInput => ({
    ...INITIAL_SCENE_INPUT,
    era: 'solar',
    features: [0, 0, 0, 0],
    mechanics: { merges: 0, orbitOuter, pressure: 0, copy: 0 },
  });

  it('Jupiter starts where the game has it, without travelling', () => {
    expect(fill(target(), orbiting(true))[MECH_A_AT + 1]).toBe(1);
    expect(fill(target(), orbiting(false))[MECH_A_AT + 1]).toBe(0);
  });

  it('Jupiter travels to the other orbit in about two seconds', () => {
    const r = target();
    fill(r, orbiting(false));
    r.clock.time += ORBIT_TRAVEL_SECONDS / 2;
    const half = fill(r, orbiting(true))[MECH_A_AT + 1];
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    r.clock.time += ORBIT_TRAVEL_SECONDS;
    expect(fill(r, orbiting(true))[MECH_A_AT + 1]).toBe(1);
    expect(ORBIT_TRAVEL_SECONDS).toBeGreaterThanOrEqual(1.5);
    expect(ORBIT_TRAVEL_SECONDS).toBeLessThanOrEqual(2.5);
  });

  it('with reduced motion Jupiter jumps to its orbit', () => {
    const r = target();
    fill(r, orbiting(false), true);
    r.clock.time += 0.1;
    expect(fill(r, orbiting(true), true)[MECH_A_AT + 1]).toBe(1);
  });

  const pressing = (pressure: number, planetFormed = false): SceneInput => ({
    ...INITIAL_SCENE_INPUT,
    era: 'planet',
    features: [0, 0, 0, 0],
    planetFormed,
    mechanics: { merges: 0, orbitOuter: false, pressure, copy: 0 },
  });

  it('the cracks start at the pressure of the game and follow it slowly', () => {
    const r = target();
    expect(fill(r, pressing(0.5))[MECH_A_AT + 2]).toBe(0.5);
    r.clock.time += PRESSURE_EASE_SECONDS / 8;
    const d = fill(r, pressing(0.75))[MECH_A_AT + 2];
    expect(d).toBeGreaterThan(0.5);
    expect(d).toBeLessThan(0.75);
    r.clock.time += PRESSURE_EASE_SECONDS;
    expect(fill(r, pressing(0.75))[MECH_A_AT + 2]).toBe(0.75);
  });

  it('releasing the pressure bursts the cracks for a while, once', () => {
    const r = target();
    fill(r, pressing(0.9));
    r.clock.time += 0.1;
    const d = fill(r, pressing(0));
    expect(d[DEEP_B_AT + 2]).toBeGreaterThan(0);
    r.clock.time += RELEASE_SECONDS / 2;
    expect(fill(r, pressing(0))[DEEP_B_AT + 2]).toBeGreaterThan(RELEASE_SECONDS / 3);
    r.clock.time += RELEASE_SECONDS;
    expect(fill(r, pressing(0))[DEEP_B_AT + 2]).toBe(0);
  });

  it('a loaded game, a new era or reduced motion do not burst the cracks', () => {
    expect(fill(target(), pressing(0))[DEEP_B_AT + 2]).toBe(0);
    const r = target();
    fill(r, pressing(0.9), true);
    r.clock.time += 0.1;
    expect(fill(r, pressing(0), true)[DEEP_B_AT + 2]).toBe(0);
  });

  it('the swirls start at the self-copy of the game and grow slowly when a storm advances it', () => {
    const copying = (copy: number): SceneInput => ({
      ...INITIAL_SCENE_INPUT,
      era: 'livingEarth',
      features: [0, 0, 0, 0],
      mechanics: { merges: 0, orbitOuter: false, pressure: 0, copy },
    });
    const r = target();
    expect(fill(r, copying(0.3))[MECH_A_AT + 3]).toBe(0.3);
    r.clock.time += PRESSURE_EASE_SECONDS / 20;
    const d = fill(r, copying(0.4))[MECH_A_AT + 3];
    expect(d).toBeGreaterThan(0.3);
    expect(d).toBeLessThan(0.4);
    r.clock.time += PRESSURE_EASE_SECONDS;
    expect(fill(r, copying(0.4))[MECH_A_AT + 3]).toBe(0.4);
  });

  it('the Earth pulses when it is formed and keeps its rim afterwards', () => {
    const r = target();
    expect(fill(r, pressing(0))[DEEP_B_AT + 3]).toBe(0);
    r.clock.planetBorn = r.clock.time;
    r.clock.time += 0.3;
    expect(fill(r, pressing(0, true))[DEEP_B_AT + 3]).toBeCloseTo(0.3);
    // Una partida cargada con La Tierra: el borde, sin pulso.
    expect(fill(target(), pressing(0, true))[DEEP_B_AT + 3]).toBeGreaterThan(30);
    // Con movimiento reducido, sin pulso.
    expect(fill(r, pressing(0, true), true)[DEEP_B_AT + 3]).toBeGreaterThan(30);
  });

  it('with reduced motion neither the merge fall nor the lens play', () => {
    const r = target();
    fill(r, merged(1), true);
    r.lensAt = r.clock.time - 0.5;
    r.clock.time += 0.2;
    const d = fill(r, merged(2), true);
    expect(d[DEEP_B_AT]).toBe(0);
    expect(d[DEEP_B_AT + 1]).toBe(0);
  });
});
