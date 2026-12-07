/// <reference types="node" />
import { type Image, drawMonochrome, drawMotif } from './icon-art';

/** Distancia al centro, en celdas, del píxel opaco más lejano. */
function reach({ width, data }: Image): number {
  let max = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 0) continue;
    const pixel = (i - 3) / 4;
    const dx = (pixel % width) + 0.5 - width / 2;
    const dy = Math.floor(pixel / width) + 0.5 - width / 2;
    max = Math.max(max, Math.hypot(dx, dy));
  }
  return max;
}

describe('icon art', () => {
  it.each([drawMotif, drawMonochrome])('%p stays inside the radius of the safe zone', (draw) => {
    expect(reach(draw(40, 19))).toBeLessThanOrEqual(19);
  });

  it('draws the monochrome layer with shape in alpha and a single color', () => {
    const { data } = drawMonochrome(40, 19);
    const colors = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 0) colors.add(data.subarray(i, i + 4).join(','));
    }
    expect([...colors]).toEqual(['255,255,255,255']);
  });

  it('is deterministic', () => {
    expect(drawMotif(40, 19)).toEqual(drawMotif(40, 19));
  });
});
