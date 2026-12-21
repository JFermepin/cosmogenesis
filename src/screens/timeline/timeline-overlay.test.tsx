import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, FlatList, StyleSheet } from 'react-native';
import { D, ERAS, ERA_IDS, createInitialState, type EraId, type GameState } from '@/engine';
import { eraResources, gateUpgrades, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/theme';
import { timelinePages } from './timeline-model';
import { TimelineOverlay } from './timeline-overlay';

let mockPathname = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

const HIDDEN = { includeHiddenElements: true };

function stateAt(era: EraId): GameState {
  const base = createInitialState();
  return {
    ...base,
    bigBangDone: true,
    unlocked: { ...base.unlocked, eras: ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1) },
    // Con las mejoras obligatorias de la era compradas: sin ellas la meta no muestra la barra.
    upgrades: gateUpgrades(era),
  };
}

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  mockPathname = '/';
  jest.mocked(useReducedMotion).mockReturnValue(false);
  resetUiStore();
  resetGameStore(stateAt('solar'));
});

const open = () => act(async () => useUiStore.getState().setTimelineOpen(true));

describe('TimelineOverlay', () => {
  it('renders nothing while closed', async () => {
    await render(<TimelineOverlay />);
    expect(screen.queryByTestId('timeline-veil', HIDDEN)).toBeNull();
    expect(screen.queryByText(es.timeline.back)).toBeNull();
  });

  it('opens on the current era page', async () => {
    const render_ = jest.spyOn(FlatList.prototype, 'render');
    await render(<TimelineOverlay />);
    await open();
    const props = (render_.mock.contexts.at(-1) as FlatList).props;
    render_.mockRestore();
    const pages = timelinePages(stateAt('solar'));
    const index = pages.findIndex((p) => p.state === 'current');
    expect(pages[index].key).toBe('solar');
    expect(props.initialScrollIndex).toBe(index);
    expect(props.pagingEnabled).toBe(true);
    expect(screen.getByText(es.era.solar.name)).toBeTruthy();
    expect(screen.getByText(es.timeline.solar.summary, HIDDEN)).toBeTruthy();
    const card = StyleSheet.flatten(screen.getByTestId('timeline-card-solar').props.style as never);
    expect(card.borderColor).toBe(colors.accent);
    expect(screen.getByText(es.era.solar.time)).toBeTruthy();
  });

  it('undiscovered eras show the mystery name but their time', async () => {
    await render(<TimelineOverlay />);
    await open();
    expect(screen.getAllByText(es.timeline.unknownName).length).toBe(2);
    expect(screen.getAllByText(es.timeline.unknownSummary, HIDDEN).length).toBe(2);
    expect(screen.queryByText(es.era.planet.name)).toBeNull();
    expect(screen.queryByText(es.timeline.planet.summary, HIDDEN)).toBeNull();
    expect(screen.getByText(es.era.planet.time)).toBeTruthy();
    expect(screen.getByText(es.era.livingEarth.time)).toBeTruthy();
  });

  it('current era card shows what the next era needs', async () => {
    const goal = ERAS.planet;
    const game = stateAt('solar');
    resetGameStore({
      ...game,
      resources: { ...game.resources, [goal.cost!.resource]: D(goal.cost!.amount).div(2) },
    });
    await render(<TimelineOverlay />);
    await open();
    expect(screen.getByText(es.timeline.next.split('{{')[0], { exact: false })).toBeTruthy();
    const bar = screen.getByTestId('timeline-progress');
    expect(StyleSheet.flatten(bar.props.style as never).width).toBe('50%');
  });

  it('current era card shows the lock text when a permanent is missing', async () => {
    resetGameStore(stateAt('galactic'));
    await render(<TimelineOverlay />);
    await open();
    expect(screen.getByText(/Necesitás/, { exact: false })).toBeTruthy();
    expect(screen.queryByTestId('timeline-progress')).toBeNull();
  });

  it('current era card lists the missing mandatory upgrades instead of a full bar', async () => {
    const upgrades = gateUpgrades('stellar').filter((id) => id !== 'starburst');
    resetGameStore(makeState({ era: 'stellar', resources: eraResources('galactic'), upgrades }));
    await render(<TimelineOverlay />);
    await open();
    const list = es.upgrade.starburst.name;
    expect(screen.getByText(es.nextEra.missing.replace('{{list}}', list))).toBeTruthy();
    expect(screen.queryByTestId('timeline-progress')).toBeNull();
  });

  it('last era card has no next goal and its line does not continue', async () => {
    resetGameStore(stateAt('livingEarth'));
    await render(<TimelineOverlay />);
    await open();
    expect(screen.queryByText(es.timeline.next.split('{{')[0], { exact: false })).toBeNull();
    expect(screen.queryByTestId('timeline-progress')).toBeNull();
    expect(screen.queryByTestId('timeline-line-right-livingEarth')).toBeNull();
    expect(screen.getByTestId('timeline-line-left-livingEarth')).toBeTruthy();
  });

  it('the current era line is half solid and half dashed', async () => {
    await render(<TimelineOverlay />);
    await open();
    expect(screen.getByTestId('timeline-line-left-solar').props.accessibilityLabel).toBeUndefined();
    const left = StyleSheet.flatten(
      screen.getByTestId('timeline-line-left-solar').props.style as never,
    );
    expect(left.backgroundColor).toBe(colors.textMuted);
    expect(screen.getByTestId('timeline-dash-right-solar')).toBeTruthy();
  });

  it('dots jump to a page and mark the visible one', async () => {
    const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation();
    await render(<TimelineOverlay />);
    await open();
    const quantum = () =>
      screen.getByLabelText(es.timeline.dotA11y.replace('{{name}}', es.era.quantum.name));
    const solar = () =>
      screen.getByLabelText(es.timeline.dotA11y.replace('{{name}}', es.era.solar.name));
    expect(solar().props.accessibilityState.selected).toBe(true);
    expect(quantum().props.accessibilityState.selected).toBe(false);
    await fireEvent.press(quantum());
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: true });
    expect(quantum().props.accessibilityState.selected).toBe(true);
    expect(solar().props.accessibilityState.selected).toBe(false);
    scrollToIndex.mockRestore();
  });

  it('jumps without animating under reduced motion', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation();
    await render(<TimelineOverlay />);
    await open();
    await fireEvent.press(
      screen.getByLabelText(es.timeline.dotA11y.replace('{{name}}', es.era.quantum.name)),
    );
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: false });
    scrollToIndex.mockRestore();
  });

  it('undiscovered dots say the time instead of repeating the mystery name', async () => {
    await render(<TimelineOverlay />);
    await open();
    expect(
      screen.getByLabelText(es.timeline.dotA11yUnknown.replace('{{time}}', es.era.planet.time)),
    ).toBeTruthy();
    expect(
      screen.queryByLabelText(es.timeline.dotA11y.replace('{{name}}', es.timeline.unknownName)),
    ).toBeNull();
  });

  it('only the current page carries the next goal, and the layer is modal', async () => {
    await render(<TimelineOverlay />);
    await open();
    const label = (era: 'quantum' | 'solar') =>
      es.timeline.pageA11y
        .replace('{{name}}', es.era[era].name)
        .replace('{{time}}', es.era[era].time)
        .replace('{{summary}}', es.timeline[era].summary);
    expect(screen.getByLabelText(label('solar'))).toBeTruthy();
    expect(screen.getByText(es.timeline.next.split('{{')[0], { exact: false })).toBeTruthy();
    expect(screen.getByTestId('timeline-root').props.accessibilityViewIsModal).toBe(true);
    expect(screen.getByTestId('timeline-veil').props.collapsable).toBe(false);
  });

  it('a game tick without era changes does not rebuild the list', async () => {
    const renders = jest.spyOn(FlatList.prototype, 'render');
    await render(<TimelineOverlay />);
    await open();
    const before = renders.mock.calls.length;
    const game = stateAt('solar');
    await act(async () =>
      resetGameStore({ ...game, resources: { ...game.resources, energy: D(5) } }),
    );
    expect(renders.mock.calls.length).toBe(before);
    // Una era nueva sí lo reconstruye.
    await act(async () => resetGameStore(stateAt('planet')));
    expect(renders.mock.calls.length).toBeGreaterThan(before);
    renders.mockRestore();
  });

  it('back button closes', async () => {
    await render(<TimelineOverlay />);
    await open();
    const back = screen.getByRole('button', { name: es.timeline.backA11y });
    expect(StyleSheet.flatten(back.props.style as never).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(back);
    expect(useUiStore.getState().timelineOpen).toBe(false);
    expect(screen.queryByText(es.timeline.back)).toBeNull();
  });

  // Ojo: esto solo prueba que el atrás cierra la capa y consume el evento; que gane sobre el de la hoja
  // depende del orden de registro de Android (el último registrado va primero) y no se puede probar acá.
  it('Android back closes the layer and consumes the event', async () => {
    const spy = jest.spyOn(BackHandler, 'addEventListener');
    await render(<TimelineOverlay />);
    expect(spy).not.toHaveBeenCalled();
    await open();
    const handler = spy.mock.lastCall![1] as () => boolean;
    let handled = false;
    await act(async () => {
      handled = handler();
    });
    expect(handled).toBe(true);
    expect(useUiStore.getState().timelineOpen).toBe(false);
    spy.mockRestore();
  });

  it('closes when a sequence starts', async () => {
    await render(<TimelineOverlay />);
    await open();
    expect(useUiStore.getState().timelineOpen).toBe(true);
    await act(async () => useUiStore.getState().setSequence('galaxy'));
    expect(useUiStore.getState().timelineOpen).toBe(false);
    expect(screen.queryByText(es.timeline.back)).toBeNull();
  });

  it('closes when the player leaves the main screen', async () => {
    const view = await render(<TimelineOverlay />);
    await open();
    mockPathname = '/settings';
    await view.rerender(<TimelineOverlay />);
    expect(useUiStore.getState().timelineOpen).toBe(false);
  });
});
