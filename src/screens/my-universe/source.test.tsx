import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore } from '@/store/game-store';
import { UniverseSource, useUniverse } from './source';

const crunches = (game: GameState) => game.prestige.crunches;

describe('useUniverse', () => {
  beforeEach(() => resetGameStore(makeState({ prestige: { crunches: 2 } })));

  it('reads the real game by default', async () => {
    const { result } = await renderHook(() => useUniverse(crunches));
    expect(result.current).toBe(2);
  });

  it('reads the sample game when one is given', async () => {
    const sample = makeState({ prestige: { crunches: 8 } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <UniverseSource.Provider value={sample}>{children}</UniverseSource.Provider>
    );
    const { result } = await renderHook(() => useUniverse(crunches), { wrapper });
    expect(result.current).toBe(8);
  });
});
