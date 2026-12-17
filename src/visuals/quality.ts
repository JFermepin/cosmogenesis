import type { SceneConfig } from './perf/perf-renderer';
import { SLOW_FRAME_MS } from './perf/frame-stats';
import { PERF_BUDGET } from './perf-budget';

/**
 * Calidad gráfica (spec del frente 5, sección 5, "Ajuste de calidad gráfica"). El nivel elige el
 * píxel del programa de las eras nuevas y el ritmo del fondo; las eras viejas siguen en 4 dp hasta
 * el pulido final. Partículas, toques e interfaz van siempre a 60 fps.
 */
export type QualityLevel = 'high' | 'medium' | 'low';
/** Lo que elige el jugador en Ajustes: un nivel fijo o el automático. */
export type QualitySetting = 'auto' | QualityLevel;

export const QUALITY_LEVELS: readonly QualityLevel[] = ['high', 'medium', 'low'];
export const QUALITY_SETTINGS: readonly QualitySetting[] = ['auto', ...QUALITY_LEVELS];

/** Píxel (dp) de las eras nuevas y fps del fondo de cada nivel. */
export const QUALITY: Readonly<Record<QualityLevel, { deepPixelDp: number; bgFps: number }>> = {
  high: { deepPixelDp: 3, bgFps: 60 },
  medium: { deepPixelDp: 3, bgFps: 30 },
  low: { deepPixelDp: 4, bgFps: 30 },
};

/** El automático arranca acá en un dispositivo que todavía no midió nada. */
export const DEFAULT_AUTO_LEVEL: QualityLevel = 'high';
/** Segundos de escena que mide el automático en cada sesión. */
export const AUTO_MEASURE_SECONDS = 10;
/** Si el p95 del cuadro supera esto (el mismo criterio que el medidor), baja un nivel. */
export const AUTO_SLOW_P95_MS = SLOW_FRAME_MS;

export function isQualityLevel(value: unknown): value is QualityLevel {
  return QUALITY_LEVELS.includes(value as QualityLevel);
}

export function isQualitySetting(value: unknown): value is QualitySetting {
  return QUALITY_SETTINGS.includes(value as QualitySetting);
}

/** Un nivel menos; Baja es el piso. */
export function lowerLevel(level: QualityLevel): QualityLevel {
  return level === 'high' ? 'medium' : 'low';
}

/** El nivel que se usa: el elegido o, en automático, el último bueno del dispositivo. */
export function effectiveLevel(setting: QualitySetting, autoLevel: QualityLevel): QualityLevel {
  return setting === 'auto' ? autoLevel : setting;
}

/** La configuración del canvas para un nivel: `PERF_BUDGET` es el punto de partida. */
export function sceneConfigFor(
  level: QualityLevel,
  base: Readonly<SceneConfig> = PERF_BUDGET,
): SceneConfig {
  return { ...base, ...QUALITY[level] };
}

/**
 * Lo que decide el automático con el p95 de una medición: baja un nivel si el cuadro va lento y,
 * si no, se queda. Nunca sube solo.
 */
export function autoVerdict(level: QualityLevel, p95: number): QualityLevel {
  return Number.isFinite(p95) && p95 > AUTO_SLOW_P95_MS ? lowerLevel(level) : level;
}
