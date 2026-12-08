/// <reference types="node" />
import {
  DESIGN_GRID,
  type Image,
  SAFE_RADIUS,
  drawBackdrop,
  drawMonochrome,
  drawMotif,
} from './icon-art';

/** Distancia al centro, en celdas, de la esquina más lejana de un píxel opaco. */
function reach({ width, data }: Image): number {
  let max = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 0) continue;
    const pixel = (i - 3) / 4;
    const dx = Math.abs((pixel % width) + 0.5 - width / 2) + 0.5;
    const dy = Math.abs(Math.floor(pixel / width) + 0.5 - width / 2) + 0.5;
    max = Math.max(max, Math.hypot(dx, dy));
  }
  return max;
}

/** El recorte central de `size` × `size` de una imagen. */
function crop(image: Image, size: number): Uint8Array {
  const start = (image.width - size) / 2;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const from = ((start + y) * image.width + start) * 4;
    out.set(image.data.subarray(from, from + size * 4), y * size * 4);
  }
  return out;
}

describe('icon art', () => {
  it.each([drawMotif, drawMonochrome])('%p stays inside the safe zone', (draw) => {
    expect(reach(draw(DESIGN_GRID))).toBeLessThanOrEqual(SAFE_RADIUS);
  });

  it('draws the monochrome layer with shape in alpha and a single color', () => {
    const { data } = drawMonochrome(DESIGN_GRID);
    const colors = new Set<string>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 0) colors.add(data.subarray(i, i + 4).join(','));
    }
    expect([...colors]).toEqual(['255,255,255,255']);
  });

  it('keeps the motif and the sky of the design grid on bigger canvases', () => {
    for (const draw of [drawMotif, drawBackdrop]) {
      expect(crop(draw(72), DESIGN_GRID)).toEqual(draw(DESIGN_GRID).data);
    }
  });

  it('draws an opaque backdrop', () => {
    const { data } = drawBackdrop(72);
    for (let i = 3; i < data.length; i += 4) expect(data[i]).toBe(255);
  });

  it('is deterministic', () => {
    for (const draw of [drawMotif, drawMonochrome, drawBackdrop]) {
      expect(draw(72)).toEqual(draw(72));
    }
  });
});
