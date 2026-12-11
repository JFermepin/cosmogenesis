import type { ProgressEvents } from '@/engine';
import type { LiveHandler } from '@/store/live-handler';
import type { Notice } from '@/store/notices';
import type { FlashKind } from './flash-limiter';
import { liveEffects, type LiveStep, type SoundCue, type TitleCue } from './live-effects';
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
  schedule: (run: () => void, ms: number) => void;
  /** Termina la secuencia en curso (si hay) antes de reiniciar el universo. */
  skipSequence?: () => void;
  /** Encola el aviso de siempre de lo que se iba a animar y ya no se pudo. */
  fallback: (notice: Notice) => void;
}

const NONE: ProgressEvents = { eras: [], milestones: [] };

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

export function createLiveHandler(deps: LiveDeps): LiveHandler {
  // Cada Big Crunch abre una generación: los pasos diferidos del universo anterior ya no corren
  // (si no, la era `planet` del universo viejo pisaría a la `quantum` del nuevo).
  let generation = 0;
  const isLive = (crunch: boolean) => (crunch ? deps.isActive() : deps.isLive());
  const run = (step: LiveStep) => {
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
    const scheduledIn = generation;
    const { steps, handled } = liveEffects(change, deps.reduceMotion());
    for (const step of steps) {
      if (step.delayMs > 0) {
        deps.schedule(() => {
          // Al llegar su hora, vuelve a mirar si sigue a la vista y si es el mismo universo.
          if (generation !== scheduledIn) return;
          if (isLive(change.crunch)) run(step);
          else if (step.title) {
            // Ya estaba marcado como manejado: sin esto no se avisaría en ningún lado.
            const notice = noticeOf(step.title, handled);
            if (notice) deps.fallback(notice);
          }
        }, step.delayMs);
      } else run(step);
    }
    return handled;
  };
}
