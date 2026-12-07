import type { EraId } from '@/engine';

/** Índices 0–5: niveles de la escena; 6 y 7: acentos de partículas y actores. */
export type Palette = readonly [string, string, string, string, string, string, string, string];

export const PALETTES: Readonly<Record<EraId, Palette>> = {
  quantum: ['#0a0824', '#16195a', '#243a9a', '#3f6fd8', '#7fa8ff', '#c9d6ff', '#ff4f9a', '#ffffff'],
  nucleosynthesis: [
    '#160a10',
    '#3a1424',
    '#6e2a3a',
    '#b0504a',
    '#e08a5a',
    '#ffcc94',
    '#3fe0d0',
    '#fff2d0',
  ],
  stellar: ['#0c0618', '#1e0d3a', '#3a1660', '#6a2280', '#b0408a', '#ff7ab0', '#3fe0d0', '#ffd23f'],
  planet: ['#0a0604', '#1e0c0a', '#3a1610', '#64241a', '#a8402c', '#e5734f', '#3fe0d0', '#ffd23f'],
};

export const BACKGROUND_SPEED: Readonly<Record<EraId, number>> = {
  quantum: 1.25,
  nucleosynthesis: 0.7,
  stellar: 0.35,
  planet: 0.22,
};
