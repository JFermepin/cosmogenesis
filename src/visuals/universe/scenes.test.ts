/**
 * @jest-environment node
 */
// Las escenas de "Mi universo" compiladas y dibujadas por Skia (CanvasKit).
import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import { ERA_IDS } from '@/engine';
import { UNIVERSE_UNIFORM_COUNT, universeSksl, type UniverseSceneId } from './scenes';

jest.setTimeout(120_000);

const W = 120;
const H = 160;
const IDS: readonly UniverseSceneId[] = ['bigBang', ...ERA_IDS, 'unknown'];

let ck: CanvasKit;
const effects = new Map<UniverseSceneId, RuntimeEffect | null>();
const compileErrors = new Map<UniverseSceneId, string>();

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
  for (const id of IDS) {
    let error = '';
    effects.set(
      id,
      ck.RuntimeEffect.Make(universeSksl(id), (err) => {
        error += err;
      }),
    );
    compileErrors.set(id, error);
  }
});

/** Los píxeles RGBA de una escena a los `t` segundos, con la visibilidad `fade` en la página `par`. */
function draw(
  id: UniverseSceneId,
  t: number,
  fade: number,
  par = 3.5,
  effect = effects.get(id)!,
): Uint8Array {
  const surface = ck.MakeSurface(W, H)!;
  const paint = new ck.Paint();
  const shader = effect.makeShader([60, 75, 1, t, fade, par]);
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

/** La fracción de píxeles que cambian entre dos cuadros. */
function changed(a: Uint8Array, b: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) count++;
  }
  return count / (a.length / 4);
}

describe('universeSksl', () => {
  it.each(IDS)('compiles %s with its six uniform floats', (id) => {
    expect(compileErrors.get(id)).toBe('');
    expect(effects.get(id)).not.toBeNull();
    expect(effects.get(id)!.getUniformFloatCount()).toBe(UNIVERSE_UNIFORM_COUNT);
  });

  it.each(IDS)('draws %s over the sky', (id) => {
    expect(changed(draw(id, 20, 1), draw(id, 20, 0))).toBeGreaterThan(0.03);
  });

  it('draws the same sky in all nine while faded out', () => {
    const sky = draw('bigBang', 20, 0);
    for (const id of IDS) expect(changed(draw(id, 20, 0), sky)).toBe(0);
  });

  // Las estrellas también usan `t`: se apaga el cielo para que solo pueda moverse la escena.
  it.each(IDS)('keeps %s moving', (id) => {
    const sksl = universeSksl(id);
    expect(sksl).toContain('+sky(cell)*');
    const alone = ck.RuntimeEffect.Make(sksl.replace('+sky(cell)*', '+0.*'))!;
    expect(changed(draw(id, 20, 1, 3.5, alone), draw(id, 21, 1, 3.5, alone))).toBeGreaterThan(
      0.005,
    );
    alone.delete();
  });

  it.each(IDS)('still draws %s after four hours', (id) => {
    expect(changed(draw(id, 14400, 1), draw(id, 14400, 0))).toBeGreaterThan(0.03);
  });

  it.each(IDS)('avoids smoothstep and sin noise in %s', (id) => {
    expect(universeSksl(id)).not.toContain('smoothstep');
    expect(universeSksl(id)).not.toContain('fract(sin');
  });

  it('paints the globes with a noise that has real 3D structure (no straight cuts along the axes)', () => {
    // Una suma de ruidos 2D, uno por plano, tiene la diferencia mixta de tercer orden (los 8 vértices de
    // una caja, con signos alternados) exactamente en 0: en la esfera son manchas de bordes rectos.
    const sksl = universeSksl('planet');
    const probe = ck.RuntimeEffect.Make(`${sksl.slice(0, sksl.indexOf('half4 main('))}
half4 main(float2 xy){float3 q=float3(xy.x*.37,xy.y*.41,1.3+xy.x*.11-xy.y*.07);float d=0.;
for(int k=0;k<8;k++){float f=float(k);float3 c=float3(mod(f,2.),mod(floor(f/2.),2.),floor(f/4.));
d+=(mod(c.x+c.y+c.z,2.)<.5?1.:-1.)*n3(q+c*.7);}return half4(half3(abs(d)*4.),1.);}`)!;
    const px = draw('planet', 0, 1, 0, probe);
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i];
    expect(sum / (px.length / 4)).toBeGreaterThan(10);
    probe.delete();
  });
});
