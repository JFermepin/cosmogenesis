/**
 * @jest-environment node
 */
// Las escenas clásicas (prólogo, cuántica, nucleosíntesis, estelar) tienen que verse idénticas a las
// de antes de separar el programa de las eras nuevas: cada caso dibuja un cuadrito con uniformes al
// azar (semilla fija) que encienden todas las capas, identidades y transiciones, y compara la huella de
// sus píxeles con la del shader de antes. Si un cambio a propósito las modifica, recalcular las huellas
// con el shader viejo no sirve: hay que revisar en el celular y recién después actualizarlas.
import path from 'path';
import type { CanvasKit } from 'canvaskit-wasm';
import {
  BANG_UNIFORM_AT,
  BANG_UNIFORM_FLOATS,
  COSMOS_SKSL,
  CRUNCH_UNIFORM_AT,
  CRUNCH_UNIFORM_FLOATS,
  DISK_UNIFORM_AT,
  DISK_UNIFORM_FLOATS,
  FRONT_UNIFORM_AT,
  FX_UNIFORM_AT,
  IDENTITY_UNIFORM_AT,
  IDENTITY_UNIFORM_FLOATS,
  LAYER_UNIFORM_AT,
  PHEN_LANES,
  PHEN_UNIFORM_AT,
  UNIFORM_COUNT,
  WEB_EDGES,
  WEB_LIGHTS,
} from './scene-shader';

jest.setTimeout(60_000);

const SIZE = 40;
let ck: CanvasKit;

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
});

/** Generador con semilla (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Uniformes de un caso: el bloque fijo (ancho, centro, escena) y todo lo demás al azar entre 0 y 1
 * (las posiciones, en celdas del cuadrito). `blocks` elige qué bloques se encienden.
 */
function caseUniforms(seed: number, scene: number, fromScene: number, blocks: string): number[] {
  const r = rng(seed);
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  u[0] = SIZE * 1.5;
  u[1] = SIZE / 2;
  u[2] = SIZE / 2;
  u[3] = r() * 50;
  u[4] = blocks.includes('heat') ? r() : 0;
  u[5] = blocks.includes('crunch') ? r() * 0.6 : 0;
  u[6] = scene;
  u[7] = 0.3 + r() * 0.7;
  u[8] = fromScene;
  u[9] = 0.3 + r() * 0.7;
  u[10] = blocks.includes('dissolve') ? 0.5 : 1;
  u[11] = r() * 0.1;
  for (let i = 12; i < 48; i++) u[i] = r();
  if (blocks.includes('layers')) {
    for (let i = 48; i < 64; i++) u[i] = r();
    u[52] = scene;
    u[53] = r() * 1200;
    for (const at of [56, 60]) {
      u[at] = r() * SIZE;
      u[at + 1] = r() * SIZE;
    }
  }
  return u;
}

function fnv(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function draw(sksl: string, u: number[]): string {
  const effect = ck.RuntimeEffect.Make(sksl)!;
  const surface = ck.MakeSurface(SIZE, SIZE)!;
  const paint = new ck.Paint();
  const shader = effect.makeShader(u);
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
  const out = fnv(pixels);
  image.delete();
  shader.delete();
  paint.delete();
  surface.delete();
  effect.delete();
  return out;
}

/** Llena `count` floats desde `at`: las posiciones (`pos` dice cuáles) en celdas, el resto 0..1. */
function fill(
  u: number[],
  r: () => number,
  at: number,
  count: number,
  pos: (i: number) => boolean,
) {
  for (let i = 0; i < count; i++) u[at + i] = pos(i) ? r() * SIZE : r();
}

/** Enciende un bloque al azar, con las posiciones en celdas. */
function withBlock(u: number[], seed: number, block: string, scene: number): number[] {
  const r = rng(seed * 7 + 1);
  if (block === 'phen') {
    fill(u, r, PHEN_UNIFORM_AT, PHEN_LANES * 4, (i) => i % 4 < 2);
    for (let lane = 0; lane < PHEN_LANES; lane++) {
      const b = PHEN_UNIFORM_AT + PHEN_LANES * 4 + lane * 4;
      u[b] = lane % 2 === 0 ? scene : -9;
      u[b + 1] = lane % 3;
      u[b + 2] = 3 + r() * 6;
      u[b + 3] = r() * 5;
    }
  } else if (block === 'identity') {
    fill(
      u,
      r,
      IDENTITY_UNIFORM_AT,
      IDENTITY_UNIFORM_FLOATS,
      (i) => i >= 8 && (i < 12 || (i - 12) % 3 < 2),
    );
    u[IDENTITY_UNIFORM_AT + 5] = SIZE;
    u[LAYER_UNIFORM_AT + 4] = scene;
  } else if (block === 'fx') {
    fill(u, r, FX_UNIFORM_AT, 8, (i) => i === 5 || i === 6);
  } else if (block === 'web') {
    fill(
      u,
      r,
      FX_UNIFORM_AT + 8,
      WEB_EDGES * 4 + WEB_LIGHTS * 3 + 2,
      (i) => i < 48 || (i < 75 && (i - 48) % 3 < 2),
    );
  } else if (block === 'disk') {
    fill(u, r, DISK_UNIFORM_AT, DISK_UNIFORM_FLOATS, () => false);
  } else if (block === 'bang') {
    fill(u, r, BANG_UNIFORM_AT, BANG_UNIFORM_FLOATS, () => false);
    u[BANG_UNIFORM_AT + 2] = 0.2;
    u[BANG_UNIFORM_AT + 4] = 1;
    u[BANG_UNIFORM_AT + 5] = -2;
  } else if (block === 'crunchA') {
    fill(u, r, CRUNCH_UNIFORM_AT, CRUNCH_UNIFORM_FLOATS, () => false);
  } else if (block === 'front') {
    u[FRONT_UNIFORM_AT] = 0.2 + r() * 0.3;
  }
  return u;
}

// Los casos: escena, escena de la que viene, bloques encendidos.
const CASES: [number, number, string][] = [
  [-1, -1, ''],
  [0, 0, ''],
  [1, 1, ''],
  [2, 2, ''],
  [0, 0, 'layers heat'],
  [1, 1, 'layers'],
  [2, 2, 'layers crunch'],
  [1, 0, 'dissolve'],
  [2, 1, 'dissolve layers'],
  [0, 2, 'dissolve crunch'],
  [-1, -1, 'bang fx'],
  [-1, -1, 'bang crunch'],
  [0, 0, 'phen'],
  [1, 1, 'phen'],
  [2, 2, 'phen'],
  [0, 0, 'identity'],
  [1, 1, 'identity'],
  [2, 2, 'identity'],
  [1, 0, 'fx heat'],
  [0, 0, 'front fx'],
  [2, 1, 'web fx'],
  [2, 2, 'disk fx'],
  [1, 1, 'crunchA fx crunch'],
  [2, 2, 'crunchA identity'],
];

/** Las huellas del shader de antes de separar los programas (frente 5, parte 2). */
const GOLDEN: Record<string, string> = {
  '-1/-1/': 'f8f3e6c5',
  '0/0/': '9ab1c287',
  '1/1/': '8792895b',
  '2/2/': 'a1576391',
  '0/0/layers heat': 'd213de45',
  '1/1/layers': 'a2ebd2da',
  '2/2/layers crunch': 'd0c777a1',
  '1/0/dissolve': '1bd73218',
  '2/1/dissolve layers': '6a416c74',
  '0/2/dissolve crunch': '0d4f72ac',
  '-1/-1/bang fx': '1be1ca6a',
  '-1/-1/bang crunch': '56d89255',
  '0/0/phen': 'b244c6eb',
  '1/1/phen': 'de4ee67a',
  '2/2/phen': '201c7a46',
  '0/0/identity': 'b1010c89',
  '1/1/identity': 'e59192e9',
  '2/2/identity': 'a34dd88b',
  '1/0/fx heat': 'f1c71502',
  '0/0/front fx': 'f6ce32ff',
  '2/1/web fx': '540dc7a5',
  '2/2/disk fx': '5c49d9c3',
  '1/1/crunchA fx crunch': '8eab895d',
  '2/2/crunchA identity': '47ad73f6',
};

describe('the classic scenes are unchanged', () => {
  it.each(CASES.map((c, i) => [i, ...c] as const))(
    'case %i: scene %i from %i with %p',
    (i, scene, from, blocks) => {
      let u = caseUniforms(100 + i, scene, from, blocks);
      for (const block of blocks.split(' ')) u = withBlock(u, 100 + i, block, scene);
      const key = `${scene}/${from}/${blocks}`;
      expect({ key, hash: draw(COSMOS_SKSL, u) }).toEqual({ key, hash: GOLDEN[key] });
    },
  );
});
