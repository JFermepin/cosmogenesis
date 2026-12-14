import { create } from 'zustand';
import type { SeenAnimation } from '@/persistence';

interface SeenStore {
  /** Animaciones que el jugador ya vio completas: desde entonces se pueden saltear. */
  seen: readonly SeenAnimation[];
  mark: (id: SeenAnimation) => void;
  load: (seen: readonly SeenAnimation[]) => void;
}

/** Ajuste del dispositivo (no de la partida): la primera vez de cada animación larga no se puede saltear. */
export const useSeenStore = create<SeenStore>()((set, get) => ({
  seen: [],
  mark: (id) => {
    if (!get().seen.includes(id)) set({ seen: [...get().seen, id] });
  },
  load: (seen) => set({ seen }),
}));

/** La animación `id` ya se vio completa (se puede saltear). */
export function isSeen(id: SeenAnimation): boolean {
  return useSeenStore.getState().seen.includes(id);
}

/** Solo tests y reinicio de desarrollo. */
export function resetSeenStore(seen: readonly SeenAnimation[] = []): void {
  useSeenStore.setState({ seen });
}
