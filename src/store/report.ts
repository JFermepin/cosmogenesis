/** Punto único de reporte de errores. En Fase 4 se conecta a Sentry. */
export function reportError(message: string, context?: Record<string, unknown>): void {
  console.warn(`[cosmogenesis] ${message}`, context ?? {});
}
