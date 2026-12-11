import { DEV_PREVIEWS, previewSpec } from './dev-previews';

describe('dev previews', () => {
  it('lists cooling', () => {
    expect(DEV_PREVIEWS.map((p) => p.kind)).toContain('cooling');
  });

  it('every preview builds a spec of its own kind', () => {
    for (const p of DEV_PREVIEWS) {
      expect(previewSpec(p.kind, false)?.kind).toBe(p.kind);
      expect(previewSpec(p.kind, true)?.kind).toBe(p.kind);
    }
  });

  it('has no preview for an unregistered kind', () => {
    expect(previewSpec('detonation', false)).toBeNull();
  });
});
