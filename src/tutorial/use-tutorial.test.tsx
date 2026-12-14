import { act, renderHook } from '@testing-library/react-native';
import { GENERATOR_SCALE, buyUpgrade } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { persistTutorialStep } from '@/store/persistence';
import { markInteraction, resetUiStore, useUiStore } from '@/store/ui-store';
import { TUTORIAL_DONE } from './progress';
import { resetTutorialStore, useTutorialStore } from './tutorial-store';
import { restartTutorial, skipTutorial, useTutorial } from './use-tutorial';

/** Generadores que pide la primera mejora para desbloquearse (5 × escala). */
const UNLOCK_COUNT = 5 * GENERATOR_SCALE;

jest.mock('@/store/persistence', () => ({ persistTutorialStep: jest.fn() }));
jest.mock('@/visuals/visual-bus', () => ({ cosmosLayout: { set: jest.fn() } }));

const tick = (ms = 250) => act(async () => void jest.advanceTimersByTime(ms));
const step = () => useTutorialStore.getState().step;
const blocked = () => useUiStore.getState().contemplateBlocked;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
  resetGameStore(makeState());
  resetUiStore();
  resetTutorialStore(0);
  jest.mocked(persistTutorialStep).mockClear();
});
afterEach(() => jest.useRealTimers());

describe('useTutorial', () => {
  it('advances one step per tick, persists it and blocks the contemplate mode while it runs', async () => {
    await renderHook(() => useTutorial());
    await tick();
    expect(step()).toBe(0);
    expect(blocked()).toBe(true);
    await act(async () => resetGameStore(makeState({ resources: { energy: 40 } })));
    await tick();
    expect(step()).toBe(1);
    expect(persistTutorialStep).toHaveBeenLastCalledWith(1);
    await act(async () => useUiStore.getState().setSheet({ height: 'mid', section: 'generate' }));
    await tick();
    expect(step()).toBe(2);
  });

  it('completes "producing" after 4 s, or earlier with a touch', async () => {
    resetTutorialStore(3);
    await renderHook(() => useTutorial());
    await tick(3500);
    expect(step()).toBe(3);
    await tick(750);
    expect(step()).toBe(4);
    resetTutorialStore(3);
    jest.setSystemTime(Date.now() + 10);
    markInteraction();
    await tick();
    expect(step()).toBe(4);
  });

  it('shows the done message for 5 s after the last step and unblocks contemplate mode', async () => {
    resetTutorialStore(5);
    resetGameStore(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: UNLOCK_COUNT } }),
    );
    await renderHook(() => useTutorial());
    await tick();
    expect(blocked()).toBe(true);
    await act(async () =>
      resetGameStore(
        buyUpgrade(
          makeState({ resources: { energy: 1000 }, generators: { fluctuation: UNLOCK_COUNT } }),
          'strongerFluctuations',
        ),
      ),
    );
    await tick();
    expect(step()).toBe(6);
    expect(useTutorialStore.getState().celebrating).toBe(true);
    expect(blocked()).toBe(false);
    await tick(4900);
    expect(useTutorialStore.getState().celebrating).toBe(true);
    await tick(200);
    expect(useTutorialStore.getState().celebrating).toBe(false);
    expect(useGameStore.getState().game.upgrades).toContain('strongerFluctuations');
  });

  it('unblocks when skipped', async () => {
    await renderHook(() => useTutorial());
    await tick();
    expect(blocked()).toBe(true);
    await act(async () => skipTutorial());
    await tick();
    expect(step()).toBe(6);
    expect(persistTutorialStep).toHaveBeenLastCalledWith(6);
    expect(blocked()).toBe(false);
  });

  it('unblocks and stops celebrating on unmount', async () => {
    resetTutorialStore(0);
    const { unmount } = await renderHook(() => useTutorial());
    await tick();
    expect(blocked()).toBe(true);
    await act(async () => useTutorialStore.getState().setCelebrating(true));
    await unmount();
    expect(blocked()).toBe(false);
    expect(useTutorialStore.getState().celebrating).toBe(false);
  });

  it('is over for good in the prologue that follows a Big Crunch (first universe only)', async () => {
    resetGameStore(makeState({ bigBangDone: false, prestige: { crunches: 1 } }));
    resetTutorialStore(2);
    await renderHook(() => useTutorial());
    await tick();
    expect(step()).toBe(TUTORIAL_DONE);
    expect(persistTutorialStep).toHaveBeenLastCalledWith(TUTORIAL_DONE);
    expect(blocked()).toBe(false);
  });

  it('does not skip itself after restartTutorial, even on a game with upgrades', async () => {
    resetGameStore(makeState({ upgrades: ['strongerFluctuations'], prestige: { crunches: 2 } }));
    resetTutorialStore(6);
    await renderHook(() => useTutorial());
    await act(async () => restartTutorial());
    await tick(1000);
    expect(step()).toBe(0);
    expect(persistTutorialStep).toHaveBeenCalledWith(0);
  });
});
