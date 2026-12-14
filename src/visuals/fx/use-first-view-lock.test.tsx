import { act, renderHook } from '@testing-library/react-native';
import { resetSeenStore, useSeenStore } from '@/store/seen-store';
import { totalMs } from '../sequence/timeline';
import type { SequenceKind } from '../visual-events';
import { useFirstViewLock, watchedFully } from './use-first-view-lock';

const mockPersist = jest.fn((id: never) => useSeenStore.getState().mark(id));
jest.mock('@/store/persistence', () => ({
  persistSeenAnimation: (id: never) => mockPersist(id),
}));

beforeEach(() => {
  resetSeenStore();
  mockPersist.mockClear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('watchedFully', () => {
  it('cuenta como vista solo si corrió casi toda su duración', () => {
    const total = totalMs('cooling', false);
    expect(watchedFully('cooling', total - 100, false)).toBe(true);
    expect(watchedFully('cooling', total / 2, false)).toBe(false);
  });
});

const mount = () =>
  renderHook(({ s }: { s: SequenceKind | null }) => useFirstViewLock(s, false), {
    initialProps: { s: null as SequenceKind | null },
  });

describe('useFirstViewLock', () => {
  it('la primera vez no se puede saltear; al verla entera queda marcada y después sí', async () => {
    const hook = await mount();
    await hook.rerender({ s: 'cooling' });
    expect(hook.result.current.skippable).toBe(false);
    jest.advanceTimersByTime(totalMs('cooling', false));
    await hook.rerender({ s: null });
    expect(mockPersist).toHaveBeenCalledWith('cooling');
    await hook.rerender({ s: 'cooling' });
    expect(hook.result.current.skippable).toBe(true);
  });

  it('una secuencia cortada a la mitad no queda marcada', async () => {
    const hook = await mount();
    await hook.rerender({ s: 'disk' });
    jest.advanceTimersByTime(500);
    await hook.rerender({ s: null });
    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('una vista previa de desarrollo siempre se puede saltear y no marca nada', async () => {
    const hook = await mount();
    await act(async () => hook.result.current.markPreview());
    await hook.rerender({ s: 'darkAges' });
    expect(hook.result.current.skippable).toBe(true);
    jest.advanceTimersByTime(totalMs('darkAges', false));
    await hook.rerender({ s: null });
    expect(mockPersist).not.toHaveBeenCalled();
  });
});
