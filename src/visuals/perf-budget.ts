import type { SceneConfig } from './perf/perf-renderer';

/**
 * Punto de partida de la configuración de todo lo visual: el nivel de calidad gráfica (ver
 * `quality.ts`) elige encima el píxel de las eras nuevas y el ritmo del fondo. `pixelDp` es el de las
 * eras viejas, que siguen en 4 dp hasta el pulido final. La aprobó el S24 Ultra; el Galaxy A55 decide
 * el nivel por defecto (spec del frente 5, sección 5).
 */
export const PERF_BUDGET: Readonly<SceneConfig> = {
  surface: 'TextureView',
  pixelDp: 4,
  deepPixelDp: 3,
  bgFps: 60,
  particles: 300,
};
