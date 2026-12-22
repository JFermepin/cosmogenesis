/**
 * @jest-environment node
 */
// El programa del final compilado y dibujado por Skia (CanvasKit): la Luna, los cuadros y la cobertura.
import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import { FINALE_SKSL, FINALE_UNIFORM_COUNT } from './finale-shader';

jest.setTimeout(60_000);

const W = 120;
const H = 200;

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
  effect = ck.RuntimeEffect.Make(FINALE_SKSL, (err) => {
    compileError += err;
  });
});

/** Los píxeles RGBA del cuadro de los `u` segundos, tapando `cover` de la escena. */
function draw(u: number, cover: number): Uint8Array {
  const surface = ck.MakeSurface(W, H)!;
  const paint = new ck.Paint();
  const shader = effect!.makeShader([90, 45, 75, 0.75, u, cover, 0]);
  paint.setShader(shader);
  surface.getCanvas().clear(ck.TRANSPARENT);
  surface.getCanvas().drawPaint(paint);
  const image = surface.makeImageSnapshot();
  const pixels = image.readPixels(0, 0, {
    width: W,
    height: H,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  image.delete();
  shader.delete();
  paint.delete();
  surface.delete();
  return pixels;
}

function stats(px: Uint8Array) {
  const colors = new Set<number>();
  let moon = 0;
  let transparent = 0;
  let light = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
    colors.add((r << 16) | (g << 8) | b);
    if (Math.hypot(r - 184, g - 189, b - 209) < 3) moon++;
    if (a === 0) transparent++;
    light += (r + g + b) / 3;
  }
  const total = px.length / 4;
  return { colors: colors.size, moon, transparent: transparent / total, light: light / total };
}

describe('FINALE_SKSL', () => {
  it('compiles with its seven uniform floats', () => {
    expect(compileError).toBe('');
    expect(effect).not.toBeNull();
    expect(effect!.getUniformFloatCount()).toBe(FINALE_UNIFORM_COUNT);
    expect(FINALE_UNIFORM_COUNT).toBe(7);
  });

  it.each([0.6, 15.5, 19.5, 32])('shows the Moon near the Earth (%s s)', (u) => {
    expect(stats(draw(u, 1)).moon).toBeGreaterThan(20);
  });

  it.each([23.5, 24.6, 27, 29.2])('has no Moon in the solar system or the galaxy (%s s)', (u) => {
    expect(stats(draw(u, 1)).moon).toBe(0);
  });

  it.each([0.6, 4, 8, 11, 15.5, 19.5, 23.5, 27, 32])(
    'draws neither a black nor a flat frame at %s s',
    (u) => {
      const { colors, light } = stats(draw(u, 1));
      expect(colors).toBeGreaterThanOrEqual(7);
      expect(light).toBeGreaterThanOrEqual(15);
      expect(light).toBeLessThanOrEqual(130);
    },
  );

  it('leaves the scene below where it does not cover', () => {
    expect(stats(draw(11, 0)).transparent).toBe(1);
    const half = stats(draw(11, 0.5)).transparent;
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThan(0.6);
    expect(stats(draw(11, 1)).transparent).toBe(0);
  });

  it('never raises a base that may be negative with pow', () => {
    expect(FINALE_SKSL).not.toContain('pow((');
    expect(FINALE_SKSL).toContain('pow(max(0.,.5+.5*cos(ph)),2.2)');
  });
});
