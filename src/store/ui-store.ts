import { create } from 'zustand';
import type { EraId } from '@/engine';

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

/** Estado de interfaz que no es parte de la partida (no se guarda en la Fase 4). */
interface UiStore {
  /** Era que muestran Universo y Mejoras; null = la más nueva desbloqueada. */
  selectedEra: EraId | null;
  devSpeed: DevSpeed;
  /** Alto medido del header de las tabs (con la barra de estado); null hasta medirlo. */
  headerHeight: number | null;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
  setHeaderHeight: (height: number) => void;
}

export const useUiStore = create<UiStore>()((set, get) => ({
  selectedEra: null,
  devSpeed: 1,
  headerHeight: null,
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
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  useUiStore.setState({ selectedEra: null, devSpeed: 1, headerHeight: null });
}
