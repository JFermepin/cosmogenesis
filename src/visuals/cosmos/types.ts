import type { EraId, UpgradeId } from '@/engine';
import type { Stage } from '../cosmos-stage';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lo que el canvas necesita de la partida y de la app. Se reemplaza entero cuando cambia. */
export interface SceneInput {
  era: EraId;
  stage: Stage;
  intensity: number;
  planetFormed: boolean;
  /** Mejoras compradas de la era de la escena: cada una suma su capa visual (ver `scene-layers`). */
  layers: readonly UpgradeId[];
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
  layers: [],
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
