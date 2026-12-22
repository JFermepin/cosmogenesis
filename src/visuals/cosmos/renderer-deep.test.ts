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
  CRUNCH_UNIFORM_AT,
  APPROACH_A_AT,
  DEEP_A_AT,
  DEEP_B_AT,
  DEEP_UNIFORM_COUNT,
  EARTH_A_AT,
  FEAT_A_AT,
  FX_UNIFORM_AT,
  LAYER_TIME_PERIOD,
  SCENE_IDS,
  UNIFORM_COUNT,
} from './scene-shader';
import { INITIAL_SCENE_INPUT, type SceneInput } from './types';
import { createCosmosRenderer, drewDeep, renderCosmos } from './renderer';
import { GALAXY_ENTRY_FROM } from './sequences/galaxy';
import type { EventQueue } from '../visual-events';
import { totalMs } from '../sequence/timeline';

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
  const queue: EventQueue = { nextId: 1, items: [] };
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
      queue,
      16,
    );
    return { classic: [...classic], deep: [...deep] };
  };
  /** Encola una secuencia como lo hace el director (el evento llega antes que la era nueva). */
  const start = (kind: 'galaxy' | 'dawn' | 'disk' | 'ocean' | 'approach') => {
    queue.items.push({
      id: queue.nextId++,
      event: { type: 'sequence', kind, durationMs: totalMs(kind, false) },
    });
  };
  const startGalaxy = () => start('galaxy');
  return { r, frame, start, startGalaxy };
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

  it('dissolves from a new era back to an old one with the features of the era that leaves', () => {
    const { r, frame } = harness();
    frame('galactic', { features: [100, 10, 0, 50] });
    r.dissolveUntil = Number.POSITIVE_INFINITY;
    const f = frame('stellar');
    expect(f.deep).toHaveLength(1);
    expect(f.classic).toHaveLength(1);
    // Abajo, la galáctica entera con sus rasgos, completa: no los de la era que llega.
    const under = f.deep[0];
    expect(under[6]).toBe(SCENE_IDS.galactic);
    expect(under.slice(FEAT_A_AT, FEAT_A_AT + 4).map((v) => +v.toFixed(2))).toEqual([
      1, 0.4, 0, 0.8,
    ]);
    expect(under[DEEP_A_AT + 3]).toBe(1);
    // Y el bloque queda como estaba para el cuadro siguiente.
    const next = frame('stellar');
    expect(next.deep).toHaveLength(1);
    expect(next.deep[0].slice(FEAT_A_AT, FEAT_A_AT + 4)).toEqual(
      under.slice(FEAT_A_AT, FEAT_A_AT + 4),
    );
  });

  it('hands the features of the new era to the deep program', () => {
    const { frame } = harness();
    const f = frame('galactic', { features: [100, 10, 0, 50] });
    expect(f.deep[0].slice(FEAT_A_AT, FEAT_A_AT + 4).map((v) => +v.toFixed(2))).toEqual([
      1, 0.4, 0, 0.8,
    ]);
  });

  describe('the galaxy transition', () => {
    /** Cuadros hasta que la secuencia pasa `ms` (cada cuadro avanza 50 ms: el paso máximo del reloj). */
    const until = (h: ReturnType<typeof harness>, ms: number, extra: Partial<SceneInput> = {}) => {
      let f = h.frame('galactic', extra);
      while (h.r.seq !== null && h.r.seq.t * 1000 < ms) f = h.frame('galactic', extra);
      return f;
    };

    it('pulls the frozen stellar sky to a point with the classic program: no twist, no red', () => {
      const h = harness();
      h.frame('stellar');
      h.startGalaxy();
      const f = until(h, 1000);
      expect(f.deep).toHaveLength(0);
      const u = f.classic[0];
      expect(u[6]).toBe(SCENE_IDS.stellar);
      expect(u[CRUNCH_UNIFORM_AT]).toBe(0);
      expect(u[CRUNCH_UNIFORM_AT + 1]).toBeGreaterThan(0);
      expect(u[CRUNCH_UNIFORM_AT + 2]).toBe(0);
      expect(u[CRUNCH_UNIFORM_AT + 3]).toBeGreaterThan(0);
      // Las estrellas y los actores caen al centro con el fondo, sin giro.
      expect(h.r.k).toBeGreaterThan(0);
      expect(h.r.twist).toBe(0);
    });

    it('unfolds into the galaxy across programs: the old sky black below, the camera backing away above', () => {
      const h = harness();
      h.frame('stellar');
      h.startGalaxy();
      const f = until(h, 2100);
      expect(f.classic).toHaveLength(1);
      expect(f.deep).toHaveLength(1);
      expect(f.classic[0][6]).toBe(SCENE_IDS.stellar);
      expect(f.classic[0][FX_UNIFORM_AT + 3]).toBe(1);
      const u = f.deep[0];
      expect(u[6]).toBe(SCENE_IDS.galactic);
      expect(u[8]).toBe(CLEAR_OLD_SCENE);
      expect(u[FX_UNIFORM_AT + 3]).toBe(0);
      expect(u[CRUNCH_UNIFORM_AT + 1]).toBe(0);
      expect(u[CRUNCH_UNIFORM_AT + 3]).toBeGreaterThan(0.5);
      expect(u[DEEP_A_AT + 3]).toBeGreaterThanOrEqual(GALAXY_ENTRY_FROM);
      expect(u[DEEP_A_AT + 3]).toBeLessThan(1);
      expect(h.r.k).toBe(0);
    });

    it('ends on the galaxy at the usual distance, with nothing of the transition left', () => {
      const h = harness();
      h.frame('stellar');
      h.startGalaxy();
      until(h, 4400);
      const f = h.frame('galactic');
      expect(f.classic).toHaveLength(0);
      const u = f.deep[0];
      expect(u[DEEP_A_AT + 3]).toBe(1);
      expect(u[CRUNCH_UNIFORM_AT + 3]).toBe(0);
      expect(u[FX_UNIFORM_AT + 3]).toBe(0);
    });

    it('with reduce motion it is the short dissolve, with no pull and no camera move', () => {
      const h = harness();
      h.frame('stellar', { reduceMotion: true });
      h.startGalaxy();
      const f = h.frame('galactic', { reduceMotion: true });
      expect(h.r.k).toBe(0);
      expect(f.deep[0][CRUNCH_UNIFORM_AT + 1]).toBe(0);
      expect(f.deep[0][DEEP_A_AT + 3]).toBe(1);
    });
  });

  describe('the dawn transition', () => {
    const until = (h: ReturnType<typeof harness>, ms: number) => {
      let f = h.frame('solar');
      while (h.r.seq !== null && h.r.seq.t * 1000 < ms) f = h.frame('solar');
      return f;
    };

    it('dives into the frozen galaxy and goes dark', () => {
      const h = harness();
      h.frame('galactic');
      h.start('dawn');
      const f = until(h, 900);
      expect(f.classic).toHaveLength(0);
      const u = f.deep[0];
      expect(u[6]).toBe(SCENE_IDS.galactic);
      expect(u[DEEP_A_AT + 3]).toBeLessThan(0.6);
      expect(u[FX_UNIFORM_AT + 3]).toBeGreaterThan(0.5);
    });

    it('then shows the solar disk from inside with the sun off, in the dark', () => {
      const h = harness();
      h.frame('galactic');
      h.start('dawn');
      const u = until(h, 1050).deep[0];
      expect(u[6]).toBe(SCENE_IDS.solar);
      expect(u[DEEP_A_AT + 3]).toBeLessThan(0);
      expect(u[FX_UNIFORM_AT + 3]).toBe(1);
    });

    it('ends on the solar disk seen from above, with nothing of the transition left', () => {
      const h = harness();
      h.frame('galactic');
      h.start('dawn');
      until(h, 4400);
      const u = h.frame('solar').deep[0];
      expect(u[6]).toBe(SCENE_IDS.solar);
      expect(u[DEEP_A_AT + 3]).toBe(1);
      expect(u[FX_UNIFORM_AT + 3]).toBe(0);
      expect(u[10]).toBe(1);
    });
  });

  describe('the first seas into the living Earth', () => {
    it('the lava globe keeps the planet palette while it cools, and the seas rise to the end', () => {
      const h = harness();
      const planet = h.frame('planet').deep[0].slice(12, 30);
      h.start('ocean');
      let f = h.frame('livingEarth');
      for (let i = 0; i < 12; i++) f = h.frame('livingEarth');
      const early = f.deep[0];
      expect(early[6]).toBe(SCENE_IDS.livingEarth);
      expect(early[DEEP_A_AT + 3]).toBeLessThan(0.1);
      expect(early.slice(30, 48)).toEqual(planet);
      let last = early[DEEP_A_AT + 3];
      while (h.r.seq !== null) {
        f = h.frame('livingEarth');
        expect(f.deep[0][DEEP_A_AT + 3]).toBeGreaterThanOrEqual(last);
        last = f.deep[0][DEEP_A_AT + 3];
      }
      expect(last).toBeGreaterThan(0.95);
      expect(h.frame('livingEarth').deep[0][DEEP_A_AT + 3]).toBe(1);
    });
  });

  describe('the disk transition into the planet era', () => {
    it('keeps the camera of the solar scene and grows the lava globe from the ember', () => {
      const h = harness();
      h.frame('solar');
      h.start('disk');
      let f = h.frame('planet');
      const solarEntries: number[] = [];
      const planetEntries: number[] = [];
      while (h.r.seq !== null) {
        const u = f.deep[0];
        if (u[6] === SCENE_IDS.solar) solarEntries.push(u[DEEP_A_AT + 3]);
        else planetEntries.push(u[DEEP_A_AT + 3]);
        f = h.frame('planet');
      }
      expect(solarEntries.length).toBeGreaterThan(10);
      for (const e of solarEntries) expect(e).toBe(1);
      expect(planetEntries[0]).toBeLessThan(0.2);
      expect(planetEntries[planetEntries.length - 1]).toBeGreaterThan(0.9);
      expect(h.frame('planet').deep[0][DEEP_A_AT + 3]).toBe(1);
    });
  });

  describe('the approach to the future Earth', () => {
    it('keeps the solar scene, follows the future Earth and dives, with the embryos forced in', () => {
      const h = harness();
      h.frame('solar');
      h.start('approach');
      let f = h.frame('planet');
      const zooms: number[] = [];
      let forced = 0;
      while (h.r.seq !== null) {
        const u = f.deep[0];
        if (u[6] === SCENE_IDS.solar) {
          zooms.push(u[APPROACH_A_AT]);
          forced = Math.max(forced, u[APPROACH_A_AT + 3]);
          expect(u[DEEP_A_AT + 3]).toBe(1);
        }
        f = h.frame('planet');
      }
      expect(zooms.length).toBeGreaterThan(10);
      expect(zooms[0]).toBeCloseTo(1, 1);
      expect(zooms[zooms.length - 1]).toBeGreaterThan(13);
      for (let i = 1; i < zooms.length; i++) expect(zooms[i]).toBeGreaterThanOrEqual(zooms[i - 1]);
      expect(forced).toBe(1);
    });

    it('the planetary globe is born the size of the embryo and grows, and nothing is left at the end', () => {
      const h = harness();
      h.frame('solar');
      h.start('approach');
      let f = h.frame('planet');
      const planetEntries: number[] = [];
      while (h.r.seq !== null) {
        const u = f.deep[0];
        if (u[6] === SCENE_IDS.planet) planetEntries.push(u[DEEP_A_AT + 3]);
        f = h.frame('planet');
      }
      expect(planetEntries.length).toBeGreaterThan(3);
      expect(planetEntries[0]).toBeGreaterThan(0.2);
      expect(planetEntries[0]).toBeLessThan(0.7);
      expect(planetEntries[planetEntries.length - 1]).toBeGreaterThan(0.9);
      const after = h.frame('planet').deep[0];
      expect(after[DEEP_A_AT + 3]).toBe(1);
      for (let i = 0; i < 4; i++) expect(after[APPROACH_A_AT + i]).toBe(0);
      expect(after[FX_UNIFORM_AT]).toBe(0);
      expect(after[10]).toBe(1);
    });

    it('with reduced motion there is no camera travel: a short dissolve', () => {
      const h = harness();
      h.frame('solar', { reduceMotion: true });
      h.start('approach');
      for (let i = 0; i < 6; i++) {
        const u = h.frame('planet', { reduceMotion: true }).deep[0];
        for (let k = 0; k < 4; k++) expect(u[APPROACH_A_AT + k]).toBe(0);
      }
    });
  });

  it('the lens event lights the lens of the deep scene', () => {
    const { r, frame } = harness();
    frame('galactic');
    (r as { lensAt: number }).lensAt = r.clock.time - 1;
    expect(frame('galactic').deep[0][DEEP_B_AT]).toBeGreaterThan(0);
  });
});

describe('the green Earth on screen', () => {
  const shown = (f: { deep: number[][] }) => f.deep[0][EARTH_A_AT];

  it('starts as the scene says', () => {
    expect(shown(harness().frame('livingEarth', { life: 1 }))).toBe(1);
  });

  it('turns green in about half a second and back to brown at once in a new universe', () => {
    const h = harness();
    expect(shown(h.frame('livingEarth'))).toBe(0);
    let value = shown(h.frame('livingEarth', { life: 1 }));
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThan(0.2);
    for (let i = 0; i < 10; i++) value = shown(h.frame('livingEarth', { life: 1 }));
    expect(value).toBe(1);
    expect(h.r.life).toBe(1);
    expect(shown(h.frame('livingEarth'))).toBe(0);
  });
});
