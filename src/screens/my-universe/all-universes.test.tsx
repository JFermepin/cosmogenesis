import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { D, type GameState, type UniverseRecord } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { colors } from '@/theme';
import { AllUniversesScreen } from './all-universes';

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => jest.mocked(router.back).mockClear());

const record = (number: number): UniverseRecord => ({
  number,
  archetype: number === 2 ? 'fiery' : null,
  era: 'quantum',
  seconds: number * 60,
  singularities: D(number * 7),
});
const game = (crunches: number, history: UniverseRecord[], seconds = 120): GameState => {
  const state = makeState({ prestige: { crunches, history } });
  return { ...state, stats: { ...state.stats, playTimeSeconds: seconds } };
};
const number = (n: number) => es.myUniverse.universeNumber.replace('{{number}}', String(n));
const labels = () =>
  screen.getAllByTestId('universe-row').map((r) => r.props.accessibilityLabel as string);
const unrecorded = (n: number) => es.myUniverse.unrecorded.replace('{{n}}', String(n));
const reached = es.myUniverse.reached.replace('{{era}}', es.era.quantum.name);

describe('AllUniversesScreen', () => {
  it('lists the ongoing universe first and then the closed ones, newest first', async () => {
    resetGameStore(game(2, [1, 2].map(record)));
    await render(<AllUniversesScreen />);
    expect(labels()).toEqual([
      [number(3), es.myUniverse.noArchetype, '2 min', reached, es.myUniverse.ongoing].join(', '),
      [
        number(2),
        es.archetype.fiery.name,
        '2 min',
        reached,
        es.myUniverse.singularitiesA11y.replace('{{amount}}', '14'),
      ].join(', '),
      [
        number(1),
        es.myUniverse.noArchetype,
        '1 min',
        reached,
        es.myUniverse.singularitiesA11y.replace('{{amount}}', '7'),
      ].join(', '),
    ]);
    expect(screen.getAllByText(/✦/)).toHaveLength(2);
    expect(
      screen.queryByText(es.myUniverse.unrecorded.split('{{')[0], { exact: false }),
    ).toBeNull();
  });

  it('names the archetype of the ongoing universe', async () => {
    const state = game(0, []);
    resetGameStore({ ...state, prestige: { ...state.prestige, activeArchetype: 'luminous' } });
    await render(<AllUniversesScreen />);
    expect(screen.getByText(es.archetype.luminous.name)).toBeTruthy();
    expect(screen.queryByText(es.myUniverse.noArchetype)).toBeNull();
  });

  it('caps the font scale of the header', async () => {
    resetGameStore(game(0, []));
    await render(<AllUniversesScreen />);
    for (const text of [es.timeline.back, es.myUniverse.yourUniverses]) {
      expect(screen.getByText(text).props.maxFontSizeMultiplier).toBe(1.3);
    }
  });

  it('ends with the universes that left no record', async () => {
    resetGameStore(game(5, [record(5)]));
    await render(<AllUniversesScreen />);
    expect(screen.getByText(unrecorded(4))).toBeTruthy();
    expect(labels()).toHaveLength(2);
  });

  it('keeps the ongoing duration up to date', async () => {
    resetGameStore(game(0, [], 60));
    await render(<AllUniversesScreen />);
    expect(screen.getByText('1 min')).toBeTruthy();
    await act(async () => resetGameStore(game(0, [], 180)));
    expect(screen.getByText('3 min')).toBeTruthy();
  });

  it('has a plain background and goes back once', async () => {
    resetGameStore(game(0, []));
    await render(<AllUniversesScreen />);
    const root = screen.getByTestId('all-universes');
    expect(StyleSheet.flatten(root.props.style as never).backgroundColor).toBe(colors.background);
    expect(screen.getByText(es.myUniverse.yourUniverses)).toBeTruthy();
    const back = screen.getByRole('button', { name: es.timeline.backA11y });
    expect(StyleSheet.flatten(back.props.style as never).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(back);
    await fireEvent.press(back);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
