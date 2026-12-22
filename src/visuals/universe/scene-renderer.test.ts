// El renderer de "Mi universo": cuándo compila, cuándo dibuja, qué uniformes manda y qué libera. Skia se
// reemplaza por un doble: se mira lo que reciben los programas, la superficie y el lienzo.
import { readFileSync } from 'fs';
import { join } from 'path';

jest.mock('@shopify/react-native-skia', () => {
  const make = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, key) => (key === Symbol.toPrimitive ? () => 0 : make()),
      apply: () => make(),
    });
  const compile = jest.fn();
  const surface = jest.fn();
  const recorder = jest.fn();
  return {
    __esModule: true,
    FilterMode: { Nearest: 0 },
    MipmapMode: { None: 0 },
    Skia: {
      RuntimeEffect: { Make: compile },
      Surface: { MakeOffscreen: surface },
      PictureRecorder: recorder,
      Paint: () => make(),
      Color: (hex: string) => hex,
    },
  };
});

import { Skia } from '@shopify/react-native-skia';
import { colors } from '@/theme';
import { sceneConfigFor } from '../quality';
import {
  commitScene,
  createSceneRenderer,
  disposeSceneRenderer,
  renderScene,
  takeSceneFailure,
  type SceneRenderer,
  type SceneView,
} from './scene-renderer';
import { universeSksl, type UniverseSceneId } from './scenes';

const SCENES: readonly UniverseSceneId[] = [
  'bigBang',
  'quantum',
  'nucleosynthesis',
  'stellar',
  'galactic',
];
const AREA = { x: 0, y: 100, width: 360, height: 360 };

interface FakeProgram {
  id: UniverseSceneId;
  uniforms: number[][];
  /** Los dibujos de calentamiento (fade 0, sin centro). */
  warm: number[][];
  dispose: jest.Mock;
}

let programs: FakeProgram[];
let broken: Set<UniverseSceneId>;
let surfaces: { width: number; height: number; dispose: jest.Mock }[];
/** Las superficies de 1 × 1 del calentamiento, y cuántas veces se dibujó en cada una. */
let warmSurfaces: { paints: number; dispose: jest.Mock }[];
let images: { dispose: jest.Mock }[];
let pictures: { dispose: jest.Mock }[];
let painted: string[];
let drawnImages: unknown[][];
let recorderDispose: jest.Mock;

const idOf = (sksl: string) =>
  (
    [
      'bigBang',
      'quantum',
      'nucleosynthesis',
      'stellar',
      'galactic',
      'solar',
      'planet',
      'livingEarth',
      'unknown',
    ] as const
  ).find((id) => universeSksl(id) === sksl)!;

beforeEach(() => {
  programs = [];
  broken = new Set();
  surfaces = [];
  warmSurfaces = [];
  images = [];
  pictures = [];
  painted = [];
  drawnImages = [];
  recorderDispose = jest.fn();
  jest.mocked(Skia.RuntimeEffect.Make).mockImplementation(((sksl: string) => {
    const id = idOf(sksl);
    if (broken.has(id)) return null;
    const program: FakeProgram = { id, uniforms: [], warm: [], dispose: jest.fn() };
    programs.push(program);
    return {
      makeShader: (u: number[]) => {
        const warmUp = u[0] === 0 && u[1] === 0 && u[4] === 0;
        (warmUp ? program.warm : program.uniforms).push([...u]);
        return { dispose: () => {} };
      },
      dispose: program.dispose,
    };
  }) as never);
  jest.mocked(Skia.Surface.MakeOffscreen).mockImplementation(((width: number, height: number) => {
    const s = { width, height, paints: 0, dispose: jest.fn() };
    const warmUp = width === 1 && height === 1;
    (warmUp ? warmSurfaces : surfaces).push(s);
    return {
      getCanvas: () => ({
        drawPaint: () => (warmUp ? s.paints++ : painted.push('scene')),
      }),
      flush: () => {},
      makeImageSnapshot: () => {
        const image = { dispose: jest.fn() };
        images.push(image);
        return image;
      },
      dispose: s.dispose,
    };
  }) as never);
  jest.mocked(Skia.PictureRecorder).mockImplementation((() => ({
    beginRecording: () => ({
      drawImageRectOptions: (...args: unknown[]) => drawnImages.push(args),
      drawColor: (color: string) => painted.push(color),
    }),
    finishRecordingAsPicture: () => {
      const picture = { dispose: jest.fn() };
      pictures.push(picture);
      return picture;
    },
    dispose: recorderDispose,
  })) as never);
});

/** Un renderer con una pantalla de 360 × 640 a densidad 1; `frame` avanza 16 ms y dibuja. */
function harness(initial: Partial<SceneView> = {}) {
  const r: SceneRenderer = createSceneRenderer();
  let now = 1000;
  const view: SceneView = {
    scenes: SCENES,
    pos: 1,
    area: AREA,
    width: 360,
    height: 640,
    density: 1,
    config: sceneConfigFor('high'),
    displayMs: 1000 / 60,
    still: false,
    ...initial,
  };
  const frame = (extra: Partial<SceneView> = {}, ms = 1000 / 60) => {
    now += ms;
    Object.assign(view, extra);
    const picture = renderScene(r, now, view);
    if (picture !== null) commitScene(r, picture);
    return picture;
  };
  const run = (n: number, extra: Partial<SceneView> = {}, ms?: number) => {
    for (let i = 0; i < n; i++) frame(extra, ms);
  };
  const program = (id: UniverseSceneId) => programs.find((p) => p.id === id)!;
  const last = (id: UniverseSceneId) => program(id).uniforms.at(-1)!;
  const ids = () => programs.map((p) => p.id);
  const drawn = () => programs.reduce((n, p) => n + p.uniforms.length, 0);
  return { r, frame, run, program, last, ids, drawn };
}

const [CX, CY, UNIT, T, FADE, PAR] = [0, 1, 2, 3, 4, 5];

describe('compiling the scenes', () => {
  it('compiles only the scene on screen when opened', () => {
    const h = harness();
    h.frame();
    expect(h.ids()).toEqual(['quantum']);
  });

  it('prepares the neighbours after 300 ms without moving, one per frame', () => {
    const h = harness();
    h.frame();
    h.run(17);
    expect(h.ids()).toEqual(['quantum']);
    h.frame({}, 40);
    expect(h.ids()).toHaveLength(2);
    h.frame();
    expect(h.ids()).toEqual(['quantum', 'bigBang', 'nucleosynthesis']);
    h.run(30);
    expect(h.ids()).toHaveLength(3);
  });

  it('starts waiting again when the travel moves', () => {
    const h = harness();
    h.frame();
    h.frame({ pos: 1.1 }, 250);
    h.frame({}, 250);
    expect(h.ids()).toEqual(['quantum']);
  });

  it('has no neighbour beyond either end', () => {
    const h = harness({ pos: 0 });
    h.run(40);
    expect(h.ids()).toEqual(['bigBang', 'quantum']);
  });
});

describe('drawing a frame', () => {
  it('draws one scene with its six uniforms in order', () => {
    const h = harness({ pos: 1.25 });
    h.frame();
    expect(h.drawn()).toBe(1);
    const u = h.last('quantum');
    expect(u).toHaveLength(6);
    // Superficie de 3 dp: el centro de la zona, corrido un cuarto de pantalla a la izquierda.
    expect(u[CX]).toBeCloseTo((180 - 0.25 * 360) / 3);
    expect(u[CY]).toBeCloseTo(280 / 3);
    expect(u[UNIT]).toBeCloseTo(1);
    expect(u[T]).toBe(0);
    expect(u[FADE]).toBeCloseTo(1 - 0.25 * 2.05);
    expect(u[PAR]).toBe(1.25);
  });

  it('covers the whole canvas with fat pixels, stretched without smoothing', () => {
    const h = harness();
    h.frame();
    expect(surfaces).toHaveLength(1);
    expect(surfaces[0]).toMatchObject({ width: 120, height: 214 });
    expect(drawnImages).toHaveLength(1);
    expect(drawnImages[0].slice(1)).toEqual([
      { x: 0, y: 0, width: 120, height: 214 },
      { x: 0, y: 0, width: 360, height: 642 },
      0,
      0,
    ]);
  });

  it('shrinks the scene to fit a small area, down to half', () => {
    const h = harness({ area: { x: 0, y: 0, width: 360, height: 261 } });
    h.frame();
    expect(h.last('quantum')[UNIT]).toBeCloseTo(1 / 0.75);
    h.frame({ area: { x: 0, y: 0, width: 171, height: 640 }, pos: 1.01 });
    expect(h.last('quantum')[UNIT]).toBeCloseTo(1 / 0.5);
    h.frame({ area: { x: 0, y: 0, width: 100, height: 100 }, pos: 1.02 });
    expect(h.last('quantum')[UNIT]).toBeCloseTo(2);
    h.frame({ area: { x: 0, y: 0, width: 900, height: 900 }, pos: 1.03 });
    expect(h.last('quantum')[UNIT]).toBeCloseTo(1);
  });

  it('uses the pixel of the quality level', () => {
    const h = harness({ config: sceneConfigFor('low') });
    h.frame();
    expect(h.last('quantum')[UNIT]).toBeCloseTo(4 / 3);
    expect(surfaces[0]).toMatchObject({ width: 90, height: 160 });
  });

  it('draws nothing until the canvas and the area are measured', () => {
    const h = harness({ width: 0, height: 0 });
    expect(h.frame()).toBeNull();
    expect(
      h.frame({ width: 360, height: 640, area: { x: 0, y: 0, width: 0, height: 0 } }),
    ).toBeNull();
    expect(programs).toHaveLength(0);
  });

  it('follows the background rate while the travel is still', () => {
    const h = harness({ config: sceneConfigFor('medium') });
    h.frame();
    h.run(60);
    expect(h.drawn()).toBeGreaterThanOrEqual(30);
    expect(h.drawn()).toBeLessThanOrEqual(32);
  });

  it('draws every frame while the travel moves', () => {
    const h = harness({ config: sceneConfigFor('medium') });
    h.frame();
    for (let i = 1; i <= 20; i++) expect(h.frame({ pos: 1 + i * 0.01 })).not.toBeNull();
    expect(h.drawn()).toBe(21);
  });
});

describe('the clock', () => {
  it('counts the seconds since it opened', () => {
    const h = harness();
    h.frame();
    h.run(60);
    expect(h.last('quantum')[T]).toBeCloseTo(1);
  });

  it('adds at most 100 ms per frame, so a long pause does not jump', () => {
    const h = harness();
    h.frame();
    h.run(5);
    const before = h.last('quantum')[T];
    h.frame({}, 10 * 60_000);
    expect(h.last('quantum')[T]).toBeCloseTo(before + 0.1);
  });
});

describe('with reduced motion', () => {
  it('holds the scene at 20 s', () => {
    const h = harness({ still: true });
    h.run(5);
    expect(h.last('quantum')[T]).toBe(20);
  });

  it('only redraws when the page, the area, the quality or the scene change', () => {
    const h = harness({ still: true });
    h.frame();
    h.run(100);
    expect(pictures).toHaveLength(1);
    h.run(3, { pos: 2 });
    expect(pictures).toHaveLength(2);
    h.run(3, { area: { ...AREA, y: 120 } });
    expect(pictures).toHaveLength(3);
    h.run(3, { config: sceneConfigFor('low') });
    expect(pictures).toHaveLength(4);
    h.run(3, { scenes: ['bigBang', 'quantum', 'unknown'] });
    expect(pictures).toHaveLength(5);
    expect(h.last('unknown')[T]).toBe(20);
  });

  it('keeps preparing the neighbours', () => {
    const h = harness({ still: true });
    h.run(40);
    expect(h.ids()).toEqual(['quantum', 'bigBang', 'nucleosynthesis']);
  });
});

describe('a scene that does not compile', () => {
  it.each([
    ['returns null', () => broken.add('quantum')],
    [
      'throws',
      () =>
        jest.mocked(Skia.RuntimeEffect.Make).mockImplementationOnce((() => {
          throw new Error('sksl');
        }) as never),
    ],
  ])('paints the plain background if the compilation %s', (_name, arrange) => {
    arrange();
    const h = harness();
    expect(h.frame()).not.toBeNull();
    expect(painted).toEqual([colors.background]);
    expect(takeSceneFailure(h.r)).toBe('quantum');
    expect(takeSceneFailure(h.r)).toBeNull();
  });

  it('is not tried again, and the others are still drawn', () => {
    broken.add('quantum');
    const h = harness();
    h.run(40);
    const tries = () =>
      jest.mocked(Skia.RuntimeEffect.Make).mock.calls.filter(([s]) => s === universeSksl('quantum'))
        .length;
    jest.mocked(Skia.RuntimeEffect.Make).mockClear();
    h.run(10);
    expect(tries()).toBe(0);
    expect(takeSceneFailure(h.r)).toBe('quantum');
    h.frame({ pos: 2 });
    expect(h.last('nucleosynthesis')).toHaveLength(6);
    h.frame({ pos: 1 });
    expect(tries()).toBe(0);
    expect(takeSceneFailure(h.r)).toBeNull();
  });

  it('reports each broken neighbour once', () => {
    broken.add('bigBang');
    broken.add('nucleosynthesis');
    const h = harness();
    h.run(40);
    expect([takeSceneFailure(h.r), takeSceneFailure(h.r), takeSceneFailure(h.r)]).toEqual([
      'bigBang',
      'nucleosynthesis',
      null,
    ]);
  });
});

describe('what it frees', () => {
  it('keeps the previous picture until the new one is committed', () => {
    const h = harness();
    h.frame();
    h.frame({ pos: 1.1 });
    expect(pictures[0].dispose).toHaveBeenCalled();
    expect(pictures[1].dispose).not.toHaveBeenCalled();
  });

  it('frees the previous image of each frame', () => {
    const h = harness();
    h.frame();
    h.frame({ pos: 1.1 });
    expect(images[0].dispose).toHaveBeenCalled();
    expect(images[1].dispose).not.toHaveBeenCalled();
  });

  it('makes a new surface when the quality level or the size changes, freeing the old one', () => {
    const h = harness();
    h.frame();
    h.frame({ config: sceneConfigFor('low') }, 100);
    expect(surfaces).toHaveLength(2);
    expect(surfaces[0].dispose).toHaveBeenCalled();
    h.frame({ width: 400 }, 100);
    expect(surfaces).toHaveLength(3);
    expect(surfaces[1].dispose).toHaveBeenCalled();
    h.frame({}, 100);
    expect(surfaces).toHaveLength(3);
  });

  it('frees programs, images and the surface, and can be disposed twice', () => {
    const h = harness();
    h.run(40);
    disposeSceneRenderer(h.r);
    disposeSceneRenderer(h.r);
    expect(programs).toHaveLength(3);
    for (const p of programs) expect(p.dispose).toHaveBeenCalledTimes(1);
    expect(images.at(-1)!.dispose).toHaveBeenCalledTimes(1);
    expect(surfaces[0].dispose).toHaveBeenCalledTimes(1);
    expect(recorderDispose).toHaveBeenCalledTimes(1);
    // La última picture no se libera: la pantalla todavía puede estar mostrándola.
    expect(pictures.at(-1)!.dispose).not.toHaveBeenCalled();
  });
});

describe('the functions that run on the UI thread', () => {
  it.each(['scene-renderer.ts', 'travel.ts'])('are all worklets in %s', (file) => {
    const text = readFileSync(join(__dirname, file), 'utf8');
    const functions = [
      ...text.matchAll(/^(?:export )?function (\w+)[\s\S]*?\{\r?\n\s*([^\r\n]*)/gm),
    ];
    expect(functions.length).toBeGreaterThan(2);
    expect(functions.filter((m) => !m[2].startsWith("'worklet'")).map((m) => m[1])).toEqual([]);
  });
});

describe('warming up the prepared neighbours', () => {
  it('draws each one once on its own 1×1 surface, faded out', () => {
    const h = harness();
    h.run(60);
    for (const id of ['bigBang', 'nucleosynthesis'] as const) {
      expect(h.program(id).warm).toEqual([[0, 0, 1, 0, 0, 0]]);
    }
    expect(h.program('quantum').warm).toEqual([]);
    expect(warmSurfaces.map((s) => s.paints)).toEqual([1, 1]);
    for (const s of warmSurfaces) expect(s.dispose).toHaveBeenCalledTimes(1);
    expect(surfaces).toHaveLength(1);
  });

  it.each([
    ['there is no surface', () => null],
    [
      'it throws',
      () => {
        throw new Error('gpu');
      },
    ],
  ])('keeps the canvas going if %s', (_name, fail) => {
    const real = jest.mocked(Skia.Surface.MakeOffscreen).getMockImplementation()!;
    jest
      .mocked(Skia.Surface.MakeOffscreen)
      .mockImplementation(((w: number, hh: number) => (w === 1 ? fail() : real(w, hh))) as never);
    const h = harness();
    h.run(40);
    expect(h.ids()).toEqual(['quantum', 'bigBang', 'nucleosynthesis']);
    expect(h.frame({ pos: 2 })).not.toBeNull();
    expect(h.last('nucleosynthesis')).toHaveLength(6);
  });
});
