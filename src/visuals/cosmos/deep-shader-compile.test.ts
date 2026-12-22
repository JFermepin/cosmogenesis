/**
 * @jest-environment node
 */
// El programa de las eras nuevas compilado por Skia (CanvasKit), como el clásico en
// `scene-shader-compile.test.ts`: sus uniformes, la escala del píxel y la disolución entre programas.
import path from 'path';
import type { CanvasKit, RuntimeEffect } from 'canvaskit-wasm';
import { PALETTES } from '../palettes';
import { DEEP_SKSL, DEEP_TURN } from './deep-shader';
import {
  BOOST_P_AT,
  DEEP_B_AT,
  IDENTITY_UNIFORM_AT,
  MECH_A_AT,
  CLEAR_OLD_SCENE,
  FEAT_A_AT,
  LAYER_UNIFORM_AT,
  COSMOS_SKSL,
  DEEP_A_AT,
  DEEP_UNIFORM_COUNT,
  DEEP_UNIFORM_ORDER,
  EARTH_A_AT,
  LAYER_TIME_PERIOD,
  PHEN_LANES,
  PHEN_UNIFORM_AT,
  SCENE_IDS,
  UNIFORM_COUNT,
  UNIFORM_ORDER,
} from './scene-shader';
import type { EraId } from '@/engine';

jest.setTimeout(60_000);

let ck: CanvasKit;
let deep: RuntimeEffect | null = null;
let classic: RuntimeEffect | null = null;
let compileError = '';

beforeAll(async () => {
  const bin = path.join(path.dirname(require.resolve('canvaskit-wasm/package.json')), 'bin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const init = require(path.join(bin, 'canvaskit.js')) as (opts: {
    locateFile: (file: string) => string;
  }) => Promise<CanvasKit>;
  ck = await init({ locateFile: (file) => path.join(bin, file) });
  deep = ck.RuntimeEffect.Make(DEEP_SKSL, (err) => {
    compileError += err;
  });
  classic = ck.RuntimeEffect.Make(COSMOS_SKSL);
});

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const paletteOf = (era: EraId) =>
  (PALETTES[era] as readonly unknown[])
    .slice(0, 6)
    .flatMap((c) =>
      typeof c === 'string' ? hex(c) : Array.from(c as ArrayLike<number>).slice(0, 3),
    );

/** Uniformes de una escena de `world` celdas de mundo de lado, con píxel deep de `scale` celdas. */
function uniforms(era: EraId, world: number, scale: number, count = DEEP_UNIFORM_COUNT): number[] {
  const u = new Array<number>(count).fill(0);
  const palette = paletteOf(era);
  u[0] = world;
  u[1] = world / 2;
  u[2] = world / 2;
  u[3] = 1.3;
  u[6] = SCENE_IDS[era];
  u[7] = 0;
  u[8] = u[6];
  u[10] = 1;
  for (let i = 0; i < 18; i++) {
    u[12 + i] = palette[i];
    u[30 + i] = palette[i];
  }
  for (let lane = 0; lane < PHEN_LANES; lane++) u[PHEN_UNIFORM_AT + 4 * PHEN_LANES + 4 * lane] = -9;
  if (count === DEEP_UNIFORM_COUNT) {
    u[DEEP_A_AT] = scale;
    u[DEEP_A_AT + 1] = 7;
    u[DEEP_A_AT + 2] = 1;
    u[DEEP_A_AT + 3] = 1;
  }
  return u;
}

function draw(effect: RuntimeEffect, u: number[], size: number) {
  const surface = ck.MakeSurface(size, size)!;
  const paint = new ck.Paint();
  const shader = effect.makeShader(u);
  paint.setShader(shader);
  surface.getCanvas().clear(ck.TRANSPARENT);
  surface.getCanvas().drawPaint(paint);
  const image = surface.makeImageSnapshot();
  const pixels = Array.from(
    image.readPixels(0, 0, {
      width: size,
      height: size,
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

/** Centro de la luz (promedio de las posiciones pesado por el brillo), en píxeles. */
function lightCenter(px: number[], size: number) {
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let i = 0; i < size * size; i++) {
    const w = Math.max(0, px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] - 60);
    sx += w * (i % size);
    sy += w * Math.floor(i / size);
    sw += w;
  }
  return { x: sx / sw, y: sy / sw };
}

describe('DEEP_SKSL compiled by Skia', () => {
  it('compiles with the common uniforms followed by the deep block', () => {
    expect(compileError).toBe('');
    expect(deep).not.toBeNull();
    expect(deep!.getUniformFloatCount()).toBe(DEEP_UNIFORM_COUNT);
    const names: string[] = [];
    for (let i = 0; i < deep!.getUniformCount(); i++) names.push(deep!.getUniformName(i));
    expect(names).toEqual([...UNIFORM_ORDER, ...DEEP_UNIFORM_ORDER]);
  });

  it('turns tw(m) exactly m times per layer clock period', () => {
    expect(DEEP_TURN * LAYER_TIME_PERIOD).toBeCloseTo(2 * Math.PI, 6);
    expect(DEEP_SKSL).toContain(`deepA.y * ${DEEP_TURN.toFixed(7)} * m`);
  });

  it.each(['galactic', 'solar', 'planet', 'livingEarth'] as const)(
    'draws the %s scene with its palette',
    (era) => {
      const px = draw(deep!, uniforms(era, 40, 1), 40);
      const palette = paletteOf(era).map((c) => Math.round(c * 255));
      const colors = [0, 1, 2, 3, 4, 5].map((k) => palette.slice(k * 3, k * 3 + 3));
      // Tierra viva tiñe sus continentes de marrón (la rampa del tinte: oscuro, el color, blanqueado).
      if (era === 'livingEarth') {
        const land = [0.78, 0.52, 0.3];
        for (const ramp of [land.map((c) => c * 0.55), land, land.map((c) => c + (1 - c) * 0.75)]) {
          colors.push(ramp.map((c) => Math.round(c * 255)));
        }
      }
      for (let i = 0; i < 40 * 40; i += 37) {
        const rgb = px.slice(i * 4, i * 4 + 3);
        const found = colors.some((k) => rgb.every((c, j) => Math.abs(c - k[j]) <= 1));
        expect(found).toBe(true);
      }
    },
  );

  it('maps its pixels to world cells with deepA.x (3 dp pixels over 4 dp cells)', () => {
    // El mismo mundo de 40 celdas: con píxel de mundo (40 px) o con píxel de 3/4 de celda (53 px).
    // La solar tiene la luz concentrada (el Sol): su centro de luz marca dónde cae el mundo.
    const coarse = lightCenter(draw(deep!, uniforms('solar', 40, 1), 40), 40);
    const fine = lightCenter(draw(deep!, uniforms('solar', 40, 0.75), 53), 53);
    // La luz queda en el mismo lugar del mundo: en píxeles finos, 4/3 más lejos del origen.
    expect(Math.abs(fine.x * 0.75 - coarse.x)).toBeLessThan(1);
    expect(Math.abs(fine.y * 0.75 - coarse.y)).toBeLessThan(1);
    // Sin la escala, el mismo dibujo en 53 px quedaría corrido 1/3 (más de 4 celdas).
    const unscaled = lightCenter(draw(deep!, uniforms('solar', 40, 1), 53), 53);
    expect(Math.abs(unscaled.x * 0.75 - coarse.x)).toBeGreaterThan(2);
  });

  it('dissolves between two deep scenes inside the program, each with its palette', () => {
    const u = uniforms('solar', 40, 1);
    u[8] = SCENE_IDS.galactic;
    u[10] = 0.5;
    const galactic = paletteOf('galactic');
    for (let i = 0; i < 18; i++) u[30 + i] = galactic[i];
    const both = draw(deep!, u, 40);
    expect(both).not.toEqual(draw(deep!, uniforms('solar', 40, 1), 40));
    expect(both).not.toEqual(draw(deep!, uniforms('galactic', 40, 1), 40));
  });
});

describe('the dissolve between programs', () => {
  /** Cuántas celdas salen transparentes y cuántas opacas. */
  const alphas = (px: number[]) => {
    let clear = 0;
    let solid = 0;
    for (let i = 3; i < px.length; i += 4) {
      if (px[i] === 0) clear++;
      else if (px[i] === 255) solid++;
    }
    return { clear, solid };
  };

  it('leaves the old cells transparent in the deep program with fromScene CLEAR_OLD_SCENE', () => {
    const u = uniforms('galactic', 40, 1);
    u[8] = CLEAR_OLD_SCENE;
    u[10] = 0.5;
    const { clear, solid } = alphas(draw(deep!, u, 40));
    expect(clear).toBeGreaterThan(600);
    expect(solid).toBeGreaterThan(600);
    expect(clear + solid).toBe(1600);
  });

  it('leaves the old cells transparent in the classic program too', () => {
    const u = uniforms('stellar', 40, 1, UNIFORM_COUNT);
    u[8] = CLEAR_OLD_SCENE;
    u[10] = 0.5;
    const { clear, solid } = alphas(draw(classic!, u, 40));
    expect(clear).toBeGreaterThan(600);
    expect(solid).toBeGreaterThan(600);
  });

  it('is fully opaque once the dissolve ends', () => {
    const u = uniforms('galactic', 40, 1);
    u[8] = CLEAR_OLD_SCENE;
    expect(alphas(draw(deep!, u, 40)).solid).toBe(1600);
  });
});

describe('the galactic scene', () => {
  const W = 60;
  const at = (time: number, set: (u: number[]) => void = () => {}) => {
    const u = uniforms('galactic', W, 1);
    u[DEEP_A_AT + 1] = time;
    // Ninguna capa: la escena de layerB.x no es la galáctica.
    u[LAYER_UNIFORM_AT + 4] = -9;
    set(u);
    return draw(deep!, u, W);
  };
  const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
  /** Píxeles de los dos niveles más altos de la paleta (dorado y blanco). */
  const bright = (px: number[]) => {
    const pal = paletteOf('galactic').map((c) => Math.round(c * 255));
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (
        [4, 5].some(
          (k) => Math.abs(px[i] - pal[k * 3]) <= 1 && Math.abs(px[i + 1] - pal[k * 3 + 1]) <= 1,
        )
      )
        n++;
    }
    return n;
  };

  it('is complete with nothing bought: a lit core among darker levels', () => {
    const px = at(30);
    expect(bright(px)).toBeGreaterThan(20);
    expect(bright(px)).toBeLessThan((W * W) / 4);
    const levels = new Set<string>();
    for (let i = 0; i < px.length; i += 4) levels.add(px.slice(i, i + 3).join());
    expect(levels.size).toBeGreaterThanOrEqual(4);
  });

  it('galaxyMerger grows and lights the core', () => {
    const none = at(30);
    const full = at(30, (u) => (u[FEAT_A_AT + 2] = 1));
    expect(bright(full)).toBeGreaterThan(bright(none));
  });

  it('darkHalo and dwarfGalaxy change the scene, neutronMerger lights flashes on the disk', () => {
    const none = at(30);
    expect(
      differ(
        none,
        at(30, (u) => (u[FEAT_A_AT] = 1)),
      ),
    ).toBeGreaterThan(40);
    expect(
      differ(
        none,
        at(30, (u) => (u[FEAT_A_AT + 1] = 1)),
      ),
    ).toBeGreaterThan(20);
    // Algún destello en algún momento de su ciclo.
    let flashes = 0;
    for (const t of [30.3, 31.1, 32.4, 35.6, 40.2]) {
      flashes += differ(
        at(t),
        at(t, (u) => (u[FEAT_A_AT + 3] = 1)),
      );
    }
    expect(flashes).toBeGreaterThan(10);
  });

  it('a purchase pulse lights its feature for a moment', () => {
    expect(
      differ(
        at(30),
        at(30, (u) => (u[BOOST_P_AT + 2] = 1)),
      ),
    ).toBeGreaterThan(20);
  });

  it('draws the gold dust of rProcess only on the galactic scene', () => {
    const gold = (scene: number) =>
      at(30, (u) => {
        u[LAYER_UNIFORM_AT + 4] = scene;
        u[LAYER_UNIFORM_AT + 7] = 1;
      });
    expect(differ(at(30), gold(SCENE_IDS.galactic))).toBeGreaterThan(10);
    expect(gold(SCENE_IDS.solar)).toEqual(at(30));
  });

  it('moves with the clock and loops with it: every sine turns whole times in the period', () => {
    expect(differ(at(30), at(31))).toBeGreaterThan(20);
    // Al dar la vuelta no hay salto: a lo sumo unos píxeles por el redondeo de sin con ángulos grandes.
    expect(differ(at(0), at(LAYER_TIME_PERIOD))).toBeLessThan(10);
  });

  /** Con las mejoras con identidad (x satélites, y brazos, z chorro) y el brote. */
  const own = (u: number[], x: number, y: number, z: number, surge = 0) => {
    u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.galactic;
    u[IDENTITY_UNIFORM_AT] = x;
    u[IDENTITY_UNIFORM_AT + 1] = y;
    u[IDENTITY_UNIFORM_AT + 2] = z;
    u[IDENTITY_UNIFORM_AT + 6] = surge;
  };
  /** Píxeles con el rosa de las cunas de los brazos. */
  const pink = (px: number[]) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      if ((r === 255 && g === 168 && b === 199) || (r === 209 && g === 71 && b === 133)) n++;
    }
    return n;
  };
  const lit = (px: number[]) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 300) n++;
    return n;
  };

  it('galacticCannibalism adds three satellites with their trails', () => {
    expect(
      differ(
        at(30),
        at(30, (u) => own(u, 1, 0, 0)),
      ),
    ).toBeGreaterThan(30);
  });

  it('a merge makes a satellite fall and lights the core when it arrives', () => {
    const before = at(30, (u) => own(u, 1, 0, 0));
    const hit = at(30, (u) => {
      own(u, 1, 0, 0);
      u[DEEP_B_AT + 1] = 3.9;
      u[MECH_A_AT] = 1;
    });
    expect(bright(hit)).toBeGreaterThan(bright(before));
  });

  it('spiralArms draws pink knots on the arms, never on a phenomenon', () => {
    expect(pink(at(30))).toBe(0);
    expect(pink(at(30, (u) => own(u, 0, 1, 0)))).toBeGreaterThan(5);
  });

  it('the jet grows longer during the surge', () => {
    const calm = at(30, (u) => own(u, 0, 0, 1));
    const surge = at(30, (u) => own(u, 0, 0, 1, 1));
    expect(differ(at(30), calm)).toBeGreaterThan(10);
    expect(lit(surge)).toBeGreaterThan(lit(calm));
  });

  it('the identity of another scene does not touch the galaxy', () => {
    const other = at(30, (u) => {
      own(u, 1, 1, 1);
      u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.solar;
    });
    expect(other).toEqual(at(30, (u) => (u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.solar)));
  });

  it('the gravitational lens bends the light for a moment', () => {
    expect(
      differ(
        at(30),
        at(30, (u) => (u[DEEP_B_AT] = 1.4)),
      ),
    ).toBeGreaterThan(100);
  });

  it('draws the quasar: a dark hole under a bright disk and arc', () => {
    const quasar = at(30, (u) => {
      const a = PHEN_UNIFORM_AT;
      const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
      u[a] = 20;
      u[a + 1] = 20;
      u[a + 2] = 1;
      u[b] = SCENE_IDS.galactic;
      u[b + 1] = 3;
      u[b + 2] = 6;
      u[b + 3] = 2;
    });
    expect(differ(at(30), quasar)).toBeGreaterThan(60);
    // El agujero (sobre el disco, que lo cruza por el medio) es el negro de la paleta.
    const dark = paletteOf('galactic')
      .slice(0, 3)
      .map((c) => Math.round(c * 255));
    const i = (17 * W + 20) * 4;
    expect(quasar.slice(i, i + 3).map((c, k) => Math.abs(c - dark[k]) <= 1)).toEqual([
      true,
      true,
      true,
    ]);
  });
});

describe('the solar scene', () => {
  const W = 60;
  const at = (time: number, set: (u: number[]) => void = () => {}) => {
    const u = uniforms('solar', W, 1);
    u[DEEP_A_AT + 1] = time;
    u[LAYER_UNIFORM_AT + 4] = -9;
    set(u);
    return draw(deep!, u, W);
  };
  const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
  /** Píxeles de un color (con 1 de margen por canal). */
  const count = (px: number[], rgb: number[]) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (rgb.every((c, k) => Math.abs(px[i + k] - c) <= 1)) n++;
    }
    return n;
  };
  const level = (k: number) =>
    paletteOf('solar')
      .slice(k * 3, k * 3 + 3)
      .map((c) => Math.round(c * 255));
  /** Píxeles que no son de la paleta: los de algún tinte. */
  const tinted = (px: number[]) => {
    const pal = [0, 1, 2, 3, 4, 5].map(level);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (!pal.some((p) => p.every((c, k) => Math.abs(px[i + k] - c) <= 1))) n++;
    }
    return n;
  };
  /** Con las mejoras con identidad (x Júpiter, y granos, z cinturón) y la órbita de Júpiter. */
  const own = (u: number[], x: number, y: number, z: number, orbit = 0) => {
    u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.solar;
    u[IDENTITY_UNIFORM_AT] = x;
    u[IDENTITY_UNIFORM_AT + 1] = y;
    u[IDENTITY_UNIFORM_AT + 2] = z;
    u[MECH_A_AT + 1] = orbit;
  };

  it('is complete with nothing bought: the sun lit in the middle of its rings', () => {
    const px = at(30);
    const white = count(px, level(5));
    expect(white).toBeGreaterThan(8);
    expect(white).toBeLessThan((W * W) / 8);
    // El Sol en el centro.
    const c = lightCenter(px, W);
    expect(Math.abs(c.x - W / 2)).toBeLessThan(3);
    expect(Math.abs(c.y - W / 2)).toBeLessThan(3);
    const levels = new Set<string>();
    for (let i = 0; i < px.length; i += 4) levels.add(px.slice(i, i + 3).join());
    expect(levels.size).toBeGreaterThanOrEqual(5);
    expect(tinted(px)).toBe(0);
  });

  it('each generator grows its own feature', () => {
    const none = at(30);
    for (const k of [0, 1, 3]) {
      expect(
        differ(
          none,
          at(30, (u) => (u[FEAT_A_AT + k] = 1)),
        ),
      ).toBeGreaterThan(15);
    }
    // iceLine: escarcha clara con tinte frío en la mitad de afuera.
    expect(tinted(at(30, (u) => (u[FEAT_A_AT + 2] = 1)))).toBeGreaterThan(5);
  });

  it('Jupiter clears its groove and moves to the outer orbit', () => {
    const inner = at(30, (u) => own(u, 1, 0, 0, 0));
    const outer = at(30, (u) => own(u, 1, 0, 0, 1));
    expect(differ(at(30), inner)).toBeGreaterThan(60);
    expect(differ(inner, outer)).toBeGreaterThan(60);
    // Sus bandas naranjas.
    expect(tinted(outer)).toBeGreaterThan(3);
  });

  it('the nearby supernova seeds violet grains and the split comet an icy belt', () => {
    const grains = at(30, (u) => own(u, 0, 1, 0));
    const belt = at(30, (u) => own(u, 0, 0, 1));
    expect(tinted(grains)).toBeGreaterThan(10);
    expect(tinted(belt)).toBeGreaterThan(10);
    expect(differ(grains, belt)).toBeGreaterThan(20);
  });

  it('the identity of another scene does not touch the solar system', () => {
    const other = at(30, (u) => {
      own(u, 1, 1, 1, 1);
      u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.galactic;
    });
    expect(other).toEqual(at(30, (u) => (u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.galactic)));
  });

  it('the camera starts inside the disk with the sun off and rises to see it from above', () => {
    const dark = at(30, (u) => (u[DEEP_A_AT + 3] = -1));
    const inside = at(30, (u) => (u[DEEP_A_AT + 3] = 0));
    expect(count(dark, level(5))).toBe(0);
    expect(count(inside, level(5))).toBeGreaterThan(5);
    expect(differ(inside, at(30))).toBeGreaterThan(500);
  });

  /** Un cometa en (x, y) con `age` segundos de vida. */
  const comet = (x: number, y: number, age: number) => (u: number[]) => {
    const a = PHEN_UNIFORM_AT;
    const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
    u[a] = x;
    u[a + 1] = y;
    u[a + 2] = 1;
    u[b] = SCENE_IDS.solar;
    u[b + 1] = 4;
    u[b + 2] = 4;
    u[b + 3] = age;
  };

  it('draws the comet in light blue, falling towards the sun as it ages', () => {
    const early = at(30, comet(12, 12, 0));
    const late = at(30, comet(12, 12, 10));
    expect(tinted(early)).toBeGreaterThan(5);
    const blue = (px: number[]) => {
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 2] > px[i] + 30) {
          sx += (i / 4) % W;
          sy += Math.floor(i / 4 / W);
          n++;
        }
      }
      return { x: sx / n, y: sy / n };
    };
    const a = blue(early);
    const b = blue(late);
    // Más cerca del Sol (el centro) al final.
    expect(Math.hypot(b.x - W / 2, b.y - W / 2)).toBeLessThan(
      Math.hypot(a.x - W / 2, a.y - W / 2) - 3,
    );
  });

  it('the comet tail points away from the sun', () => {
    const px = at(30, comet(15, 15, 5));
    // La cola queda del lado de afuera (arriba a la izquierda), no hacia el Sol.
    const blueAt = (x: number, y: number) => {
      const i = (y * W + x) * 4;
      return px[i + 2] > px[i] + 30;
    };
    let outward = 0;
    let inward = 0;
    for (let k = 3; k <= 8; k++) {
      if (blueAt(15 - k, 15 - k)) outward++;
      if (blueAt(15 + k, 15 + k)) inward++;
    }
    expect(outward).toBeGreaterThan(inward);
  });
});

describe('the comet spot', () => {
  it('a comet that already moved leaves no dark hole where it started', () => {
    const W = 60;
    const draw1 = (lit: boolean) => {
      const u = uniforms('solar', W, 1);
      u[DEEP_A_AT + 1] = 30;
      u[LAYER_UNIFORM_AT + 4] = -9;
      if (lit) {
        const a = PHEN_UNIFORM_AT;
        const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
        u[a] = 12;
        u[a + 1] = 12;
        u[a + 2] = 1;
        u[b] = SCENE_IDS.solar;
        u[b + 1] = 4;
        u[b + 2] = 4;
        u[b + 3] = 10;
      }
      return draw(deep!, u, W);
    };
    const plain = draw1(false);
    const moved = draw1(true);
    // Alrededor del lugar de origen (el cometa ya bajó hacia el Sol) el fondo queda como estaba.
    let darker = 0;
    for (let y = 9; y <= 15; y++) {
      for (let x = 9; x <= 15; x++) {
        const i = (y * W + x) * 4;
        if (moved[i] + moved[i + 1] + moved[i + 2] < plain[i] + plain[i + 1] + plain[i + 2] - 30)
          darker++;
      }
    }
    expect(darker).toBeLessThan(4);
  });
});

describe('the planet scene', () => {
  const W = 60;
  const at = (time: number, set: (u: number[]) => void = () => {}) => {
    const u = uniforms('planet', W, 1);
    u[DEEP_A_AT + 1] = time;
    u[LAYER_UNIFORM_AT + 4] = -9;
    set(u);
    return draw(deep!, u, W);
  };
  const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
  const count = (px: number[], rgb: number[]) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (rgb.every((c, k) => Math.abs(px[i + k] - c) <= 1)) n++;
    }
    return n;
  };
  const level = (k: number) =>
    paletteOf('planet')
      .slice(k * 3, k * 3 + 3)
      .map((c) => Math.round(c * 255));
  const tinted = (px: number[]) => {
    const pal = [0, 1, 2, 3, 4, 5].map(level);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (!pal.some((p) => p.every((c, k) => Math.abs(px[i + k] - c) <= 1))) n++;
    }
    return n;
  };
  /** Brillo (suma de canales) del píxel (x, y). */
  const lum = (px: number[], x: number, y: number) => {
    const i = (y * W + x) * 4;
    return px[i] + px[i + 1] + px[i + 2];
  };
  /** Con las mejoras con identidad (x tectónica, y Theia, z cráteres). */
  const own = (u: number[], x: number, y: number, z: number) => {
    u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.planet;
    u[IDENTITY_UNIFORM_AT] = x;
    u[IDENTITY_UNIFORM_AT + 1] = y;
    u[IDENTITY_UNIFORM_AT + 2] = z;
  };
  /** n cráteres en sus lugares fijos (ninguno cazado en esta sesión). */
  const craters = (u: number[], n: number) => {
    u[IDENTITY_UNIFORM_AT + 7] = n;
    for (let k = 0; k < 25; k++) u[IDENTITY_UNIFORM_AT + 12 + 3 * k + 2] = -1;
  };

  it('is complete with nothing bought: a round lava globe in the middle, stars around', () => {
    const px = at(30);
    // El globo: el centro brilla más que las esquinas y llena buena parte de la escena.
    let lit = 0;
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        if (Math.hypot(x + 0.5 - W / 2, y + 0.5 - W / 2) < W * 0.3 && lum(px, x, y) > 120) lit++;
      }
    }
    expect(lit).toBeGreaterThan(W * W * 0.05);
    expect(lum(px, 1, 1)).toBeLessThan(100);
    expect(count(px, level(4)) + count(px, level(5))).toBeGreaterThan(10);
    expect(tinted(px)).toBe(0);
  });

  it('turns: the lava moves', () => {
    expect(differ(at(30), at(40))).toBeGreaterThan(200);
  });

  /** Un programa chico con el ruido n3 del programa (y lo que usa) tal cual, y este main. */
  const noiseProbe = (main: string) => {
    const common = DEEP_SKSL.slice(0, DEEP_SKSL.indexOf('// Ángulo de m vueltas'));
    const n3 = DEEP_SKSL.slice(
      DEEP_SKSL.indexOf('// Ruido de valor 3D'),
      DEEP_SKSL.indexOf('float3 spinY('),
    );
    return ck.RuntimeEffect.Make(`${common}\n${n3}\n${main}`)!;
  };

  it('paints the globe with a noise that has real 3D structure (no straight cuts along the axes)', () => {
    // n3 compilado tal cual sale del programa. Si fuera una suma de ruidos 2D (uno por plano), cada
    // término sería constante a lo largo de un eje: la lava se vería como manchas estiradas con bordes
    // rectos que "cortan" la superficie al girar. Esa suma tiene la diferencia mixta de tercer orden
    // (los 8 vértices de una caja, con signos alternados) exactamente en 0; un ruido 3D de verdad, no.
    const probe = noiseProbe(`half4 main(float2 coord) {
  float3 q = float3(coord.x * 0.37, coord.y * 0.41, 1.3 + coord.x * 0.11 - coord.y * 0.07);
  float d = 0.0;
  for (int k = 0; k < 8; ++k) {
    float3 c = float3(mod(float(k), 2.0), mod(floor(float(k) / 2.0), 2.0), floor(float(k) / 4.0));
    d += (mod(c.x + c.y + c.z, 2.0) < 0.5 ? 1.0 : -1.0) * n3(q + c * 0.7);
  }
  return half4(half3(abs(d) * 4.0), 1.0);
}`);
    expect(probe).not.toBeNull();
    const px = draw(probe, new Array<number>(probe.getUniformFloatCount()).fill(0), 32);
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i];
    expect(sum / (px.length / 4)).toBeGreaterThan(10);
    probe.delete();
  });

  it('the noise is continuous across the faces of its lattice (no seams in the lava)', () => {
    // A cada lado de un plano entero de la red (x, y o z), n3 tiene que dar casi lo mismo. Si un
    // vértice compartido se hashea con cuentas distintas desde cada celda (redondeo de float), el valor
    // salta y en el globo aparece una costura recta. Salida: el salto × 400 (0 si es continuo).
    const probe = noiseProbe(`half4 main(float2 coord) {
  float k = floor(coord.x / 3.0) - 6.0;
  float a = coord.y * 0.61 + 0.13;
  float b = coord.x * 0.27 + coord.y * 0.19 + 0.31;
  float3 q = float3(k, a, b);
  float3 e = float3(0.0001, 0.0, 0.0);
  float m = mod(coord.x, 3.0);
  if (m >= 1.0) { q = float3(a, k, b); e = float3(0.0, 0.0001, 0.0); }
  if (m >= 2.0) { q = float3(a, b, k); e = float3(0.0, 0.0, 0.0001); }
  return half4(half3(abs(n3(q + e) - n3(q - e)) * 400.0), 1.0);
}`);
    expect(probe).not.toBeNull();
    const px = draw(probe, new Array<number>(probe.getUniformFloatCount()).fill(0), 48);
    let worst = 0;
    for (let i = 0; i < px.length; i += 4) worst = Math.max(worst, px[i]);
    // Continuo: el salto es la pendiente × 0.0002 (menos de 0.0005, unos 51/255).
    expect(worst).toBeLessThan(60);
    probe.delete();
  });

  it('the lava fades into the crust over a few pixels instead of a hard cut', () => {
    // El valor del fondo antes de la paleta (sin el tramado): un salto grande entre píxeles vecinos
    // del globo es un borde duro oscuro->lava. Mundo de 100 celdas con píxel de 3 dp (como en Alta).
    const raw = ck.RuntimeEffect.Make(
      DEEP_SKSL.replace(
        'float scaled = v * 5.99;',
        'if (deepA.z > -1.0) return half4(half3(v), 1.0);\n  float scaled = v * 5.99;',
      ),
    )!;
    expect(raw).not.toBeNull();
    const size = 134;
    for (const time of [30, 50, 60]) {
      const u = uniforms('planet', 100, 0.75);
      u[DEEP_A_AT + 1] = time;
      u[LAYER_UNIFORM_AT + 4] = -9;
      const px = draw(raw, u, size);
      const val = (x: number, y: number) => px[(y * size + x) * 4] / 255;
      let hard = 0;
      for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
          if (Math.hypot(x - 66.7, y - 66.7) > 44) continue;
          if (Math.abs(val(x + 1, y) - val(x, y)) > 0.15) hard++;
          if (Math.abs(val(x, y + 1) - val(x, y)) > 0.15) hard++;
        }
      }
      // Con el borde de 0.1 había 80-140 saltos de casi un escalón de la paleta por cuadro.
      expect(hard).toBeLessThan(50);
    }
    raw.delete();
  });

  it('each generator grows its own feature', () => {
    const none = at(30);
    for (const k of [0, 1, 2, 3]) {
      expect(
        differ(
          none,
          at(30, (u) => (u[FEAT_A_AT + k] = 1)),
        ),
      ).toBeGreaterThan(15);
    }
  });

  it('the cracks of plate tectonics glow brighter with the pressure and burst when released', () => {
    const calm = at(30, (u) => own(u, 1, 0, 0));
    const full = at(30, (u) => {
      own(u, 1, 0, 0);
      u[MECH_A_AT + 2] = 1;
    });
    const burst = at(30, (u) => {
      own(u, 1, 0, 0);
      u[DEEP_B_AT + 2] = 0.6;
    });
    expect(differ(at(30), calm)).toBeGreaterThan(60);
    const sum = (px: number[]) => px.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0);
    expect(sum(full)).toBeGreaterThan(sum(calm));
    // Al liberarla salen chorros por fuera del globo.
    let outside = 0;
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x + 0.5 - W / 2, y + 0.5 - W / 2);
        if (d > W * 0.4 && lum(burst, x, y) > lum(calm, x, y) + 60) outside++;
      }
    }
    expect(outside).toBeGreaterThan(3);
  });

  it('the Moon of Theia goes in front of the globe and behind it', () => {
    // Con el reloj, la Luna da la vuelta: en algún momento tapa al globo (grises sobre el disco) y en
    // otro el globo la tapa (no se ve ningún gris).
    const grey = (px: number[]) => {
      let n = 0;
      for (let i = 0; i < px.length; i += 4) {
        const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
        if (Math.abs(r - g) < 25 && Math.abs(g - b) < 30 && r > 60) n++;
      }
      return n;
    };
    const turn = LAYER_TIME_PERIOD / 67;
    let front = 0;
    let hidden = 0;
    for (let k = 0; k < 16; k++) {
      const n = grey(at(5 + (turn * k) / 16, (u) => own(u, 0, 1, 0)));
      if (n > 6) front++;
      if (n === 0) hidden++;
    }
    expect(front).toBeGreaterThan(0);
    expect(hidden).toBeGreaterThan(0);
  });

  it('the craters of the late bombardment grow with the meteorites caught', () => {
    const few = at(30, (u) => {
      own(u, 0, 0, 1);
      craters(u, 3);
    });
    const many = at(30, (u) => {
      own(u, 0, 0, 1);
      craters(u, 25);
    });
    expect(differ(at(30), few)).toBeGreaterThan(5);
    expect(differ(few, many)).toBeGreaterThan(differ(at(30), few));
  });

  it('a crater caught in this session is born where the meteorite fell', () => {
    const fallAt = (x: number) =>
      at(30, (u) => {
        own(u, 0, 0, 1);
        craters(u, 1);
        u[IDENTITY_UNIFORM_AT + 12] = x;
        u[IDENTITY_UNIFORM_AT + 13] = 26;
        u[IDENTITY_UNIFORM_AT + 14] = 29.5;
      });
    const left = fallAt(20);
    const right = fallAt(40);
    const changedNear = (px: number[], x0: number) => {
      const base = at(30, (u) => own(u, 0, 0, 1));
      let n = 0;
      for (let y = 20; y <= 32; y++) {
        for (let x = x0 - 6; x <= x0 + 6; x++) if (lum(px, x, y) !== lum(base, x, y)) n++;
      }
      return n;
    };
    expect(changedNear(left, 20)).toBeGreaterThan(changedNear(left, 40));
    expect(changedNear(right, 40)).toBeGreaterThan(changedNear(right, 20));
  });

  it('the identity of another scene does not touch the planet', () => {
    const other = at(30, (u) => {
      own(u, 1, 1, 1);
      craters(u, 10);
      u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.solar;
    });
    expect(other).toEqual(at(30, (u) => (u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.solar)));
  });

  it('the Earth pulses when it is formed and keeps a thin blue rim', () => {
    const born = at(30, (u) => (u[DEEP_B_AT + 3] = 0.2));
    const later = at(30, (u) => (u[DEEP_B_AT + 3] = 60));
    expect(tinted(later)).toBeGreaterThan(20);
    expect(tinted(later)).toBeLessThan((W * W) / 6);
    const sum = (px: number[]) => px.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0);
    expect(sum(born)).toBeGreaterThan(sum(later));
  });

  it('starts as a small hot ember that grows into the globe', () => {
    const ember = at(30, (u) => (u[DEEP_A_AT + 3] = 0));
    // Lo brillante está en el centro (afuera solo quedan estrellas sueltas).
    let inside = 0;
    let outside = 0;
    for (let y = 0; y < W; y++) {
      for (let x = 0; x < W; x++) {
        if (lum(ember, x, y) <= 200) continue;
        if (Math.hypot(x + 0.5 - W / 2, y + 0.5 - W / 2) < W * 0.12) inside++;
        else outside++;
      }
    }
    expect(inside).toBeGreaterThan(3);
    expect(outside).toBeLessThan(inside);
    expect(differ(ember, at(30))).toBeGreaterThan(300);
  });

  /** Un meteorito en (x, y) con `age` segundos de vida. */
  const meteor = (x: number, y: number, age: number) => (u: number[]) => {
    const a = PHEN_UNIFORM_AT;
    const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
    u[a] = x;
    u[a + 1] = y;
    u[a + 2] = 1;
    u[b] = SCENE_IDS.planet;
    u[b + 1] = 5;
    u[b + 2] = 4;
    u[b + 3] = age;
  };

  it('draws the meteorite in green, falling towards the planet', () => {
    const green = (px: number[]) => {
      let sx = 0;
      let sy = 0;
      let n = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 1] > px[i] + 30 && px[i + 1] > px[i + 2] + 20) {
          sx += (i / 4) % W;
          sy += Math.floor(i / 4 / W);
          n++;
        }
      }
      return { x: sx / n, y: sy / n, n };
    };
    const a = green(at(30, meteor(10, 10, 0)));
    const b = green(at(30, meteor(10, 10, 10)));
    expect(a.n).toBeGreaterThan(5);
    expect(Math.hypot(b.x - W / 2, b.y - W / 2)).toBeLessThan(
      Math.hypot(a.x - W / 2, a.y - W / 2) - 3,
    );
  });
});

describe('the living Earth scene', () => {
  const W = 60;
  const at = (time: number, set: (u: number[]) => void = () => {}) => {
    const u = uniforms('livingEarth', W, 1);
    u[DEEP_A_AT + 1] = time;
    u[LAYER_UNIFORM_AT + 4] = -9;
    set(u);
    return draw(deep!, u, W);
  };
  const differ = (a: number[], b: number[]) => a.filter((v, i) => v !== b[i]).length;
  const lum = (px: number[], x: number, y: number) => {
    const i = (y * W + x) * 4;
    return px[i] + px[i + 1] + px[i + 2];
  };
  /** Píxeles con el tono de (r, g, b) dominante (más de 30 sobre los otros dos canales). */
  const hue = (px: number[], k: 0 | 1 | 2) => {
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      const c = [px[i], px[i + 1], px[i + 2]];
      if (c[k] > c[(k + 1) % 3] + 30 && c[k] > c[(k + 2) % 3] + 30) n++;
    }
    return n;
  };
  /** Pixeles que no son de la paleta del mar. */
  const offPalette = (px: number[]) => {
    const pal = paletteOf('livingEarth').map((c) => Math.round(c * 255));
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      const ok = [0, 1, 2, 3, 4, 5].some((k) =>
        [0, 1, 2].every((j) => Math.abs(px[i + j] - pal[k * 3 + j]) <= 1),
      );
      if (!ok) n++;
    }
    return n;
  };
  const own = (u: number[], x: number, y: number, z: number) => {
    u[LAYER_UNIFORM_AT + 4] = SCENE_IDS.livingEarth;
    u[IDENTITY_UNIFORM_AT] = x;
    u[IDENTITY_UNIFORM_AT + 1] = y;
    u[IDENTITY_UNIFORM_AT + 2] = z;
  };

  it('is complete with nothing bought: dark sky above a curved horizon, seas and land below', () => {
    const px = at(30);
    let sky = 0;
    let ground = 0;
    for (let x = 0; x < W; x++) {
      sky += lum(px, x, 2);
      ground += lum(px, x, W - 3);
    }
    expect(ground).toBeGreaterThan(sky * 3);
    // El mar es azul y la tierra marrón (el tinte de los continentes).
    expect(hue(px, 2)).toBeGreaterThan(W * 2);
    expect(offPalette(px)).toBeGreaterThan(20);
  });

  it('turns: the clouds and the coasts move', () => {
    expect(differ(at(30), at(60))).toBeGreaterThan(200);
  });

  it('turns its continents green with the first life', () => {
    const count = (px: number[], is: (r: number, g: number, b: number) => boolean) => {
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (is(px[i], px[i + 1], px[i + 2])) n++;
      return n;
    };
    const green = (r: number, g: number, b: number) => g - r >= 20 && g - b >= 20;
    const brown = (r: number, g: number, b: number) => r - b >= 60;
    const before = at(30);
    const after = at(30, (u) => (u[EARTH_A_AT] = 1));
    expect(count(before, green)).toBeLessThan(20);
    expect(count(after, green)).toBeGreaterThan(200);
    expect(count(after, brown)).toBeLessThan(20);
  });

  it('keeps its city lights amber under the RNA coasts and the warm pools', () => {
    const city = [1, 0.74, 0.32];
    const amber = [city.map((c) => c * 0.55), city, city.map((c) => c + (1 - c) * 0.75)].map(
      (rgb) => rgb.map((c) => Math.round(c * 255)),
    );
    const lights = (px: number[]) => {
      const found: number[] = [];
      for (let i = 0; i < px.length; i += 4) {
        if (amber.some((c) => c.every((v, j) => Math.abs(px[i + j] - v) <= 1))) found.push(i / 4);
      }
      return found;
    };
    const lit = (rna: number, pools: number) => (u: number[]) => {
      own(u, 0, 0, pools);
      u[EARTH_A_AT] = 1;
      u[FEAT_A_AT + 2] = rna;
    };
    let seen = 0;
    for (const time of [30, 200, 500, 900]) {
      const plain = lights(at(time, lit(0, 0)));
      const covered = lights(at(time, lit(1, 1)));
      for (const pixel of plain) expect(covered).toContain(pixel);
      seen += plain.length;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('each generator grows its own feature', () => {
    const none = at(30);
    for (const k of [0, 1, 2, 3]) {
      expect(
        differ(
          none,
          at(30, (u) => (u[FEAT_A_AT + k] = 1)),
        ),
      ).toBeGreaterThan(10);
    }
  });

  it('comet water widens the seas, self-copy draws emerald swirls that grow and the soup pink pools', () => {
    const seas = at(30, (u) => own(u, 1, 0, 0));
    expect(hue(seas, 2)).toBeGreaterThan(hue(at(30), 2));
    const few = at(30, (u) => {
      own(u, 0, 1, 0);
      u[MECH_A_AT + 3] = 0;
    });
    const many = at(30, (u) => {
      own(u, 0, 1, 0);
      u[MECH_A_AT + 3] = 1;
    });
    expect(hue(many, 1)).toBeGreaterThan(hue(few, 1));
    const pools = at(30, (u) => own(u, 0, 0, 1));
    expect(differ(at(30), pools)).toBeGreaterThan(10);
    const glowing = at(30, (u) => {
      own(u, 0, 0, 1);
      u[IDENTITY_UNIFORM_AT + 6] = 1;
    });
    expect(differ(pools, glowing)).toBeGreaterThan(5);
  });

  it('starts the first seas as the lava globe, in the planet palette, and ends in its own', () => {
    const planetPalette = paletteOf('planet');
    const lavaGlobe = at(30, (u) => {
      u[DEEP_A_AT + 3] = 0;
      for (let i = 0; i < 18; i++) u[30 + i] = planetPalette[i];
    });
    // Todo de la paleta de la planetaria: el globo de lava de la era anterior.
    const pal = planetPalette.map((c) => Math.round(c * 255));
    for (let i = 0; i < lavaGlobe.length; i += 4 * 7) {
      const ok = [0, 1, 2, 3, 4, 5].some((k) =>
        [0, 1, 2].every((j) => Math.abs(lavaGlobe[i + j] - pal[k * 3 + j]) <= 1),
      );
      expect(ok).toBe(true);
    }
    expect(hue(lavaGlobe, 0)).toBeGreaterThan(20);
    expect(hue(lavaGlobe, 2)).toBe(0);
  });

  /** Una tormenta en (x, y). */
  const storm = (x: number, y: number) => (u: number[]) => {
    const a = PHEN_UNIFORM_AT;
    const b = PHEN_UNIFORM_AT + 4 * PHEN_LANES;
    u[a] = x;
    u[a + 1] = y;
    u[a + 2] = 1;
    u[b] = SCENE_IDS.livingEarth;
    u[b + 1] = 6;
    u[b + 2] = 6;
    u[b + 3] = 2;
  };

  it('draws the storm as violet clouds lit from inside, where it is', () => {
    const px = at(30, storm(40, 42));
    let sx = 0;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 2] > px[i + 1] + 30 && px[i] > px[i + 1] + 15) {
        sx += (i / 4) % W;
        n++;
      }
    }
    expect(n).toBeGreaterThan(15);
    expect(Math.abs(sx / n - 40)).toBeLessThan(6);
  });
});
