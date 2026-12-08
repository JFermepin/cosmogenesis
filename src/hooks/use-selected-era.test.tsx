import { act, renderHook } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { useSelectedEra } from './use-selected-era';

// El primer render en frío (sin caché de Jest) tarda varios segundos: transforma React Native.
jest.setTimeout(30_000);

const withEras = (...eras: ('quantum' | 'nucleosynthesis' | 'stellar')[]) => {
  const state = makeState();
  return { ...state, unlocked: { ...state.unlocked, eras } };
};

beforeEach(() => {
  resetUiStore();
  resetGameStore(withEras('quantum', 'nucleosynthesis'));
});

describe('useSelectedEra', () => {
  it('follows the newest unlocked era when none was chosen', async () => {
    const { result } = await renderHook(useSelectedEra);
    expect(result.current).toBe('nucleosynthesis');
  });

  it('shows the chosen era while it is unlocked', async () => {
    const { result } = await renderHook(useSelectedEra);
    await act(() => useUiStore.getState().selectEra('quantum'));
    expect(result.current).toBe('quantum');
  });

  it('falls back to the newest when the chosen era stops being unlocked', async () => {
    useUiStore.getState().selectEra('stellar');
    resetGameStore(withEras('quantum', 'nucleosynthesis', 'stellar'));
    const { result } = await renderHook(useSelectedEra);
    expect(result.current).toBe('stellar');
    await act(() => resetGameStore(withEras('quantum', 'nucleosynthesis')));
    expect(result.current).toBe('nucleosynthesis');
  });
});
