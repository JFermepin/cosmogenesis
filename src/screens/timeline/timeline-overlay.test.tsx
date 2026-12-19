import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, FlatList, StyleSheet } from 'react-native';
import { D, ERAS, ERA_IDS, createInitialState, type EraId, type GameState } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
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
  };
}

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  mockPathname = '/';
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
    expect(screen.getByText(es.timeline.solar.summary)).toBeTruthy();
    const card = StyleSheet.flatten(screen.getByTestId('timeline-card-solar').props.style as never);
    expect(card.borderColor).toBe(colors.accent);
    expect(screen.getByText(es.era.solar.time)).toBeTruthy();
  });

  it('undiscovered eras show the mystery name but their time', async () => {
    await render(<TimelineOverlay />);
    await open();
    expect(screen.getAllByText(es.timeline.unknownName).length).toBe(2);
    expect(screen.getAllByText(es.timeline.unknownSummary).length).toBe(2);
    expect(screen.queryByText(es.era.planet.name)).toBeNull();
    expect(screen.queryByText(es.timeline.planet.summary)).toBeNull();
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
    await fireEvent.press(
      screen.getByLabelText(es.timeline.dotA11y.replace('{{name}}', es.era.quantum.name)),
    );
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 1, animated: true });
    scrollToIndex.mockRestore();
    expect(screen.getByTestId('era-dot-solar', HIDDEN)).toBeTruthy();
  });

  it('back button closes', async () => {
    await render(<TimelineOverlay />);
    await open();
    const back = screen.getByRole('button', { name: es.timeline.back });
    expect(StyleSheet.flatten(back.props.style as never).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(back);
    expect(useUiStore.getState().timelineOpen).toBe(false);
    expect(screen.queryByText(es.timeline.back)).toBeNull();
  });

  it('Android back closes it before the sheet', async () => {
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
