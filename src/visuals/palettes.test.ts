import { ERA_IDS } from '@/engine';
import { BACKGROUND_SPEED, PALETTES } from './palettes';

describe('palettes', () => {
  it.each(ERA_IDS)('%s has 8 hex colors', (era) => {
    expect(PALETTES[era]).toHaveLength(8);
    for (const color of PALETTES[era]) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('matches the identity table at the ends of each era', () => {
    const ends = ERA_IDS.map((era) => [PALETTES[era][0], PALETTES[era][5], PALETTES[era][7]]);
    expect(ends).toEqual([
      ['#0a0824', '#c9d6ff', '#ffffff'],
      ['#160a10', '#ffcc94', '#fff2d0'],
      ['#0c0618', '#ff7ab0', '#ffd23f'],
      ['#040e12', '#fff2c7', '#ffe9b0'],
      ['#0b0a0a', '#fff6d2', '#fff1c4'],
      ['#0a0604', '#e5734f', '#ffd23f'],
      ['#040b14', '#bfe3dc', '#d9a6ff'],
    ]);
  });

  it('slows the background down era by era', () => {
    expect(ERA_IDS.map((era) => BACKGROUND_SPEED[era])).toEqual([
      1.25, 0.7, 0.35, 0.3, 0.26, 0.22, 0.18,
    ]);
  });
});
