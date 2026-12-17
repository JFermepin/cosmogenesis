// points.ts importa Skia (ESM); acá no se dibujan puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import {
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
    clock: { time: 10, spin: 0 },
    layerAt: {},
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    echo: createEchoes(),
    identity: createIdentityTrack(),
    hidden: [],
    born: [],
    deepTrack: createDeepTrack(),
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
