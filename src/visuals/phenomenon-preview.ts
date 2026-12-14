import { create } from 'zustand';
import type { ScenePhenomenon } from './cosmos/types';
import { PHENOMENON_PREVIEW_SECONDS, phenomenonSpot, type PhenomenonEra } from './phenomenon-spot';
import type { Point, VisualEvent } from './visual-events';

/**
 * Vista previa de un fenómeno (solo desarrollo): se muestra sobre la escena actual sin tocar la
 * partida y, a los `PREVIEW_CATCH_MS`, estalla como si lo hubieran cazado.
 */
export const usePreviewPhenomenon = create<{ phenomenon: ScenePhenomenon | null }>(() => ({
  phenomenon: null,
}));

/** Cuándo estalla la vista previa (antes de que se apague sola). */
export const PREVIEW_CATCH_MS = 3000;

export interface PreviewDeps {
  emit: (event: VisualEvent) => void;
  schedule: (run: () => void, ms: number) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
}

/** Muestra el fenómeno de `era` y lo hace estallar a los `PREVIEW_CATCH_MS`. */
export function playPhenomenonPreview(era: PhenomenonEra, deps: PreviewDeps): void {
  // Un id nuevo en cada vista previa: el renderer la toma como un fenómeno recién aparecido.
  const id = (Date.now() & 0x7fffffff) >>> 0;
  const spot = phenomenonSpot(id);
  usePreviewPhenomenon.setState({
    phenomenon: { era, x: spot.x, y: spot.y, id, seconds: PHENOMENON_PREVIEW_SECONDS },
  });
  deps.schedule(() => {
    if (usePreviewPhenomenon.getState().phenomenon?.id !== id) return;
    const at = deps.zoneToCanvas(spot);
    usePreviewPhenomenon.setState({ phenomenon: null });
    deps.emit({ type: 'phenomenonCaught', era, x: at.x, y: at.y });
  }, PREVIEW_CATCH_MS);
}
