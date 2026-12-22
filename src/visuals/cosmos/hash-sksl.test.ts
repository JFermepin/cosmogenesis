/**
 * @jest-environment node
 */
// El hash y los ruidos de los shaders son aritmética entera exacta: lo que da cada programa compilado
// por Skia tiene que coincidir con la misma cuenta hecha en JS con enteros. Con un hash sensible al
// redondeo (fract(sin(...) * 43758)), la GPU calcula distinto el mismo vértice de la red visto desde dos
// celdas vecinas y el ruido se corta en línea recta. CanvasKit corre en CPU y no muestra ese corte: por
// eso se compara contra los enteros y no solo la continuidad.
import path from 'path';
import type { CanvasKit } from 'canvaskit-wasm';
import { universeSksl } from '../universe/scenes';
import { SKSL_HASH } from './hash-sksl';

jest.setTimeout(60_000);

const PROGRAMS: Readonly<Record<string, string>> = {
  SKSL_HASH,
  'Mi universo': universeSksl('stellar'),
};
const SIZE = 64;
let ck: CanvasKit;

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
});

/** El programa con su `main` cambiado por uno que pinta `value` (0..1) de cada píxel `c`. */
function probe(program: string, value: string): Uint8Array {
  const at = program.indexOf('half4 main(');
  const lib = at < 0 ? program : program.slice(0, at);
  let error = '';
  const effect = ck.RuntimeEffect.Make(
    `${lib}\nhalf4 main(float2 coord) { float2 c = floor(coord); return half4(half3(${value}), 1.0); }`,
    (e) => {
      error += e;
    },
  );
  expect(error).toBe('');
  const surface = ck.MakeSurface(SIZE, SIZE)!;
  const paint = new ck.Paint();
  const shader = effect!.makeShader(new Array<number>(effect!.getUniformFloatCount()).fill(0));
  paint.setShader(shader);
  surface.getCanvas().drawPaint(paint);
  const image = surface.makeImageSnapshot();
  const pixels = image.readPixels(0, 0, {
    width: SIZE,
    height: SIZE,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  image.delete();
  shader.delete();
  paint.delete();
  surface.delete();
  effect!.delete();
  return pixels;
}

/** Cuántos píxeles se apartan de `expected` (0..1) en más de un nivel de 8 bits. */
function mismatches(pixels: Uint8Array, expected: (x: number, y: number) => number): number {
  let count = 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (Math.abs(pixels[(y * SIZE + x) * 4] - expected(x, y) * 255) > 1.01) count++;
    }
  }
  return count;
}

// Las mismas cuentas de SKSL_HASH, con enteros exactos.
const wrap = (x: number, m: number) => x - m * Math.floor(x / m + 0.5);
const cube = (x: number) => wrap(wrap(x * x, 1019) * x, 1019);
const hash = (x: number, y: number) => {
  const wx = wrap(x, 1019);
  const a = cube(cube(wx) + wrap(y, 1019));
  const b = cube(a + wx);
  return (b + 509 + (a + 509.5) / 1019) / 1019;
};
const perm = (u: number) => wrap((u * 30 + 13) * u, 127);
const vertex = (x: number, y: number) => (perm(perm(wrap(x, 127)) + wrap(y, 127)) + 63.5) / 127;
const vertex3 = (x: number, y: number, z: number) =>
  (perm(perm(perm(wrap(z, 127)) + wrap(x, 127)) + wrap(y, 127)) + 63.5) / 127;

describe.each(Object.keys(PROGRAMS))('the hash of %s', (name) => {
  const program = PROGRAMS[name];

  it('is exact integer arithmetic, also far from the origin', () => {
    for (const [ox, oy] of [
      [-32, -32],
      [400, 1300],
    ]) {
      const px = probe(program, `hash21(c + float2(${ox}.0, ${oy}.0))`);
      expect(mismatches(px, (x, y) => hash(x + ox, y + oy))).toBe(0);
    }
  });

  it('gives the noises the same exact value at a vertex from every cell that shares it', () => {
    for (const [dx, dy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const e = `float2(${dx * 0.001}, ${dy * 0.001})`;
      const flat = probe(program, `vnoise(c - 90.0 + ${e})`);
      expect(mismatches(flat, (x, y) => vertex(x - 90, y - 90))).toBe(0);
      const solid = probe(program, `vnoise3(float3(c - 90.0 + ${e}, 7.0 + ${dx * 0.001}))`);
      expect(mismatches(solid, (x, y) => vertex3(x - 90, y - 90, 7))).toBe(0);
    }
  });

  it('never goes back to a hash that depends on rounding', () => {
    expect(program).not.toMatch(/43758|fract\(sin|33\.33/);
  });
});

describe('the quality of the hash', () => {
  it('is uniform and does not repeat along rows, columns or diagonals', () => {
    const at = (x: number, y: number) => hash(x + 37, y + 211) - 0.5;
    const lattice = (x: number, y: number) => vertex(x - 60, y - 60) - 0.5;
    for (const f of [at, lattice]) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
        [2, 0],
        [0, 2],
      ]) {
        let sum = 0;
        for (let y = 0; y < 127; y++)
          for (let x = 0; x < 127; x++) sum += f(x, y) * f(x + dx, y + dy);
        const corr = (sum / (127 * 127)) * 12;
        if (dx === 0 && dy === 0) expect(corr).toBeCloseTo(1, 1);
        else expect(Math.abs(corr)).toBeLessThan(0.07);
      }
    }
  });

  it('spreads the stars: right density, no diagonals, each with its own value', () => {
    const values = new Set<number>();
    const diagonals = new Array<number>(17).fill(0);
    let stars = 0;
    for (let y = 0; y < 300; y++) {
      for (let x = 0; x < 134; x++) {
        const s = hash(x, y);
        if (s <= 0.9925) continue;
        stars++;
        values.add(s);
        diagonals[(x + y) % 17]++;
      }
    }
    expect(stars / (300 * 134)).toBeGreaterThan(0.006);
    expect(stars / (300 * 134)).toBeLessThan(0.009);
    expect(values.size).toBeGreaterThan(stars * 0.95);
    expect(Math.max(...diagonals)).toBeLessThan((stars / 17) * 2);
  });
});
