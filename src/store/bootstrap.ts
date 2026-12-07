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
  /** Slots cuya lectura lanzó (error transitorio). */
  unreadableSlots: SlotId[];
  /** Falló la lectura de un slot y ningún otro cargó: no se debe guardar. */
  savingBlocked: boolean;
  /** De dónde salió la partida ('new' = ningún slot cargó). */
  source: SlotId | 'new';
  /** Hay un guardado de versión futura (copiado en save_future; no se reporta). */
  futureSave: boolean;
  /** El tick offline dio números inválidos y se descartó (se reporta). */
  offlineDiscarded: boolean;
}

/**
 * Arranque: carga el guardado, acredita el tiempo desde que se guardó y arma la cola de
 * avisos (guardado bloqueado o corrupto → resumen offline → eventos restaurados → eventos
 * offline).
 * Puro: el caller aplica el resultado y reporta.
 */
export function bootstrap(storage: KeyValueStorage, nowMs: number): BootResult {
  const loaded = loadGame(storage);
  // Reloj atrasado: (now − savedAt) < 0 y simulateOffline lo ignora.
  const away = loaded.source === 'new' ? 0 : (nowMs - loaded.savedAt) / 1000;
  const offline = simulateOffline(loaded.state, away);
  const fromOffline = offlineNotices(offline.summary);
  // Si falló la lectura de un slot y arrancamos de cero, la partida real puede seguir ahí:
  // guardar la vacía (sequence mayor) la pisaría. Se juega sin guardar hasta el próximo arranque.
  // Con un slot ilegible y otro legible sí se guarda: si el ilegible era el más nuevo, el primer
  // guardado puede pisarlo y se pierde hasta un intervalo de autoguardado (aceptado).
  const savingBlocked = loaded.source === 'new' && loaded.unreadableSlots.length > 0;
  const saveProblem: Notice[] = savingBlocked
    ? [{ kind: 'saveBlocked' }]
    : loaded.corrupted
      ? [{ kind: 'saveCorrupted' }]
      : [];
  const notices: Notice[] = [
    ...saveProblem,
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
    savingBlocked,
    source: loaded.source,
    futureSave: loaded.futureSave,
    offlineDiscarded: offline.discarded,
  };
}
