import type { EraId, UpgradeId } from '@/engine';
import type { Stage } from '../cosmos-stage';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Un fenómeno visible, como lo dibuja la escena. */
export interface ScenePhenomenon {
  era: EraId;
  /** Cuadrante de la zona que ocupa (0..PHENOMENON_SLOTS - 1): un seguimiento y un carril propios. */
  slot: number;
  /** Lugar en la zona del cosmos, 0..1. */
  x: number;
  y: number;
  /** Cambia con cada fenómeno nuevo: el renderer reinicia su vida. */
  id: number;
  /** Número de orden del fenómeno en la partida (`ActivePhenomenon.n`); la vista previa no lo tiene. */
  n?: number;
  /** Segundos de producción que paga cazarlo (un eco paga menos); la vista previa no lo tiene. */
  reward?: number;
  /** Cuánto queda visible desde que aparece. */
  seconds: number;
  /**
   * Segundos que ya lleva visible, en tiempo de juego (sin el campo, 0). Lo llena la escena desde
   * la partida (D5): ancla la vida visual al plazo real aunque la app se recargue a mitad de vida
   * o el reloj visual se atrase.
   */
  elapsed?: number;
  /**
   * Solo la vista previa de Ajustes: dibuja el tipo de su era sobre la escena actual, aunque no
   * corresponda a la escena (un fenómeno real que no, ver `phenomenonOnScene`, no se dibuja).
   */
  preview?: boolean;
}

/** Un brote en curso (`phenomenonSurge`) de la era de la escena. */
export interface SceneSurge {
  /** Tiempo de juego en que termina: lo identifica (reiniciarlo lo cambia). */
  endsAt: number;
  /** Segundos que le quedaban al escribir la escena, y los que dura entero. */
  left: number;
  total: number;
}

/** Lo que el canvas necesita de la partida y de la app. Se reemplaza entero cuando cambia. */
/**
 * Las mecánicas de las eras nuevas, como las ve la escena: fusiones hechas (Canibalismo), lado de la
 * órbita de Júpiter, presión juntada (0..1, Tectónica) y crecimiento de la autocopia (0..1). Todo en 0
 * sin la mejora.
 */
export interface SceneMechanics {
  merges: number;
  orbitOuter: boolean;
  pressure: number;
  copy: number;
}

export const NO_MECHANICS: SceneMechanics = { merges: 0, orbitOuter: false, pressure: 0, copy: 0 };

export interface SceneInput {
  era: EraId;
  stage: Stage;
  intensity: number;
  planetFormed: boolean;
  /** 1 con la primera célula comprada: la Tierra viva reverdece. */
  life: number;
  /** El final está a la vuelta: la célula está desbloqueada y la primera vida todavía no llegó. */
  finaleReady: boolean;
  /** Mejoras compradas de la era de la escena: cada una suma su capa visual (ver `scene-layers`). */
  layers: readonly UpgradeId[];
  /**
   * Eras nuevas: unidades de cada generador de la era (en el orden de `GENERATORS_BY_ERA`, hasta 100,
   * donde el rasgo ya está completo). Vacío en las eras viejas.
   */
  features: readonly number[];
  mechanics: SceneMechanics;
  /** Los fenómenos visibles que se dibujan, uno por cuadrante (ver `scenePhenomena`). */
  phenomena: readonly ScenePhenomenon[];
  /** Trazas de fenómenos cazados de la era de la escena (Litio primordial): una brasa cada una. */
  traces: number;
  /** El brote en curso de la era de la escena, o null. */
  surge: SceneSurge | null;
  /** Antes del Big Bang: el prólogo (vacío, punto de luz); la escena de la era todavía no existe. */
  prologue: boolean;
  /** Otra pestaña: escena al 35 %, mitad de velocidad, sin partículas ni actores. */
  dimmed: boolean;
  reduceMotion: boolean;
  /** Ajuste "Sacudidas" y sin reducir movimiento. */
  shake: boolean;
}

export const INITIAL_SCENE_INPUT: SceneInput = {
  era: 'quantum',
  stage: 'plasma',
  intensity: 0,
  planetFormed: false,
  life: 0,
  finaleReady: false,
  layers: [],
  features: [],
  mechanics: NO_MECHANICS,
  phenomena: [],
  traces: 0,
  surge: null,
  prologue: false,
  dimmed: false,
  reduceMotion: false,
  shake: true,
};

/** Medidas en dp, en coordenadas del canvas. La zona del cosmos es la que responde al toque. */
export interface CosmosLayout {
  width: number;
  height: number;
  /** Píxeles físicos por dp. */
  density: number;
  zoneX: number;
  zoneY: number;
  zoneWidth: number;
  zoneHeight: number;
}

export const EMPTY_LAYOUT: CosmosLayout = {
  width: 0,
  height: 0,
  density: 1,
  zoneX: 0,
  zoneY: 0,
  zoneWidth: 0,
  zoneHeight: 0,
};

/** Desplazamiento de la interfaz por la sacudida: dp y grados. */
export interface UiShake {
  x: number;
  y: number;
  r: number;
}

/**
 * La intro del arranque en frío (ver `screens/logo/intro-model`). `id` cambia en cada arranque (0 = ninguna);
 * `holdMs`: cuánto espera el vacío en negro antes de reaparecer; `seconds`: lo que tarda en reaparecer.
 */
export interface IntroGate {
  id: number;
  holdMs: number;
  seconds: number;
}

export const NO_INTRO: IntroGate = { id: 0, holdMs: 0, seconds: 0 };
