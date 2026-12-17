/**
 * Lo que las capas escriben en el shader: el propio fondo se ilumina, se enfría o pulsa. El bloque
 * (`layerA`, `layerB`, `pulseA`, `pulseB`) en 0 es la escena de siempre. Ver el comentario de
 * `COSMOS_SKSL` para el significado de cada float.
 */
import { SCENE_LAYERS } from '../../scene-layers';
import { LAYER_TIME_PERIOD, LAYER_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import type { SceneInput } from '../types';
import { ECHO_SECONDS, ECHO_SLOTS, layerFade, layerTime, shown, type LayerTarget } from './common';
import { kilonovaFlash } from './galactic';

/** Fuerza máxima del eco de un toque (se apaga con el avance). */
const ECHO_STRENGTH = 0.5;

/** Escribe el bloque de capas en `u`, desde `at` (`LAYER_UNIFORM_FLOATS` floats). */
export function fillLayerUniforms(
  u: number[],
  at: number,
  r: LayerTarget,
  scene: SceneInput,
  rm: boolean,
  keep: number,
): void {
  'worklet';
  for (let i = 0; i < LAYER_UNIFORM_FLOATS; i++) u[at + i] = 0;
  const layers = scene.layers;
  // Una escena que no coincide con ninguna: las capas no tocan nada.
  u[at + 4] = -9;
  if (layers.length === 0 || scene.prologue) return;
  u[at + 4] = SCENE_IDS[scene.era];
  const t = layerTime(r.clock.time, rm);
  // El reloj da la vuelta (ver `LAYER_TIME_PERIOD`): el tiempo sin límite pierde precisión en la GPU.
  u[at + 5] = t % LAYER_TIME_PERIOD;
  const pulse = r.scratch;
  for (let i = 0; i < layers.length; i++) {
    const def = SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS];
    if (def === undefined || def.era !== scene.era) continue;
    // `keep` apaga las capas del fondo con los actores en una transición (y en el apagón de darkAges).
    const fade = layerFade(r, layers[i], rm) * keep;
    if (fade <= 0) continue;
    switch (def.kind) {
      case 'foam':
        u[at] = fade;
        break;
      case 'coolPalette':
        u[at + 1] = fade;
        break;
      case 'gasClouds':
        // Cuántas nubes se ven (fraccionario: la última aparece de a poco).
        u[at + 2] = def.cap * fade;
        break;
      case 'galaxyBand':
        u[at + 3] = fade;
        break;
      case 'lightRays':
        u[at + 6] = def.cap * fade;
        break;
      case 'goldDust':
        u[at + 7] = fade;
        break;
      case 'echoRings':
        // Sin movimiento no se anima ningún anillo (tampoco se guardan ecos).
        if (rm) break;
        for (let s = 0; s < ECHO_SLOTS; s++) {
          const age = (r.clock.time - r.echo[s * 3 + 2]) / ECHO_SECONDS;
          if (age < 0 || age >= 1) continue;
          const p = at + 8 + s * 4;
          u[p] = r.echo[s * 3];
          u[p + 1] = r.echo[s * 3 + 1];
          u[p + 2] = age;
          u[p + 3] = ECHO_STRENGTH * (1 - age) * (1 - age) * fade;
        }
        break;
      case 'kilonovaFlashes': {
        const n = shown(def.cap, fade);
        for (let s = 0; s < n && s < 2; s++) {
          kilonovaFlash(r, s, t, pulse);
          const p = at + 8 + s * 4;
          u[p] = pulse[0];
          u[p + 1] = pulse[1];
          u[p + 2] = pulse[2];
          u[p + 3] = pulse[3];
        }
        break;
      }
    }
  }
}
