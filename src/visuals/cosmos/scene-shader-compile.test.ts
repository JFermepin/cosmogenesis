/**
 * @jest-environment node
 */
// Compila el SkSL real con CanvasKit (la misma versión de Skia que usa la app): si el shader no
// compila, el cosmos queda en blanco en el celular. `canvaskit-wasm` viene como dependencia de
// react-native-skia; acá solo se usa para tests.
import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import { PALETTES } from '../palettes';
import { COSMOS_SKSL, PHEN_UNIFORM_AT, SCENE_IDS, UNIFORM_COUNT } from './scene-shader';

jest.setTimeout(60_000);

const SIZE = 48;
let ck: CanvasKit;
let effect: RuntimeEffect | null = null;
let compileError = '';

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
  effect = ck.RuntimeEffect.Make(COSMOS_SKSL, (err) => {
    compileError += err;
  });
});

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Dibuja un cuadrito de la escena `era` con un fenómeno `kind` (0, 1, 2) en su centro. */
function render(era: 'quantum' | 'nucleosynthesis' | 'stellar', kind: number, time: number) {
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  const palette = (PALETTES[era] as readonly unknown[]).flatMap((c) =>
    typeof c === 'string' ? hex(c) : Array.from(c as ArrayLike<number>).slice(0, 3),
  );
  u[0] = SIZE * 1.5;
  u[1] = SIZE / 2;
  u[2] = SIZE / 2;
  u[3] = time;
  u[4] = 0.1;
  u[6] = SCENE_IDS[era];
  u[8] = u[6];
  u[10] = 1;
  u[11] = 0.1;
  for (let i = 0; i < 18; i++) {
    u[12 + i] = palette[i];
    u[30 + i] = palette[i];
  }
  const at = PHEN_UNIFORM_AT;
  u[at] = SIZE / 2;
  u[at + 1] = SIZE / 2;
  u[at + 2] = 1;
  u[at + 4] = u[6];
  u[at + 5] = kind;
  u[at + 6] = 9;
  u[at + 7] = time;
  const surface = ck.MakeSurface(SIZE, SIZE)!;
  const paint = new ck.Paint();
  paint.setShader(effect!.makeShader(u));
  surface.getCanvas().drawPaint(paint);
  const pixels = surface.makeImageSnapshot().readPixels(0, 0, {
    width: SIZE,
    height: SIZE,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  return Array.from(pixels);
}

const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;

describe('COSMOS_SKSL compiled by Skia', () => {
  it('compiles and its uniform count matches UNIFORM_COUNT', () => {
    expect(compileError).toBe('');
    expect(effect).not.toBeNull();
    expect(effect!.getUniformFloatCount()).toBe(UNIFORM_COUNT);
  });

  it('draws a different shape for each phenomenon type, and the fusion and the cloud move', () => {
    const bubble = render('nucleosynthesis', 0, 1.2);
    const fusion = render('nucleosynthesis', 1, 1.2);
    const cloud = render('nucleosynthesis', 2, 1.2);
    // Los tres tipos dibujan píxeles distintos entre sí...
    expect(differ(bubble, fusion)).toBeGreaterThan(50);
    expect(differ(bubble, cloud)).toBeGreaterThan(50);
    expect(differ(fusion, cloud)).toBeGreaterThan(50);
    // ...y la fusión y la nube cambian de un instante al siguiente.
    expect(differ(fusion, render('nucleosynthesis', 1, 1.9))).toBeGreaterThan(50);
    expect(differ(cloud, render('nucleosynthesis', 2, 1.9))).toBeGreaterThan(50);
  });
});
