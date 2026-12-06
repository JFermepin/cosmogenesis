import * as Sentry from '@sentry/react-native';

/** Punto único de reporte de errores (Sentry; sin DSN, captureMessage no hace nada). */
export function reportError(message: string, context?: Record<string, unknown>): void {
  if (__DEV__) console.warn(`[cosmogenesis] ${message}`, context ?? {});
  try {
    Sentry.captureMessage(message, { level: 'error', extra: context });
  } catch {
    // Reportar nunca debe romper el guardado ni el tick.
  }
}
