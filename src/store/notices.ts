import {
  MILESTONES,
  type Decimal,
  type EraId,
  type MilestoneId,
  type OfflineSummary,
  type ProgressEvents,
} from '@/engine';

/** Algo nuevo para mostrarle al jugador. */
export type Notice =
  | { kind: 'era'; id: EraId }
  | { kind: 'milestone'; id: MilestoneId }
  /** `crunch` = número de Big Crunch (identifica el aviso). */
  | { kind: 'crunch'; gain: Decimal; crunch: number }
  /** Resumen "Mientras no estabas…". */
  | { kind: 'offline'; summary: OfflineSummary }
  /** No se pudo cargar ningún guardado: se empezó de cero. */
  | { kind: 'saveCorrupted' };

/** Desde esta ausencia se muestra el resumen offline; antes, avisos comunes. */
export const OFFLINE_NOTICE_MIN_SECONDS = 60;

const hasEvent = (id: MilestoneId) => MILESTONES[id].event !== undefined;

export function noticesFromEvents(events: ProgressEvents): Notice[] {
  return [
    ...events.eras.map((id): Notice => ({ kind: 'era', id })),
    ...events.milestones.map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

/**
 * Avisos de una ausencia: si fue larga, el resumen (que ya lista eras e hitos) y después solo
 * los hitos con evento; si fue corta, avisos comunes.
 */
export function offlineNotices(summary: OfflineSummary): Notice[] {
  if (summary.seconds < OFFLINE_NOTICE_MIN_SECONDS) return noticesFromEvents(summary);
  return [
    { kind: 'offline', summary },
    ...summary.milestones.filter(hasEvent).map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

/** Los avisos que se muestran en el modal (el resto son toasts). */
export function isModalNotice(notice: Notice): boolean {
  if (notice.kind === 'offline' || notice.kind === 'saveCorrupted') return true;
  return notice.kind === 'milestone' && hasEvent(notice.id);
}

/** Hitos con evento todavía en cola: lo único de la cola que se guarda. */
export function pendingEventsOf(notices: readonly Notice[]): MilestoneId[] {
  return notices.flatMap((n) => (n.kind === 'milestone' && hasEvent(n.id) ? [n.id] : []));
}

export function noticesFromPendingEvents(ids: readonly MilestoneId[]): Notice[] {
  return ids.map((id): Notice => ({ kind: 'milestone', id }));
}
