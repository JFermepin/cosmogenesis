import type { EraId } from '@/engine';

/** Escena de cada era en el shader. */
export const SCENE_IDS: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  planet: 3,
};

/** Aristas, luces de estrellas y floats de la telaraña de `darkAges` (ver `webEdges`, `webLit`, `webA`). */
export const WEB_EDGES = 12;
export const WEB_LIGHTS = 9;
/** Floats de `diskA`, el último bloque de uniformes (la transición `disk`). */
export const DISK_UNIFORM_FLOATS = 4;
export const UNIFORM_COUNT =
  12 + 18 + 18 + 8 + WEB_EDGES * 4 + WEB_LIGHTS * 3 + 2 + DISK_UNIFORM_FLOATS;

/** Los uniformes en orden, para el test que lo verifica contra el SkSL. */
export const UNIFORM_ORDER = [
  'width',
  'center',
  'phase',
  'heat',
  'crunch',
  'scene',
  'fog',
  'fromScene',
  'fromFog',
  'dissolve',
  'glow',
  'palette',
  'fromPalette',
  'fxA',
  'fxB',
  'webEdges',
  'webLit',
  'webA',
  'diskA',
] as const;

/** Índice del primer float de `fxA` en el arreglo de uniformes. */
export const FX_UNIFORM_AT = 12 + 18 + 18;
/** Índice del primer float de `diskA` (los últimos `DISK_UNIFORM_FLOATS`). */
export const DISK_UNIFORM_AT = UNIFORM_COUNT - DISK_UNIFORM_FLOATS;

/**
 * Las cuatro escenas del prototipo en SkSL, con tramado Bayer 4×4 sobre 6 niveles de la paleta
 * de la era. Cada fragmento es un píxel gordo de la superficie chica. Durante una disolución, las
 * celdas cuyo umbral Bayer supera el avance siguen mostrando la escena vieja con su paleta.
 * SkSL no deja indexar un array con un valor calculado: de ahí el bucle para elegir el color.
 *
 * La escena -1 es el vacío del prólogo (antes del Big Bang). Uniforms, en este orden: width, center (x, y), phase, heat, crunch, scene, fog, fromScene,
 * fromFog, dissolve, glow, palette (6 × rgb), fromPalette (6 × rgb), fxA, fxB, webEdges, webLit,
 * webA, diskA.
 *
 * `fxA` y `fxB` son el fondo de las transiciones (en 0, la escena de siempre): fxA = (pulso de
 * brillo, radio de la onda, fuerza de la onda, oscurecimiento) y fxB = (calor, x e y del impacto, sol).
 * `cooling` usa todo; `darkAges` solo el pulso (la inundación de luz) y el oscurecimiento.
 *
 * `webEdges`, `webLit` y `webA` son la telaraña de `darkAges` (todo en 0, nada): 12 aristas (x1, y1,
 * x2, y2), 9 luces de estrellas (x, y, segundos desde que se encendió; 0 = apagada) y (crecimiento,
 * brillo). El arco y el escalonado de las aristas replican a `edgeX`/`edgeY`/`edgeGrowth` de
 * `sequences/dark-ages.ts`: si uno cambia, cambia el otro.
 *
 * `diskA` es el fondo de `disk` (todo en 0, nada): (zoom, brillo del anillo de polvo, tamaño del
 * anillo en unidades de ancho, brasa). El zoom oscurece los bordes y enciende el centro (la estrella
 * joven); el anillo es una elipse (aplastada 0,27) que gira; la brasa es un resplandor rojo vivo que
 * se enfría. Los choques de los grumos usan la onda de `fxA` y `fxB` (como los golpes de `cooling`).
 */
export const COSMOS_SKSL = `
uniform float width;
uniform float2 center;
uniform float phase;
uniform float heat;
uniform float crunch;
uniform float scene;
uniform float fog;
uniform float fromScene;
uniform float fromFog;
uniform float dissolve;
uniform float glow;
uniform float3 palette[6];
uniform float3 fromPalette[6];
uniform float4 fxA;
uniform float4 fxB;
uniform float4 webEdges[12];
uniform float3 webLit[9];
uniform float2 webA;
uniform float4 diskA;

float bayer2(float2 p) {
  p = floor(p);
  return fract(p.x * 0.5 + p.y * p.y * 0.75);
}

float plasma(float2 cell, float p) {
  float2 d = cell + 0.5 - center;
  float r = length(d) / width * (1.0 + crunch * 2.5);
  float a = atan(d.y, d.x + 0.0001);
  float v = 0.5 + 0.5 * sin(r * 14.0 - p * 1.6 + sin(a * 3.0 + p * 0.7 + r * 6.0) * 1.8);
  return v * max(0.25, 1.0 - r * 0.9);
}

float nebula(float2 cell, float p) {
  float n = sin(cell.x * 0.09 + p * 0.3)
    + sin(cell.y * 0.12 - p * 0.2 + sin(cell.x * 0.05) * 2.0)
    + sin((cell.x + cell.y) * 0.06 + p * 0.16);
  float v = (n + 3.0) / 6.0;
  return v * v;
}

// Onda de un golpe de cooling: un anillo que se expande desde el impacto.
float coolingRing(float2 cell) {
  float x = (length(cell + 0.5 - fxB.yz) / width - fxA.y) / 0.07;
  return fxA.z * exp(-x * x);
}

// Telaraña de darkAges: cuánto ilumina el filamento (arco que crece desde sus nudos) a la celda p.
float webGlow(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 12; ++i) {
    float4 e = webEdges[i];
    float2 ab = e.zw - e.xy;
    float len2 = dot(ab, ab);
    if (len2 > 0.5) {
      float len = sqrt(len2);
      float t = clamp(dot(p - e.xy, ab) / len2, 0.0, 1.0);
      float near = 1.0 - 2.0 * min(t, 1.0 - t);
      float reach = clamp(webA.x * 1.5 - fract(float(i) * 0.37) * 0.5, 0.0, 1.0);
      if (reach > 0.0 && 1.0 - near <= reach) {
        float side = mod(float(i), 2.0) * 2.0 - 1.0;
        float2 n = float2(-ab.y, ab.x) / len;
        float2 c = e.xy + ab * t + n * (side * 0.12 * len * sin(3.14159 * t));
        // La gravedad tira: el filamento se engrosa y brilla más cerca de los nudos.
        float w = 1.0 + 2.5 * near * near;
        float d = length(p - c);
        g += exp(-d * d / (w * w)) * (0.55 + 0.45 * near);
      }
    }
  }
  return min(g, 1.0);
}

// Cada estrella encendida de darkAges: un anillo que se expande desde su nudo y un halo que se apaga.
float starLight(float2 p) {
  float s = 0.0;
  for (int i = 0; i < 9; ++i) {
    float3 l = webLit[i];
    if (l.z > 0.0) {
      float dist = length(p - l.xy);
      float x = (dist / width - l.z * 0.4) / 0.04;
      s += 0.8 * exp(-x * x) * exp(-l.z * 2.5) + 0.7 * exp(-dist * dist / 18.0) * exp(-l.z * 1.2);
    }
  }
  return s;
}

// Luz de la transición disk en la celda p: el zoom enciende el centro, el anillo de polvo es una
// elipse que gira, y la brasa es un resplandor que se enfría.
float diskLight(float2 p) {
  float2 d = p - center;
  float r = length(d) / width;
  float g = diskA.x * max(0.0, 0.45 - r * 1.5);
  if (diskA.y > 0.0) {
    float q = length(float2(d.x, d.y / 0.27)) / width;
    float x = (q - diskA.z) / 0.07;
    float swirl = 0.65 + 0.35 * sin(atan(d.y, d.x + 0.0001) * 3.0 - phase * 2.0);
    g += diskA.y * exp(-x * x) * swirl;
  }
  g += diskA.w * 0.3 * max(0.0, 1.0 - r * 1.4);
  return g;
}

float sceneValue(float id, float f, float2 cell) {
  float v;
  float ring = fxA.z > 0.0 ? coolingRing(cell) : 0.0;
  if (id < -0.5) {
    // El vacío del prólogo: casi negro, con un velo tramado que se enciende cerca del punto de luz.
    float r = length(cell + 0.5 - center) / width;
    return clamp(0.015 + 0.09 * max(0.0, 1.0 - r * 3.0), 0.0, 0.999);
  } else if (id < 0.5) {
    v = plasma(cell, phase * 1.2 + ring * 2.5);
  } else if (id < 1.5) {
    float mist = 0.1 + 0.05 * sin(cell.x * 0.4 + cell.y * 0.3 + phase * 0.3);
    v = plasma(cell, phase * 0.7 + ring * 2.5) * f + mist * (1.0 - f);
  } else if (id < 2.5) {
    v = nebula(cell, phase) * 1.1;
  } else {
    float r = length(cell + 0.5 - center) / width;
    v = nebula(cell, phase) * 0.45 + max(0.0, 0.5 - r * 2.2);
  }
  float hot = id < 1.5 ? 1.0 : 0.6;
  v = v * (1.0 - crunch * 0.6) + heat * 0.2 * hot + glow;
  // cooling: más contraste con el calor, el universo que se apaga, el pulso, la onda y el sol.
  if (fxB.x > 0.0) v = mix(v, clamp((v - 0.4) * (1.0 + fxB.x * 1.6) + 0.4, 0.0, 1.0), fxB.x);
  float sun = fxB.w > 0.0 ? fxB.w * max(0.0, 0.5 - length(cell + 0.5 - fxB.yz) / width * 1.7) : 0.0;
  v = v * (1.0 - fxA.w) + fxA.x + ring + sun;
  // darkAges: los filamentos y las estrellas iluminan el propio fondo.
  if (webA.y > 0.0) v += webA.y * (0.8 * webGlow(cell + 0.5) + starLight(cell + 0.5));
  // disk: la cámara se acerca (viñeteo), el anillo de polvo gira y la brasa se enfría.
  if (diskA.x > 0.0) v *= 1.0 - 0.4 * diskA.x * min(1.0, length(cell + 0.5 - center) / width * 1.6);
  if (diskA.x > 0.0 || diskA.y > 0.0 || diskA.w > 0.0) v += diskLight(cell + 0.5);
  return clamp(v, 0.0, 0.999);
}

half4 main(float2 coord) {
  float2 cell = floor(coord);
  // Con el calor del caos el tramado se hace más grueso (celdas de 2 × 2), bloque a bloque entre
  // 0,3 y 0,7 de calor para que no haya un salto.
  float2 block = floor(cell / 2.0);
  float2 tc = fxB.x > 0.3 + 0.4 * bayer2(block) ? block : cell;
  float threshold = bayer2(0.5 * tc) * 0.25 + bayer2(tc) + 0.03125;
  bool old = dissolve < 1.0 && threshold >= dissolve;
  float v = old ? sceneValue(fromScene, fromFog, cell) : sceneValue(scene, fog, cell);
  float scaled = v * 5.99;
  float level = floor(scaled);
  if (fract(scaled) > threshold) level += 1.0;
  level = min(level, 5.0);
  float3 color = old ? fromPalette[0] : palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = old ? fromPalette[i] : palette[i];
  }
  if (fxB.x > 0.0) color = mix(color, float3(1.0, 0.82, 0.9), fxB.x * 0.55 * level / 5.0);
  return half4(half3(color), 1.0);
}
`;
