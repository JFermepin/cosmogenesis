import { GENERATOR_IDS, type GeneratorId, type ProgressEvents } from '@/engine';
import type { LiveChange, LiveHandler } from '@/store/live-handler';
import type { Notice } from '@/store/notices';
import { crossedThreshold, type Threshold } from './celebrations';
import type { FlashKind } from './flash-limiter';
import { TITLE_MS } from './fx/title-timing';
import {
  liveEffects,
  type LiveStep,
  type SequenceSpec,
  type SoundCue,
  type TimeLabel,
  type TitleCue,
} from './live-effects';
import type { Director } from './sequence/director';
import type { VisualEvent } from './visual-events';

export interface LiveDeps {
  /** Universo a la vista y la app activa. */
  isLive: () => boolean;
  isActive: () => boolean;
  reduceMotion: () => boolean;
  emit: (event: VisualEvent) => void;
  title: (cue: TitleCue) => void;
  flash: (kind: FlashKind) => void;
  sound: (cue: SoundCue) => void;
  /** Título y sonido del umbral de un generador que cruzó la autocompra (sin proyectil). */
  celebrate?: (generator: GeneratorId, threshold: Threshold) => void;
  /** Reloj monotónico en ms (inyectable para los tests); por defecto `performance.now`. */
  now?: () => number;
  schedule: (run: () => void, ms: number) => void;
  /** Termina la secuencia en curso (si hay) antes de reiniciar el universo. */
  skipSequence?: () => void;
  /** El director de secuencias; `null` (o ausente) hasta que se monta la pantalla principal. */
  director?: () => Director | null;
  /** Rótulos de tiempo que ruedan durante una secuencia (los textos los resuelve la app). */
  timeLabels?: {
    show: (labels: readonly TimeLabel[]) => void;
    roll: () => void;
    /** Enciende o apaga el reloj de años del final. */
    clock?: (on: boolean) => void;
  };
  /** Saca los títulos del final de la pantalla (al cerrarlo). */
  dropFinaleTitles?: () => void;
  /** Encola el aviso de siempre de lo que se iba a animar y ya no se pudo. */
  fallback: (notice: Notice) => void;
}

const NONE: ProgressEvents = { eras: [], milestones: [] };

/** Sin director no hay animación larga: la disolución de siempre y los hitos a lo sumo a los 500 ms. */
const NO_DIRECTOR_MS = 500;

/** El aviso común de un título, si el handler dijo que lo manejaba (el resto se encola solo). */
function noticeOf(cue: TitleCue, handled: ProgressEvents): Notice | null {
  if (cue.key === 'fx.newEra' && handled.eras.includes(cue.era)) {
    return { kind: 'era', id: cue.era };
  }
  if (cue.key === 'fx.milestone' && handled.milestones.includes(cue.id)) {
    return { kind: 'milestone', id: cue.id };
  }
  return null;
}

type CueDeps = Pick<LiveDeps, 'title' | 'sound' | 'timeLabels' | 'dropFinaleTitles'>;

/** Cómo se ejecuta un cue de secuencia: rótulo, reloj, título y sonido. */
const cueRunner = (deps: CueDeps) => (cue: SequenceSpec['cues'][number]) => () => {
  if (cue.rollLabel) deps.timeLabels?.roll();
  if (cue.clock) deps.timeLabels?.clock?.(cue.clock === 'start');
  if (cue.title) deps.title(cue.title);
  if (cue.sound) deps.sound(cue.sound);
};

/** Arranca `spec` en el director con sus cues y rótulos (lo usan el live handler y las vistas previas). */
export function playSequence(director: Director, spec: SequenceSpec, deps: CueDeps): void {
  const runCue = cueRunner(deps);
  // Con movimiento reducido el final dura menos que su título: no se lo saca.
  const reduced = director.reduced();
  // Primero `start`: si cierra otra secuencia, su cierre oculta los rótulos y no debe ocultar estos.
  director.start(
    spec.kind,
    spec.cues.map((cue) => ({ atMs: cue.atMs, run: runCue(cue), skippable: cue.skippable })),
    () => {
      if (spec.endSound) deps.sound(spec.endSound);
      // Salteado, el título quedaría sobre el universo real.
      if (spec.kind === 'finale' && !reduced) deps.dropFinaleTitles?.();
    },
  );
  deps.timeLabels?.show(spec.labels);
}

export function createLiveHandler(deps: LiveDeps): LiveHandler {
  // Cada Big Crunch abre una generación: los pasos diferidos del universo anterior ya no corren
  // (si no, la era `planet` del universo viejo pisaría a la `quantum` del nuevo).
  let generation = 0;
  // Con el final corriendo nada se anima encima: sus avisos esperan en la cola.
  const isLive = (crunch: boolean) =>
    crunch ? deps.isActive() : deps.isLive() && deps.director?.()?.active() !== 'finale';
  // Hora de la última celebración automática: no se encima con la anterior (solo la autocompra).
  let lastAutoCelebrationAt = -Infinity;
  const celebrateAutobuy = (change: LiveChange) => {
    if (!deps.celebrate) return;
    // Ni sobre una cinemática ni sobre el título de una era o un hito del mismo cambio.
    if (deps.director?.()?.active() != null) return;
    if (change.events.eras.length > 0 || change.events.milestones.length > 0) return;
    // Una sola celebración por cambio: el umbral más alto; a igualdad, el generador más avanzado.
    let best: { id: GeneratorId; threshold: Threshold } | null = null;
    for (const id of GENERATOR_IDS) {
      const threshold = crossedThreshold(change.prev.generators[id], change.next.generators[id]);
      if (threshold !== null && (best === null || threshold >= best.threshold)) {
        best = { id, threshold };
      }
    }
    if (best === null) return;
    const now = (deps.now ?? (() => performance.now()))();
    if (now - lastAutoCelebrationAt < TITLE_MS.threshold) return;
    lastAutoCelebrationAt = now;
    deps.celebrate(best.id, best.threshold);
  };
  const startSequence = (spec: SequenceSpec, scheduledIn: number) => {
    const runCue = cueRunner(deps);
    const director = deps.director?.() ?? null;
    if (director === null) {
      deps.emit({ type: 'dissolve' });
      for (const cue of spec.cues) {
        if (cue.skippable) continue;
        const run = runCue(cue);
        // Un Big Crunch en el medio: el título es del universo viejo.
        deps.schedule(
          () => {
            if (generation === scheduledIn) run();
          },
          Math.min(cue.atMs, NO_DIRECTOR_MS),
        );
      }
      return;
    }
    playSequence(director, spec, deps);
  };
  const run = (step: LiveStep, scheduledIn: number) => {
    if (step.sequence) startSequence(step.sequence, scheduledIn);
    for (const visual of step.visuals) deps.emit(visual);
    if (step.title) deps.title(step.title);
    if (step.flash) deps.flash(step.flash);
    if (step.sound) deps.sound(step.sound);
  };
  return (change) => {
    // El Big Crunch se confirma en Constantes y vuelve a Universo: se anima con la app activa.
    // La generación avanza aunque no se anime: los pasos del universo viejo no deben correr.
    // Antes del reset: los cues pendientes corren como parte del universo viejo.
    if (change.crunch) {
      deps.skipSequence?.();
      generation++;
    }
    if (!isLive(change.crunch)) return NONE;
    // La autocompra no lanza proyectiles, pero sus umbrales (×10, ×25…) sí se celebran.
    if (change.autobuy) celebrateAutobuy(change);
    const scheduledIn = generation;
    const { steps, handled } = liveEffects(change, deps.reduceMotion());
    for (const step of steps) {
      if (step.delayMs > 0) {
        deps.schedule(() => {
          // Al llegar su hora, vuelve a mirar si sigue a la vista y si es el mismo universo.
          if (generation !== scheduledIn) return;
          if (isLive(change.crunch)) run(step, scheduledIn);
          else {
            // Ya estaba marcado como manejado: sin esto no se avisaría en ningún lado.
            const era = step.sequence?.era;
            const notice = step.sequence
              ? era
                ? ({ kind: 'era', id: era } as const)
                : null
              : step.title && noticeOf(step.title, handled);
            if (notice) deps.fallback(notice);
          }
        }, step.delayMs);
      } else run(step, scheduledIn);
    }
    return handled;
  };
}
