// El renderer con los dos programas del fondo: cuándo usa cada uno, cuándo compila el de las eras
// nuevas y cómo resuelve la disolución entre los dos. Skia se reemplaza por un doble que acepta todo:
// lo que se mira son los uniformes que el renderer le entrega a cada programa.
jest.mock('@shopify/react-native-skia', () => {
  const make = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, key) => {
        if (key === '__esModule') return true;
        if (key === Symbol.toPrimitive) return () => 0;
        return make();
      },
      apply: () => make(),
      construct: () => ({}),
    });
  return make();
});

import type { EraId } from '@/engine';
import {
  CLEAR_OLD_SCENE,
  DEEP_A_AT,
  DEEP_B_AT,
  DEEP_UNIFORM_COUNT,
  FEAT_A_AT,
  LAYER_TIME_PERIOD,
  SCENE_IDS,
  UNIFORM_COUNT,
} from './scene-shader';
import { INITIAL_SCENE_INPUT, type SceneInput } from './types';
import { createCosmosRenderer, drewDeep, renderCosmos } from './renderer';

const CONFIG = { surface: 0, pixelDp: 4, deepPixelDp: 3, bgFps: 60, particles: 8 } as never;
const LAYOUT = {
  width: 360,
  height: 640,
  density: 1,
  zoneX: 0,
  zoneY: 0,
  zoneWidth: 360,
  zoneHeight: 640,
};

const spy = (frames: number[][]) => ({
  makeShader: (u: number[]) => {
    frames.push([...u]);
    return { dispose: () => {} };
  },
  dispose: () => {},
});

/** Un renderer con los dos programas espiados (`withDeep` en false deja el deep sin compilar). */
function harness(withDeep = true) {
  const r = createCosmosRenderer(8, 0);
  const classic: number[][] = [];
  const deep: number[][] = [];
  (r as { effect: unknown }).effect = spy(classic);
  if (withDeep) (r as { deepEffect: unknown }).deepEffect = spy(deep);
  let now = 1000;
  const frame = (era: EraId, extra: Partial<SceneInput> = {}) => {
    now += 100;
    classic.length = 0;
    deep.length = 0;
    renderCosmos(
      r,
      now,
      CONFIG,
      LAYOUT,
      { ...INITIAL_SCENE_INPUT, era, stage: 'stellar', ...extra },
      [],
      { nextId: 1, items: [] },
      16,
    );
    return { classic: [...classic], deep: [...deep] };
  };
  return { r, frame };
}

describe('the renderer with two background programs', () => {
  it('draws the classic eras with the classic program only, and never compiles the deep one', () => {
    const { r, frame } = harness(false);
    for (const era of ['quantum', 'nucleosynthesis'] as const) {
      const f = frame(era);
      expect(f.classic).toHaveLength(1);
      expect(f.classic[0]).toHaveLength(UNIFORM_COUNT);
    }
    expect(r.deepEffect).toBeNull();
    expect(drewDeep(r)).toBe(false);
  });

  it('compiles the deep program ahead, on a quiet frame of the stellar era', () => {
    const { r, frame } = harness(false);
    frame('stellar');
    expect(r.deepEffect).not.toBeNull();
  });

  it('draws the new eras with the deep program, its pixel scale and the wrapped clock', () => {
    const { r, frame } = harness();
    for (const era of ['galactic', 'solar', 'planet', 'livingEarth'] as const) {
      const f = frame(era);
      expect(f.classic).toHaveLength(0);
      expect(f.deep).toHaveLength(1);
      const u = f.deep[0];
      expect(u).toHaveLength(DEEP_UNIFORM_COUNT);
      expect(u[6]).toBe(SCENE_IDS[era]);
      // 3 dp sobre celdas de 4 dp.
      expect(u[DEEP_A_AT]).toBeCloseTo(0.75);
      expect(u[DEEP_A_AT + 1]).toBeGreaterThanOrEqual(0);
      expect(u[DEEP_A_AT + 1]).toBeLessThan(LAYER_TIME_PERIOD);
    }
    expect(drewDeep(r)).toBe(true);
  });

  it('uses the low quality pixel when the config asks for 4 dp', () => {
    const { r, frame } = harness();
    frame('galactic');
    renderCosmos(
      r,
      5000,
      { ...(CONFIG as object), deepPixelDp: 4 } as never,
      LAYOUT,
      { ...INITIAL_SCENE_INPUT, era: 'galactic', stage: 'stellar' },
      [],
      { nextId: 1, items: [] },
      16,
    );
    expect(r.deepCell).toBe(4);
  });

  it('dissolves from a classic era to a new one with both programs: old scene whole below, new above with clear cells', () => {
    const { r, frame } = harness();
    frame('stellar');
    r.dissolveUntil = Number.POSITIVE_INFINITY;
    const f = frame('galactic');
    expect(f.classic).toHaveLength(1);
    expect(f.deep).toHaveLength(1);
    // Abajo, la estelar entera (sin disolución) con su paleta.
    expect(f.classic[0][6]).toBe(SCENE_IDS.stellar);
    expect(f.classic[0][10]).toBe(1);
    expect(f.classic[0].slice(12, 30)).toEqual(r.paletteUniforms.stellar);
    // Arriba, la galáctica con las celdas viejas transparentes.
    expect(f.deep[0][6]).toBe(SCENE_IDS.galactic);
    expect(f.deep[0][8]).toBe(CLEAR_OLD_SCENE);
    expect(f.deep[0][10]).toBeLessThan(1);
    expect(f.deep[0].slice(12, 30)).toEqual(r.paletteUniforms.galactic);
    expect(r.bgUnder).not.toBe(r.bgTop);
  });

  it('dissolves between two new eras inside the deep program', () => {
    const { r, frame } = harness();
    frame('galactic');
    r.dissolveUntil = Number.POSITIVE_INFINITY;
    const f = frame('solar');
    expect(f.classic).toHaveLength(0);
    expect(f.deep).toHaveLength(1);
    expect(f.deep[0][8]).toBe(SCENE_IDS.galactic);
    expect(f.deep[0][6]).toBe(SCENE_IDS.solar);
    expect(f.deep[0][10]).toBeLessThan(1);
  });

  it('hands the features of the new era to the deep program', () => {
    const { frame } = harness();
    const f = frame('galactic', { features: [100, 10, 0, 50] });
    expect(f.deep[0].slice(FEAT_A_AT, FEAT_A_AT + 4).map((v) => +v.toFixed(2))).toEqual([
      1, 0.4, 0, 0.8,
    ]);
  });

  it('the lens event lights the lens of the deep scene', () => {
    const { r, frame } = harness();
    frame('galactic');
    (r as { lensAt: number }).lensAt = r.clock.time - 1;
    expect(frame('galactic').deep[0][DEEP_B_AT]).toBeGreaterThan(0);
  });
});
