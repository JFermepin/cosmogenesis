import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { D, OFFLINE_CAP_SECONDS, type OfflineSummary } from '@/engine';
import { makeState } from '@/engine/testing';
import { formatNumber } from '@/utils/format-number';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore, type Notice } from '@/store/game-store';
import { noticesFromPendingEvents } from '@/store/notices';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { NoticeHost } from './notice-host';

// El primer render en frío (sin caché de Jest) tarda varios segundos: transforma React Native.
jest.setTimeout(30_000);

let mockPathname = '/';
jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  router: { navigate: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const era: Notice = { kind: 'era', id: 'nucleosynthesis' };
const nextEra: Notice = { kind: 'era', id: 'stellar' };
const corrupted: Notice = { kind: 'saveCorrupted' };
const eraText = (id: 'nucleosynthesis' | 'stellar') =>
  es.notices.era.replace('{{value}}', es.era[id].name);

const summary = (patch: Partial<OfflineSummary> = {}): OfflineSummary => ({
  seconds: OFFLINE_CAP_SECONDS,
  absentSeconds: 20 * 3600,
  efficiency: D(0.5),
  gains: { energy: D(10) },
  generatorsBought: {},
  eras: [],
  milestones: [],
  ...patch,
});

const queued = () => useGameStore.getState().notices;
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

let screenReader = false;
beforeAll(() => setLanguage('es'));
beforeEach(() => {
  jest.useFakeTimers();
  mockPathname = '/';
  screenReader = false;
  jest
    .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
    .mockImplementation(() => Promise.resolve(screenReader));
  resetGameStore();
  resetUiStore();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function show(...notices: Notice[]) {
  resetGameStore(undefined, notices);
  return render(<NoticeHost />);
}

describe('NoticeHost queue', () => {
  it('while paused (the startup logo) shows nothing and keeps the queue, then shows it', async () => {
    resetGameStore(undefined, [era]);
    const { rerender } = await render(<NoticeHost paused />);
    expect(screen.queryByText(eraText('nucleosynthesis'))).toBeNull();
    expect(queued()).toHaveLength(1);
    await rerender(<NoticeHost paused={false} />);
    expect(screen.getByText(eraText('nucleosynthesis'))).toBeTruthy();
  });

  it('shows only the first notice and the next one after dismissing it', async () => {
    await show(era, nextEra);
    expect(screen.getByText(eraText('nucleosynthesis'))).toBeOnTheScreen();
    expect(screen.queryByText(eraText('stellar'))).toBeNull();
    await fireEvent.press(screen.getByText(eraText('nucleosynthesis')));
    expect(screen.getByText(eraText('stellar'))).toBeOnTheScreen();
    expect(queued()).toEqual([nextEra]);
  });

  it('a modal waits for the player, and the toast behind it waits for the modal', async () => {
    await show(corrupted, era);
    await wait(60_000);
    expect(queued()).toEqual([corrupted, era]);
    await fireEvent.press(screen.getByText(es.saveCorrupted.action));
    expect(screen.getByText(eraText('nucleosynthesis'))).toBeOnTheScreen();
  });

  it('tells the player that saving is blocked', async () => {
    await show({ kind: 'saveBlocked' });
    expect(screen.getByText(es.saveBlocked.title)).toBeOnTheScreen();
    expect(screen.getByText(es.saveBlocked.body)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(es.saveBlocked.action));
    expect(queued()).toEqual([]);
  });
});

describe('NoticeHost toast timer', () => {
  it('dismisses a toast after 3.5 s', async () => {
    await show(era);
    await wait(3499);
    expect(queued()).toEqual([era]);
    await wait(1);
    expect(queued()).toEqual([]);
  });

  it('gives each toast its full time', async () => {
    await show(era, nextEra);
    await wait(3500);
    await wait(3499);
    expect(queued()).toEqual([nextEra]);
    await wait(1);
    expect(queued()).toEqual([]);
  });

  it('waits 10 s with a screen reader', async () => {
    screenReader = true;
    await show(era);
    await wait(9999);
    expect(queued()).toEqual([era]);
    await wait(1);
    expect(queued()).toEqual([]);
  });
});

describe.each(['/settings', '/perf', '/my-universe', '/my-universe/all'])(
  'NoticeHost on %s',
  (path) => {
    it('holds the queue, without running any timer, until leaving', async () => {
      mockPathname = path;
      const view = await show(era);
      await wait(60_000);
      expect(screen.queryByText(eraText('nucleosynthesis'))).toBeNull();
      expect(queued()).toEqual([era]);
      mockPathname = '/';
      await view.rerender(<NoticeHost />);
      expect(screen.getByText(eraText('nucleosynthesis'))).toBeOnTheScreen();
    });

    it('holds modals too', async () => {
      mockPathname = path;
      await show(corrupted);
      expect(screen.queryByText(es.saveCorrupted.title)).toBeNull();
    });
  },
);

describe('offline summary', () => {
  it('names the cap as "8 h"', async () => {
    await show({ kind: 'offline', summary: summary() });
    expect(screen.getByText(es.offline.capped.replace('{{value}}', '8 h'))).toBeOnTheScreen();
  });

  it('lists only the current era resources', async () => {
    resetGameStore(makeState({ era: 'nucleosynthesis' }), [
      { kind: 'offline', summary: summary({ gains: { energy: D(10), hydrogen: D(25) } }) },
    ]);
    await render(<NoticeHost />);
    const line = (value: number, resource: string) =>
      es.offline.gain
        .replace('{{value}}', formatNumber(D(value), ',', 'floor'))
        .replace('{{resource}}', resource);
    expect(screen.getByText(line(25, es.resource.hydrogen))).toBeOnTheScreen();
    expect(screen.queryByText(line(10, es.resource.energy))).toBeNull();
  });

  it('says nothing when only old eras gained', async () => {
    resetGameStore(makeState({ era: 'nucleosynthesis' }), [
      { kind: 'offline', summary: summary({ gains: { energy: D(10) } }) },
    ]);
    await render(<NoticeHost />);
    expect(screen.getByText(es.offline.nothing)).toBeOnTheScreen();
  });

  it('shows the autobuy line when it bought generators', async () => {
    await show({
      kind: 'offline',
      summary: summary({ generatorsBought: { fluctuation: D(7), confinement: D(5) } }),
    });
    const text = es.offline.autobuy.replace('{{value}}', formatNumber(D(12), ',', 'floor'));
    expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('does not say nothing was produced when autobuy bought things', async () => {
    resetGameStore(makeState({ era: 'nucleosynthesis' }), [
      {
        kind: 'offline',
        summary: summary({ gains: {}, generatorsBought: { fluctuation: D(3) } }),
      },
    ]);
    await render(<NoticeHost />);
    expect(screen.queryByText(es.offline.nothing)).toBeNull();
    expect(
      screen.getByText(es.offline.autobuy.replace('{{value}}', formatNumber(D(3), ',', 'floor'))),
    ).toBeOnTheScreen();
  });

  it('keeps the content on screen while the last modal fades out', async () => {
    await show({ kind: 'offline', summary: summary() });
    await fireEvent.press(screen.getByText(es.offline.action));
    expect(queued()).toEqual([]);
    expect(screen.getByText(es.offline.title)).toBeOnTheScreen();
    await wait(1000);
    expect(screen.queryByText(es.offline.title)).toBeNull();
  });

  it('shows a modal that arrives during the fade', async () => {
    await show(corrupted);
    await fireEvent.press(screen.getByText(es.saveCorrupted.action));
    await act(() => useGameStore.setState({ notices: [{ kind: 'saveBlocked' }] }));
    await wait(1000);
    expect(screen.getByText(es.saveBlocked.title)).toBeOnTheScreen();
  });

  it('closes the modal even if the fade is interrupted', async () => {
    jest.spyOn(Animated, 'timing').mockReturnValue({
      start: (done) => done?.({ finished: false }),
      stop: () => {},
      reset: () => {},
    });
    await show(corrupted);
    await fireEvent.press(screen.getByText(es.saveCorrupted.action));
    expect(screen.queryByText(es.saveCorrupted.title)).toBeNull();
  });

  it('scrolls a long summary and leaves the button outside the scroll', async () => {
    await show({
      kind: 'offline',
      summary: summary({ eras: ['nucleosynthesis', 'stellar'] }),
    });
    const scroll = screen.getByTestId('offline-scroll');
    expect(within(scroll).getByText(eraText('stellar'))).toBeOnTheScreen();
    expect(within(scroll).queryByText(es.offline.action)).toBeNull();
  });

  it('keeps the same scroll view when another absence is merged into it', async () => {
    await show({ kind: 'offline', summary: summary() });
    const before = screen.getByTestId('offline-scroll');
    await act(() =>
      useGameStore.setState({
        notices: [{ kind: 'offline', summary: summary({ absentSeconds: 40 * 3600 }) }],
      }),
    );
    expect(screen.getByTestId('offline-scroll')).toBe(before);
  });
});

describe('NoticeHost and the finale', () => {
  const closing = es.notices.gameComplete;

  it('shows nothing while the finale plays, then the closing screen', async () => {
    useUiStore.setState({ sequence: 'finale' });
    const notices = noticesFromPendingEvents(['firstLife']);
    await show(...notices, era);
    await wait(60_000);
    expect(screen.queryByText(closing.title)).toBeNull();
    expect(screen.queryByText(eraText('nucleosynthesis'))).toBeNull();
    expect(queued()).toEqual([...notices, era]);
    await act(() => useUiStore.setState({ sequence: null }));
    expect(screen.getByText(closing.title)).toBeOnTheScreen();
  });

  it('shows notices as usual during any other sequence', async () => {
    useUiStore.setState({ sequence: 'crunch' });
    await show(era);
    expect(screen.getByText(eraText('nucleosynthesis'))).toBeOnTheScreen();
  });

  it('shows the closing screen for a restored notice, without any sequence', async () => {
    await show(...noticesFromPendingEvents(['firstLife']));
    expect(screen.getByTestId('finale-scroll')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(closing.action));
    expect(queued()).toEqual([]);
  });

  const completed = () => makeState({ starsProduced: D(1e10), generators: { dwarfGalaxy: 1 } });
  const pressModalBack = async () => {
    const [modal] = screen.container.queryAll((node) => node.type === 'Modal');
    await fireEvent(modal, 'requestClose');
  };

  it('starts a new universe once, taking the notice out of the queue', async () => {
    resetGameStore(completed(), noticesFromPendingEvents(['firstLife']));
    await render(<NoticeHost />);
    await fireEvent.press(screen.getByText(closing.newUniverse));
    await fireEvent.press(screen.getByText(closing.newUniverse));
    // El aviso de cierre salió; quedan el crunch y la entrada del diario que trae el primero.
    expect(queued()).toEqual([
      expect.objectContaining({ kind: 'crunch' }),
      { kind: 'milestone', id: 'cyclicUniverse' },
    ]);
    expect(useGameStore.getState().game.prestige.crunches).toBe(1);
  });

  it('after the Back button, the fading screen no longer starts a new universe', async () => {
    resetGameStore(completed(), noticesFromPendingEvents(['firstLife']));
    await render(<NoticeHost />);
    const game = useGameStore.getState().game;
    await pressModalBack();
    await fireEvent.press(screen.getByText(closing.newUniverse));
    expect(queued()).toEqual([]);
    expect(useGameStore.getState().game).toBe(game);
  });

  it('the Back button stays in this universe', async () => {
    await show(...noticesFromPendingEvents(['firstLife']));
    const game = useGameStore.getState().game;
    expect(screen.getByTestId('finale-scroll')).toBeOnTheScreen();
    const [modal] = screen.container.queryAll((node) => node.type === 'Modal');
    await fireEvent(modal, 'requestClose');
    expect(queued()).toEqual([]);
    expect(useGameStore.getState().game).toBe(game);
  });
});

describe('NoticeHost toast position', () => {
  it('places the toast under the measured header', async () => {
    useUiStore.setState({ headerHeight: 80 });
    await show(era);
    const wrap = screen.getByText(eraText('nucleosynthesis')).parent!.parent!;
    expect(StyleSheet.flatten(wrap.props.style).top).toBe(80);
  });
});
