import { create } from 'zustand';
import { PHENOMENON_SLOTS, type EraId } from '@/engine';
import type { ScenePhenomenon } from './cosmos/types';
import { PHENOMENON_PREVIEW_SECONDS, phenomenonSpot } from './phenomenon-spot';
import type { Point, VisualEvent } from './visual-events';

/**
 * Vista previa de fenómenos (solo desarrollo): se muestran sobre la escena actual sin tocar la
 * partida y, a los `PREVIEW_CATCH_MS`, estallan como si los hubieran cazado.
 */
export const usePreviewPhenomenon = create<{ phenomena: readonly ScenePhenomenon[] }>(() => ({
  phenomena: [],
}));

/** Lo que pide Ajustes: un fenómeno de una era, o los tres tipos a la vez ("varios"). */
export type PhenomenonPreviewRequest = EraId | 'several';

/** Lo que muestra "varios": un fenómeno de cada tipo visual. */
const SEVERAL: readonly EraId[] = ['quantum', 'nucleosynthesis', 'stellar'];

/** Cuándo estalla la vista previa (antes de que se apague sola). */
export const PREVIEW_CATCH_MS = 3000;
/** En "varios", cuánto después del anterior estalla cada uno: nunca estallan juntos. */
export const PREVIEW_STAGGER_MS = 1200;

export interface PreviewDeps {
  /** Cuadrantes que ocupan fenómenos reales a la vista ahora (la vista previa no los pisa). */
  occupiedSlots: () => readonly number[];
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
 * Elige los cuadrantes libres al arrancar (una era, el primero libre; "varios", los tres tipos en
 * cuadrantes distintos, tantos como haya libres) y, al vencer, no estalla si un fenómeno real ocupa
 * ya ese cuadrante. La escena omite además cualquier vista previa que caiga en uno ocupado.
 */
export function startPhenomenonPreview(request: PhenomenonPreviewRequest, deps: PreviewDeps): void {
  stopPhenomenonPreview();
  const occupied = deps.occupiedSlots();
  const free = Array.from({ length: PHENOMENON_SLOTS }, (_, slot) => slot).filter(
    (slot) => !occupied.includes(slot),
  );
  const eras = (request === 'several' ? SEVERAL : [request]).slice(0, free.length);
  const items = eras.map((era, i) => {
    const slot = free[i];
    const id = --lastId;
    // Dev: el lugar de la escena de su propia era (el meteorito, alrededor del globo).
    const spot = phenomenonSpot(id, slot, era);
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
          usePreviewPhenomenon.setState((s) => ({ phenomena: s.phenomena.filter((q) => q !== p) }));
          // Un fenómeno real ocupa ahora el cuadrante: el estallido saldría sobre él.
          if (deps.occupiedSlots().includes(p.slot)) return;
          const at = deps.zoneToCanvas({ x: p.x, y: p.y });
          deps.emit({ type: 'phenomenonCaught', era: p.era, x: at.x, y: at.y, slot: p.slot });
        },
        PREVIEW_CATCH_MS + i * PREVIEW_STAGGER_MS,
      ),
    );
  });
}
