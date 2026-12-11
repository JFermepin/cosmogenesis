import type { EraId } from '@/engine';
import { heatDecay } from '../heat';
import { BACKGROUND_SPEED } from '../palettes';

export const DISSOLVE_SECONDS = 0.9;
export const REDUCED_DISSOLVE_SECONDS = 0.25;
/** Constante de tiempo de la niebla: queda en ~5 % a los 3 s. */
export const FOG_SECONDS = 1;
export const REDUCED_FOG_SECONDS = 0.1;
/** Cuánto dura la ventana en que la niebla se anima en vez de cortar. */
export const FOG_WINDOW_SECONDS = 5;
export const CRUNCH_SECONDS = 1.4;
export const REDUCED_CRUNCH_SECONDS = 0.15;
export const HITSTOP_SECONDS = 0.04;
export const PLANET_GROW_SECONDS = 2;
const REDUCED_SPEED = 0.15;
const DIMMED_SPEED = 0.5;

export interface ClockInput {
  era: EraId;
  dimmed: boolean;
  reduceMotion: boolean;
  /** 1 = niebla (etapa plasma), 0 = cielo despejado. */
  fogTarget: number;
  /** Multiplica la velocidad del fondo (la transición `cooling` lo frena); 1 si falta. */
  phaseScale?: number;
}

/** Estado del tiempo visual. Se muta en el lugar: no se crean objetos por frame. */
export interface SceneClock {
  /** Segundos de tiempo visual: se congela en la pausa de impacto. */
  time: number;
  /** Fase del fondo (se acelera con la era, el calor y el crunch). */
  phase: number;
  /** Ángulo acumulado de los actores que orbitan (se acelera con el calor). */
  spin: number;
  heat: number;
  msSinceTap: number;
  /** Latido del núcleo, 0..1. */
  punch: number;
  /** Sacudida pendiente; baja 1 por segundo. */
  shake: number;
  fog: number;
  /** Segundos en que la niebla se anima en vez de saltar al valor de la etapa. */
  fogWindow: number;
  /** Avance de la disolución, 0..1; 1 = no hay. */
  dissolve: number;
  /** Duración de la disolución en curso, en segundos (sin movimiento reducido). */
  dissolveSeconds: number;
  fromEra: EraId;
  fromFog: number;
  /** Segundos desde que empezó el Big Crunch; -1 = no hay. */
  crunch: number;
  /** Segundos que le quedan a la pausa de impacto. */
  hitstop: number;
  /** `time` en que empezó a formarse el planeta; -Infinity = formado de antes. */
  planetBorn: number;
}

export function createClock(era: EraId, fog: number): SceneClock {
  'worklet';
  return {
    time: 0,
    phase: 0,
    spin: 0,
    heat: 0,
    msSinceTap: 1e9,
    punch: 0,
    shake: 0,
    fog,
    fogWindow: 0,
    dissolve: 1,
    dissolveSeconds: DISSOLVE_SECONDS,
    fromEra: era,
    fromFog: fog,
    crunch: -1,
    hitstop: 0,
    planetBorn: -Infinity,
  };
}

/** 0..1: cuánto cayó todo hacia el centro. Con reducir movimiento no se mueve nada. */
export function crunchK(clock: SceneClock, reduceMotion: boolean): number {
  'worklet';
  if (clock.crunch < 0 || reduceMotion) return 0;
  const u = Math.min(1, clock.crunch / CRUNCH_SECONDS);
  return u * u;
}

export function crunchDone(clock: SceneClock, reduceMotion: boolean): boolean {
  'worklet';
  return clock.crunch >= (reduceMotion ? REDUCED_CRUNCH_SECONDS : CRUNCH_SECONDS);
}

export function startDissolve(clock: SceneClock, fromEra: EraId, fromFog: number): void {
  'worklet';
  clock.dissolve = 0;
  clock.dissolveSeconds = DISSOLVE_SECONDS;
  clock.fromEra = fromEra;
  clock.fromFog = fromFog;
}

/** `rawDt` negativo o no finito cuenta como 0 (sin return temprano: con 0 el reloj sigue igual). */
export function stepClock(clock: SceneClock, rawDt: number, input: ClockInput): void {
  'worklet';
  const dt = rawDt > 0 && rawDt < Infinity ? rawDt : 0;
  const rm = input.reduceMotion;
  clock.msSinceTap += dt * 1000;
  clock.heat = heatDecay(clock.heat, clock.msSinceTap, dt);
  if (clock.crunch >= 0) clock.crunch += dt;
  if (clock.dissolve < 1) {
    clock.dissolve = Math.min(
      1,
      clock.dissolve + dt / (rm ? REDUCED_DISSOLVE_SECONDS : clock.dissolveSeconds),
    );
  }
  if (clock.fogWindow > 0) {
    clock.fogWindow = Math.max(0, clock.fogWindow - dt);
    const k = Math.min(1, dt / (rm ? REDUCED_FOG_SECONDS : FOG_SECONDS));
    clock.fog += (input.fogTarget - clock.fog) * k;
  } else {
    clock.fog = input.fogTarget;
  }
  clock.punch = Math.max(0, clock.punch - dt * 5);
  clock.shake = Math.max(0, clock.shake - dt);

  if (clock.hitstop > 0) {
    clock.hitstop = Math.max(0, clock.hitstop - dt);
    return;
  }
  clock.time += dt;
  clock.spin += dt * (1 + clock.heat * 2);
  const speed =
    BACKGROUND_SPEED[input.era] *
    (rm ? REDUCED_SPEED : 1) *
    (input.dimmed ? DIMMED_SPEED : 1) *
    (input.phaseScale ?? 1) *
    (1 + clock.heat * 1.5) *
    (1 + crunchK(clock, rm) * 10);
  clock.phase += dt * speed;
}
