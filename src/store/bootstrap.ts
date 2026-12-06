import { simulateOffline, type GameState } from '@/engine';
import { loadGame, type KeyValueStorage, type SlotId } from '@/persistence';
import { noticesFromPendingEvents, offlineNotices, type Notice } from './notices';

export interface BootResult {
  game: GameState;
  notices: Notice[];
  /** Slots que no cargaron (se reportan). */
  corruptSlots: SlotId[];
  /** Excepciones inesperadas al leer los slots (se reportan). */
  errors: unknown[];
  /** Slots cuya lectura lanzó (error transitorio): si además arrancó de cero, no se debe guardar. */
  unreadableSlots: SlotId[];
  /** De dónde salió la partida ('new' = ningún slot cargó). */
  source: SlotId | 'new';
  /** Hay un guardado de versión futura (copiado en save_future; no se reporta). */
  futureSave: boolean;
  /** El tick offline dio números inválidos y se descartó (se reporta). */
  offlineDiscarded: boolean;
}

/**
 * Arranque: carga el guardado, acredita el tiempo desde que se guardó y arma la cola de
 * avisos (guardado corrupto → resumen offline → eventos restaurados → eventos offline).
 * Puro: el caller aplica el resultado y reporta.
 */
export function bootstrap(storage: KeyValueStorage, nowMs: number): BootResult {
  const loaded = loadGame(storage);
  // Reloj atrasado: (now − savedAt) < 0 y simulateOffline lo ignora.
  const away = loaded.source === 'new' ? 0 : (nowMs - loaded.savedAt) / 1000;
  const offline = simulateOffline(loaded.state, away);
  const fromOffline = offlineNotices(offline.summary);
  const notices: Notice[] = [
    ...(loaded.corrupted ? [{ kind: 'saveCorrupted' } as const] : []),
    ...fromOffline.filter((n) => n.kind === 'offline'),
    ...noticesFromPendingEvents(loaded.pendingEvents),
    ...fromOffline.filter((n) => n.kind !== 'offline'),
  ];
  return {
    game: offline.state,
    notices,
    corruptSlots: loaded.corruptSlots,
    errors: loaded.errors,
    unreadableSlots: loaded.unreadableSlots,
    source: loaded.source,
    futureSave: loaded.futureSave,
    offlineDiscarded: offline.discarded,
  };
}
