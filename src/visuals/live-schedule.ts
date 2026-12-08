/** Pasos diferidos de una animación: un fallo se reporta y nunca sale del timer. */
export function createScheduler(
  report: (message: string, context: Record<string, unknown>) => void,
) {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  return {
    schedule(run: () => void, ms: number): void {
      const timer = setTimeout(() => {
        timers.delete(timer);
        try {
          run();
        } catch (error) {
          report('live step failed', { error: String(error) });
        }
      }, ms);
      timers.add(timer);
    },
    clear(): void {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    },
  };
}
