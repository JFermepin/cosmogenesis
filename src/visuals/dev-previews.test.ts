import { DEV_PREVIEWS, previewSpec } from './dev-previews';

describe('dev previews', () => {
  it('lists the Big Bang, cooling, the dark ages and the disk', () => {
    expect(DEV_PREVIEWS.map((p) => p.kind)).toEqual(
      expect.arrayContaining(['detonation', 'cooling', 'darkAges', 'disk']),
    );
  });

  it('every era transition builds a spec of its own kind', () => {
    for (const p of DEV_PREVIEWS.filter((p) => p.spec !== null)) {
      expect(previewSpec(p.kind, false)?.kind).toBe(p.kind);
      expect(previewSpec(p.kind, true)?.kind).toBe(p.kind);
    }
  });

  it('the Big Bang has no era spec: it plays through its own cues', () => {
    expect(DEV_PREVIEWS.find((p) => p.kind === 'detonation')?.spec).toBeNull();
    expect(previewSpec('detonation', false)).toBeNull();
  });
});
