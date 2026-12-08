import type { ProgressEvents } from '@/engine';
import type { LiveHandler } from '@/store/live-handler';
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
}

const NONE: ProgressEvents = { eras: [], milestones: [] };

export function createLiveHandler(deps: LiveDeps): LiveHandler {
  const run = (step: LiveStep) => {
    for (const visual of step.visuals) deps.emit(visual);
    if (step.title) deps.title(step.title);
    if (step.flash) deps.flash(step.flash);
    if (step.sound) deps.sound(step.sound);
  };
  return (change) => {
    // El Big Crunch se confirma en Constantes y vuelve a Universo: se anima con la app activa.
    const live = change.crunch ? deps.isActive() : deps.isLive();
    if (!live) return NONE;
    const { steps, handled } = liveEffects(change, deps.reduceMotion());
    for (const step of steps) {
      if (step.delayMs > 0) deps.schedule(() => run(step), step.delayMs);
      else run(step);
    }
    return handled;
  };
}
