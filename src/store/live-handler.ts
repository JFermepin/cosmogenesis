import type { GameState, ProgressEvents } from '@/engine';
import { reportError } from './report';

/** Un cambio de la partida hecho por el jugador o el tick (nunca offline ni al cargar). */
export interface LiveChange {
  prev: GameState;
  next: GameState;
  events: ProgressEvents;
  /** true solo en el Big Crunch. */
  crunch: boolean;
  /** true si la autocompra compró generadores en este cambio (sus umbrales se celebran). */
  autobuy?: boolean;
}

/** Devuelve las eras y los hitos que animó: esos no se encolan como aviso. */
export type LiveHandler = (change: LiveChange) => ProgressEvents;

export const NOTHING_HANDLED: ProgressEvents = { eras: [], milestones: [] };

let handler: LiveHandler | null = null;

export function setLiveHandler(next: LiveHandler | null): void {
  handler = next;
}

/** Un efecto visual que falla nunca rompe el juego: se reporta y se avisa como siempre. */
export function callLiveHandler(change: LiveChange): ProgressEvents {
  if (handler === null) return NOTHING_HANDLED;
  try {
    return handler(change);
  } catch (error) {
    reportError('live handler failed', { error: String(error) });
    return NOTHING_HANDLED;
  }
}
