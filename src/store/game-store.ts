import { create } from 'zustand';
import {
  autobuyStep,
  bigCrunch,
  buyEra,
  buyGenerator,
  buyGeneratorMany,
  buyPermanentUpgrade,
  buyProject,
  buyTier,
  buyUpgrade,
  catchPhenomenon,
  createInitialState,
  igniteBigBang as igniteBigBangState,
  mergeGenerators,
  moveOrbit,
  progressEvents,
  redHotBurst,
  releasePressure,
  setAutobuy,
  setPendingConstant,
  simulateOffline,
  singularityGain,
  tap,
  tick,
  unlockConstant,
  type ConstantId,
  type EraId,
  type GameState,
  type GeneratorId,
  type OrbitSide,
  type PermanentUpgradeId,
  type ProjectId,
  type TieredUpgradeId,
  type UpgradeId,
} from '@/engine';
import { callLiveHandler } from './live-handler';
import {
  enqueueNotices,
  noticesFromEvents,
  offlineNotices,
  withoutHandled,
  type Notice,
} from './notices';
import { reportError } from './report';
import { useUiStore } from './ui-store';

export type { Notice } from './notices';

interface GameStore {
  game: GameState;
  /** Avisos pendientes, en orden; la UI muestra el primero y lo descarta con dismissNotice. */
  notices: readonly Notice[];
  /** `heat`: calor del momento (0..1); lo pasa la UI. */
  tap: (heat?: number) => void;
  buyTier: (id: TieredUpgradeId) => void;
  redHotBurst: () => void;
  buyGenerator: (id: GeneratorId) => void;
  /** Compra `count` unidades juntas, o todas las que alcancen con `'max'`. */
  buyGeneratorMany: (id: GeneratorId, count: number | 'max') => void;
  /** Atrapa el fenómeno visible número `n` (si está). */
  catchPhenomenon: (n: number) => void;
  /** Prende o apaga la autocompra de una era. */
  setAutobuy: (era: EraId, on: boolean) => void;
  /** Las mecánicas de las eras nuevas; no hacen nada si no están disponibles. */
  mergeGenerators: () => void;
  moveOrbit: (to: OrbitSide) => void;
  releasePressure: () => void;
  buyUpgrade: (id: UpgradeId) => void;
  buyProject: (id: ProjectId) => void;
  bigCrunch: () => void;
  /** Termina el prólogo: el universo empieza (Big Bang). */
  igniteBigBang: () => void;
  buyEra: (id: EraId) => void;
  unlockConstant: (id: ConstantId) => void;
  setPendingConstant: (id: ConstantId, level: number) => void;
  buyPermanentUpgrade: (id: PermanentUpgradeId) => void;
  advance: (dtSeconds: number) => void;
  /** Descarta `notice` solo si sigue primero: un doble toque no se lleva el aviso siguiente. */
  dismissNotice: (notice: Notice) => void;
  /** Acredita una ausencia de `seconds` (reloj de pared) y encola sus avisos. */
  applyOffline: (seconds: number) => void;
}

/**
 * Si el tick anterior fue descartado. Vive a nivel de módulo (no en el estado del store)
 * porque no se renderiza y así resetGameStore puede limpiarlo. Evita reportar el mismo
 * error 10 veces por segundo: solo se reporta la transición válido → descartado.
 */
let lastTickDiscarded = false;

export const useGameStore = create<GameStore>()((set, get) => {
  /** Guarda el nuevo estado (si cambió) y encola los avisos de lo que se alcanzó. */
  const commit = (prev: GameState, next: GameState, autobuy = false) => {
    if (next === prev) return;
    const all = progressEvents(prev, next);
    // Encender el Big Bang abre la primera era: la anuncia la detonación, nunca un aviso.
    const events =
      !prev.bigBangDone && next.bigBangDone ? { ...all, eras: all.eras.slice(1) } : all;
    // Antes de `set`: el canvas tiene que recibir sus eventos antes que el estado nuevo.
    const handled = callLiveHandler({ prev, next, events, crunch: false, autobuy });
    const added = noticesFromEvents(withoutHandled(events, handled));
    if (added.length === 0) set({ game: next });
    else set({ game: next, notices: [...get().notices, ...added] });
    // La interfaz sigue a la era nueva aunque su aviso lo haya reemplazado la animación.
    if (events.eras.length > 0) useUiStore.getState().followNewestEra();
  };

  /** Aplica una transición del engine; si devuelve la misma referencia, no notifica. */
  const apply = (fn: (game: GameState) => GameState) => {
    const prev = get().game;
    commit(prev, fn(prev));
  };

  return {
    game: createInitialState(),
    notices: [],
    tap: (heat) => apply((game) => tap(game, heat ?? 0)),
    buyTier: (id) => apply((game) => buyTier(game, id)),
    redHotBurst: () => apply(redHotBurst),
    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),
    buyGeneratorMany: (id, count) => apply((game) => buyGeneratorMany(game, id, count)),
    catchPhenomenon: (n) => apply((game) => catchPhenomenon(game, n)),
    setAutobuy: (era, on) => apply((game) => setAutobuy(game, era, on)),
    mergeGenerators: () => apply(mergeGenerators),
    moveOrbit: (to) => apply((game) => moveOrbit(game, to)),
    releasePressure: () => apply(releasePressure),
    buyUpgrade: (id) => apply((game) => buyUpgrade(game, id)),
    buyProject: (id) => apply((game) => buyProject(game, id)),
    buyEra: (id) => apply((game) => buyEra(game, id)),
    igniteBigBang: () => apply(igniteBigBangState),
    bigCrunch: () => {
      const prev = get().game;
      const next = bigCrunch(prev);
      if (next === prev) return;
      const events = progressEvents(prev, next);
      callLiveHandler({ prev, next, events, crunch: true });
      const notice: Notice = {
        kind: 'crunch',
        gain: singularityGain(prev),
        crunch: next.prestige.crunches,
      };
      // Los avisos de un universo que ya no existe se descartan: las eras y el resumen offline
      // (taparía el crunch). Las eras que se desbloqueen dentro del propio crunch no se avisan:
      // followNewestEra las muestra.
      const kept = get().notices.filter(
        (n) => n.kind !== 'offline' && (n.kind !== 'era' || next.unlocked.eras.includes(n.id)),
      );
      set({
        game: next,
        notices: [...kept, notice, ...noticesFromEvents(events)],
      });
      // El crunch achica las eras desbloqueadas: la era elegida puede quedar bloqueada.
      useUiStore.getState().followNewestEra();
    },
    unlockConstant: (id) => apply((game) => unlockConstant(game, id)),
    setPendingConstant: (id, level) => apply((game) => setPendingConstant(game, id, level)),
    buyPermanentUpgrade: (id) => apply((game) => buyPermanentUpgrade(game, id)),
    advance: (dtSeconds) => {
      const prev = get().game;
      // La autocompra corre antes de cada tick del bucle de juego (nunca offline).
      const bought = autobuyStep(prev);
      const result = tick(bought, dtSeconds);
      // dt = 0 es un tick vacío: no cuenta para la racha de descartes.
      if (dtSeconds > 0) {
        if (result.discarded && !lastTickDiscarded) {
          reportError('Discarded invalid tick', { dtSeconds });
        }
        lastTickDiscarded = result.discarded;
      }
      commit(prev, result.state, bought !== prev);
    },
    dismissNotice: (notice) => {
      const { notices } = get();
      if (notices[0] !== notice) return;
      set({ notices: notices.slice(1) });
    },
    applyOffline: (seconds) => {
      const prev = get().game;
      const result = simulateOffline(prev, seconds);
      if (result.discarded) {
        reportError('Discarded offline progress', { seconds });
        return;
      }
      if (result.state === prev) return;
      set({
        game: result.state,
        notices: enqueueNotices(get().notices, offlineNotices(result.summary)),
      });
      if (result.summary.eras.length > 0) useUiStore.getState().followNewestEra();
    },
  };
});

/** Reemplaza la partida y la cola de avisos (carga de guardado y tests). */
export function resetGameStore(
  game: GameState = createInitialState(),
  notices: readonly Notice[] = [],
): void {
  lastTickDiscarded = false;
  useGameStore.setState({ game, notices });
}
