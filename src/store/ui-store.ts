import { create } from 'zustand';
import type { EraId } from '@/engine';

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

/** Comparación de la fuente del cuerpo del Diario (temporal, se resuelve en la Fase 5). */
export type JournalFont = 'system' | 'pixelify';

/** Estado de interfaz que no es parte de la partida (no se guarda en la Fase 4). */
interface UiStore {
  /** Era que muestran Universo y Mejoras; null = la más nueva desbloqueada. */
  selectedEra: EraId | null;
  devSpeed: DevSpeed;
  journalFont: JournalFont;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
  setJournalFont: (font: JournalFont) => void;
}

export const useUiStore = create<UiStore>()((set, get) => ({
  selectedEra: null,
  devSpeed: 1,
  journalFont: 'system',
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
  setJournalFont: (journalFont) => {
    if (get().journalFont !== journalFont) set({ journalFont });
  },
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  useUiStore.setState({ selectedEra: null, devSpeed: 1, journalFont: 'system' });
}
