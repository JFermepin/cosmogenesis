import { CRUNCH_SECONDS, REDUCED_CRUNCH_SECONDS } from '@/visuals/cosmos/scene-clock';
import type { Cue } from '@/visuals/sequence/director';
import { phaseStart } from '@/visuals/sequence/timeline';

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
  /** Destello blanco de pantalla. */
  flash: () => void;
  /** Sonido y háptica de la detonación. */
  bang: () => void;
  /** Enciende el Big Bang en el estado (abre la era cuántica). */
  ignite: () => void;
  /** Título "¡Big Bang!" con su rótulo de tiempo. */
  title: () => void;
}

/** Los hitos de JS de la secuencia `detonation`. */
export function detonationCues(actions: DetonationActions): Cue[] {
  return [
    {
      // La pantalla está blanca: es el momento de cambiar al universo real.
      atMs: phaseStart('detonation', 'flash'),
      run: () => {
        actions.flash();
        actions.bang();
        actions.ignite();
      },
    },
    { atMs: phaseStart('detonation', 'shock'), run: actions.title },
  ];
}

/** Un poco más que la caída del crunch en el canvas: el prólogo aparece cuando ya terminó. */
const CRUNCH_FALL_SLACK_MS = 150;

/** Cuánto espera la pantalla del prólogo tras un Big Crunch, mientras todo cae a la singularidad. */
export const crunchFallMs = (reduceMotion: boolean): number =>
  (reduceMotion ? REDUCED_CRUNCH_SECONDS : CRUNCH_SECONDS) * 1000 + CRUNCH_FALL_SLACK_MS;
