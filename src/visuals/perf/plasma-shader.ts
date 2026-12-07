/**
 * Escena de plasma de la Era cuántica en SkSL (el lenguaje de shaders de Skia), con tramado
 * Bayer 4×4. Se dibuja sobre una superficie chica: cada fragmento es un "píxel gordo".
 * SkSL no deja indexar un array con un valor calculado, de ahí el bucle para elegir el color.
 *
 * Uniforms, en este orden: width, center (x, y), phase, palette (6 × rgb).
 */
export const PLASMA_SKSL = `
uniform float width;
uniform float2 center;
uniform float phase;
uniform float3 palette[6];

float bayer2(float2 p) {
  p = floor(p);
  return fract(p.x * 0.5 + p.y * p.y * 0.75);
}

half4 main(float2 coord) {
  float2 cell = floor(coord);
  float2 d = cell + 0.5 - center;
  float r = length(d) / width;
  float a = atan(d.y, d.x + 0.0001);
  float v = 0.5 + 0.5 * sin(r * 14.0 - phase * 1.6 + sin(a * 3.0 + phase * 0.7 + r * 6.0) * 1.8);
  v = clamp(v * max(0.25, 1.0 - r * 0.9), 0.0, 0.999);

  float threshold = bayer2(0.5 * cell) * 0.25 + bayer2(cell) + 0.03125;
  float scaled = v * 5.99;
  float level = floor(scaled);
  if (fract(scaled) > threshold) level += 1.0;
  level = min(level, 5.0);

  float3 color = palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = palette[i];
  }
  return half4(half3(color), 1.0);
}
`;

/** Paleta de la Era cuántica: 6 niveles de escena y 2 acentos. */
export const QUANTUM_LEVELS = ['#0a0824', '#16195a', '#243a9a', '#3f6fd8', '#7fa8ff', '#c9d6ff'];
export const QUANTUM_ACCENTS = ['#ff4f9a', '#ffffff'];
