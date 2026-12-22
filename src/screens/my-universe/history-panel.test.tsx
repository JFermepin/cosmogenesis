import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import {
  D,
  FINAL_PROJECT,
  GENERATORS_BY_ERA,
  PROJECTS,
  ERAS,
  UPGRADES_BY_ERA,
  type GameState,
  type UniverseRecord,
} from '@/engine';
import { gateUpgrades, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { HistoryPanel } from './history-panel';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

beforeAll(() => setLanguage('es'));
beforeEach(() => jest.mocked(router.push).mockClear());

const record = (number: number): UniverseRecord => ({
  number,
  archetype: null,
  era: 'quantum',
  seconds: number * 60,
  singularities: D(number),
});
const prestige = (crunches: number, history: UniverseRecord[]): GameState =>
  makeState({ prestige: { crunches, history } });
const number = (n: number) => es.myUniverse.universeNumber.replace('{{number}}', String(n));
const start = (text: string) => text.split('{{')[0];

describe('HistoryPanel, Big Bang', () => {
  it('says it is the first universe', async () => {
    resetGameStore(prestige(0, []));
    await render(<HistoryPanel page="bigBang" />);
    expect(screen.getByText(es.myUniverse.yourUniverses)).toBeTruthy();
    expect(screen.getByText(es.myUniverse.firstUniverse)).toBeTruthy();
    expect(screen.queryByText(es.myUniverse.seeAll)).toBeNull();
  });

  it('lists the last three closed universes, newest first', async () => {
    resetGameStore(prestige(4, [1, 2, 3, 4].map(record)));
    await render(<HistoryPanel page="bigBang" />);
    const labels = screen.getAllByTestId('universe-row').map((r) => r.props.accessibilityLabel);
    expect(labels.map((l: string) => l.split(',')[0])).toEqual([number(4), number(3), number(2)]);
    expect(screen.getByText(es.myUniverse.seeAll)).toBeTruthy();
  });

  it('explains the missing record of an older save and still offers the list', async () => {
    resetGameStore(prestige(5, []));
    await render(<HistoryPanel page="bigBang" />);
    expect(screen.getByText(es.myUniverse.unrecorded.replace('{{n}}', '5'))).toBeTruthy();
    expect(screen.getByText(es.myUniverse.seeAll)).toBeTruthy();
    expect(screen.queryByText(es.myUniverse.firstUniverse)).toBeNull();
  });

  it('opens the full list once even if pressed twice', async () => {
    resetGameStore(prestige(1, [record(1)]));
    await render(<HistoryPanel page="bigBang" />);
    const all = screen.getByText(es.myUniverse.seeAll);
    await fireEvent.press(all);
    await fireEvent.press(all);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/my-universe/all');
  });
});

describe('HistoryPanel, an era', () => {
  const width = () =>
    StyleSheet.flatten(screen.getByTestId('my-universe-progress').props.style as never).width;

  it('shows generators, upgrades, caught phenomena and journal entries', async () => {
    const [first, second] = GENERATORS_BY_ERA.quantum;
    const game = makeState({
      era: 'stellar',
      generators: { [first]: 3, [second]: 4 },
      upgrades: [UPGRADES_BY_ERA.quantum[0]],
    });
    resetGameStore({
      ...game,
      prestige: {
        ...game.prestige,
        phenomenaCaught: { ...game.prestige.phenomenaCaught, quantum: 17 },
      },
    });
    await render(<HistoryPanel page="quantum" />);
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText(`1 de ${UPGRADES_BY_ERA.quantum.length}`)).toBeTruthy();
    expect(screen.getByText(es.myUniverse.caught.quantum)).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
    expect(screen.getByText(es.myUniverse.journal)).toBeTruthy();
    // No es la era actual: sin meta.
    expect(screen.queryByTestId('my-universe-progress')).toBeNull();
  });

  it('draws the bar only when the goal is a cost', async () => {
    const cost = ERAS.planet.cost!;
    resetGameStore(
      makeState({
        era: 'solar',
        upgrades: gateUpgrades('solar'),
        resources: { [cost.resource]: D(cost.amount).div(2) },
      }),
    );
    await render(<HistoryPanel page="solar" />);
    expect(screen.getByText(start(es.timeline.next), { exact: false })).toBeTruthy();
    expect(width()).toBe('50%');
  });

  it('lists what is missing without a bar', async () => {
    const upgrades = gateUpgrades('stellar').filter((id) => id !== 'starburst');
    resetGameStore(makeState({ era: 'stellar', upgrades }));
    await render(<HistoryPanel page="stellar" />);
    expect(
      screen.getByText(es.nextEra.missing.replace('{{list}}', es.upgrade.starburst.name)),
    ).toBeTruthy();
    expect(screen.queryByTestId('my-universe-progress')).toBeNull();
  });

  it('shows the lock text when a permanent is missing', async () => {
    resetGameStore(makeState({ era: 'galactic', upgrades: gateUpgrades('galactic') }));
    await render(<HistoryPanel page="galactic" />);
    expect(screen.getByText(start(es.nextEra.locked), { exact: false })).toBeTruthy();
    expect(screen.queryByTestId('my-universe-progress')).toBeNull();
  });

  it('points at the first cell in the last era', async () => {
    const { resource, amount } = PROJECTS[FINAL_PROJECT].cost;
    resetGameStore(makeState({ era: 'livingEarth', resources: { [resource]: D(amount).div(4) } }));
    await render(<HistoryPanel page="livingEarth" />);
    expect(screen.getByText(start(es.myUniverse.finalGoal), { exact: false })).toBeTruthy();
    expect(width()).toBe('25%');
  });

  it('has no goal once the first cell is bought', async () => {
    resetGameStore(makeState({ era: 'livingEarth', projects: [FINAL_PROJECT] }));
    await render(<HistoryPanel page="livingEarth" />);
    expect(screen.queryByTestId('my-universe-progress')).toBeNull();
  });

  it('says it was not reached but keeps the lifetime numbers', async () => {
    const game = makeState({ era: 'quantum' });
    resetGameStore({
      ...game,
      prestige: {
        ...game.prestige,
        phenomenaCaught: { ...game.prestige.phenomenaCaught, solar: 12 },
      },
    });
    await render(<HistoryPanel page="solar" />);
    expect(screen.getByText(es.myUniverse.notReached)).toBeTruthy();
    expect(screen.queryByText(es.myUniverse.generators)).toBeNull();
    expect(screen.getByText('12')).toBeTruthy();
  });

  it('updates when a shown value changes', async () => {
    const [first] = GENERATORS_BY_ERA.quantum;
    resetGameStore(makeState({ era: 'stellar', generators: { [first]: 2 } }));
    await render(<HistoryPanel page="quantum" />);
    await act(async () =>
      resetGameStore(makeState({ era: 'stellar', generators: { [first]: 9 } })),
    );
    expect(screen.getByText('9')).toBeTruthy();
  });
});
