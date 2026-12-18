import type { EraId, GeneratorId } from '@/engine';
import { DEEP_SCENE_MIN, SCENE_IDS } from './cosmos/scene-uniforms';
import type { Point } from './visual-events';

/**
 * Los rasgos de las eras nuevas: en ellas no hay actores sueltos por unidad, cada generador hace
 * crecer un rasgo de su escena (spec del frente 5, "La escena responde al juego"). Lo usan la compra
 * (a dónde vuela el proyectil) y el renderer (cuánto se ve).
 */

/** La era se dibuja con el programa de las eras nuevas. */
export function isDeepEra(era: EraId): boolean {
  'worklet';
  return SCENE_IDS[era] >= DEEP_SCENE_MIN;
}

/** Unidades del generador y cuánto del rasgo se ve: rápido al principio, completo en 100. */
const FEATURE_COUNTS = [0, 10, 25, 50, 100];
const FEATURE_LEVELS = [0, 0.4, 0.6, 0.8, 1];

/** 0..1: cuánto del rasgo se ve con `count` unidades (interpolado entre 0, 10, 25, 50 y 100). */
export function featureLevel(count: number): number {
  'worklet';
  if (!(count > 0)) return 0;
  for (let i = 1; i < FEATURE_COUNTS.length; i++) {
    if (count <= FEATURE_COUNTS[i]) {
      const a = FEATURE_COUNTS[i - 1];
      const k = (count - a) / (FEATURE_COUNTS[i] - a);
      return FEATURE_LEVELS[i - 1] + (FEATURE_LEVELS[i] - FEATURE_LEVELS[i - 1]) * k;
    }
  }
  return 1;
}

/** El generador cuya primera unidad del universo enciende la lente gravitatoria (Galáctica). */
export const LENS_GENERATOR: GeneratorId = 'darkHalo';
/** Segundos de la lente gravitatoria del primer halo oscuro. */
export const LENS_SECONDS = 3.2;

/** Lo que esconde una compra hasta que llega el proyectil: el rasgo no crece antes. */
export function featureId(generator: GeneratorId): string {
  'worklet';
  return `feature:${generator}`;
}

/**
 * Punto fijo (0..1 de la zona del cosmos) de cada rasgo, a donde vuela el proyectil al comprar. Es
 * el lugar de la escena donde ese rasgo se ve más.
 */
export const FEATURE_SPOTS: Readonly<Partial<Record<GeneratorId, Point>>> = {
  // Galáctica: el borde del disco y su halo, una galaxia enana lejana, el núcleo, el disco.
  darkHalo: { x: 0.2, y: 0.4 },
  dwarfGalaxy: { x: 0.8, y: 0.2 },
  galaxyMerger: { x: 0.5, y: 0.47 },
  neutronMerger: { x: 0.68, y: 0.6 },
  // Solar: el polvo del disco, un anillo con grumos, la mitad de afuera, un surco.
  solarNebula: { x: 0.38, y: 0.6 },
  accretion: { x: 0.7, y: 0.44 },
  iceLine: { x: 0.15, y: 0.42 },
  planetEmbryo: { x: 0.6, y: 0.36 },
  // Planetaria: la lava del lado iluminado, el borde que brilla, una placa de corteza, un volcán.
  bombardment: { x: 0.4, y: 0.45 },
  ironCore: { x: 0.2, y: 0.36 },
  crust: { x: 0.6, y: 0.56 },
  volcano: { x: 0.62, y: 0.4 },
  // Tierra viva: las nubes, el fondo del mar, una costa, el agua.
  rainfall: { x: 0.3, y: 0.62 },
  hydrothermalVent: { x: 0.62, y: 0.7 },
  rnaWorld: { x: 0.2, y: 0.78 },
  protocell: { x: 0.55, y: 0.52 },
};

/** El punto del rasgo del generador (el centro de la zona si la era todavía no lo tiene). */
export function featureSpot(generator: GeneratorId): Point {
  return FEATURE_SPOTS[generator] ?? { x: 0.5, y: 0.5 };
}
