import { create } from 'zustand';
import type { EraId } from '@/engine';
import { INITIAL_SHEET, type SheetState } from '@/components/sheet/sheet-model';

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

let lastInteractionAt = Date.now();

/**
 * Anota que el jugador interactuó (toques, acciones de accesibilidad, volver de Ajustes). Es una
 * variable de módulo y no estado de Zustand: cambia en cada toque y nadie se suscribe a ella.
 */
export function markInteraction(): void {
  lastInteractionAt = Date.now();
}

/** Cuándo (ms, Date.now) fue la última interacción; el modo contemplar la consulta cada segundo. */
export function getLastInteractionAt(): number {
  return lastInteractionAt;
}

/** Estado de interfaz que no es parte de la partida (no se guarda en la Fase 4). */
interface UiStore {
  /** Era que muestran Universo y Mejoras; null = la más nueva desbloqueada. */
  selectedEra: EraId | null;
  devSpeed: DevSpeed;
  /** Alto medido del HUD (con la barra de estado); null hasta medirlo. */
  headerHeight: number | null;
  /** Altura y sección de la hoja inferior. */
  sheet: SheetState;
  /** Tutorial, prólogo y transiciones lo encienden: el modo contemplar no baja la hoja. */
  contemplateBlocked: boolean;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
  setHeaderHeight: (height: number) => void;
  setSheet: (sheet: SheetState) => void;
  setContemplateBlocked: (blocked: boolean) => void;
}

export const useUiStore = create<UiStore>()((set, get) => ({
  selectedEra: null,
  devSpeed: 1,
  headerHeight: null,
  sheet: INITIAL_SHEET,
  contemplateBlocked: false,
  // Si el valor no cambia, no se llama a set: así no se notifica a nadie.
  selectEra: (era) => {
    if (get().selectedEra !== era) set({ selectedEra: era });
  },
  followNewestEra: () => {
    if (get().selectedEra !== null) set({ selectedEra: null });
  },
  setDevSpeed: (devSpeed) => {
    if (get().devSpeed !== devSpeed) set({ devSpeed });
  },
  setHeaderHeight: (headerHeight) => {
    if (get().headerHeight !== headerHeight) set({ headerHeight });
  },
  setSheet: (sheet) => {
    const current = get().sheet;
    if (current.height !== sheet.height || current.section !== sheet.section) set({ sheet });
  },
  setContemplateBlocked: (contemplateBlocked) => {
    if (get().contemplateBlocked !== contemplateBlocked) set({ contemplateBlocked });
  },
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  lastInteractionAt = Date.now();
  useUiStore.setState({
    selectedEra: null,
    devSpeed: 1,
    headerHeight: null,
    sheet: INITIAL_SHEET,
    contemplateBlocked: false,
  });
}
