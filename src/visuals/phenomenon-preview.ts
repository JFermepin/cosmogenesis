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
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
}

/** El timer de la vista previa en curso: este módulo es el dueño de su ciclo de vida. */
let timer: ReturnType<typeof setTimeout> | null = null;
/**
 * Contador de ids de la vista previa. Va en negativos (-1, -2, ...): los ids reales son enteros
 * sin signo (`phenomenonSeed`), así que nunca chocan, y `phenomenonSpot` los usa igual de semilla
 * (el hash los pasa a 32 bits sin signo). Cada vista previa tiene un id distinto.
 */
let lastId = 0;

/** Corta la vista previa en curso (su timer y su fenómeno), sin estallido. */
export function stopPhenomenonPreview(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  if (usePreviewPhenomenon.getState().phenomenon !== null) {
    usePreviewPhenomenon.setState({ phenomenon: null });
  }
}

/** Muestra el fenómeno de `era` y lo hace estallar a los `PREVIEW_CATCH_MS`; reemplaza al anterior. */
export function startPhenomenonPreview(era: PhenomenonEra, deps: PreviewDeps): void {
  stopPhenomenonPreview();
  const id = --lastId;
  // La vista previa usa siempre el primer cuadrante (nunca se muestra con uno real a la vista).
  const slot = 0;
  const spot = phenomenonSpot(id, slot);
  usePreviewPhenomenon.setState({
    phenomenon: {
      era,
      slot,
      x: spot.x,
      y: spot.y,
      id,
      seconds: PHENOMENON_PREVIEW_SECONDS,
      preview: true,
    },
  });
  timer = setTimeout(() => {
    timer = null;
    const at = deps.zoneToCanvas(spot);
    usePreviewPhenomenon.setState({ phenomenon: null });
    deps.emit({ type: 'phenomenonCaught', era, x: at.x, y: at.y, slot });
  }, PREVIEW_CATCH_MS);
}
