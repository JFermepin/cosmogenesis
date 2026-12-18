import {
  BOOST_A_AT,
  BOOST_B_AT,
  BOOST_P_AT,
  CLEAR_OLD_SCENE,
  DEEP_A_AT,
  DEEP_B_AT,
  DEEP_UNIFORM_AT,
  DEEP_UNIFORM_COUNT,
  FEAT_A_AT,
  FEAT_B_AT,
  MECH_A_AT,
  MECH_B_AT,
  SCENE_IDS,
  isDeepScene,
  BANG_UNIFORM_AT,
  BANG_UNIFORM_FLOATS,
  COSMOS_SKSL,
  CRUNCH_UNIFORM_AT,
  CRUNCH_UNIFORM_FLOATS,
  DISK_UNIFORM_AT,
  DISK_UNIFORM_FLOATS,
  FX_UNIFORM_AT,
  IDENTITY_UNIFORM_AT,
  IDENTITY_UNIFORM_FLOATS,
  LAYER_TIME_PERIOD,
  LAYER_UNIFORM_AT,
  LAYER_UNIFORM_FLOATS,
  FRONT_UNIFORM_AT,
  FRONT_UNIFORM_FLOATS,
  PHEN_LANES,
  PHEN_UNIFORM_AT,
  PHEN_UNIFORM_FLOATS,
  UNIFORM_COUNT,
  UNIFORM_ORDER,
} from './scene-shader';
import { SKSL_COMMON } from './scene-common';

const FLOATS: Record<string, number> = { float: 1, float2: 2, float3: 3, float4: 4 };

/** Los `uniform` del SkSL, en el orden en que se declaran, con su tamaño en floats. */
function declared(): { name: string; floats: number }[] {
  const list: { name: string; floats: number }[] = [];
  for (const m of COSMOS_SKSL.matchAll(/^uniform (float[234]?) (\w+)(?:\[(\d+)\])?;/gm)) {
    list.push({ name: m[2], floats: FLOATS[m[1]] * (m[3] ? Number(m[3]) : 1) });
  }
  return list;
}

describe('cosmos shader layers', () => {
  it('has no placeholder left from the band constants', () => {
    expect(COSMOS_SKSL).not.toMatch(/BAND_D|\$\{/);
  });

  it('keeps every sine of the layer clock periodic in the clock period', () => {
    // Los senos del reloj de las capas dan un número entero de vueltas por período (no hay salto).
    for (const m of COSMOS_SKSL.matchAll(
      /layerB\.y \* ([\d.]+) \+ h \* 3\.0|[+-] layerB\.y \* ([\d.]+)|\(layerB\.y \* ([\d.]+) \+ fi/g,
    )) {
      const f = m[2] ?? m[3];
      if (f === undefined) continue;
      const turns = (Number(f) * LAYER_TIME_PERIOD) / (2 * Math.PI);
      expect(Math.abs(turns - Math.round(turns))).toBeLessThan(0.01);
    }
  });

  it('uses only constant loop bounds and no integer/float mixing in the layer functions', () => {
    const layers = COSMOS_SKSL.slice(
      COSMOS_SKSL.indexOf('float hash21'),
      COSMOS_SKSL.indexOf('float sceneValue'),
    );
    for (const m of layers.matchAll(/for \(([^)]*)\)/g)) {
      expect(m[1]).toMatch(/^int i = 0; i < \d+; \+\+i$/);
    }
    // Los enteros solo aparecen como índice del bucle, siempre convertido con float().
    expect(layers.match(/\bint\b/g)?.length).toBe(layers.match(/for \(/g)?.length);
    expect(layers).not.toMatch(/[^.\w]\d+\s*[*/+-]\s*float|float\([^)]*\)\s*[*/+-]\s*\d+[^.\d]/);
  });
});

describe('cosmos shader uniforms', () => {
  it('are declared in the order the renderer fills them', () => {
    expect(declared().map((u) => u.name)).toEqual([...UNIFORM_ORDER]);
  });

  it('put the layer, phenomenon and identity blocks, in that order, right before the transition blocks', () => {
    const list = declared();
    const at = list.findIndex((u) => u.name === 'layerA');
    expect(list.slice(0, at).reduce((n, u) => n + u.floats, 0)).toBe(LAYER_UNIFORM_AT);
    expect(list.slice(at, at + 4).map((u) => u.name)).toEqual([
      'layerA',
      'layerB',
      'pulseA',
      'pulseB',
    ]);
    expect(list.slice(at, at + 4).reduce((n, u) => n + u.floats, 0)).toBe(LAYER_UNIFORM_FLOATS);
    expect(LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS).toBe(PHEN_UNIFORM_AT);
    expect(list.slice(at + 4, at + 6).map((u) => u.name)).toEqual(['phenA', 'phenB']);
    expect(list.slice(at + 4, at + 6).reduce((n, u) => n + u.floats, 0)).toBe(PHEN_UNIFORM_FLOATS);
    expect(PHEN_UNIFORM_AT + PHEN_UNIFORM_FLOATS).toBe(IDENTITY_UNIFORM_AT);
    const identity = list.slice(at + 6, at + 10);
    expect(identity.map((u) => u.name)).toEqual(['idA', 'idB', 'idC', 'idLights']);
    expect(identity.reduce((n, u) => n + u.floats, 0)).toBe(IDENTITY_UNIFORM_FLOATS);
    expect(IDENTITY_UNIFORM_AT + IDENTITY_UNIFORM_FLOATS).toBe(FX_UNIFORM_AT);
    expect(list[at + 10].name).toBe('fxA');
  });

  it('add up to UNIFORM_COUNT and the transition blocks come last', () => {
    const list = declared();
    expect(list.reduce((n, u) => n + u.floats, 0)).toBe(UNIFORM_COUNT);
    const at = list.findIndex((u) => u.name === 'fxA');
    expect(list.slice(0, at).reduce((n, u) => n + u.floats, 0)).toBe(FX_UNIFORM_AT);
    // fxA, fxB, webEdges (12 x 4), webLit (9 x 3), webA, diskA, bangA (4), bangB (2), crunchA (4).
    expect(list.slice(at).map((u) => u.floats)).toEqual([4, 4, 48, 27, 2, 4, 4, 2, 4, 1]);
    expect(UNIFORM_COUNT).toBe(FX_UNIFORM_AT + 4 + 4 + 48 + 27 + 2 + 4 + 4 + 2 + 4 + 1);
    // diskA, bangA, bangB, crunchA y front son lo último: los floats del final del arreglo.
    const disk = list.findIndex((u) => u.name === 'diskA');
    expect(disk).toBe(list.length - 5);
    expect(list.slice(0, disk).reduce((n, u) => n + u.floats, 0)).toBe(DISK_UNIFORM_AT);
    expect(list[disk].floats).toBe(DISK_UNIFORM_FLOATS);
    const bang = list.findIndex((u) => u.name === 'bangA');
    expect(bang).toBe(list.length - 4);
    expect(list.slice(0, bang).reduce((n, u) => n + u.floats, 0)).toBe(BANG_UNIFORM_AT);
    expect(list.slice(bang, bang + 2).reduce((n, u) => n + u.floats, 0)).toBe(BANG_UNIFORM_FLOATS);
    const crunch = list.findIndex((u) => u.name === 'crunchA');
    expect(crunch).toBe(list.length - 2);
    expect(list.slice(0, crunch).reduce((n, u) => n + u.floats, 0)).toBe(CRUNCH_UNIFORM_AT);
    expect(list[crunch].floats).toBe(CRUNCH_UNIFORM_FLOATS);
    const front = list.findIndex((u) => u.name === 'front');
    expect(front).toBe(list.length - 1);
    expect(list.slice(0, front).reduce((n, u) => n + u.floats, 0)).toBe(FRONT_UNIFORM_AT);
    expect(list[front].floats).toBe(FRONT_UNIFORM_FLOATS);
    expect(FRONT_UNIFORM_AT).toBe(UNIFORM_COUNT - 1);
  });
});

describe('cosmos shader Big Bang void', () => {
  const crack = COSMOS_SKSL.slice(
    COSMOS_SKSL.indexOf('float crackLight'),
    COSMOS_SKSL.indexOf('// Lo que las capas'),
  );

  it('draws the cracks with one constant loop and float-only arithmetic', () => {
    expect(crack).toMatch(/for \(int i = 0; i < 9; \+\+i\)/);
    expect(crack.match(/for \(/g)?.length).toBe(1);
    expect(crack.match(/\bint\b/g)?.length).toBe(1);
    expect(crack).not.toMatch(/[^.\w]\d+\s*[*/+-]\s*float|float\([^)]*\)\s*[*/+-]\s*\d+[^.\d]/);
  });

  it('keeps the empty void identical when bangA is 0 (no cracks, no dimming, no flash)', () => {
    expect(COSMOS_SKSL).toMatch(/bangA\.x > 0\.0 && bangA\.w < 1\.0\) \? crackLight/);
    expect(COSMOS_SKSL).toMatch(/\* \(1\.0 - bangA\.w\)/);
    expect(COSMOS_SKSL).toMatch(/if \(bangA\.z > threshold\) color = float3\(1\.0, 1\.0, 1\.0\);/);
  });
});

describe('cosmos shader Big Crunch', () => {
  // El warp y la luz del crunch son de los dos programas: viven al final de lo común.
  const crunch = SKSL_COMMON.slice(SKSL_COMMON.indexOf('float2 crunchWarp'));

  it('uses no loops and no integers in the warp and the core light', () => {
    expect(crunch).not.toMatch(/for \(|\bint\b/);
    expect(crunch).not.toMatch(/[^.\w]\d+\s*[*/+-]\s*float|float\([^)]*\)\s*[*/+-]\s*\d+[^.\d]/);
  });

  it('keeps the scene identical when crunchA is 0 (no warp, no light, no red)', () => {
    expect(COSMOS_SKSL).toMatch(
      /if \(crunchA\.x > 0\.0 \|\| crunchA\.y > 0\.0\) cell = crunchWarp\(cell0\);/,
    );
    expect(COSMOS_SKSL).toMatch(/if \(crunchA\.w > 0\.0\) v \+= crunchCore\(cell0 \+ 0\.5\);/);
    expect(COSMOS_SKSL).toMatch(/if \(crunchA\.z > 0\.0\) \{/);
    // Sin warp la celda es la misma: la onda de fxA usa la celda original.
    expect(COSMOS_SKSL).toMatch(/float2 cell = cell0;/);
    expect(COSMOS_SKSL).toMatch(/coolingRing\(cell0\)/);
  });

  it('never divides by something that can reach zero (core size stays above 4 % of the width)', () => {
    expect(COSMOS_SKSL).toMatch(/float s = width \* \(0\.3 - 0\.26 \* crunchA\.w\);/);
  });
});

describe('cosmos shader quantum and nucleosynthesis looks', () => {
  const fields = COSMOS_SKSL.slice(
    COSMOS_SKSL.indexOf('float quantumField'),
    COSMOS_SKSL.indexOf('float sceneValue'),
  );

  it('keeps both fields loop-free and float-only', () => {
    expect(fields).not.toMatch(/for \(|\bint\b/);
    expect(fields).not.toMatch(/[^.\w]\d+\s*[*/+-]\s*float|float\([^)]*\)\s*[*/+-]\s*\d+[^.\d]/);
  });

  it('uses a different field per era, with the flash clock wrapped to keep hashes precise', () => {
    expect(COSMOS_SKSL).toMatch(/v = quantumField\(cell, phase \* 2\.0 \+ ring \* 2\.5\);/);
    expect(COSMOS_SKSL).toMatch(/v = furnaceField\(cell, phase \* 1\.0 \+ ring \* 2\.5\) \* f/);
    expect(fields).toMatch(/mod\(floor\(p \* 4\.0\), 89\.0\)/);
  });

  it('dithers every era with the same fine pattern (no 2 x 2 blocks for nucleosynthesis)', () => {
    expect(COSMOS_SKSL).not.toMatch(/morph|hazeField/);
    expect(COSMOS_SKSL).toMatch(/bool old = dissolve < 1\.0 && threshold >= dissolve;/);
  });

  it('builds the furnace from one grid cell, with no loops and float-only arithmetic', () => {
    const furnace = COSMOS_SKSL.slice(
      COSMOS_SKSL.indexOf('float furnaceField'),
      COSMOS_SKSL.indexOf('float sceneValue'),
    );
    expect(furnace).toMatch(/mod\(floor\(k\), 37\.0\)/);
  });
});

describe('cosmos shader cooling front', () => {
  it('keeps the scene identical when front is 0 and splits it by radius otherwise', () => {
    expect(COSMOS_SKSL).toMatch(/if \(front > 0\.0\) \{\n\s+\/\/ cooling/);
    expect(COSMOS_SKSL).toMatch(/nuc = edge \+ \(bayer2\(tc\) - 0\.5\) \* 0\.06 < 0\.0;/);
    expect(COSMOS_SKSL).toMatch(/bool alt = old \|\| nuc;/);
    expect(COSMOS_SKSL).toMatch(/v \+= 0\.8 \* exp\(-edge \* edge \/ 0\.0009\);/);
  });

  it('uses constant loop bounds in main', () => {
    const main = COSMOS_SKSL.slice(COSMOS_SKSL.indexOf('half4 main'));
    for (const m of main.matchAll(/for \(([^)]*)\)/g)) {
      expect(m[1]).toMatch(/^int i = 1; i < 6; \+\+i$/);
    }
  });
});

describe('cosmos shader phenomenon', () => {
  // El fenómeno es de los dos programas: vive en lo común, antes de clearOfPhenomena.
  const phen = SKSL_COMMON.slice(
    SKSL_COMMON.indexOf('// Fenómeno (frente 1)'),
    SKSL_COMMON.indexOf('// 0 sobre un fenómeno'),
  );
  // Sin comentarios: el chequeo mira solo el código.
  const code = phen.replace(/\/\/.*$/gm, '');

  it('draws the phenomenon with no loops and float-only arithmetic', () => {
    expect(phen.length).toBeGreaterThan(0);
    expect(code).toMatch(/float phenLight/);
    expect(code).toMatch(/float phenShade/);
    expect(code).not.toMatch(/\bfor\b|\bint\b/);
    // Ningún entero suelto (los dígitos de `s1`, `float2` o `phenA` son parte de un nombre).
    expect(code).not.toMatch(/(?<![\w.])\d+(?![\d.])/);
  });

  const main = COSMOS_SKSL.slice(
    COSMOS_SKSL.indexOf('float phenDark = 1.0;'),
    COSMOS_SKSL.indexOf('// cooling: más contraste'),
  ).replace(/\/\/.*$/gm, '');
  const GUARD = /if \(\(a\.z > 0\.0 \|\| a\.w > 0\.0\) && abs\(id - b\.x\) < 0\.5\)/g;

  it('keeps the scene identical when no lane has life or burst', () => {
    // Cada carril sale por la comprobación de vida y estallido antes de calcular nada.
    expect(main.match(GUARD)).toHaveLength(1);
    expect(main).toMatch(/float phenDark = 1\.0;/);
    expect(main).toMatch(/float phenGlow = 0\.0;/);
  });

  it('loops once over the lanes with a constant bound, copying each lane like webEdges does', () => {
    const loops = [...main.matchAll(/for \(([^)]*)\)/g)].map((m) => m[1]);
    expect(loops).toEqual([`int i = 0; i < ${PHEN_LANES}; ++i`]);
    expect(COSMOS_SKSL).toMatch(new RegExp(`uniform float4 phenA\\[${PHEN_LANES}\\];`));
    expect(COSMOS_SKSL).toMatch(new RegExp(`uniform float4 phenB\\[${PHEN_LANES}\\];`));
    // Los arreglos solo se indexan con la variable del bucle, y se copian a locales.
    for (const m of main.matchAll(/phen[AB]\[([^\]]*)\]/g)) expect(m[1]).toBe('i');
    expect(main).toMatch(/float4 a = phenA\[i\];\s+float4 b = phenB\[i\];/);
    // Sin mezclar enteros y flotantes: el entero es solo el índice del bucle.
    expect(main.match(/\bint\b/g)).toHaveLength(1);
    expect(main).not.toMatch(/float\(i\)|\bi [*/+-] /);
  });

  it('multiplies every moat and adds every light, applying the moat first, inside the lane guard', () => {
    const guard = main.search(GUARD);
    const dark = main.indexOf('phenDark *= phenShade(cell + 0.5, a, b);');
    const glow = main.indexOf('phenGlow += phenLight(cell + 0.5, a, b);');
    const apply = main.indexOf('v *= phenDark;');
    const add = main.indexOf('v += phenGlow * (1.0 - crunch);');
    expect(guard).toBeGreaterThan(0);
    expect(dark).toBeGreaterThan(guard);
    expect(glow).toBeGreaterThan(dark);
    // Los fosos de todos (se multiplican) antes que las luces de todos (se suman).
    expect(apply).toBeGreaterThan(glow);
    expect(add).toBeGreaterThan(apply);
    // Solo mientras el fenómeno está visible (el estallido no oscurece): el resto es 1.0.
    expect(code).toMatch(/if \(a\.z <= 0\.0\) \{\s+return 1\.0;/);
    // Más fuerte en la cuántica; borde suave que llega más allá de `r`.
    expect(code).toMatch(/b\.y < 0\.5 \? PHEN_MOAT_QUANTUM : PHEN_MOAT_OTHER/);
    expect(code).toMatch(/smoothstep\(r \* PHEN_MOAT_INNER, r \* PHEN_MOAT_REACH, dist\)/);
  });

  it('declares every tuning constant as a float before using it', () => {
    const names = [...code.matchAll(/^const float (PHEN_\w+) = [\d.]+;$/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThanOrEqual(10);
    for (const name of names) {
      expect(code.indexOf(`const float ${name}`)).toBeLessThan(code.lastIndexOf(name));
      expect(code.lastIndexOf(name)).toBeGreaterThan(code.indexOf(`const float ${name}`));
    }
    // El radio escalado lo usan `phenLight` y `phenShade`; el estallido usa el radio base `rb`.
    expect(code.match(/float r = phenRadius\(b\);/g)).toHaveLength(2);
    expect(code).toMatch(/float rb = max\(b\.z, 1\.0\);/);
    expect(code).toMatch(/rb \* \(1\.0 \+ 3\.0 \* k\)/);
    // El foso (hasta 1,6 r) lo recorta `phenShade` por su cuenta, sin pasar por el corte de `phenLight`.
    expect(Number(code.match(/PHEN_MOAT_REACH = ([\d.]+);/)![1])).toBeLessThan(4);
  });

  it('gives each type its own silhouette: only the bubble uses the ring', () => {
    const light = code.slice(code.indexOf('float phenLight'), code.indexOf('float phenShade'));
    expect(code.match(/PHEN_GAIN_RING/g)).toHaveLength(2);
    const bubble = light.indexOf('if (b.y < 0.5) {');
    const fusion = light.indexOf('} else if (b.y < 1.5) {');
    const ring = light.indexOf('PHEN_GAIN_RING');
    expect(bubble).toBeGreaterThan(0);
    expect(ring).toBeGreaterThan(bubble);
    expect(ring).toBeLessThan(fusion);
    // La fusión usa núcleos y estrella; la nube usa brazos en espiral.
    expect(light.slice(fusion)).toMatch(
      /PHEN_GAIN_SPARK[\s\S]*PHEN_GAIN_RAYS[\s\S]*PHEN_GAIN_SWIRL/,
    );
    expect(light.slice(fusion)).not.toMatch(/PHEN_GAIN_RING|PHEN_GAIN_VEIL/);
  });

  it('skips far pixels before any work, beyond the widest burst ring (4 rb) and the live shapes', () => {
    // Lo vivo llega a 2 r (la cola del cometa, a 4,5 r); el estallido, a 4 rb de donde se lo cazó.
    expect(code).toMatch(/float reach = b\.y > 3\.5 && b\.y < 5\.5 \? r \* 4\.5 : r \* 2\.0;/);
    expect(code).toMatch(
      /if \(min\(dist - reach, burstDist - rb \* 4\.0\) > 12\.0\) \{\s+return 0\.0;/,
    );
    expect(code).toMatch(/rb \* \(1\.0 \+ 3\.0 \* k\)/);
  });
});

describe('scene ids and the deep program block', () => {
  it('gives each new era its own scene, all of them in the deep program', () => {
    expect([SCENE_IDS.galactic, SCENE_IDS.solar, SCENE_IDS.planet, SCENE_IDS.livingEarth]).toEqual([
      3, 4, 5, 6,
    ]);
    for (const id of [3, 4, 5, 6]) expect(isDeepScene(id)).toBe(true);
    for (const id of [-1, 0, 1, 2, CLEAR_OLD_SCENE]) expect(isDeepScene(id)).toBe(false);
  });

  it('puts the deep block, float4 by float4, right after the common uniforms', () => {
    expect(DEEP_UNIFORM_AT).toBe(UNIFORM_COUNT);
    expect(DEEP_UNIFORM_COUNT).toBe(UNIFORM_COUNT + 36);
    expect([DEEP_A_AT, DEEP_B_AT, FEAT_A_AT, BOOST_A_AT, BOOST_P_AT, MECH_A_AT]).toEqual(
      [0, 4, 8, 12, 16, 20].map((i) => UNIFORM_COUNT + i),
    );
    expect([FEAT_B_AT, BOOST_B_AT, MECH_B_AT]).toEqual([24, 28, 32].map((i) => UNIFORM_COUNT + i));
  });

  it('the classic program has no scene 3 left (kilonova and gold dust moved to the deep one)', () => {
    expect(COSMOS_SKSL).not.toMatch(/kiloLight|goldLight/);
  });
});
