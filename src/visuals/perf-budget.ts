import type { SceneConfig } from './perf/perf-renderer';

/**
 * Configuración de rendimiento de todo lo visual. PROVISORIA desde el 2026-12-08: es la que aprobó
 * el S24 Ultra (gama alta; no se anotaron los números). Falta medir el Galaxy A55 (tarea 1 de la
 * Fase 5). Si no aprueba, se cambia solo este archivo, en el orden de la tarea 1: píxel de 6 dp,
 * fondo a 30 fps y tope de partículas 200 y después 120.
 */
export const PERF_BUDGET: Readonly<SceneConfig> = {
  surface: 'TextureView',
  pixelDp: 4,
  bgFps: 60,
  particles: 300,
};
