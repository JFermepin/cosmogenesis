import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { getLastInteractionAt, resetUiStore, useUiStore } from '@/store/ui-store';
import { BottomSheet } from './bottom-sheet';
import { COLLAPSE_DISTANCE, PANEL_MARGIN, sheetScrollY, useFoldMetrics } from './sheet-scroll';
import { contentBottomInset } from './sheet-model';

// El ancla del tutorial arrastra el registro de layout (Reanimated/worklets nativos).
jest.mock('@/tutorial/use-tutorial-anchor', () => ({
  useTutorialAnchor: () => ({ onLayout: () => {} }),
}));

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('@/audio/expo-haptics-player', () => ({ expoHapticsPlayer: { play: jest.fn() } }));
jest.mock('@/screens/constants', () => ({ ConstantsScreen: () => null }));
jest.mock('@/screens/journal', () => ({ JournalScreen: () => null }));
jest.mock('@/screens/universe', () => ({ UniverseScreen: () => null }));
jest.mock('@/screens/upgrades', () => ({ UpgradesScreen: () => null }));
jest.mock('@/components/era-selector', () => ({
  EraSelector: () =>
    require('react').createElement(require('react-native').Text, null, 'era-chips'),
}));
jest.mock('@/components/resource-panel', () => ({
  ResourcePanel: () =>
    require('react').createElement(require('react-native').Text, null, 'resource-panel'),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => resetUiStore());

function handle() {
  return screen.getByLabelText(es.sheet.handle);
}

describe('BottomSheet handle', () => {
  it('declares itself collapsed with the low sheet and expanded otherwise', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    expect(useUiStore.getState().sheet.height).toBe('low');
    expect(handle().props.accessibilityState).toEqual({ expanded: false });
    for (const height of ['mid', 'high'] as const) {
      useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, height });
      await screen.rerender(
        <BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />,
      );
      expect(handle().props.accessibilityState).toEqual({ expanded: true });
    }
  });

  it('counts an accessibility action on the handle as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetUiStore();
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    now.mockReturnValue(9_000);
    await fireEvent(handle(), 'accessibilityAction', { nativeEvent: { actionName: 'expand' } });
    expect(getLastInteractionAt()).toBe(9_000);
    expect(useUiStore.getState().sheet.height).toBe('mid');
    now.mockRestore();
  });

  it('counts choosing a section as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetUiStore();
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    now.mockReturnValue(7_000);
    await fireEvent.press(screen.getByText(es.tabs.journal));
    expect(getLastInteractionAt()).toBe(7_000);
    now.mockRestore();
  });
});

describe('BottomSheet header', () => {
  it('puts the era chips before the resource panel', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('era-chips')).toBeGreaterThan(-1);
    expect(tree.indexOf('era-chips')).toBeLessThan(tree.indexOf('resource-panel'));
  });

  it('resets the collapse when the section changes', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    sheetScrollY.set(40);
    await act(async () => {
      useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, section: 'journal' });
    });
    expect(sheetScrollY.get()).toBe(0);
  });

  it('resets the collapse when the era changes', async () => {
    resetGameStore(makeState({ era: 'stellar' }));
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    sheetScrollY.set(COLLAPSE_DISTANCE);
    await act(async () => {
      useUiStore.getState().selectEra('quantum');
    });
    expect(sheetScrollY.get()).toBe(0);
  });

  it('resets the collapse before the new section is committed', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    sheetScrollY.set(COLLAPSE_DISTANCE);
    let atCommit = -1;
    const real = useUiStore.getState().setSheet;
    jest.spyOn(useUiStore.getState(), 'setSheet').mockImplementation((next) => {
      atCommit = sheetScrollY.get();
      real(next);
    });
    await fireEvent.press(screen.getByText(es.tabs.journal));
    expect(atCommit).toBe(0);
    jest.restoreAllMocks();
  });

  it('keeps the scroll when the era changes while Constants is open (no era chips)', async () => {
    resetGameStore(makeState({ era: 'stellar' }));
    useUiStore.getState().setSheet({ height: 'mid', section: 'constants' });
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    sheetScrollY.set(COLLAPSE_DISTANCE);
    await act(async () => {
      useUiStore.getState().selectEra('quantum');
    });
    expect(sheetScrollY.get()).toBe(COLLAPSE_DISTANCE);
  });
});

describe('BottomSheet fold body', () => {
  it('publishes a body that does not depend on the panel and is 0 without chips', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    // Con el mock del panel la cabecera no mide nada: el cuerpo sale de la hoja menos lo medido.
    expect(useFoldMetrics.getState().body).toBeGreaterThan(0);
    await act(async () => {
      useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, section: 'journal' });
    });
    expect(useFoldMetrics.getState().body).toBe(0);
  });

  it('computes the body exactly from the measured heights', async () => {
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    await fireEvent(screen.getByTestId('sheet-top'), 'layout', {
      nativeEvent: { layout: { width: 360, height: 120 } },
    });
    await fireEvent(screen.getByTestId('sheet-chips', { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { width: 360, height: 50 } },
    });
    const { sheet } = useUiStore.getState();
    const maxHeight = 800 - 80;
    const midOffset = maxHeight - Math.min(Math.round(800 * 0.5), maxHeight);
    const hiddenBelow = contentBottomInset(sheet.height, false, midOffset);
    // Altura − borde de 2 dp − cabecera − chips − 2 márgenes del panel − lo oculto abajo (insets 0).
    expect(useFoldMetrics.getState().body).toBe(
      maxHeight - 2 - 120 - 50 - 2 * PANEL_MARGIN - hiddenBelow,
    );
  });

  it('never publishes a body below the real fractional height', async () => {
    // Chips de 50,6 dp: el cuerpo real es 211,4 y con `round` quedaría 0,4 dp corto.
    await render(<BottomSheet rootHeight={800} hudBottom={80} onLowHeight={jest.fn()} />);
    await fireEvent(screen.getByTestId('sheet-top'), 'layout', {
      nativeEvent: { layout: { width: 360, height: 120 } },
    });
    await fireEvent(screen.getByTestId('sheet-chips', { includeHiddenElements: true }), 'layout', {
      nativeEvent: { layout: { width: 360, height: 50.6 } },
    });
    const { sheet } = useUiStore.getState();
    const maxHeight = 800 - 80;
    const midOffset = maxHeight - Math.min(Math.round(800 * 0.5), maxHeight);
    const hiddenBelow = contentBottomInset(sheet.height, false, midOffset);
    const real = maxHeight - 2 - 120 - 50.6 - 2 * PANEL_MARGIN - hiddenBelow;
    expect(Number.isInteger(real)).toBe(false);
    expect(useFoldMetrics.getState().body).toBeGreaterThanOrEqual(real);
  });
});
