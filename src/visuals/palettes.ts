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
  // La de la maqueta de estilo: petróleo y dorado.
  galactic: [
    '#040e12',
    '#092430',
    '#144759',
    '#408080',
    '#e0b861',
    '#fff2c7',
    '#e87aa8',
    '#ffe9b0',
  ],
  // La de la maqueta solar: marrón y dorado.
  solar: ['#0b0a0a', '#2a2019', '#5c4426', '#a07834', '#eabc4c', '#fff6d2', '#9ae4ff', '#fff1c4'],
  // La de la maqueta planetaria: negro, rojo y naranja de lava; los acentos, el verde de los meteoritos.
  planet: ['#07070b', '#1d1a22', '#54222a', '#b5361f', '#ff7d2c', '#ffe9a8', '#8fe3a0', '#fff0c8'],
  // La del mar de la maqueta de Tierra viva; los acentos, el esmeralda de la vida y el violeta de las tormentas.
  livingEarth: [
    '#050a14',
    '#0b2650',
    '#15558f',
    '#2f93c4',
    '#9fdcd6',
    '#fbfdf0',
    '#52e08a',
    '#d9a6ff',
  ],
};

export const BACKGROUND_SPEED: Readonly<Record<EraId, number>> = {
  quantum: 1.25,
  nucleosynthesis: 0.7,
  stellar: 0.35,
  galactic: 0.3,
  solar: 0.26,
  planet: 0.22,
  livingEarth: 0.18,
};
