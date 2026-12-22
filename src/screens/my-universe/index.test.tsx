import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useReducedMotion, withTiming } from 'react-native-reanimated';
import { D, ERA_IDS, type EraId, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { MyUniverseScreen, stageHeight } from './index';

const mockCanvas: { renders: number; props: Record<string, any> | null } = {
  renders: 0,
  props: null,
};
const mockPan: { config: Record<string, any> | null } = { config: null };

jest.mock('@/visuals/universe/universe-canvas', () => ({
  UniverseCanvas: (props: Record<string, unknown>) => {
    mockCanvas.renders++;
    mockCanvas.props = props;
    return null;
  },
}));
let mockPathname = '/my-universe';
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  usePathname: () => mockPathname,
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: (config: Record<string, unknown>) => {
    mockPan.config = config;
    return {};
  },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  mockPathname = '/my-universe';
  mockCanvas.renders = 0;
  mockCanvas.props = null;
  jest.mocked(useReducedMotion).mockReturnValue(false);
  jest.mocked(withTiming).mockClear();
  jest.mocked(router.back).mockClear();
  resetGameStore(game('solar'));
});

function game(era: EraId): GameState {
  return { ...makeState({ era }), bigBangDone: true };
}
const pageOf = (era: EraId) => ERA_IDS.indexOf(era) + 1;
const dot = (key: string) => screen.getByTestId(`era-dot-hit-${key}`);
/** El doble de `useAnimatedReaction` corre tras cada render: la pantalla se entera al volver a dibujarse. */
async function goTo(key: string) {
  await fireEvent.press(dot(key));
  await screen.rerender(<MyUniverseScreen />);
}
const pos = () => mockCanvas.props!.pos.get() as number;

describe('MyUniverseScreen', () => {
  it('opens on the current era, on "Cómo era"', async () => {
    await render(<MyUniverseScreen />);
    expect(screen.getByText(es.myUniverse.title)).toBeTruthy();
    expect(screen.getByText(es.era.solar.name)).toBeTruthy();
    expect(screen.getByText(es.era.solar.time)).toBeTruthy();
    const { a, b, c, trivia } = es.myUniverse.facts.solar;
    for (const text of [a.value, b.value, c.value, trivia, es.myUniverse.didYouKnow]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(pos()).toBe(pageOf('solar'));
    expect(mockCanvas.props!.scenes[pageOf('solar')]).toBe('solar');
    expect(mockCanvas.props!.still).toBe(false);
  });

  it('changes date, name and content when a dot is pressed', async () => {
    await render(<MyUniverseScreen />);
    await goTo('quantum');
    expect(screen.getByText(es.era.quantum.name)).toBeTruthy();
    expect(screen.getByText(es.era.quantum.time)).toBeTruthy();
    expect(screen.getByText(es.myUniverse.facts.quantum.a.value)).toBeTruthy();
    expect(screen.queryByText(es.myUniverse.facts.solar.a.value)).toBeNull();
    await goTo('bigBang');
    expect(screen.getByText(es.timeline.bigBang.name)).toBeTruthy();
    expect(screen.getByText(es.timeline.bigBang.time)).toBeTruthy();
  });

  it('jumps to a far dot without walking through the pages between', async () => {
    await render(<MyUniverseScreen />);
    jest.mocked(withTiming).mockClear();
    await fireEvent.press(dot('quantum'));
    const targets = jest.mocked(withTiming).mock.calls.map((call) => call[0] as number);
    const from = pageOf('solar');
    const to = pageOf('quantum');
    expect(targets).toHaveLength(3);
    expect(targets[0]).toBeCloseTo(from - 0.49);
    expect(targets[1]).toBeCloseTo(to + 0.49);
    expect(targets[2]).toBe(to);
    expect(pos()).toBe(to);
  });

  it('keeps "Tu historia" across eras and forgets it when closed', async () => {
    const view = await render(<MyUniverseScreen />);
    await fireEvent.press(screen.getByText(es.myUniverse.tab.history));
    expect(screen.getByText(es.myUniverse.thisUniverse)).toBeTruthy();
    await goTo('quantum');
    expect(screen.getByText(es.myUniverse.caught.quantum)).toBeTruthy();
    await view.unmount();
    await render(<MyUniverseScreen />);
    expect(screen.queryByText(es.myUniverse.thisUniverse)).toBeNull();
    expect(screen.getByText(es.myUniverse.didYouKnow)).toBeTruthy();
  });

  it('hides everything but the date of an undiscovered era', async () => {
    await render(<MyUniverseScreen />);
    await goTo('planet');
    expect(screen.getByText(es.era.planet.time)).toBeTruthy();
    expect(screen.getByText(es.timeline.unknownName)).toBeTruthy();
    expect(screen.getByText(es.timeline.unknownSummary)).toBeTruthy();
    expect(screen.getByText('?', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryByText(es.myUniverse.didYouKnow)).toBeNull();
    expect(screen.queryByText(es.era.planet.name, { exact: false })).toBeNull();
    expect(screen.queryByLabelText(new RegExp(es.era.planet.name))).toBeNull();
    expect(mockCanvas.props!.scenes[pageOf('planet')]).toBe('unknown');
    // Su puntito la nombra solo por la fecha.
    expect(dot('planet').props.accessibilityLabel).toBe(
      es.timeline.dotA11yUnknown.replace('{{time}}', es.era.planet.time),
    );
    expect(mockCanvas.props!.scenes[0]).toBe('bigBang');
  });

  it('keeps the same scenes array between renders', async () => {
    await render(<MyUniverseScreen />);
    const scenes = mockCanvas.props!.scenes;
    await goTo('quantum');
    expect(mockCanvas.props!.scenes).toBe(scenes);
  });

  it('follows the finger and settles on a whole page', async () => {
    await render(<MyUniverseScreen />);
    const { width } = renderedWindow();
    const pan = mockPan.config!;
    expect(pan.activeOffsetX).toEqual([-12, 12]);
    expect(pan.failOffsetY).toEqual([-12, 12]);
    await act(async () => {
      pan.onActivate();
      pan.onUpdate({ translationX: -width * 0.6 });
    });
    expect(pos()).toBeCloseTo(pageOf('solar') + 0.6);
    await act(async () => {
      pan.onDeactivate({ velocityX: 0 });
      pan.onFinalize();
    });
    expect(pos()).toBe(pageOf('solar') + 1);
    expect(jest.mocked(withTiming).mock.lastCall![1]).toMatchObject({ duration: 320 });
  });

  it('also settles when the gesture ends without deactivating', async () => {
    await render(<MyUniverseScreen />);
    const pan = mockPan.config!;
    await act(async () => {
      pan.onActivate();
      pan.onUpdate({ translationX: -renderedWindow().width * 0.3 });
      pan.onFinalize();
    });
    expect(pos()).toBe(pageOf('solar'));
  });

  it('does not animate with reduced motion', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(<MyUniverseScreen />);
    expect(mockCanvas.props!.still).toBe(true);
    await goTo('quantum');
    expect(pos()).toBe(pageOf('quantum'));
    expect(withTiming).not.toHaveBeenCalled();
  });

  it('does not render again on a tick that changes nothing shown', async () => {
    await render(<MyUniverseScreen />);
    const before = mockCanvas.renders;
    const next = game('solar');
    await act(async () =>
      resetGameStore({ ...next, resources: { ...next.resources, energy: D(5) } }),
    );
    expect(mockCanvas.renders).toBe(before);
    await act(async () => resetGameStore(game('planet')));
    expect(mockCanvas.renders).toBeGreaterThan(before);
  });

  it('gives the canvas the box of the scene zone', async () => {
    await render(<MyUniverseScreen />);
    const layout = { x: 0, y: 66, width: 360, height: 262 };
    await fireEvent(screen.getByTestId('my-universe-stage'), 'layout', {
      nativeEvent: { layout },
    });
    expect(mockCanvas.props!.area.get()).toEqual(layout);
    const stage = StyleSheet.flatten(screen.getByTestId('my-universe-stage').props.style as never);
    expect(stage.height).toBe(stageHeight(renderedWindow().height));
  });

  it('shrinks the scene zone before the cards, between 174 and 348 dp', () => {
    expect(stageHeight(400)).toBe(174);
    expect(stageHeight(724)).toBe(262);
    expect(stageHeight(2000)).toBe(348);
  });

  it('caps the font scale of the fixed texts, not of the cards', async () => {
    await render(<MyUniverseScreen />);
    for (const text of [
      es.timeline.back,
      es.myUniverse.title,
      es.era.solar.time,
      es.era.solar.name,
      es.myUniverse.tab.facts,
      es.myUniverse.tab.history,
    ]) {
      expect(screen.getByText(text).props.maxFontSizeMultiplier).toBe(1.3);
    }
    const trivia = screen.getByText(es.myUniverse.facts.solar.trivia);
    expect(trivia.props.maxFontSizeMultiplier).toBeUndefined();
  });

  it('does not scale the "?" of an undiscovered era', async () => {
    await render(<MyUniverseScreen />);
    await goTo('planet');
    const mark = screen.getByText('?', { includeHiddenElements: true });
    expect(mark.props.allowFontScaling).toBe(false);
  });

  it('goes back once even if pressed twice', async () => {
    await render(<MyUniverseScreen />);
    const back = screen.getByRole('button', { name: es.timeline.backA11y });
    await fireEvent.press(back);
    await fireEvent.press(back);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('pauses the canvas while the full list covers it', async () => {
    const view = await render(<MyUniverseScreen />);
    expect(mockCanvas.props!.active).toBe(true);
    mockPathname = '/my-universe/all';
    await view.rerender(<MyUniverseScreen />);
    expect(mockCanvas.props!.active).toBe(false);
    mockPathname = '/my-universe';
    await view.rerender(<MyUniverseScreen />);
    expect(mockCanvas.props!.active).toBe(true);
  });

  it('goes back', async () => {
    await render(<MyUniverseScreen />);
    const back = screen.getByRole('button', { name: es.timeline.backA11y });
    expect(StyleSheet.flatten(back.props.style as never).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(back);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

/** La ventana que ve la pantalla en las pruebas. */
function renderedWindow(): { width: number; height: number } {
  const { Dimensions } = require('react-native') as typeof import('react-native');
  return Dimensions.get('window');
}
