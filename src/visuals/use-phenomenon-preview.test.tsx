import { renderHook, act } from '@testing-library/react-native';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { PREVIEW_CATCH_MS, usePreviewPhenomenon } from './phenomenon-preview';
import { usePhenomenonPreview } from './use-phenomenon-preview';
import { emitVisual } from './visual-bus';

jest.mock('./visual-bus', () => ({ emitVisual: jest.fn() }));

describe('usePhenomenonPreview', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUiStore();
    (emitVisual as jest.Mock).mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('a requested preview shows, and still bursts after the request is consumed', async () => {
    const { unmount } = await renderHook(() => usePhenomenonPreview('/'));
    await act(async () => useUiStore.getState().requestPhenomenonPreview('stellar'));
    expect(useUiStore.getState().phenomenonPreview).toBeNull();
    expect(usePreviewPhenomenon.getState().phenomena[0]?.era).toBe('stellar');
    await act(async () => {
      jest.advanceTimersByTime(PREVIEW_CATCH_MS + 10);
    });
    expect(emitVisual).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'stellar' }),
    );
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
    await unmount();
  });

  it('does nothing away from the main screen, and unmounting cancels the preview', async () => {
    const away = await renderHook(() => usePhenomenonPreview('/settings'));
    await act(async () => useUiStore.getState().requestPhenomenonPreview('quantum'));
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
    await away.unmount();
    const main = await renderHook(() => usePhenomenonPreview('/'));
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(usePreviewPhenomenon.getState().phenomena[0]?.era).toBe('quantum');
    await main.unmount();
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
    await act(async () => {
      jest.advanceTimersByTime(PREVIEW_CATCH_MS * 2);
    });
    expect(emitVisual).not.toHaveBeenCalled();
  });
});
