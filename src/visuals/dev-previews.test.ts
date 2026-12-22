import { DEV_PREVIEWS, previewSpec } from './dev-previews';

describe('dev previews', () => {
  it('lists the Big Bang, the era transitions and the Big Crunch', () => {
    expect(DEV_PREVIEWS.map((p) => p.kind)).toEqual(
      expect.arrayContaining([
        'detonation',
        'cooling',
        'darkAges',
        'galaxy',
        'dawn',
        'disk',
        'approach',
        'ocean',
        'crunch',
      ]),
    );
  });

  it('previews the ending on the living Earth', () => {
    expect(DEV_PREVIEWS).toContainEqual(
      expect.objectContaining({ kind: 'finale', era: 'livingEarth' }),
    );
    expect(previewSpec('finale', false)?.kind).toBe('finale');
  });

  it('previews the approach to the future Earth as the opening of the planetary era', () => {
    expect(DEV_PREVIEWS).toContainEqual(
      expect.objectContaining({ kind: 'approach', era: 'planet' }),
    );
    expect(previewSpec('approach', false)?.era).toBe('planet');
  });

  it('the galaxy preview announces the galactic era', () => {
    expect(previewSpec('galaxy', false)?.era).toBe('galactic');
  });

  it('every era transition builds a spec of its own kind', () => {
    for (const p of DEV_PREVIEWS.filter((p) => p.spec !== null)) {
      expect(previewSpec(p.kind, false)?.kind).toBe(p.kind);
      expect(previewSpec(p.kind, true)?.kind).toBe(p.kind);
    }
  });

  it('the Big Crunch preview announces no era and rumbles like the real one', () => {
    expect(previewSpec('crunch', false)?.era).toBeUndefined();
    expect(previewSpec('crunch', false)?.cues.length).toBeGreaterThan(0);
  });

  it('the Big Bang has no era spec: it plays through its own cues', () => {
    expect(DEV_PREVIEWS.find((p) => p.kind === 'detonation')?.spec).toBeNull();
    expect(previewSpec('detonation', false)).toBeNull();
  });
});
