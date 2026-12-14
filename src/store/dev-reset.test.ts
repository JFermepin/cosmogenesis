import { createInitialState } from '@/engine';
import { makeState } from '@/engine/testing';
import { getDirector, setDirector } from '@/visuals/sequence/instance';
import { resetProgress } from './dev-reset';
import { resetGameStore, useGameStore } from './game-store';
import { persistSeenReset, persistTutorialStep, saveNow } from './persistence';
import { isSeen, resetSeenStore } from './seen-store';
import { resetTutorialStore, useTutorialStore } from '@/tutorial/tutorial-store';
import { resetUiStore, useUiStore } from './ui-store';

jest.mock('./persistence', () => ({
  saveNow: jest.fn(),
  persistTutorialStep: jest.fn(),
  persistSeenReset: jest.fn(),
}));
jest.mock('./report', () => ({ reportError: jest.fn() }));

beforeEach(() => {
  resetGameStore(makeState());
  resetUiStore();
  setDirector(null);
  jest.mocked(saveNow).mockClear();
  jest.mocked(persistTutorialStep).mockClear();
});

describe('resetProgress', () => {
  it('leaves a new game with no notices and saves it', () => {
    resetGameStore(makeState(), [{ kind: 'milestone', id: 'quantumVacuum' }]);
    resetProgress();
    expect(useGameStore.getState().game).toEqual(createInitialState());
    expect(useGameStore.getState().notices).toEqual([]);
    expect(saveNow).toHaveBeenCalledTimes(1);
  });

  it('clears the visual state and skips the running sequence', () => {
    const skip = jest.fn();
    setDirector({ start: jest.fn(), skip, active: () => null, reduced: () => false });
    useUiStore.getState().setSequence('cooling');
    useUiStore.getState().selectEra('quantum');
    useUiStore.getState().requestDevPreview('cooling');
    resetProgress();
    expect(skip).toHaveBeenCalledTimes(1);
    const ui = useUiStore.getState();
    expect(ui.sequence).toBeNull();
    expect(ui.selectedEra).toBeNull();
    expect(ui.devPreview).toBeNull();
    expect(getDirector()).not.toBeNull();
  });

  it('restarts the tutorial and saves its step', () => {
    resetTutorialStore(4);
    resetProgress();
    expect(useTutorialStore.getState().step).toBe(0);
    expect(persistTutorialStep).toHaveBeenCalledWith(0);
  });

  it('forgets the seen animations so the first-time locks come back', () => {
    resetSeenStore(['reveal', 'cooling']);
    resetProgress();
    expect(isSeen('reveal')).toBe(false);
    expect(persistSeenReset).toHaveBeenCalled();
  });
});
