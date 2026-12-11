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
  /** Un cue o `onEnd` que lanza se reporta y no corta el resto. */
  report?: (message: string, context: Record<string, unknown>) => void;
}

/** Hito de JS dentro de una secuencia: título, flash, sonido, ignite. */
export interface Cue {
  atMs: number;
  run: () => void;
}

interface Running {
  kind: SequenceKind;
  cues: { at: number; run: () => void; ran: boolean }[];
  onEnd: () => void;
}

export interface Director {
  /** Arranca. `cues` se programan a su hora; `onEnd` corre al final (también si se saltea). */
  start(kind: SequenceKind, cues: readonly Cue[], onEnd: () => void): void;
  /** Adelanta: ejecuta ya los cues que faltan en orden, emite `sequenceEnd` y termina. */
  skip(): void;
  active(): SequenceKind | null;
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

  /** La única ruta de cierre: fin natural y salteo. */
  const finish = (running: Running) => {
    if (current !== running) return;
    for (const cue of running.cues) runCue(cue);
    deps.emit({ type: 'sequenceEnd' });
    deps.clear();
    current = null;
    deps.setSequence(null);
    guarded('onEnd', running.onEnd);
  };

  return {
    start(kind, cues, onEnd) {
      if (current !== null) finish(current);
      const reduce = deps.reduceMotion();
      const durationMs = totalMs(kind, reduce);
      const running: Running = {
        kind,
        cues: cues
          .map((cue) => ({
            at: reduce ? Math.min(cue.atMs, durationMs) : cue.atMs,
            run: cue.run,
            ran: false,
          }))
          .sort((a, b) => a.at - b.at),
        onEnd,
      };
      current = running;
      deps.emit({ type: 'sequence', kind, durationMs });
      deps.setSequence(kind);
      deps.lowerSheet();
      for (const cue of running.cues) {
        deps.schedule(() => {
          if (current === running) runCue(cue);
        }, cue.at);
      }
      deps.schedule(() => finish(running), durationMs);
    },
    skip() {
      if (current !== null) finish(current);
    },
    active: () => current?.kind ?? null,
  };
}
