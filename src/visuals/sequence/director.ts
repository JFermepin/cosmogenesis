import type { SequenceKind, VisualEvent } from '../visual-events';
import { totalMs } from './timeline';

export interface DirectorDeps {
  /** `createScheduler(...).schedule`. */
  schedule: (run: () => void, ms: number) => void;
  /** Cancela lo pendiente: el scheduler del director no se comparte con otros pasos. */
  clear: () => void;
  emit: (event: VisualEvent) => void;
  /** ui-store: HUD, hoja y contemplar. */
  setSequence: (kind: SequenceKind | null) => void;
  lowerSheet: () => void;
  reduceMotion: () => boolean;
  /** Corre al cerrar una secuencia (fin natural, salteo o reemplazo): p. ej. ocultar rótulos. */
  onFinish?: () => void;
  /** Un cue o `onEnd` que lanza se reporta y no corta el resto. */
  report?: (message: string, context: Record<string, unknown>) => void;
  /** Reloj monotónico en ms (inyectable para los tests); por defecto `performance.now`. */
  now?: () => number;
}

/** Hito de JS dentro de una secuencia: título, flash, sonido, ignite. */
export interface Cue {
  atMs: number;
  run: () => void;
  /** Un efecto de ambiente (golpe, vibración): si se saltea la secuencia, no se ejecuta. */
  skippable?: boolean;
}

/** Un efecto de ambiente que llega más tarde que esto ya no se ejecuta. */
const MAX_CUE_LATENESS_MS = 1000;

interface Running {
  kind: SequenceKind;
  cues: { at: number; run: () => void; ran: boolean; skippable: boolean }[];
  onEnd: () => void;
  /** Ya se está cerrando: una reentrada (skip dentro de un cue) no hace nada. */
  closing: boolean;
}

export interface Director {
  /** Arranca. `cues` se programan a su hora; `onEnd` corre al final (también si se saltea). */
  start(kind: SequenceKind, cues: readonly Cue[], onEnd: () => void): void;
  /** Adelanta: ejecuta ya los cues que faltan en orden, emite `sequenceEnd` y termina. */
  skip(): void;
  active(): SequenceKind | null;
  /** Si el director corre con movimiento reducido: la única fuente para los cues de una secuencia. */
  reduced(): boolean;
}

export function createDirector(deps: DirectorDeps): Director {
  let current: Running | null = null;

  const guarded = (what: string, run: () => void) => {
    try {
      run();
    } catch (error) {
      deps.report?.(`sequence ${what} failed`, { error: String(error) });
    }
  };

  const runCue = (cue: Running['cues'][number]) => {
    if (cue.ran) return;
    cue.ran = true;
    guarded('cue', cue.run);
  };

  /**
   * La única ruta de cierre: fin natural, salteo y reemplazo. Con `replacing` no se pasa por
   * `setSequence(null)`: la secuencia nueva la fija enseguida y el HUD no parpadea.
   */
  const finish = (running: Running, replacing = false, skipped = replacing) => {
    if (current !== running || running.closing) return;
    running.closing = true;
    // Al saltear, los hitos de ambiente (golpes, vibración) no se amontonan: solo corren los demás.
    for (const cue of running.cues) if (!cue.skippable) runCue(cue);
    deps.emit(skipped ? { type: 'sequenceEnd', skipped: true } : { type: 'sequenceEnd' });
    deps.clear();
    if (current === running) current = null;
    if (!replacing) deps.setSequence(null);
    guarded('finish', () => deps.onFinish?.());
    guarded('onEnd', running.onEnd);
  };

  return {
    start(kind, cues, onEnd) {
      if (current !== null) finish(current, true);
      // Si el `onEnd` de la anterior arrancó otra, esa también se cierra: manda este `start`.
      if (current !== null) finish(current, true);
      const reduce = deps.reduceMotion();
      const durationMs = totalMs(kind, reduce);
      const running: Running = {
        kind,
        cues: cues
          .map((cue) => ({
            at: reduce ? Math.min(cue.atMs, durationMs) : cue.atMs,
            run: cue.run,
            ran: false,
            skippable: cue.skippable ?? false,
          }))
          .sort((a, b) => a.at - b.at),
        onEnd,
        closing: false,
      };
      current = running;
      deps.emit({ type: 'sequence', kind, durationMs });
      deps.setSequence(kind);
      deps.lowerSheet();
      const now = deps.now ?? (() => performance.now());
      const startedAt = now();
      for (const cue of running.cues) {
        deps.schedule(() => {
          if (current !== running) return;
          // Al volver de segundo plano los timers atrasados corren en tanda: sin amontonar efectos.
          if (cue.skippable && now() - startedAt - cue.at > MAX_CUE_LATENESS_MS) return;
          runCue(cue);
        }, cue.at);
      }
      deps.schedule(() => finish(running), durationMs);
    },
    skip() {
      if (current !== null) finish(current, false, true);
    },
    active: () => current?.kind ?? null,
    reduced: () => deps.reduceMotion(),
  };
}
