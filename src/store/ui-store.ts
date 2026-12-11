import { create } from 'zustand';
import type { EraId } from '@/engine';
import { INITIAL_SHEET, type SheetState } from '@/components/sheet/sheet-model';

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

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
  /**
   * Cuándo (ms, Date.now) fue la última interacción del jugador: toques, acciones de accesibilidad
   * y volver de Ajustes. El modo contemplar baja la hoja cuando pasa un rato sin ninguna.
   */
  lastInteractionAt: number;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
  setHeaderHeight: (height: number) => void;
  setSheet: (sheet: SheetState) => void;
  setContemplateBlocked: (blocked: boolean) => void;
  markInteraction: () => void;
}

export const useUiStore = create<UiStore>()((set, get) => ({
  selectedEra: null,
  devSpeed: 1,
  headerHeight: null,
  sheet: INITIAL_SHEET,
  contemplateBlocked: false,
  lastInteractionAt: Date.now(),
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
  markInteraction: () => set({ lastInteractionAt: Date.now() }),
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  useUiStore.setState({
    selectedEra: null,
    devSpeed: 1,
    headerHeight: null,
    sheet: INITIAL_SHEET,
    contemplateBlocked: false,
    lastInteractionAt: Date.now(),
  });
}
