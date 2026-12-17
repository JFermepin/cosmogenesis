/** Despacha el dibujo de las capas de puntos de la era de la escena. */
import type { Actor } from '../../actors';
import type { EraId } from '@/engine';
import type { LayerTarget } from './common';
import { drawGalacticLayers } from './galactic';
import { drawNucleosynthesisLayers } from './nucleosynthesis';
import { drawQuantumLayers } from './quantum';
import { drawStellarLayers } from './stellar';

export { createEchoes, kindFade, recordEcho, SCRATCH_SIZE } from './common';
export type { LayerTarget } from './common';
export {
  createIdentityTrack,
  fillIdentityUniforms,
  noteFusionCatch,
  startPoreWave,
  type IdentityTrack,
} from './identity';
export { fillLayerUniforms } from './uniforms';

/**
 * `keep` (0..1) apaga las capas de a poco durante una transición (como los actores) y `zoom` es el
 * de la cámara de `disk`. Con movimiento reducido las capas están completas y corren más lento.
 */
export function drawSceneLayers(
  r: LayerTarget,
  era: EraId,
  layers: readonly string[],
  actors: Actor[],
  t: number,
  keep: number,
  zoom: number,
  rm: boolean,
): void {
  'worklet';
  if (layers.length === 0 || keep <= 0) return;
  switch (era) {
    case 'quantum':
      drawQuantumLayers(r, layers, actors, t, keep, rm);
      break;
    case 'nucleosynthesis':
      drawNucleosynthesisLayers(r, layers, actors, t, keep, rm);
      break;
    case 'stellar':
      drawStellarLayers(r, layers, actors, t, keep, zoom, rm);
      break;
    case 'galactic':
      drawGalacticLayers(r, layers, actors, t, keep, rm);
      break;
  }
}
