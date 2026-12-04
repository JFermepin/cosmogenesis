import { create } from 'zustand';
import {
  buyGenerator,
  buyProject,
  buyUpgrade,
  createInitialState,
  progressEvents,
  tap,
  tick,
  type EraId,
  type GameState,
  type GeneratorId,
  type MilestoneId,
  type ProjectId,
  type UpgradeId,
} from '@/engine';
import { reportError } from './report';
import { useUiStore } from './ui-store';

/** Algo nuevo para mostrarle al jugador: una era desbloqueada o un hito alcanzado. */
export type Notice = { kind: 'era'; id: EraId } | { kind: 'milestone'; id: MilestoneId };

interface GameStore {
  game: GameState;
  /** Avisos pendientes, en orden; la UI muestra el primero y lo descarta con dismissNotice. */
  notices: readonly Notice[];
  tap: () => void;
  buyGenerator: (id: GeneratorId) => void;
  buyUpgrade: (id: UpgradeId) => void;
  buyProject: (id: ProjectId) => void;
  advance: (dtSeconds: number) => void;
  dismissNotice: () => void;
}

/**
 * Si el tick anterior fue descartado. Vive a nivel de módulo (no en el estado del store)
 * porque no se renderiza y así resetGameStore puede limpiarlo. Evita reportar el mismo
 * error 10 veces por segundo: solo se reporta la transición válido → descartado.
 */
let lastTickDiscarded = false;

function noticesBetween(prev: GameState, next: GameState): Notice[] {
  const events = progressEvents(prev, next);
  return [
    ...events.eras.map((id): Notice => ({ kind: 'era', id })),
    ...events.milestones.map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

export const useGameStore = create<GameStore>()((set, get) => {
  /** Guarda el nuevo estado (si cambió) y encola los avisos de lo que se alcanzó. */
  const commit = (prev: GameState, next: GameState) => {
    if (next === prev) return;
    const added = noticesBetween(prev, next);
    if (added.length === 0) {
      set({ game: next });
      return;
    }
    if (added.some((n) => n.kind === 'era')) useUiStore.getState().followNewestEra();
    set({ game: next, notices: [...get().notices, ...added] });
  };

  /** Aplica una transición del engine; si devuelve la misma referencia, no notifica. */
  const apply = (fn: (game: GameState) => GameState) => {
    const prev = get().game;
    commit(prev, fn(prev));
  };

  return {
    game: createInitialState(),
    notices: [],
    tap: () => apply(tap),
    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),
    buyUpgrade: (id) => apply((game) => buyUpgrade(game, id)),
    buyProject: (id) => apply((game) => buyProject(game, id)),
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
      commit(prev, result.state);
    },
    dismissNotice: () => {
      const { notices } = get();
      if (notices.length === 0) return;
      set({ notices: notices.slice(1) });
    },
  };
});

/** Reemplaza la partida actual (tests; en Fase 4, carga de guardado). */
export function resetGameStore(game: GameState = createInitialState()): void {
  lastTickDiscarded = false;
  useGameStore.setState({ game, notices: [] });
}
