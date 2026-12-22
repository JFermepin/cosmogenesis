import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { D, MILESTONE_IDS, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { FinaleClosing } from './finale-closing';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));

jest.setTimeout(30_000);

const { gameComplete } = es.notices;
const N = MILESTONE_IDS.length;
/** Todos los hitos menos uno: así la línea no confunde los propios con el total. */
const reached = MILESTONE_IDS.slice(0, N - 1);

const finished = (crunches = 8): GameState => ({
  ...makeState({
    starsProduced: D(1e10),
    generators: { dwarfGalaxy: 1 },
    prestige: { crunches, lifetimeSeconds: 23160 },
  }),
  milestones: reached,
});

const originalBigCrunch = useGameStore.getState().bigCrunch;

beforeAll(() => setLanguage('es'));
beforeEach(() => jest.clearAllMocks());
afterEach(() => useGameStore.setState({ bigCrunch: originalBigCrunch }));

const dataLine = (universes: string) =>
  [
    es.duration.hoursMinutes.replace('{{hours}}', '6').replace('{{minutes}}', '26'),
    universes,
    es.journalScreen.progress
      .replace('{{value}}', String(reached.length))
      .replace('{{total}}', String(N)),
  ].join(' · ');

const button = (name: string) => screen.getByRole('button', { name });
const newUniverse = () => button(gameComplete.newUniverse);

describe('FinaleClosing', () => {
  it('thanks the player and sums up the game', async () => {
    resetGameStore(finished());
    await render(<FinaleClosing onStay={jest.fn()} />);
    expect(screen.getByRole('header', { name: gameComplete.title })).toBeOnTheScreen();
    expect(screen.getByText(gameComplete.body)).toBeOnTheScreen();
    expect(
      screen.getByText(dataLine(gameComplete.universes.replace('{{value}}', '9'))),
    ).toBeOnTheScreen();
    expect(screen.getByText(es.crunch.confirmKeeps)).toBeOnTheScreen();
  });

  it('counts the first universe in singular', async () => {
    resetGameStore(finished(0));
    await render(<FinaleClosing onStay={jest.fn()} />);
    expect(screen.getByText(dataLine(gameComplete.oneUniverse))).toBeOnTheScreen();
  });

  it('keeps the buttons outside the scrolling text', async () => {
    resetGameStore(finished());
    await render(<FinaleClosing onStay={jest.fn()} />);
    const scroll = screen.getByTestId('finale-scroll');
    expect(within(scroll).getByText(gameComplete.body)).toBeOnTheScreen();
    expect(within(scroll).queryByText(gameComplete.action)).toBeNull();
    expect(within(scroll).queryByText(gameComplete.newUniverse)).toBeNull();
  });

  it('stays in this universe without touching the game', async () => {
    const game = finished();
    resetGameStore(game);
    const onStay = jest.fn();
    await render(<FinaleClosing onStay={onStay} />);
    await fireEvent.press(button(gameComplete.action));
    expect(onStay).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(useGameStore.getState().game).toBe(game);
  });

  it('closes, goes to Universe and collapses, in that order and only once', async () => {
    resetGameStore(finished());
    const calls: string[] = [];
    jest.mocked(router.navigate).mockImplementation(() => void calls.push('navigate'));
    useGameStore.setState({
      bigCrunch: () => {
        calls.push('crunch');
        originalBigCrunch();
      },
    });
    await render(<FinaleClosing onStay={() => calls.push('close')} />);
    await fireEvent.press(newUniverse());
    await fireEvent.press(newUniverse());
    expect(calls).toEqual(['close', 'navigate', 'crunch']);
    expect(router.navigate).toHaveBeenCalledWith('/');
    const { game } = useGameStore.getState();
    expect(game.prestige.crunches).toBe(9);
    expect(game.milestones).toEqual(reached);
  });

  it('keeps what it showed while the modal fades out after collapsing', async () => {
    resetGameStore(finished());
    await render(<FinaleClosing onStay={jest.fn()} />);
    await fireEvent.press(newUniverse());
    expect(
      screen.getByText(dataLine(gameComplete.universes.replace('{{value}}', '9'))),
    ).toBeOnTheScreen();
    expect(newUniverse()).toBeOnTheScreen();
  });

  it('explains what is kept below the new universe button, outside the scroll', async () => {
    resetGameStore(finished());
    await render(<FinaleClosing onStay={jest.fn()} />);
    const scroll = screen.getByTestId('finale-scroll');
    expect(within(scroll).queryByText(es.crunch.confirmKeeps)).toBeNull();
    const shown = JSON.stringify(screen.toJSON());
    expect(shown.indexOf(es.crunch.confirmKeeps)).toBeGreaterThan(
      shown.indexOf(gameComplete.newUniverse),
    );
  });

  it('offers no new universe without a Big Crunch available', async () => {
    resetGameStore({ ...makeState(), milestones: reached });
    await render(<FinaleClosing onStay={jest.fn()} />);
    expect(screen.queryByText(gameComplete.newUniverse)).toBeNull();
    expect(screen.queryByText(es.crunch.confirmKeeps)).toBeNull();
    expect(button(gameComplete.action)).toBeOnTheScreen();
  });
});
