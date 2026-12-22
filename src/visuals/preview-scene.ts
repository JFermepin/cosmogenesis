/**
 * La escena de una era "con todo activo" para las herramientas de desarrollo (medidor de escenas y vistas
 * previas de transición): todas sus capas, rasgos al máximo, sus mecánicas, un fenómeno en cada cuadrante,
 * un brote y brasas. No toca la partida y nada se puede cazar.
 */
import { GENERATORS_BY_ERA, PHENOMENON_SLOTS, type EraId, type UpgradeId } from '@/engine';
import type { PreviewScene } from './identity-preview-store';
import { phenomenonSpot } from './phenomenon-spot';
import { SCENE_LAYERS } from './scene-layers';

/** Lo que dura "para siempre" un fenómeno o un brote de muestra (s). */
const FOREVER_SECONDS = 1e6;
/** Lo que se muestra de cada cosa con cantidad: generadores al tope de los rasgos, brasas, mecánicas. */
const FULL_FEATURE = 100;
const PREVIEW_TRACES = 12;
const PREVIEW_MECHANICS = { merges: 3, orbitOuter: true, pressure: 0.8, copy: 3 };

const STAGES: Readonly<Record<EraId, PreviewScene['stage']>> = {
  quantum: 'plasma',
  nucleosynthesis: 'plasma',
  stellar: 'stellar',
  galactic: 'planet',
  solar: 'planet',
  planet: 'planet',
  livingEarth: 'planet',
};

export function previewSceneFor(era: EraId): PreviewScene {
  const layers = (Object.keys(SCENE_LAYERS) as UpgradeId[]).filter(
    (id) => SCENE_LAYERS[id]?.era === era,
  );
  const phenomena = [];
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    const id = -2_000_000 - slot;
    const spot = phenomenonSpot(id, slot, era);
    phenomena.push({
      era,
      slot,
      x: spot.x,
      y: spot.y,
      id,
      seconds: FOREVER_SECONDS,
      preview: true,
    });
  }
  return {
    era,
    stage: STAGES[era],
    intensity: 1,
    planetFormed: era === 'planet' || era === 'livingEarth',
    life: 0,
    finaleReady: false,
    layers,
    phenomena,
    traces: PREVIEW_TRACES,
    surge: { endsAt: -1, left: FOREVER_SECONDS, total: FOREVER_SECONDS },
    prologue: false,
    features: GENERATORS_BY_ERA[era].map(() => FULL_FEATURE),
    mechanics: PREVIEW_MECHANICS,
  };
}

/** La Tierra viva en calma para ver el final: sin fenómenos, trazas ni brote; `life` es la primera célula. */
export function finaleSceneFor(life: 0 | 1): PreviewScene {
  return {
    ...previewSceneFor('livingEarth'),
    life,
    finaleReady: true,
    phenomena: [],
    traces: 0,
    surge: null,
  };
}
