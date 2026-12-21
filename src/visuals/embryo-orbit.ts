/**
 * Los tres embriones de la capa `embryos` (Zona habitable, era solar): dónde están y cómo giran. Módulo
 * puro, sin Skia: el shader (`deep-shader.ts`) recibe estas mismas constantes y la cámara de la
 * transición de acercamiento (`approach`) calcula con `embryoPosition` el mismo punto, así la cámara
 * sigue al embrión del medio (la futura Tierra) sin un salto.
 *
 * Coordenadas: las del plano del disco del shader (`q = P.xz`, unidades de la maqueta, el Sol en el
 * origen). El tiempo es el reloj de las capas que usa el shader (`deepA.y`): `layerTime(t, rm) %
 * LAYER_TIME_PERIOD`. Cada embrión gira con la velocidad angular del polvo a su radio (vueltas enteras
 * por período, igual que `ringDust`), así acompaña al polvo y la vuelta del reloj no salta.
 */
import { LAYER_TIME_PERIOD } from './cosmos/scene-uniforms';

export interface EmbryoOrbit {
  /** Radio de la órbita (unidades de la maqueta). */
  radius: number;
  /** Radio del cuerpo. */
  size: number;
  /** Ángulo inicial (rad). */
  phase: number;
}

/** El radio de la órbita interior de Júpiter (`rj` del shader con la órbita adentro). */
export const JUPITER_INNER_ORBIT = 21;

/** Costado rocoso, el del medio (la futura Tierra, un poco más grande) y costado rocoso. */
export const EMBRYOS: readonly EmbryoOrbit[] = [
  { radius: 10.4, size: 0.95, phase: 0.5 },
  { radius: 12.2, size: 1.45, phase: 2.6 },
  { radius: 13.9, size: 1.0, phase: 4.7 },
];

/** Índice del embrión que será la Tierra. */
export const EARTH_EMBRYO = 1;

/** Vueltas enteras por período del reloj de las capas a ese radio (la misma cuenta que `ringDust`). */
export function turnsAtRadius(radius: number): number {
  'worklet';
  return Math.floor(1719 / Math.pow(radius + 6, 1.2));
}

/** Vueltas por período del embrión `i`. */
export function embryoTurns(i: number): number {
  'worklet';
  return turnsAtRadius(EMBRYOS[i].radius);
}

/** Ángulo del embrión `i` en el reloj de las capas `time` (segundos, ya con el módulo del período). */
export function embryoAngle(i: number, time: number): number {
  'worklet';
  return EMBRYOS[i].phase + ((embryoTurns(i) * 2 * Math.PI) / LAYER_TIME_PERIOD) * time;
}

/** Posición del embrión `i` en el plano del disco (x, z). Es la misma cuenta que hace el shader. */
export function embryoPosition(i: number, time: number): { x: number; z: number } {
  'worklet';
  const a = embryoAngle(i, time);
  return { x: EMBRYOS[i].radius * Math.cos(a), z: EMBRYOS[i].radius * Math.sin(a) };
}
