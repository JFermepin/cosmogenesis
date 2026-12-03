import { D } from './decimal';
import { createInitialState } from './state';
import { isStateValid } from './validate';

describe('isStateValid', () => {
  it('accepts the initial state', () => {
    expect(isStateValid(createInitialState())).toBe(true);
  });

  it('rejects NaN, Infinity and negative resources', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(NaN) } })).toBe(false);
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(Infinity) } })).toBe(
      false,
    );
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(-1) } })).toBe(false);
  });

  it('rejects invalid generator counts', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(NaN) } })).toBe(
      false,
    );
  });

  it('rejects negative and infinite generator counts', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(-1) } })).toBe(
      false,
    );
    expect(
      isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(Infinity) } }),
    ).toBe(false);
  });

  it('rejects invalid play time', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, stats: { ...base.stats, playTimeSeconds: NaN } })).toBe(false);
    expect(isStateValid({ ...base, stats: { ...base.stats, playTimeSeconds: -1 } })).toBe(false);
  });
});
