import { act, renderHook } from '@testing-library/react-native';
import { createInitialState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { useIdentityPreview } from './identity-preview-store';
import { useIdentityPreviewRequest } from './use-identity-preview';

jest.mock('./visual-bus', () => ({ emitVisual: jest.fn(), cosmosLayout: { set: jest.fn() } }));

const layers = () => useIdentityPreview.getState().scene?.layers ?? null;

describe('useIdentityPreviewRequest', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUiStore();
    resetGameStore(makeState());
  });
  afterEach(() => jest.useRealTimers());

  it('plays the requested preview on the main screen, once, without touching the game', async () => {
    const game = useGameStore.getState().game;
    const { unmount } = await renderHook(() => useIdentityPreviewRequest('/'));
    await act(async () => useUiStore.getState().requestIdentityPreview('reionization'));
    expect(useUiStore.getState().identityPreview).toBeNull();
    expect(layers()).toEqual(['reionization']);
    expect(useGameStore.getState().game).toBe(game);
    await unmount();
    expect(layers()).toBeNull();
  });

  it('waits for the main screen', async () => {
    const view = await renderHook(({ path }: { path: string }) => useIdentityPreviewRequest(path), {
      initialProps: { path: '/settings' },
    });
    await act(async () => useUiStore.getState().requestIdentityPreview('shockWaves'));
    expect(layers()).toBeNull();
    await view.rerender({ path: '/' });
    expect(layers()).toEqual(['shockWaves']);
    await view.unmount();
  });

  it('is dropped in the prologue and cut short by a full screen sequence', async () => {
    resetGameStore(createInitialState());
    const { unmount } = await renderHook(() => useIdentityPreviewRequest('/'));
    await act(async () => useUiStore.getState().requestIdentityPreview('shockWaves'));
    expect(useUiStore.getState().identityPreview).toBeNull();
    expect(layers()).toBeNull();
    await act(async () => resetGameStore(makeState()));
    await act(async () => useUiStore.getState().requestIdentityPreview('shockWaves'));
    expect(layers()).toEqual(['shockWaves']);
    await act(async () => useUiStore.getState().setSequence('cooling'));
    expect(layers()).toBeNull();
    await unmount();
  });
});
