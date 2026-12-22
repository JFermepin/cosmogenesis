// El final en el renderer: cuándo se compila, cómo tapa la escena real y cómo se va. Skia se reemplaza por
// un doble que acepta todo: lo que se mira son los uniformes que recibe cada programa.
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
  const compile = jest.fn();
  const skia = new Proxy(function () {}, {
    get: (_t, key) => (key === 'RuntimeEffect' ? { Make: compile } : make()),
  });
  return new Proxy(function () {}, {
    get: (_t, key) => {
      if (key === '__esModule') return true;
      return key === 'Skia' ? skia : make();
    },
  });
});

import { Skia } from '@shopify/react-native-skia';
import type { EraId } from '@/engine';
import { totalMs } from '../sequence/timeline';
import type { EventQueue, VisualEvent } from '../visual-events';
import { FINALE_SKSL } from './finale-shader';
import {
  autoMeasurable,
  createCosmosRenderer,
  disposeRenderer,
  drewDeep,
  renderCosmos,
  takeFinaleFailure,
} from './renderer';
import { CRUNCH_UNIFORM_AT, EARTH_A_AT } from './scene-shader';
import { INITIAL_SCENE_INPUT, type SceneInput } from './types';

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
  dispose: jest.fn(),
});

const compile = jest.mocked(Skia.RuntimeEffect.Make);
const compiledFinale = () => compile.mock.calls.filter(([sksl]) => sksl === FINALE_SKSL).length;
const fakeEffect = () => spy([]) as never;

beforeEach(() => {
  compile.mockReset();
  compile.mockImplementation(fakeEffect);
});

/** Un renderer con los tres programas espiados (`withFinale` en false deja que el final se compile). */
function harness(withFinale = true) {
  const r = createCosmosRenderer(8, 0);
  const classic: number[][] = [];
  const deep: number[][] = [];
  const finale: number[][] = [];
  (r as { effect: unknown }).effect = spy(classic);
  (r as { deepEffect: unknown }).deepEffect = spy(deep);
  if (withFinale) (r as { finaleEffect: unknown }).finaleEffect = spy(finale);
  let now = 1000;
  const queue: EventQueue = { nextId: 1, items: [] };
  const frame = (extra: Partial<SceneInput> = {}, era: EraId = 'livingEarth') => {
    now += 100;
    classic.length = 0;
    deep.length = 0;
    finale.length = 0;
    renderCosmos(
      r,
      now,
      CONFIG,
      LAYOUT,
      { ...INITIAL_SCENE_INPUT, era, stage: 'planet', ...extra },
      [],
      queue,
      16,
    );
    return { classic: [...classic], deep: [...deep], finale: [...finale] };
  };
  const push = (event: VisualEvent) => queue.items.push({ id: queue.nextId++, event });
  const start = (kind: 'finale' | 'crunch' = 'finale') =>
    push({ type: 'sequence', kind, durationMs: totalMs(kind, false) });
  /** Corre `n` cuadros (50 ms del reloj del renderer cada uno) y devuelve el último. */
  const run = (n: number, extra: Partial<SceneInput> = {}) => {
    let last = frame(extra);
    for (let i = 1; i < n; i++) last = frame(extra);
    return last;
  };
  return { r, frame, run, push, start };
}

const COVER = 5;
const SECONDS = 4;

describe('compiling the ending', () => {
  it('does not happen in any era until the ending is ready', () => {
    const h = harness(false);
    for (const era of ['quantum', 'stellar', 'planet', 'livingEarth'] as const) h.frame({}, era);
    expect(compiledFinale()).toBe(0);
  });

  it('happens on a quiet frame of the living Earth, once', () => {
    const h = harness(false);
    h.frame({ finaleReady: true }, 'planet');
    expect(compiledFinale()).toBe(0);
    h.run(5, { finaleReady: true });
    expect(compiledFinale()).toBe(1);
    expect(h.r.finaleEffect).not.toBeNull();
  });

  it('happens on the spot if the ending starts and there is no program yet', () => {
    const h = harness(false);
    h.frame();
    h.start();
    h.frame({ life: 1 });
    expect(compiledFinale()).toBe(1);
    expect(h.r.finaleShown).toBeGreaterThan(0);
  });

  it.each([
    [
      'throws',
      () => {
        throw new Error('sksl');
      },
    ],
    ['returns null', () => null],
  ])('keeps drawing the real scene if the compilation %s', (_name, broken) => {
    compile.mockImplementation(((sksl: string) =>
      sksl === FINALE_SKSL ? broken() : fakeEffect()) as never);
    const h = harness(false);
    h.frame({ finaleReady: true });
    h.start();
    const f = h.run(20, { life: 1 });
    expect(f.deep).toHaveLength(1);
    expect(h.r.finaleShown).toBe(0);
    expect(compiledFinale()).toBe(1);
  });
});

describe('the ending on screen', () => {
  it('gets the world size, its pixel scale, the seconds and the cover', () => {
    const h = harness();
    h.frame();
    h.start();
    const first = h.frame().finale[0];
    const r = h.r;
    expect(first).toEqual([r.wCells, r.cx, r.cy, r.deepCell / r.cell, first[SECONDS], 0.1, 0]);
    expect(first[SECONDS]).toBeCloseTo(0.05);
    let last = first[SECONDS];
    for (let i = 0; i < 20; i++) {
      const u = h.frame().finale[0];
      expect(u[SECONDS]).toBeGreaterThan(last);
      last = u[SECONDS];
    }
  });

  it('draws the real scene below only while it fades in and out', () => {
    const h = harness();
    h.frame();
    h.start();
    let f = h.frame();
    expect(f.deep).toHaveLength(1);
    expect(f.finale).toHaveLength(1);
    expect(h.r.finaleShown).toBeGreaterThan(0);
    f = h.run(20);
    expect(f.finale[0][COVER]).toBe(1);
    expect(f.deep).toHaveLength(0);
    f = h.run(Math.ceil(totalMs('finale', false) / 50) - 21 - 4);
    expect(f.finale[0][COVER]).toBeLessThan(1);
    expect(f.deep).toHaveLength(1);
    expect(h.r.finaleShown).toBeGreaterThan(0);
  });

  it('leaves the Earth brown under its first frame and green at the end', () => {
    const h = harness();
    h.frame();
    h.start();
    expect(h.frame({ life: 1 }).deep[0][EARTH_A_AT]).toBe(0);
    h.run(40, { life: 1 });
    expect(h.r.life).toBe(1);
  });

  it('fades out in half a second when skipped at 12 s, and then only the real scene remains', () => {
    const h = harness();
    h.frame();
    h.start();
    h.run(240);
    h.push({ type: 'sequenceEnd', skipped: true });
    const covers: number[] = [];
    for (let i = 0; i < 12; i++) {
      const f = h.frame();
      covers.push(f.finale.length === 0 ? 0 : f.finale[0][COVER]);
    }
    expect(covers[0]).toBe(1);
    expect(covers[5]).toBeCloseTo(0.5);
    for (let i = 1; i < covers.length; i++) expect(covers[i]).toBeLessThanOrEqual(covers[i - 1]);
    expect(covers[11]).toBe(0);
    const after = h.frame();
    expect(after.deep).toHaveLength(1);
    expect(h.r.finaleShown).toBe(0);
    expect(h.r.finaleMs).toBe(-1);
  });

  it('fades out without a jump when the director ends it and the renderer clock is behind', () => {
    const h = harness();
    h.frame();
    h.start();
    h.run(560);
    h.push({ type: 'sequenceEnd' });
    expect(h.frame().finale[0][COVER]).toBe(1);
    expect(h.run(5).finale[0][COVER]).toBeCloseTo(0.5);
    h.run(6);
    expect(h.r.finaleMs).toBe(-1);
    expect(h.frame().finale).toHaveLength(0);
  });

  it('is cut on the spot by a Big Crunch, which is drawn', () => {
    const h = harness();
    h.frame();
    h.start();
    h.run(100);
    h.push({ type: 'crunch' });
    h.start('crunch');
    const f = h.frame({}, 'quantum');
    expect(f.finale).toHaveLength(0);
    expect(h.r.finaleMs).toBe(-1);
    expect(f.deep).toHaveLength(1);
    const later = h.frame({}, 'quantum');
    expect(later.deep[0].slice(CRUNCH_UNIFORM_AT, CRUNCH_UNIFORM_AT + 4).some((v) => v !== 0)).toBe(
      true,
    );
  });

  it('never draws with reduced motion', () => {
    const h = harness(false);
    const extra = { reduceMotion: true, finaleReady: true };
    h.frame(extra);
    h.start();
    h.run(30, extra);
    expect(compiledFinale()).toBe(0);
    expect(h.r.finaleMs).toBe(-1);
    expect(h.r.finaleShown).toBe(0);
  });

  it('frees its program and its image with the renderer', () => {
    const h = harness();
    h.frame();
    h.start();
    h.frame();
    const effect = h.r.finaleEffect as unknown as { dispose: jest.Mock };
    const image = { dispose: jest.fn() };
    (h.r as { finaleImage: unknown }).finaleImage = image;
    disposeRenderer(h.r);
    expect(effect.dispose).toHaveBeenCalled();
    expect(image.dispose).toHaveBeenCalled();
    expect(h.r.finaleEffect).toBeNull();
    expect(h.r.finaleImage).toBeNull();
  });
});

/** Cuenta los puntos y las imágenes de fondo que el renderer dibuja en cada cuadro. */
function countPoints(r: ReturnType<typeof harness>['r']) {
  const count = { points: 0, images: 0 };
  const canvas = new Proxy(
    {},
    {
      get:
        (_t, key) =>
        (...args: unknown[]) => {
          if (key === 'drawPoints') count.points += (args[1] as unknown[]).length;
          if (key === 'drawImageRectOptions') count.images++;
        },
    },
  );
  (r as { recorder: unknown }).recorder = {
    beginRecording: () => {
      count.points = 0;
      count.images = 0;
      return canvas;
    },
    finishRecordingAsPicture: () => ({ dispose: () => {} }),
    dispose: () => {},
  };
  return count;
}

/** El final salteado a los 12 s: desde acá `cover` baja de 1 a 0 (cuadro 1: 1; cuadro 6: 0,5). */
function skipped() {
  const h = harness();
  h.frame();
  h.start();
  h.run(240);
  h.push({ type: 'sequenceEnd', skipped: true });
  return h;
}

describe('what stays under a skipped ending', () => {
  it('is both scenes of the dissolve, with the ending on top', () => {
    const h = skipped();
    const count = countPoints(h.r);
    h.push({ type: 'dissolve' });
    // El primer cuadro del corte todavía tapa todo: de abajo no se dibuja nada.
    h.frame({}, 'quantum');
    expect(count.images).toBe(1);
    for (let i = 0; i < 6; i++) {
      const f = h.frame({}, 'quantum');
      expect(f.deep).toHaveLength(1);
      expect(f.classic).toHaveLength(1);
      expect(f.finale).toHaveLength(1);
      expect(count.images).toBe(3);
      expect(drewDeep(h.r)).toBe(true);
    }
  });

  it('dissolves as usual when the ending is cut with almost nothing left to fade', () => {
    const h = harness();
    h.frame();
    h.start();
    h.frame();
    h.r.seq!.t = 32.12;
    h.frame();
    h.push({ type: 'sequenceEnd' });
    h.push({ type: 'dissolve' });
    h.frame({}, 'quantum');
    expect(h.r.finaleShown).toBeGreaterThan(0);
    expect(h.r.finaleShown).toBeLessThan(0.1);
    expect(h.r.clock.dissolve).toBeLessThan(0.3);
  });

  it('fades the classic stars in with the cover and holds back the core', () => {
    const h = skipped();
    const count = countPoints(h.r);
    const stellar = () => h.frame({}, 'stellar');
    stellar();
    stellar();
    const early = count.points;
    for (let i = 0; i < 20; i++) stellar();
    expect(early).toBeLessThan(count.points / 3);

    const bare = skipped();
    bare.r.stars.length = 0;
    const core = countPoints(bare.r);
    for (let i = 0; i < 9; i++) {
      bare.frame({}, 'stellar');
      expect(core.points).toBe(0);
    }
    for (let i = 0; i < 10; i++) bare.frame({}, 'stellar');
    expect(core.points).toBeGreaterThan(0);
  });

  it.each([
    [
      'rings',
      (r: ReturnType<typeof harness>['r']) => {
        r.rings.length = 0;
        r.rings.push({ x: 40, y: 80, l: 5, m: 10, R: 60 });
      },
    ],
    [
      'the supernova',
      (r: ReturnType<typeof harness>['r']) => {
        r.nova = { x: 40, y: 80, t: 0.5 };
      },
    ],
  ] as const)('fades %s with the cover too', (_name, place) => {
    const random = jest.spyOn(Math, 'random').mockReturnValue(0);
    const h = skipped();
    const count = countPoints(h.r);
    const measure = () => {
      place(h.r);
      h.frame();
      return count.points;
    };
    measure();
    const nearlyCovered = measure();
    for (let i = 0; i < 3; i++) measure();
    const half = measure();
    for (let i = 0; i < 12; i++) measure();
    const full = measure();
    random.mockRestore();
    expect(nearlyCovered).toBeLessThan(full / 3);
    expect(half).toBeGreaterThan(nearlyCovered);
    expect(half).toBeLessThan(full * 0.8);
  });
});

describe('what the canvas asks about the ending', () => {
  it('reports a program that did not compile, once', () => {
    compile.mockImplementation(((sksl: string) =>
      sksl === FINALE_SKSL ? null : fakeEffect()) as never);
    const h = harness(false);
    h.frame();
    expect(takeFinaleFailure(h.r)).toBe(false);
    h.frame({ finaleReady: true });
    expect(takeFinaleFailure(h.r)).toBe(true);
    h.frame({ finaleReady: true });
    expect(takeFinaleFailure(h.r)).toBe(false);
  });

  it('keeps its frames out of the automatic quality measure', () => {
    const h = harness();
    h.frame();
    expect(autoMeasurable(h.r)).toBe(true);
    h.start();
    h.run(100);
    expect(autoMeasurable(h.r)).toBe(false);
    h.push({ type: 'sequenceEnd', skipped: true });
    h.frame();
    expect(h.r.seq).toBeNull();
    expect(autoMeasurable(h.r)).toBe(false);
    h.run(12);
    expect(autoMeasurable(h.r)).toBe(true);
  });
});
