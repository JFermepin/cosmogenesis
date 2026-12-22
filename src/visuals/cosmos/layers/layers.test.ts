// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { ERA_IDS, GENERATORS_BY_ERA, type EraId, type UpgradeId } from '@/engine';
import { makeState } from '@/engine/testing';
import type { Actor } from '../../actors';
import { LAYERED_UPGRADE_IDS, SCENE_LAYERS } from '../../scene-layers';
import { sceneActorsFor } from '../../scene-input';
import { createBatches } from '../points';
import { LAYER_TIME_PERIOD, LAYER_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import { NO_MECHANICS, type SceneInput } from '../types';
import {
  SCRATCH_SIZE,
  createEchoes,
  createIdentityTrack,
  drawSceneLayers,
  fillLayerUniforms,
  kindFade,
  recordEcho,
  type LayerTarget,
} from './index';
import { ECHO_SECONDS, layerFade, nthOfKind, shown } from './common';
import { KILONOVA_PERIOD, KILONOVA_SECONDS, kilonovaFlash } from './galactic';

function target(): LayerTarget {
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 60,
    k: 0,
    wCells: 90,
    hCells: 200,
    zx: 0,
    zy: 20,
    zw: 90,
    zh: 160,
    clock: { time: 0, spin: 0 },
    layerAt: {},
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    echo: createEchoes(),
    identity: createIdentityTrack(),
  };
}

const used = (r: LayerTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: LayerTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));

const layersOf = (era: EraId): UpgradeId[] =>
  LAYERED_UPGRADE_IDS.filter((id) => SCENE_LAYERS[id]!.era === era);

function actorsOf(era: EraId): Actor[] {
  const generators: Record<string, number> = {};
  for (const id of GENERATORS_BY_ERA[era]) generators[id] = 40;
  return sceneActorsFor(makeState({ era, generators }), era);
}

function draw(
  r: LayerTarget,
  era: EraId,
  layers: readonly string[],
  t: number,
  keep = 1,
  rm = false,
): void {
  r.clock.time = t;
  r.clock.spin = t;
  drawSceneLayers(r, era, layers, actorsOf(era), t, keep, 1, rm);
}

/** Más que esto en un frame es una capa que se pasó de presupuesto (las 300 partículas quedan libres). */
const MAX_LAYER_POINTS = 200;

describe('layer drawing', () => {
  it('never asks for more points than the budget, in any era, at any time', () => {
    for (const era of ERA_IDS) {
      let worst = 0;
      for (let f = 0; f < 60 * 25; f += 7) {
        const r = target();
        draw(r, era, layersOf(era), f / 60);
        worst = Math.max(worst, used(r));
      }
      expect(worst).toBeLessThanOrEqual(MAX_LAYER_POINTS);
    }
  });

  it('is deterministic and does not use Math.random', () => {
    const spy = jest.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random inside a layer');
    });
    try {
      for (const era of ERA_IDS) {
        const a = target();
        const b = target();
        draw(a, era, layersOf(era), 3.37);
        draw(b, era, layersOf(era), 3.37);
        expect(snapshot(a)).toEqual(snapshot(b));
        const c = target();
        fillLayerUniforms(new Array(LAYER_UNIFORM_FLOATS).fill(0), 0, c, sceneFor(era), false, 1);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('draws nothing for an unborn layer and grows as it appears', () => {
    for (const era of ERA_IDS) {
      for (const id of layersOf(era)) {
        // `layerAt` en el futuro (comprada, todavía volando): nada.
        const hidden = target();
        hidden.layerAt[id] = 5 + 1.5;
        draw(hidden, era, [id], 5);
        expect(used(hidden)).toBe(0);
        let last = 0;
        for (const age of [0.05, 0.3, 0.6, 0.9, 1.2, 10]) {
          const r = target();
          r.layerAt[id] = 5 - age;
          draw(r, era, [id], 5);
          expect(used(r)).toBeGreaterThanOrEqual(last);
          last = used(r);
        }
        const full = target();
        draw(full, era, [id], 5);
        expect(last).toBe(used(full));
      }
    }
  });

  it('shows the full layer at once with reduced motion, even if it is still unborn', () => {
    const id = LAYERED_UPGRADE_IDS.find((u) => SCENE_LAYERS[u]!.kind === 'protostarDisks')!;
    const hidden = target();
    hidden.layerAt[id] = 100;
    draw(hidden, 'stellar', [id], 5, 1, true);
    expect(used(hidden)).toBeGreaterThan(0);
    expect(layerFade(hidden, id, true)).toBe(1);
  });

  it('turns off with `keep` 0 and thins out with a lower keep (transitions)', () => {
    for (const era of ERA_IDS) {
      const off = target();
      draw(off, era, layersOf(era), 4, 0);
      expect(used(off)).toBe(0);
      const half = target();
      const full = target();
      draw(half, era, layersOf(era), 4, 0.5);
      draw(full, era, layersOf(era), 4, 1);
      expect(used(half)).toBeLessThanOrEqual(used(full));
    }
  });

  it('puts every point of a layer inside a sane window around the scene', () => {
    for (const era of ERA_IDS) {
      const r = target();
      draw(r, era, layersOf(era), 2.2);
      for (const b of r.batches) {
        for (const p of b.pool.slice(0, b.used)) {
          expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
          expect(Math.abs(p.x / r.cell - r.cx)).toBeLessThan(r.wCells);
          expect(Math.abs(p.y / r.cell - r.cy)).toBeLessThan(r.hCells);
        }
      }
    }
  });
});

function sceneFor(era: EraId, layers: readonly UpgradeId[] = layersOf(era)): SceneInput {
  return {
    era,
    stage: 'plasma',
    intensity: 0.5,
    planetFormed: false,
    life: 0,
    finaleReady: false,
    layers,
    features: [],
    mechanics: NO_MECHANICS,
    phenomena: [],
    traces: 0,
    surge: null,
    prologue: false,
    dimmed: false,
    reduceMotion: false,
    shake: true,
  };
}

describe('every layer shows up somewhere', () => {
  const POINT_KINDS = new Set([
    'quarkTrios',
    'gluonThreads',
    'orbitPairs',
    'protostarDisks',
    'redGiants',
    'galaxyBand',
    'goldDust',
    'kilonovaFlashes',
  ]);
  const ACTOR_KINDS = new Set(['greyDrift', 'starColors']);

  it.each(LAYERED_UPGRADE_IDS)('%s is legible: points, background or actors', (id) => {
    const { era, kind } = SCENE_LAYERS[id]!;
    if (POINT_KINDS.has(kind)) {
      let seen = 0;
      for (let f = 0; f < 60 * 12; f += 5) {
        const r = target();
        draw(r, era, [id], f / 60);
        seen = Math.max(seen, used(r));
      }
      expect(seen).toBeGreaterThan(0);
    } else if (ACTOR_KINDS.has(kind)) {
      expect(kindFade(target(), [id], kind as never, false)).toBe(1);
    } else {
      // Fondo: el bloque de uniformes no es todo ceros (los ecos necesitan un toque).
      const r = target();
      r.clock.time = 3;
      recordEcho(r, 40, 80);
      r.clock.time = 3.4;
      const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
      fillLayerUniforms(u, 0, r, sceneFor(era, [id]), false, 1);
      expect(u.slice(0, 4).concat(u.slice(5))).not.toEqual(
        new Array(LAYER_UNIFORM_FLOATS - 1).fill(0),
      );
    }
  });
});

describe('fillLayerUniforms', () => {
  it('is all zeros but an unmatched scene when there are no layers', () => {
    for (const era of ERA_IDS) {
      const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(7);
      fillLayerUniforms(u, 0, target(), sceneFor(era, []), false, 1);
      expect(u.map((v, i) => (i === 4 ? 0 : v))).toEqual(new Array(LAYER_UNIFORM_FLOATS).fill(0));
      expect(u[4]).toBeLessThan(0);
    }
  });

  it('writes only its own block and tags it with the scene of the layers', () => {
    for (const era of ERA_IDS.filter((e) => layersOf(e).length > 0)) {
      const u = new Array<number>(LAYER_UNIFORM_FLOATS + 6).fill(-1);
      fillLayerUniforms(u, 3, target(), sceneFor(era), false, 1);
      expect(u.slice(0, 3)).toEqual([-1, -1, -1]);
      expect(u.slice(3 + LAYER_UNIFORM_FLOATS)).toEqual([-1, -1, -1]);
      expect(u[3 + 4]).toBe(SCENE_IDS[era]);
    }
  });

  it('follows the layer fade and caps the amounts', () => {
    const foam = LAYERED_UPGRADE_IDS.find((id) => SCENE_LAYERS[id]!.kind === 'foam')!;
    const r = target();
    r.clock.time = 10;
    r.layerAt[foam] = 10 - 0.6;
    const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [foam]), false, 1);
    expect(u[0]).toBeCloseTo(0.5, 5);
    r.layerAt[foam] = 10 + 1;
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [foam]), false, 1);
    expect(u[0]).toBe(0);
  });

  it('carries the echoes of the last taps and lets them die', () => {
    const echoId = LAYERED_UPGRADE_IDS.find((id) => SCENE_LAYERS[id]!.kind === 'echoRings')!;
    const r = target();
    r.clock.time = 2;
    recordEcho(r, 10, 20);
    r.clock.time = 2.5;
    recordEcho(r, 30, 40);
    const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
    r.clock.time = 2.8;
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [echoId]), false, 1);
    expect([u[8], u[9]]).toEqual([10, 20]);
    expect([u[12], u[13]]).toEqual([30, 40]);
    expect(u[11]).toBeGreaterThan(0);
    expect(u[10]).toBeGreaterThan(u[14]);
    // Un tercer toque pisa el más viejo.
    r.clock.time = 3;
    recordEcho(r, 50, 60);
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [echoId]), false, 1);
    expect([u[8], u[9]]).toEqual([50, 60]);
    r.clock.time = 2.5 + ECHO_SECONDS + 5;
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [echoId]), false, 1);
    expect(u.slice(8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('fillLayerUniforms in transitions and long sessions', () => {
  const ids = (kind: string) => LAYERED_UPGRADE_IDS.find((id) => SCENE_LAYERS[id]!.kind === kind)!;

  it('fades every background layer with `keep` and switches them off at 0', () => {
    for (const era of ERA_IDS) {
      const r = target();
      r.clock.time = 3;
      r.clock.time = 3;
      const full = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
      const off = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
      fillLayerUniforms(full, 0, r, sceneFor(era), false, 1);
      fillLayerUniforms(off, 0, r, sceneFor(era), false, 0);
      expect(off.filter((v, i) => i !== 4 && i !== 5)).toEqual(
        new Array(LAYER_UNIFORM_FLOATS - 2).fill(0),
      );
    }
    const r = target();
    const cool = ids('coolPalette');
    const half = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
    fillLayerUniforms(half, 0, r, sceneFor('nucleosynthesis', [cool]), false, 0.5);
    expect(half[1]).toBeCloseTo(0.5, 5);
  });

  it('keeps the clock bounded', () => {
    const r = target();
    r.clock.time = LAYER_TIME_PERIOD * 40 + 12.5;
    const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
    fillLayerUniforms(u, 0, r, sceneFor('quantum'), false, 1);
    expect(u[5]).toBeCloseTo(12.5, 5);
    expect(u[5]).toBeLessThan(LAYER_TIME_PERIOD);
  });

  it('draws no echo rings with reduced motion', () => {
    const r = target();
    r.clock.time = 2;
    recordEcho(r, 10, 20);
    r.clock.time = 2.2;
    const u = new Array<number>(LAYER_UNIFORM_FLOATS).fill(0);
    fillLayerUniforms(u, 0, r, sceneFor('quantum', [ids('echoRings')]), true, 1);
    expect(u.slice(8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('anchored layers follow the actors clock even with reduced motion', () => {
    const a = target();
    const b = target();
    draw(a, 'galactic', [ids('goldDust')], 7, 1, false);
    draw(b, 'galactic', [ids('goldDust')], 7, 1, true);
    expect(snapshot(b)).toEqual(snapshot(a));
  });
});

describe('kilonovaFlash', () => {
  it('is active a fraction of the period, at a spot that does not change within a flash', () => {
    const r = target();
    const out = [0, 0, 0, 0];
    let active = 0;
    let steps = 0;
    for (let t = 0; t < KILONOVA_PERIOD * 6; t += 0.05) {
      kilonovaFlash(r, 0, t, out);
      steps++;
      if (out[3] > 0) active++;
      expect(out[2]).toBeGreaterThanOrEqual(0);
      expect(out[2]).toBeLessThanOrEqual(1);
      expect(out[3]).toBeGreaterThanOrEqual(0);
      expect(out[3]).toBeLessThanOrEqual(1);
    }
    expect(active / steps).toBeCloseTo(KILONOVA_SECONDS / KILONOVA_PERIOD, 1);
    const a = [0, 0, 0, 0];
    const b = [0, 0, 0, 0];
    kilonovaFlash(r, 0, 5.1, a);
    kilonovaFlash(r, 0, 5.9, b);
    expect([a[0], a[1]]).toEqual([b[0], b[1]]);
  });

  it('puts the second flash half a period after the first', () => {
    const r = target();
    const a = [0, 0, 0, 0];
    const b = [0, 0, 0, 0];
    kilonovaFlash(r, 0, 1, a);
    kilonovaFlash(r, 1, 1 + KILONOVA_PERIOD / 2, b);
    expect(b[2]).toBeCloseTo(a[2], 5);
  });
});

describe('helpers', () => {
  it('shows elements in order as the fade grows', () => {
    expect(shown(8, 0)).toBe(0);
    expect(shown(8, 0.01)).toBe(1);
    expect(shown(8, 0.5)).toBe(4);
    expect(shown(8, 1)).toBe(8);
  });

  it('finds the nth actor of a kind', () => {
    const actors = actorsOf('quantum');
    expect(nthOfKind(actors, 'spark', 0)).toBeGreaterThanOrEqual(0);
    expect(nthOfKind(actors, 'star', 0)).toBe(-1);
  });
});
