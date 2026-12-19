import { clampStripOffset } from './strip-offset';

describe('clampStripOffset', () => {
  it('is 0 when the content fits in the viewport', () => {
    expect(clampStripOffset(80, 300, 360)).toBe(0);
    expect(clampStripOffset(80, 360, 360)).toBe(0);
  });

  it('returns the maximum offset when the strip is scrolled past the end', () => {
    expect(clampStripOffset(500, 700, 360)).toBe(340);
  });

  it('keeps the offset when it is inside the range', () => {
    expect(clampStripOffset(120, 700, 360)).toBe(120);
    expect(clampStripOffset(340, 700, 360)).toBe(340);
    expect(clampStripOffset(0, 700, 360)).toBe(0);
  });
});
