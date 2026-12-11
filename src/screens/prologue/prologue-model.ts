import { CRUNCH_SECONDS, REDUCED_CRUNCH_SECONDS } from '@/visuals/cosmos/scene-clock';
import type { Cue } from '@/visuals/sequence/director';
import { DETONATION_PEAK_AFTER_MS, phaseStart } from '@/visuals/sequence/timeline';

/** El conteo vive en la pantalla y no se guarda: al cerrar la app a mitad, empieza de nuevo. */
export interface PrologueState {
  taps: number;
  goal: number;
  detonating: boolean;
}

export const createPrologue = (goal: number): PrologueState => ({
  taps: 0,
  goal,
  detonating: false,
});

/** Suma un toque; al llegar a la meta detona. Misma referencia si ya está detonando. */
export function pressDot(state: PrologueState): PrologueState {
  if (state.detonating) return state;
  const taps = state.taps + 1;
  return { ...state, taps, detonating: taps >= state.goal };
}

/** 0..1 = toques / meta. */
export const progress = (state: PrologueState): number =>
  state.goal <= 0 ? 1 : Math.min(1, state.taps / state.goal);

export interface DetonationActions {
  /** Destello blanco de pantalla: solo con movimiento reducido (si no, el destello lo pone el fondo). */
  flash: () => void;
  /** El golpe grande del Big Bang (sonido y háptica fuerte). */
  bang: () => void;
  /** Enciende el Big Bang en el estado (abre la era cuántica). */
  ignite: () => void;
  /** Título "¡Big Bang!" con su rótulo de tiempo. */
  title: () => void;
  /** Un latido de vibración de la tensión (1 suave, 3 fuerte), sin sonido. */
  rumble: (level: 1 | 2 | 3) => void;
}

/** Cada cuántos ms vibra la tensión, y cuánto antes del silencio deja de vibrar (el silencio es total). */
export const RUMBLE_STEP_MS = 150;
export const RUMBLE_FIRST_MS = 100;
export const RUMBLE_STOP_BEFORE_SILENCE_MS = 200;

/** El crescendo de vibración de `hold` y `collapse`: cada vez más fuerte, nunca dentro del silencio. */
export function rumbleSchedule(): { atMs: number; level: 1 | 2 | 3 }[] {
  const silenceAt = phaseStart('detonation', 'silence');
  const list: { atMs: number; level: 1 | 2 | 3 }[] = [];
  for (
    let at = RUMBLE_FIRST_MS;
    at <= silenceAt - RUMBLE_STOP_BEFORE_SILENCE_MS;
    at += RUMBLE_STEP_MS
  ) {
    list.push({ atMs: at, level: at < silenceAt * 0.4 ? 1 : at < silenceAt * 0.75 ? 2 : 3 });
  }
  return list;
}

/**
 * Los hitos de JS de la secuencia `detonation`: el crescendo de vibración (ambiente: se salta), el
 * golpe al empezar `blast` (ambiente), el encendido del universo en el pico del destello (la pantalla
 * está blanca) y el título al empezar `cool`. Con movimiento reducido no hay crescendo y el destello
 * lo pone un fundido de pantalla.
 */
export function detonationCues(actions: DetonationActions, reduceMotion = false): Cue[] {
  const rumble: Cue[] = reduceMotion
    ? []
    : rumbleSchedule().map(({ atMs, level }) => ({
        atMs,
        run: () => actions.rumble(level),
        skippable: true,
      }));
  const blastAt = phaseStart('detonation', 'blast');
  return [
    ...rumble,
    ...(reduceMotion ? [{ atMs: blastAt, run: actions.flash }] : []),
    { atMs: blastAt, run: actions.bang, skippable: true },
    { atMs: blastAt + DETONATION_PEAK_AFTER_MS, run: actions.ignite },
    { atMs: phaseStart('detonation', 'cool'), run: actions.title },
  ];
}

/** Un poco más que la caída del crunch en el canvas: el prólogo aparece cuando ya terminó. */
const CRUNCH_FALL_SLACK_MS = 150;

/** Cuánto espera la pantalla del prólogo tras un Big Crunch, mientras todo cae a la singularidad. */
export const crunchFallMs = (reduceMotion: boolean): number =>
  (reduceMotion ? REDUCED_CRUNCH_SECONDS : CRUNCH_SECONDS) * 1000 + CRUNCH_FALL_SLACK_MS;
