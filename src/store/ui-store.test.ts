import { resetUiStore, useUiStore } from './ui-store';

beforeEach(() => resetUiStore());

describe('ui store', () => {
  it('follows the newest era by default', () => {
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('selects an era and goes back to following the newest', () => {
    useUiStore.getState().selectEra('quantum');
    expect(useUiStore.getState().selectedEra).toBe('quantum');
    useUiStore.getState().followNewestEra();
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('dev speed starts at 1 and can change', () => {
    expect(useUiStore.getState().devSpeed).toBe(1);
    useUiStore.getState().setDevSpeed(100);
    expect(useUiStore.getState().devSpeed).toBe(100);
  });

  it('keeps the sheet state and ignores a repeated one', () => {
    expect(useUiStore.getState().sheet).toEqual({ height: 'low', section: 'generate' });
    useUiStore.getState().setSheet({ height: 'mid', section: 'upgrades' });
    expect(useUiStore.getState().sheet).toEqual({ height: 'mid', section: 'upgrades' });
    const listener = jest.fn();
    const unsubscribe = useUiStore.subscribe(listener);
    useUiStore.getState().setSheet({ height: 'mid', section: 'upgrades' });
    useUiStore.getState().setContemplateBlocked(false);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
    useUiStore.getState().setContemplateBlocked(true);
    expect(useUiStore.getState().contemplateBlocked).toBe(true);
  });

  it('actions that change nothing do not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useUiStore.subscribe(listener);
    useUiStore.getState().followNewestEra();
    useUiStore.getState().setDevSpeed(1);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('marks the moment of the last interaction', () => {
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(1_000);
    resetUiStore();
    expect(useUiStore.getState().lastInteractionAt).toBe(1_000);
    now.mockReturnValue(5_000);
    useUiStore.getState().markInteraction();
    expect(useUiStore.getState().lastInteractionAt).toBe(5_000);
    now.mockRestore();
  });
});
