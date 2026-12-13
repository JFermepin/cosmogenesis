import {
  contemplationBlocked,
  getLastInteractionAt,
  markInteraction,
  resetUiStore,
  useUiStore,
} from './ui-store';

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
    expect(getLastInteractionAt()).toBe(1_000);
    now.mockReturnValue(5_000);
    markInteraction();
    expect(getLastInteractionAt()).toBe(5_000);
    now.mockRestore();
  });
});

describe('sequence', () => {
  it('starts with no sequence and sets and clears it', () => {
    expect(useUiStore.getState().sequence).toBeNull();
    useUiStore.getState().setSequence('cooling');
    expect(useUiStore.getState().sequence).toBe('cooling');
    useUiStore.getState().setSequence(null);
    expect(useUiStore.getState().sequence).toBeNull();
  });

  it('does not notify when the sequence does not change', () => {
    const listener = jest.fn();
    const unsubscribe = useUiStore.subscribe(listener);
    useUiStore.getState().setSequence(null);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('blocks contemplation while a sequence runs', () => {
    expect(contemplationBlocked(useUiStore.getState())).toBe(false);
    useUiStore.getState().setSequence('disk');
    expect(contemplationBlocked(useUiStore.getState())).toBe(true);
    useUiStore.getState().setSequence(null);
    useUiStore.getState().setContemplateBlocked(true);
    expect(contemplationBlocked(useUiStore.getState())).toBe(true);
  });

  it('resets the sequence', () => {
    useUiStore.getState().setSequence('disk');
    resetUiStore();
    expect(useUiStore.getState().sequence).toBeNull();
  });
});

describe('dev preview request', () => {
  it('is consumed only once', () => {
    useUiStore.getState().requestDevPreview('cooling');
    expect(useUiStore.getState().takeDevPreview()).toBe('cooling');
    expect(useUiStore.getState().takeDevPreview()).toBeNull();
  });
});

describe('sheetDragging', () => {
  it('starts false, toggles, and resets', () => {
    expect(useUiStore.getState().sheetDragging).toBe(false);
    useUiStore.getState().setSheetDragging(true);
    expect(useUiStore.getState().sheetDragging).toBe(true);
    resetUiStore();
    expect(useUiStore.getState().sheetDragging).toBe(false);
  });
});
