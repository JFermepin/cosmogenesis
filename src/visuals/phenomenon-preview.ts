import { create } from 'zustand';
import type { ScenePhenomenon } from './cosmos/types';
import {
  PHENOMENON_ERAS,
  PHENOMENON_PREVIEW_SECONDS,
  phenomenonSpot,
  type PhenomenonEra,
} from './phenomenon-spot';
import type { Point, VisualEvent } from './visual-events';

/**
 * Vista previa de fenómenos (solo desarrollo): se muestran sobre la escena actual sin tocar la
 * partida y, a los `PREVIEW_CATCH_MS`, estallan como si los hubieran cazado.
 */
export const usePreviewPhenomenon = create<{ phenomena: readonly ScenePhenomenon[] }>(() => ({
  phenomena: [],
}));

/** Lo que pide Ajustes: un fenómeno de una era, o los tres tipos a la vez ("varios"). */
export type PhenomenonPreviewRequest = PhenomenonEra | 'several';

/** Cuándo estalla la vista previa (antes de que se apague sola). */
export const PREVIEW_CATCH_MS = 3000;
/** En "varios", cuánto después del anterior estalla cada uno: nunca estallan juntos. */
export const PREVIEW_STAGGER_MS = 1200;

export interface PreviewDeps {
  emit: (event: VisualEvent) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
}

/** Los timers de la vista previa en curso: este módulo es el dueño de su ciclo de vida. */
let timers: ReturnType<typeof setTimeout>[] = [];
/**
 * Contador de ids de la vista previa. Va en negativos (-1, -2, ...): los ids reales son enteros
 * sin signo (`phenomenonSeed`), así que nunca chocan, y `phenomenonSpot` los usa igual de semilla
 * (el hash los pasa a 32 bits sin signo). Cada fenómeno de la vista previa tiene un id distinto.
 */
let lastId = 0;

/** Corta la vista previa en curso (sus timers y sus fenómenos), sin estallidos. */
export function stopPhenomenonPreview(): void {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  if (usePreviewPhenomenon.getState().phenomena.length > 0) {
    usePreviewPhenomenon.setState({ phenomena: [] });
  }
}

/**
 * Muestra la vista previa pedida y hace estallar cada fenómeno a su hora; reemplaza a la anterior.
 * Una era va en el primer cuadrante; "varios" pone los tres tipos en cuadrantes distintos. El
 * cuadrante que ocupa un fenómeno real no se pisa: la escena omite el de la vista previa.
 */
export function startPhenomenonPreview(request: PhenomenonPreviewRequest, deps: PreviewDeps): void {
  stopPhenomenonPreview();
  const eras = request === 'several' ? PHENOMENON_ERAS : [request];
  const items = eras.map((era, slot) => {
    const id = --lastId;
    const spot = phenomenonSpot(id, slot);
    const phenomenon: ScenePhenomenon = {
      era,
      slot,
      x: spot.x,
      y: spot.y,
      id,
      seconds: PHENOMENON_PREVIEW_SECONDS,
      preview: true,
    };
    return phenomenon;
  });
  usePreviewPhenomenon.setState({ phenomena: items });
  items.forEach((p, i) => {
    timers.push(
      setTimeout(
        () => {
          const at = deps.zoneToCanvas({ x: p.x, y: p.y });
          usePreviewPhenomenon.setState((s) => ({ phenomena: s.phenomena.filter((q) => q !== p) }));
          deps.emit({ type: 'phenomenonCaught', era: p.era, x: at.x, y: at.y, slot: p.slot });
        },
        PREVIEW_CATCH_MS + i * PREVIEW_STAGGER_MS,
      ),
    );
  });
}
