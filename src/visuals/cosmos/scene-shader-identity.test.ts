/**
 * @jest-environment node
 */
// Las mejoras con identidad dibujadas con el SkSL real (CanvasKit), como `scene-shader-compile`: se
// comparan píxeles. El bloque lo llena el código del renderer.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import type { EraId, UpgradeId } from '@/engine';
import { PALETTES } from '../palettes';
import { SCENE_LAYERS } from '../scene-layers';
import { createBatches } from './points';
import {
  SCRATCH_SIZE,
  createEchoes,
  createIdentityTrack,
  fillIdentityUniforms,
  fillLayerUniforms,
  startPoreWave,
  type LayerTarget,
} from './layers';
import {
  COSMOS_SKSL,
  FX_UNIFORM_AT,
  IDENTITY_UNIFORM_AT,
  IDENTITY_UNIFORM_FLOATS,
  LAYER_TIME_PERIOD,
  LAYER_UNIFORM_AT,
  PHEN_LANES,
  PHEN_UNIFORM_AT,
  SCENE_IDS,
  UNIFORM_COUNT,
} from './scene-shader';
import { INITIAL_SCENE_INPUT, type SceneInput } from './types';

jest.setTimeout(60_000);

const W = 60;
const H = 100;
let ck: CanvasKit;
let effect: RuntimeEffect;

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
  effect = ck.RuntimeEffect.Make(COSMOS_SKSL)!;
});

const IDS = [
  'cosmicInflation',
  'foamCascade',
  'materialization',
  'baryonAsymmetry',
  'reactionNetwork',
  'primordialLithium',
  'shockWaves',
  'reionization',
  'starburst',
] as const satisfies readonly UpgradeId[];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

interface Shot {
  era: EraId;
  layers: UpgradeId[];
  time?: number;
  scene?: Partial<SceneInput>;
  /** Últimos retoques a los uniformes. */
  edit?: (u: number[]) => void;
  setup?: (r: LayerTarget) => void;
}

function draw({ era, layers, time = 43, scene: over, edit, setup }: Shot): number[] {
  const r: LayerTarget = {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: W / 2,
    cy: H / 2,
    k: 0,
    wCells: W,
    hCells: H,
    zx: 0,
    zy: 5,
    zw: W,
    zh: 90,
    clock: { time, spin: time },
    layerAt: {},
    scratch: new Array<number>(SCRATCH_SIZE).fill(0),
    echo: createEchoes(),
    identity: createIdentityTrack(),
  };
  setup?.(r);
  const scene: SceneInput = { ...INITIAL_SCENE_INPUT, era, layers, traces: 25, ...over };
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  const palette = PALETTES[era].slice(0, 6).flatMap((c) => hex(c));
  u[0] = W;
  u[1] = r.cx;
  u[2] = r.cy;
  u[3] = 20;
  u[4] = 0.1;
  u[6] = SCENE_IDS[era];
  u[7] = 1;
  u[8] = u[6];
  u[10] = 1;
  u[11] = 0.05;
  for (let i = 0; i < 18; i++) {
    u[12 + i] = palette[i];
    u[30 + i] = palette[i];
  }
  for (let lane = 0; lane < PHEN_LANES; lane++) u[PHEN_UNIFORM_AT + 4 * (PHEN_LANES + lane)] = -9;
  fillLayerUniforms(u, LAYER_UNIFORM_AT, r, scene, false, 1);
  fillIdentityUniforms(u, IDENTITY_UNIFORM_AT, r, scene, [], false, 1);
  edit?.(u);
  const surface = ck.MakeSurface(W, H)!;
  const paint = new ck.Paint();
  const shader = effect.makeShader(u);
  paint.setShader(shader);
  surface.getCanvas().drawPaint(paint);
  const image = surface.makeImageSnapshot();
  const pixels = Array.from(
    image.readPixels(0, 0, {
      width: W,
      height: H,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    }) as Uint8Array,
  );
  image.delete();
  shader.delete();
  paint.delete();
  surface.delete();
  return pixels;
}

const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
const eraOf = (id: UpgradeId) => SCENE_LAYERS[id]!.era;

describe('identity upgrades drawn with the real SkSL', () => {
  it.each(IDS)('%s changes the scene of its era', (id) => {
    const era = eraOf(id);
    expect(differ(draw({ era, layers: [id] }), draw({ era, layers: [] }))).toBeGreaterThan(200);
  });

  it('each one looks different from the others of its era', () => {
    for (const a of IDS) {
      for (const b of IDS) {
        if (a >= b || eraOf(a) !== eraOf(b)) continue;
        const era = eraOf(a);
        expect(differ(draw({ era, layers: [a] }), draw({ era, layers: [b] }))).toBeGreaterThan(200);
      }
    }
  });

  it('with the block in 0 the scene is the same as always', () => {
    for (const id of IDS) {
      const era = eraOf(id);
      const off = draw({
        era,
        layers: [id],
        edit: (u) => u.fill(0, IDENTITY_UNIFORM_AT, IDENTITY_UNIFORM_AT + IDENTITY_UNIFORM_FLOATS),
      });
      expect(differ(off, draw({ era, layers: [] }))).toBe(0);
    }
  });

  it('only touches the scene it belongs to (an era dissolve does not mix them)', () => {
    for (const id of IDS) {
      const era = eraOf(id);
      const other = era === 'stellar' ? 'nucleosynthesis' : 'stellar';
      const edit = (u: number[]) => {
        u[6] = SCENE_IDS[other];
      };
      expect(differ(draw({ era, layers: [id], edit }), draw({ era, layers: [], edit }))).toBe(0);
    }
  });

  it('the layer clock wraps without a jump', () => {
    for (const id of IDS) {
      const era = eraOf(id);
      const at = (time: number) => draw({ era, layers: [id], time });
      const jump = (time: number) => differ(at(time - 0.001), at(time + 0.001));
      // Las islas y los remanentes nacen y mueren 102 veces por vuelta, y un remanente nace con un
      // destello: la vuelta no puede saltar más que uno de esos nacimientos (más el borde del tramado).
      const birth = jump((LAYER_TIME_PERIOD * 50) / 102);
      expect(jump(LAYER_TIME_PERIOD)).toBeLessThan(birth + W * H * 4 * 0.01);
      // Inflación y gas iluminado no usan el reloj (los mueven el plasma y las estrellas).
      if (id === 'cosmicInflation' || id === 'reionization') continue;
      const moved = differ(at(LAYER_TIME_PERIOD), at(LAYER_TIME_PERIOD / 2 + 3.3));
      expect(moved).toBeGreaterThan(0);
    }
  });

  it('never tints a phenomenon: its center looks the same with and without the upgrades', () => {
    const kinds = { quantum: 0, nucleosynthesis: 1, stellar: 2 } as const;
    for (const era of ['quantum', 'nucleosynthesis', 'stellar'] as const) {
      const edit = (u: number[]) => {
        const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
        u[PHEN_UNIFORM_AT] = W / 2;
        u[PHEN_UNIFORM_AT + 1] = H / 2;
        u[PHEN_UNIFORM_AT + 2] = 1;
        u[b] = SCENE_IDS[era];
        u[b + 1] = kinds[era];
        u[b + 2] = 9;
        u[b + 3] = 1.2;
      };
      const palette = PALETTES[era].slice(0, 6).map((c) => c.toLowerCase());
      const image = draw({ era, layers: IDS.filter((id) => eraOf(id) === era), edit });
      for (let y = H / 2 - 4; y <= H / 2 + 4; y++) {
        for (let x = W / 2 - 4; x <= W / 2 + 4; x++) {
          const at = 4 * (y * W + x);
          const color =
            '#' + [0, 1, 2].map((k) => image[at + k].toString(16).padStart(2, '0')).join('');
          // El tope de la cuántica es blanco incandescente: no está en la paleta.
          const white = era === 'quantum' && image[at] > 200;
          expect(white || palette.includes(color)).toBe(true);
        }
      }
    }
  });

  it('the blackout of a transition or the silence of the Big Crunch hides the tints too', () => {
    for (const id of IDS) {
      const era = eraOf(id);
      const dark = (u: number[]) => {
        u[FX_UNIFORM_AT + 3] = 1;
      };
      expect(
        differ(draw({ era, layers: [id], edit: dark }), draw({ era, layers: [], edit: dark })),
      ).toBe(0);
    }
  });

  it('the pore wave and the surge are seen on their layers', () => {
    const calm = draw({ era: 'quantum', layers: ['foamCascade'] });
    const wave = draw({
      era: 'quantum',
      layers: ['foamCascade'],
      setup: (r) => startPoreWave(r.identity, r.clock.time - 0.6, 15, 25, 45, 70),
    });
    expect(differ(wave, calm)).toBeGreaterThan(200);
    const surge = { endsAt: 50, left: 15, total: 20 };
    const rest = draw({ era: 'stellar', layers: ['starburst'] });
    const live = draw({ era: 'stellar', layers: ['starburst'], scene: { surge } });
    expect(differ(live, rest)).toBeGreaterThan(200);
  });
});
