import type { SequenceKind } from '../visual-events';

/** Una fase de una secuencia: nombre y duración (ms). Los hitos de JS son `Cue` del director. */
export interface Phase {
  name: string;
  ms: number;
}

/** En `cooling`, en qué punto (0..1) de `hit1` y `hit2` ocurre el choque; `hit3` choca al empezar. */
export const COOLING_IMPACT_AT = 0.55;
/** Retraso del cambio de paleta (el pico del destello) tras empezar `hit3`, en `cooling`. */
export const COOLING_SWAP_AFTER_MS = 60;

/** El vacío del prólogo reaparece del negro en este tiempo (arranque en frío y tras un Big Crunch). */
export const REVEAL_SECONDS = 12;
/** El "Tocá" aparece este tiempo (s) después de que termina el revelado. */
export const REVEAL_HINT_AFTER_S = 0.35;

/** En `darkAges`, cada cuántos ms se enciende la estrella siguiente (9 nudos: 1350 de los 1500 ms). */
export const DARK_AGES_IGNITE_STEP_MS = 150;
/** Cuántas estrellas suenan: las demás se encienden en silencio (no se amontonan los sonidos). */
export const DARK_AGES_SOUND_STARS = 6;
/** Cuánto después de entrar a `light` llega el pico del destello (y arranca la disolución). */
export const DARK_AGES_SWAP_AFTER_MS = 250;

/**
 * En `disk`, cuándo (ms desde que empieza `clump`) chocan los cuatro primeros pares de grumos. El
 * quinto y último choque es el pico del destello: cae justo al empezar `ember`.
 */
export const DISK_MERGE_MS = [225, 450, 675, 975] as const;
/** Cuánto después de entrar a `ember` llega el pico del destello (y arranca la disolución). */
export const DISK_SWAP_AFTER_MS = 80;

/** Cuánto después de entrar a `ember` llega el pico del destello de `approach` (y arranca la disolución). */
export const APPROACH_SWAP_AFTER_MS = 80;

/** En `detonation`, cuánto después de entrar a `blast` llega el pico del destello (y arranca la disolución). */
export const DETONATION_PEAK_AFTER_MS = 90;

/** En `crunch`, cuántos pulsos de onda llegan al centro antes del silencio (cada uno antes que el anterior). */
export const CRUNCH_PULSES = 10;

/** Cuántos pulsos (como fracción de `CRUNCH_PULSES`) ya empezaron cuando va `q` (0..1) de la caída: acelera. */
export function crunchPulseCurve(q: number): number {
  'worklet';
  return 0.35 * q + 0.65 * q * q;
}

/** Cuándo (ms desde el inicio de `crunch`) llega al centro el pulso `p` (1..CRUNCH_PULSES); el último, al empezar el silencio. */
export function crunchPulseArrivalMs(p: number): number {
  const q = (-0.35 + Math.sqrt(0.1225 + 2.6 * (p / CRUNCH_PULSES))) / 1.3;
  return Math.min(1, q) * phaseStart('crunch', 'silence');
}

/** Con movimiento reducido toda secuencia es un fundido de esta duración. */
const REDUCED_MS = 500;

/**
 * Fases de cada secuencia. Las duraciones totales son las del plan (4500, 4400, 5000, 5000; el crunch, 3100); las
 * tareas 3.1 a 3.4 refinan el contenido de cada fase sin cambiar los totales.
 */
export const SEQUENCES: Readonly<Record<SequenceKind, readonly Phase[]>> = {
  // "Todo el universo estalla": el punto aguanta (hold), todo cae hacia él (collapse), silencio
  // total (silence), el destello y la onda (blast) y la luz que se enfría a la paleta real (cool).
  detonation: [
    { name: 'hold', ms: 800 },
    { name: 'collapse', ms: 700 },
    { name: 'silence', ms: 500 },
    { name: 'blast', ms: 800 },
    { name: 'cool', ms: 1700 },
  ],
  // "Tres minutos": tensión (chaos), silencio (cut) e impacto en tres golpes (hit1..hit3).
  cooling: [
    { name: 'chaos', ms: 1400 },
    { name: 'cut', ms: 400 },
    { name: 'hit1', ms: 900 },
    { name: 'hit2', ms: 800 },
    { name: 'hit3', ms: 900 },
  ],
  darkAges: [
    { name: 'fade', ms: 1000 },
    { name: 'web', ms: 1700 },
    { name: 'ignite', ms: 1500 },
    { name: 'light', ms: 800 },
  ],
  disk: [
    { name: 'zoom', ms: 1100 },
    { name: 'debris', ms: 1100 },
    { name: 'clump', ms: 1500 },
    { name: 'ember', ms: 1300 },
  ],
  // "El acercamiento": la cámara se centra en la futura Tierra y la sigue mientras gira (follow), se zambulle
  // hasta ×14 (dive) y el destello la vuelve el globo de lava de la planetaria (ember).
  approach: [
    { name: 'follow', ms: 1200 },
    { name: 'dive', ms: 2600 },
    { name: 'ember', ms: 1300 },
  ],
  // "La gran galaxia": la cámara se aleja y las estrellas se juntan (pull) en un punto de luz (point),
  // que resulta ser el núcleo: el disco se despliega girando a su alrededor (unfold).
  galaxy: [
    { name: 'pull', ms: 1400 },
    { name: 'point', ms: 600 },
    { name: 'unfold', ms: 2400 },
  ],
  // "El amanecer": la cámara entra en la galaxia hasta el negro (dive), del negro sale el disco solar
  // visto desde adentro y el Sol se enciende (ignite), y la cámara sube hasta verlo de frente (rise).
  dawn: [
    { name: 'dive', ms: 1000 },
    { name: 'ignite', ms: 1000 },
    { name: 'rise', ms: 2400 },
  ],
  // "Los primeros mares": la lava se apaga (cool), sale el vapor en nubes (steam) y suben los mares
  // mientras la cámara se acerca hasta ver el horizonte (seas).
  ocean: [
    { name: 'cool', ms: 2000 },
    { name: 'steam', ms: 2000 },
    { name: 'seas', ms: 2600 },
  ],
  // El final: la cámara se hunde en el mar (dive), la primera célula se divide (cells), la orilla llega
  // a la ciudad (shore), todo se aleja hasta la galaxia (away) y se vuelve a tu Tierra (home).
  finale: [
    { name: 'dive', ms: 2600 },
    { name: 'cells', ms: 7200 },
    { name: 'shore', ms: 7600 },
    { name: 'away', ms: 11800 },
    { name: 'home', ms: 3000 },
  ],
  // "El universo se contrae": la tensión crece (pull), todo cae en espiral a un punto de luz (fall) y
  // el silencio negro antes del prólogo (silence). Es el Big Bang al revés.
  crunch: [
    { name: 'pull', ms: 1500 },
    { name: 'fall', ms: 1200 },
    { name: 'silence', ms: 400 },
  ],
};

export function totalMs(kind: SequenceKind, reduceMotion: boolean): number {
  if (reduceMotion) return REDUCED_MS;
  return SEQUENCES[kind].reduce((acc, phase) => acc + phase.ms, 0);
}

/** Milisegundos desde el inicio de la secuencia en que empieza la fase `name` (-1 si no existe). */
export function phaseStart(kind: SequenceKind, name: string): number {
  'worklet';
  const phases = SEQUENCES[kind];
  let start = 0;
  for (let i = 0; i < phases.length; i++) {
    if (phases[i].name === name) return start;
    start += phases[i].ms;
  }
  return -1;
}

/** 0..1 dentro de la fase `name` para un tiempo `tMs` desde el inicio; 0 antes, 1 después. */
export function phaseProgress(kind: SequenceKind, name: string, tMs: number): number {
  'worklet';
  const phases = SEQUENCES[kind];
  let start = 0;
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    if (phase.name === name) {
      const u = (tMs - start) / phase.ms;
      return u <= 0 ? 0 : u >= 1 ? 1 : u;
    }
    start += phase.ms;
  }
  return 0;
}

function clamp01(u: number): number {
  'worklet';
  return u <= 0 ? 0 : u >= 1 ? 1 : u;
}

/** Curvas de aceleración: `out3` frena, `in2` y `in3` caen (la segunda más fuerte), `inOut` suaviza. */
export const ease = {
  out3(u: number): number {
    'worklet';
    const v = 1 - clamp01(u);
    return 1 - v * v * v;
  },
  in2(u: number): number {
    'worklet';
    const v = clamp01(u);
    return v * v;
  },
  in3(u: number): number {
    'worklet';
    const v = clamp01(u);
    return v * v * v;
  },
  inOut(u: number): number {
    'worklet';
    const v = clamp01(u);
    return v * v * (3 - 2 * v);
  },
};
