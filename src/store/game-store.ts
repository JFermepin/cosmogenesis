import { create } from 'zustand';
import {
  buyGenerator,
  buyUpgrade,
  createInitialState,
  tap,
  tick,
  type GameState,
  type GeneratorId,
  type UpgradeId,
} from '@/engine';
import { reportError } from './report';

interface GameStore {
  game: GameState;
  tap: () => void;
  buyGenerator: (id: GeneratorId) => void;
  buyUpgrade: (id: UpgradeId) => void;
  advance: (dtSeconds: number) => void;
}

/**
 * Si el tick anterior fue descartado. Vive a nivel de módulo (no en el estado del store)
 * porque no se renderiza y así resetGameStore puede limpiarlo. Evita reportar el mismo
 * error 10 veces por segundo: solo se reporta la transición válido → descartado.
 */
let lastTickDiscarded = false;

export const useGameStore = create<GameStore>()((set, get) => {
  /** Aplica una transición del engine; si devuelve la misma referencia, no notifica. */
  const apply = (fn: (game: GameState) => GameState) => {
    const prev = get().game;
    const next = fn(prev);
    if (next !== prev) set({ game: next });
  };

  return {
    game: createInitialState(),
    tap: () => apply(tap),
    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),
    buyUpgrade: (id) => apply((game) => buyUpgrade(game, id)),
    advance: (dtSeconds) => {
      const prev = get().game;
      const result = tick(prev, dtSeconds);
      // dt = 0 es un tick vacío: no cuenta para la racha de descartes.
      if (dtSeconds > 0) {
        if (result.discarded && !lastTickDiscarded) {
          reportError('Discarded invalid tick', { dtSeconds });
        }
        lastTickDiscarded = result.discarded;
      }
      if (result.state !== prev) set({ game: result.state });
    },
  };
});

/** Reemplaza la partida actual (tests; en Fase 4, carga de guardado). */
export function resetGameStore(game: GameState = createInitialState()): void {
  lastTickDiscarded = false;
  useGameStore.setState({ game });
}
