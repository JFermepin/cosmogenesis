import {
  GENERATOR_IDS,
  MILESTONES,
  RESOURCE_IDS,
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
  | { kind: 'saveCorrupted' }
  /** No se pudo leer el guardado: en esta sesión no se guarda, para no pisarlo. */
  | { kind: 'saveBlocked' };

/** Desde esta ausencia se muestra el resumen offline; antes, avisos comunes. */
export const OFFLINE_NOTICE_MIN_SECONDS = 60;

const hasEvent = (id: MilestoneId) => MILESTONES[id].event !== undefined;

/** Lo que queda de `events` sin lo que ya animó el live handler. */
export function withoutHandled(events: ProgressEvents, handled: ProgressEvents): ProgressEvents {
  return {
    eras: events.eras.filter((id) => !handled.eras.includes(id)),
    milestones: events.milestones.filter((id) => !handled.milestones.includes(id)),
  };
}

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
  if (notice.kind === 'milestone') return hasEvent(notice.id);
  return notice.kind !== 'era' && notice.kind !== 'crunch';
}

/** Hay un modal a la vista: es el primero de la cola (el resto espera). */
export function modalShowing(notices: readonly Notice[]): boolean {
  return notices.length > 0 && isModalNotice(notices[0]);
}

/** Hitos con evento todavía en cola: lo único de la cola que se guarda. */
export function pendingEventsOf(notices: readonly Notice[]): MilestoneId[] {
  return notices.flatMap((n) => (n.kind === 'milestone' && hasEvent(n.id) ? [n.id] : []));
}

export function noticesFromPendingEvents(ids: readonly MilestoneId[]): Notice[] {
  return ids.map((id): Notice => ({ kind: 'milestone', id }));
}

/** Une dos ausencias: suma segundos y ganancias; la eficiencia es la de la última. */
export function mergeOfflineSummaries(a: OfflineSummary, b: OfflineSummary): OfflineSummary {
  const gains: OfflineSummary['gains'] = { ...a.gains };
  for (const id of RESOURCE_IDS) {
    const gain = b.gains[id];
    if (gain) gains[id] = gains[id] ? gains[id].add(gain) : gain;
  }
  const generatorsBought: OfflineSummary['generatorsBought'] = { ...a.generatorsBought };
  for (const id of GENERATOR_IDS) {
    const n = b.generatorsBought[id];
    if (n) generatorsBought[id] = generatorsBought[id] ? generatorsBought[id].add(n) : n;
  }
  return {
    seconds: a.seconds + b.seconds,
    absentSeconds: a.absentSeconds + b.absentSeconds,
    efficiency: b.efficiency,
    gains,
    generatorsBought,
    eras: [...a.eras, ...b.eras.filter((id) => !a.eras.includes(id))],
    milestones: [...a.milestones, ...b.milestones.filter((id) => !a.milestones.includes(id))],
  };
}

/**
 * Agrega avisos a la cola. Si ya hay un resumen offline sin descartar, el nuevo se fusiona con
 * ese (en su lugar) para no mostrar dos resúmenes seguidos.
 */
export function enqueueNotices(queue: readonly Notice[], added: readonly Notice[]): Notice[] {
  const result = [...queue];
  for (const notice of added) {
    const index = notice.kind === 'offline' ? result.findIndex((n) => n.kind === 'offline') : -1;
    const existing = result[index];
    if (notice.kind === 'offline' && existing?.kind === 'offline') {
      result[index] = {
        kind: 'offline',
        summary: mergeOfflineSummaries(existing.summary, notice.summary),
      };
    } else {
      result.push(notice);
    }
  }
  return result;
}
