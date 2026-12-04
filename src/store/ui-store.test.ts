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
});
