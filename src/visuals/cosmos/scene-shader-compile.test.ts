/**
 * @jest-environment node
 */
// Compila el SkSL real con CanvasKit (la versión de CanvasKit que trae react-native-skia): si el
// shader no compila, el cosmos queda en blanco en el celular. `canvaskit-wasm` viene como dependencia
// de react-native-skia; acá solo se usa para tests. Ojo: esto no detecta errores del driver de la
// GPU del celular (un SkSL que compila acá puede igual fallar o verse distinto en algún equipo).
import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import { PALETTES } from '../palettes';
import { PHENOMENON_KIND } from '../phenomenon-spot';
import {
  createPhenomenonTrack,
  fillPhenomenonUniforms,
  startPhenomenonBurst,
} from './layers/phenomenon';
import { INITIAL_SCENE_INPUT, type SceneInput, type ScenePhenomenon } from './types';
import { PHENOMENON_SLOTS } from '@/engine';
import {
  COSMOS_SKSL,
  PHEN_LANES,
  PHEN_UNIFORM_AT,
  PHEN_UNIFORM_FLOATS,
  SCENE_IDS,
  UNIFORM_COUNT,
} from './scene-shader';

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

/** Un carril del shader: (x, y) en celdas, vida, estallido, tipo, radio y segundos. */
interface Lane {
  lane: number;
  x: number;
  y: number;
  life?: number;
  burst?: number;
  kind: number;
  radius?: number;
  time: number;
}

/** Un fenómeno vivo en el cuadrante `slot`, con su centro en el cuadrante de un cuadradito. */
const live = (slot: number, kind: number, time: number): Lane => ({
  lane: slot,
  x: SIZE * (slot % 2 === 0 ? 0.25 : 0.75),
  y: SIZE * (slot < 2 ? 0.25 : 0.75),
  life: 1,
  kind,
  radius: 6,
  time,
});

/** Los uniformes de una escena cuadrada de `SIZE` celdas, con el bloque de fenómenos en "nada". */
function baseUniforms(era: 'quantum' | 'nucleosynthesis' | 'stellar') {
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  const palette = (PALETTES[era] as readonly unknown[]).flatMap((c) =>
    typeof c === 'string' ? hex(c) : Array.from(c as ArrayLike<number>).slice(0, 3),
  );
  u[0] = SIZE * 1.5;
  u[1] = SIZE / 2;
  u[2] = SIZE / 2;
  u[3] = 1;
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
  for (let lane = 0; lane < PHEN_LANES; lane++) u[at + 4 * PHEN_LANES + 4 * lane] = -9;
  return u;
}

/**
 * Dibuja un cuadrito de la escena `era` con los carriles de `lanes` encendidos (los demás, en
 * "nada" como los deja el renderer). El reloj del fondo (`phase`) queda fijo: solo se mueven los
 * fenómenos.
 */
function renderLanes(era: 'quantum' | 'nucleosynthesis' | 'stellar', lanes: Lane[]) {
  const u = baseUniforms(era);
  const at = PHEN_UNIFORM_AT;
  for (const l of lanes) {
    const a = at + 4 * l.lane;
    const b = at + 4 * PHEN_LANES + 4 * l.lane;
    u[a] = l.x;
    u[a + 1] = l.y;
    u[a + 2] = l.life ?? 0;
    u[a + 3] = l.burst ?? 0;
    u[b] = u[6];
    u[b + 1] = l.kind;
    u[b + 2] = l.radius ?? 9;
    u[b + 3] = l.time;
  }
  return draw(u);
}

/**
 * Dibuja un cuadrito de la escena `era` con un fenómeno `kind` (0, 1, 2) en su centro, a los `time`
 * segundos de su vida. Sin `withPhenomenon`, el bloque queda en "nada" (como lo deja el renderer).
 */
function render(
  era: 'quantum' | 'nucleosynthesis' | 'stellar',
  kind: number,
  time: number,
  withPhenomenon = true,
) {
  return renderLanes(
    era,
    withPhenomenon ? [{ lane: 0, x: SIZE / 2, y: SIZE / 2, life: 1, kind, radius: 9, time }] : [],
  );
}

function draw(u: number[]) {
  const surface = ck.MakeSurface(SIZE, SIZE)!;
  const paint = new ck.Paint();
  const shader = effect!.makeShader(u);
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
  const copy = Array.from(pixels);
  image.delete();
  shader.delete();
  paint.delete();
  surface.delete();
  return copy;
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

  it.each([0, 1, 2, 3])(
    'type %i is drawn at t = 0 (reduced motion), unlike no phenomenon',
    (kind) => {
      const without = render('nucleosynthesis', kind, 0, false);
      expect(differ(render('nucleosynthesis', kind, 0), without)).toBeGreaterThan(50);
    },
  );
});

describe('COSMOS_SKSL with several phenomena', () => {
  const eras = ['quantum', 'nucleosynthesis', 'stellar'] as const;

  it('reads every lane from where the renderer writes it (live and burst lanes)', () => {
    for (const era of eras) {
      const empty = renderLanes(era, []);
      for (let lane = 0; lane < PHEN_LANES; lane++) {
        const isBurst = lane >= PHENOMENON_SLOTS;
        const one = renderLanes(era, [
          isBurst
            ? { lane, x: SIZE / 2, y: SIZE / 2, burst: 0.8, kind: 1, time: 0.2 }
            : { lane, x: SIZE / 2, y: SIZE / 2, life: 1, kind: lane % 3, time: 1.2 },
        ]);
        expect(differ(one, empty)).toBeGreaterThan(20);
      }
    }
  });

  it('draws three at once, each in its own quadrant, in every scene', () => {
    for (const era of eras) {
      const empty = renderLanes(era, []);
      const a = live(0, 0, 1.2);
      const b = live(3, 1, 1.2);
      const c = live(1, 2, 1.2);
      const all = renderLanes(era, [a, b, c]);
      for (const one of [a, b, c]) {
        expect(differ(renderLanes(era, [one]), empty)).toBeGreaterThan(30);
      }
      // Con los tres, cada cuadrante tiene los píxeles de su fenómeno solo: se suman, no se borran.
      const px = (img: number[], slot: number) => {
        const out: number[] = [];
        for (let y = 0; y < SIZE; y++) {
          for (let x = 0; x < SIZE; x++) {
            const inSlot =
              (slot % 2 === 0 ? x < SIZE / 2 : x >= SIZE / 2) &&
              (slot < 2 ? y < SIZE / 2 : y >= SIZE / 2);
            if (inSlot) out.push(...img.slice(4 * (y * SIZE + x), 4 * (y * SIZE + x) + 4));
          }
        }
        return out;
      };
      for (const one of [a, b, c]) {
        // Dentro de su cuadrante, el dibujo con los tres es el del fenómeno solo (los vecinos no llegan).
        const alone = px(renderLanes(era, [one]), one.lane);
        const together = px(all, one.lane);
        expect(differ(alone, together)).toBeLessThan(alone.length * 0.1);
        expect(differ(together, px(empty, one.lane))).toBeGreaterThan(30);
      }
    }
  });

  it('two near each other both keep their dark moat and their light', () => {
    const near = (slot: number, x: number): Lane => ({ ...live(slot, 0, 1.2), x, y: SIZE / 2 });
    const both = renderLanes('nucleosynthesis', [near(0, SIZE * 0.4), near(1, SIZE * 0.6)]);
    const first = renderLanes('nucleosynthesis', [near(0, SIZE * 0.4)]);
    const second = renderLanes('nucleosynthesis', [near(1, SIZE * 0.6)]);
    // El conjunto no se parece a ninguno solo: el otro no se borra ni queda tapado.
    expect(differ(both, first)).toBeGreaterThan(30);
    expect(differ(both, second)).toBeGreaterThan(30);
  });

  it('a burst lane and a live lane of the same quadrant show together', () => {
    const live0 = live(0, 0, 1.2);
    const burst0: Lane = {
      lane: PHENOMENON_SLOTS,
      x: SIZE * 0.4,
      y: SIZE * 0.4,
      burst: 0.9,
      kind: 0,
      time: 0.1,
    };
    const both = renderLanes('quantum', [live0, burst0]);
    expect(differ(both, renderLanes('quantum', [live0]))).toBeGreaterThan(20);
    expect(differ(both, renderLanes('quantum', [burst0]))).toBeGreaterThan(20);
  });

  it('keeps the uniform layout in step with the block size', () => {
    expect(PHEN_UNIFORM_FLOATS).toBe(PHEN_LANES * 8);
    expect(PHEN_LANES).toBe(PHENOMENON_SLOTS * 2);
  });
});

describe('the block that the renderer code fills, drawn with the real SkSL', () => {
  const geo = { zx: 0, zy: 0, zw: SIZE, zh: SIZE, cell: 9 };
  const ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
  const AT = PHEN_UNIFORM_AT;

  /** Un fenómeno de `era` en el cuadrante `slot`, en el punto (0,5, 0,5) de la zona. */
  const phenomenon = (era: (typeof ERAS)[number], slot: number): ScenePhenomenon => ({
    era,
    slot,
    x: 0.5,
    y: 0.5,
    id: 100 + slot,
    seconds: 10,
    elapsed: 2,
  });

  /** Llena el bloque con el código del renderer y dibuja la escena estelar (donde se ven las tres eras). */
  function drawFilled(
    phenomena: ScenePhenomenon[],
    burstSlots: { slot: number; era: (typeof ERAS)[number] }[] = [],
  ) {
    const u = baseUniforms('stellar');
    const track = Array.from({ length: PHENOMENON_SLOTS }, createPhenomenonTrack);
    for (const b of burstSlots) {
      startPhenomenonBurst(track[b.slot], 100, SIZE / 2, SIZE / 2, PHENOMENON_KIND[b.era]);
    }
    const scene: SceneInput = { ...INITIAL_SCENE_INPUT, era: 'stellar', phenomena };
    fillPhenomenonUniforms(u, AT, track, geo, scene, 100.2, false, 1);
    return draw(u);
  }

  it.each(ERAS)(
    'a live %s phenomenon looks the same in every quadrant and unlike the others',
    (era) => {
      const empty = drawFilled([]);
      const first = drawFilled([phenomenon(era, 0)]);
      expect(differ(first, empty)).toBeGreaterThan(30);
      for (let slot = 1; slot < PHENOMENON_SLOTS; slot++) {
        // Mismo punto y mismo tipo: la imagen solo es la misma si el carril se lee de donde se escribe.
        expect(differ(drawFilled([phenomenon(era, slot)]), first)).toBe(0);
      }
      for (const other of ERAS.filter((e) => e !== era)) {
        expect(differ(drawFilled([phenomenon(other, 0)]), first)).toBeGreaterThan(30);
      }
    },
  );

  it.each(ERAS)('a %s burst looks the same from every quadrant', (era) => {
    const empty = drawFilled([]);
    const first = drawFilled([], [{ slot: 0, era }]);
    expect(differ(first, empty)).toBeGreaterThan(30);
    for (let slot = 1; slot < PHENOMENON_SLOTS; slot++) {
      expect(differ(drawFilled([], [{ slot, era }]), first)).toBe(0);
    }
  });

  it('every quadrant puts its phenomenon where its own spot says, with its own kind', () => {
    // Cuatro a la vez, cada uno de un tipo distinto en su lugar: cada uno solo, en ese lugar, es lo que
    // se ve en su región.
    const spots = [
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.25, y: 0.75 },
      { x: 0.75, y: 0.75 },
    ];
    const list = spots.map((spot, slot) => ({
      ...phenomenon(ERAS[slot % 3], slot),
      ...spot,
    }));
    const all = drawFilled(list);
    const half = SIZE / 2;
    const region = (img: number[], slot: number) => {
      const out: number[] = [];
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (x < half === (slot % 2 === 0) && y < half === slot < 2) {
            out.push(...img.slice(4 * (y * SIZE + x), 4 * (y * SIZE + x) + 4));
          }
        }
      }
      return out;
    };
    list.forEach((p, slot) => {
      const alone = drawFilled([p]);
      expect(differ(region(all, slot), region(alone, slot))).toBeLessThan(
        region(alone, slot).length * 0.05,
      );
      expect(differ(region(alone, slot), region(drawFilled([]), slot))).toBeGreaterThan(30);
    });
  });
});
