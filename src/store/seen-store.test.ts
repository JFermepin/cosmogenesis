import { isSeen, resetSeenStore, useSeenStore } from './seen-store';

beforeEach(() => resetSeenStore());

describe('seen-store', () => {
  it('empieza sin nada visto', () => {
    expect(isSeen('cooling')).toBe(false);
  });

  it('marca una animación una sola vez', () => {
    useSeenStore.getState().mark('cooling');
    useSeenStore.getState().mark('cooling');
    expect(useSeenStore.getState().seen).toEqual(['cooling']);
    expect(isSeen('cooling')).toBe(true);
    expect(isSeen('disk')).toBe(false);
  });

  it('load reemplaza lo visto', () => {
    useSeenStore.getState().load(['reveal', 'crunch']);
    expect(isSeen('reveal')).toBe(true);
    resetSeenStore();
    expect(isSeen('reveal')).toBe(false);
  });
});
