import type { EraId } from '@/engine';

/** Escena de cada era en el shader. */
export const SCENE_IDS: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  planet: 3,
};

/**
 * Las cuatro escenas del prototipo en SkSL, con tramado Bayer 4×4 sobre 6 niveles de la paleta
 * de la era. Cada fragmento es un píxel gordo de la superficie chica. Durante una disolución, las
 * celdas cuyo umbral Bayer supera el avance siguen mostrando la escena vieja con su paleta.
 * SkSL no deja indexar un array con un valor calculado: de ahí el bucle para elegir el color.
 *
 * La escena -1 es el vacío del prólogo (antes del Big Bang). Uniforms, en este orden: width, center (x, y), phase, heat, crunch, scene, fog, fromScene,
 * fromFog, dissolve, glow, palette (6 × rgb), fromPalette (6 × rgb).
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

float sceneValue(float id, float f, float2 cell) {
  float v;
  if (id < -0.5) {
    // El vacío del prólogo: casi negro, con un velo tramado que se enciende cerca del punto de luz.
    float r = length(cell + 0.5 - center) / width;
    return clamp(0.015 + 0.09 * max(0.0, 1.0 - r * 3.0), 0.0, 0.999);
  } else if (id < 0.5) {
    v = plasma(cell, phase * 1.2);
  } else if (id < 1.5) {
    float mist = 0.1 + 0.05 * sin(cell.x * 0.4 + cell.y * 0.3 + phase * 0.3);
    v = plasma(cell, phase * 0.7) * f + mist * (1.0 - f);
  } else if (id < 2.5) {
    v = nebula(cell, phase) * 1.1;
  } else {
    float r = length(cell + 0.5 - center) / width;
    v = nebula(cell, phase) * 0.45 + max(0.0, 0.5 - r * 2.2);
  }
  float hot = id < 1.5 ? 1.0 : 0.6;
  v = v * (1.0 - crunch * 0.6) + heat * 0.2 * hot + glow;
  return clamp(v, 0.0, 0.999);
}

half4 main(float2 coord) {
  float2 cell = floor(coord);
  float threshold = bayer2(0.5 * cell) * 0.25 + bayer2(cell) + 0.03125;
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
  return half4(half3(color), 1.0);
}
`;
