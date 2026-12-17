import { SKSL_COMMON, SKSL_UNIFORMS } from './scene-common';
import { CLEAR_OLD_SCENE, LAYER_TIME_PERIOD, PHEN_LANES, cycles } from './scene-uniforms';

/** Radianes por segundo de un ciclo por período del reloj de las capas (ver `tw`). */
export const DEEP_TURN = (2 * Math.PI) / LAYER_TIME_PERIOD;

/**
 * El programa de las eras nuevas (galáctica, solar, planetaria, Tierra viva): los mismos uniformes que
 * `COSMOS_SKSL` más el bloque deep (`DEEP_UNIFORM_ORDER`). Dibuja en su propia superficie, con el píxel
 * de la calidad gráfica: `deepA.x` convierte el píxel de la superficie a celdas de mundo (las de 4 dp
 * en que el renderer escribe todas las posiciones).
 *
 * Todo lo que se mueve usa `tw(m)`: m vueltas enteras por período del reloj (`deepA.y`, que da la
 * vuelta cada `LAYER_TIME_PERIOD` s), así la vuelta no salta.
 *
 * Mientras una era no tiene su escena, se dibuja la interina: la nebulosa tenue con un núcleo, el polvo
 * dorado y los destellos de kilonova (el aspecto de la vieja escena 3).
 */
export const DEEP_SKSL = `${SKSL_UNIFORMS}uniform float4 deepA;
uniform float4 deepB;
uniform float4 featA;
uniform float4 boostA;
uniform float4 boostP;
uniform float4 mechA;
uniform float4 featB;
uniform float4 boostB;
uniform float4 mechB;
${SKSL_COMMON}
// Ángulo de m vueltas por período del reloj de las capas.
float tw(float m) {
  return deepA.y * ${DEEP_TURN.toFixed(7)} * m;
}

// Capa kilonovaFlashes (galáctica): un destello lejano, un halo y un anillo que se apagan.
float kiloLight(float2 p, float4 e) {
  if (e.w <= 0.0) return 0.0;
  float d = length(p - e.xy);
  float x = (d - (3.0 + 26.0 * e.z)) / 1.3;
  return e.w * (0.7 * exp(-d * d / (14.0 + 60.0 * e.z)) + 0.45 * exp(-x * x));
}

// Capa goldDust (galáctica): el anillo de polvo del disco brilla dorado, girando.
float goldLight(float2 p) {
  float2 d = p - center;
  float x = (length(float2(d.x, d.y / 0.27)) - 18.0) / 8.0;
  float swirl = 0.7 + 0.3 * sin(atan(d.y, d.x + 0.0001) * 3.0 - layerB.y * ${cycles(115)});
  return layerB.w * 0.1 * exp(-x * x) * swirl;
}

// Escena interina: la nebulosa tenue con un núcleo.
float interimField(float2 cell) {
  float r = length(cell + 0.5 - center) / width;
  return nebula(cell, phase) * 0.45 + max(0.0, 0.5 - r * 2.2);
}

// El fondo de la escena id en la celda de mundo cell0 (puede tener fracción).
float deepValue(float id, float f, float2 cell0) {
  float2 cell = cell0;
  if (crunchA.x > 0.0 || crunchA.y > 0.0) cell = crunchWarp(cell0);
  float ring = fxA.z > 0.0 ? coolingRing(cell0) : 0.0;
  float v = interimField(cell);
  v = v * (1.0 - crunch * 0.6) + heat * 0.12 + glow;
  if (abs(id - layerB.x) < 0.5) {
    float g = kiloLight(cell + 0.5, pulseA) + kiloLight(cell + 0.5, pulseB);
    if (layerB.w > 0.0) g += goldLight(cell + 0.5);
    v += g * (1.0 - crunch);
  }
  float phenDark = 1.0;
  float phenGlow = 0.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    float4 a = phenA[i];
    float4 b = phenB[i];
    if ((a.z > 0.0 || a.w > 0.0) && abs(id - b.x) < 0.5) {
      phenDark *= phenShade(cell + 0.5, a, b);
      phenGlow += phenLight(cell + 0.5, a, b);
    }
  }
  v *= phenDark;
  v += phenGlow * (1.0 - crunch);
  float sun = fxB.w > 0.0 ? fxB.w * max(0.0, 0.5 - length(cell + 0.5 - fxB.yz) / width * 1.7) : 0.0;
  v = v * (1.0 - fxA.w) + fxA.x + ring + sun;
  if (crunchA.w > 0.0) v += crunchCore(cell0 + 0.5);
  if (diskA.x > 0.0) v *= 1.0 - 0.4 * diskA.x * min(1.0, length(cell + 0.5 - center) / width * 1.6);
  if (diskA.x > 0.0 || diskA.y > 0.0 || diskA.w > 0.0) v += diskLight(cell + 0.5);
  return clamp(v, 0.0, 0.999);
}

half4 main(float2 coord) {
  float2 px = floor(coord);
  float threshold = bayer2(0.5 * px) * 0.25 + bayer2(px) + 0.03125;
  bool old = dissolve < 1.0 && threshold >= dissolve;
  // Disolución entre programas: la escena vieja ya está dibujada debajo con el suyo.
  if (old && fromScene < ${CLEAR_OLD_SCENE + 0.5}) return half4(0.0);
  // La celda de mundo de este píxel (con el temblor del crunch, en celdas de mundo).
  float2 cell = (px + 0.5) * deepA.x - 0.5 - bangB;
  float v = old ? deepValue(fromScene, fromFog, cell) : deepValue(scene, fog, cell);
  float scaled = v * 5.99;
  float level = floor(scaled);
  if (fract(scaled) > threshold) level += 1.0;
  level = min(level, 5.0);
  float3 color = old ? fromPalette[0] : palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = old ? fromPalette[i] : palette[i];
  }
  if (crunchA.z > 0.0) {
    color = mix(color, float3(1.0, 0.28, 0.14) * (0.2 + 0.8 * level / 5.0), crunchA.z * 0.45);
  }
  return half4(half3(color), 1.0);
}
`;
