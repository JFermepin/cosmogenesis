import { fireEvent, render, screen } from '@testing-library/react-native';
import { PHENOMENON, catchPhenomenon, tap, tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { useFxStore } from '@/visuals/fx/fx-store';
import { setCanvasFrame, setCosmosZone } from '@/visuals/layout-registry';
import { PHENOMENON_HIT_DP } from '@/visuals/phenomenon-spot';
import { emitVisual } from '@/visuals/visual-bus';
import { CosmosZone } from './cosmos-zone';

jest.mock('expo-router', () => ({ usePathname: () => '/' }));

// El camino real: toque → `tapCosmos` → fenómeno. Solo se reemplazan el audio y el bus nativos.
jest.mock('@/audio', () => ({
  feedback: new Proxy({}, { get: () => jest.fn() }),
}));
jest.mock('@/visuals/visual-bus', () => ({
  cosmosLayout: { set: jest.fn() },
  emitVisual: jest.fn(),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const ZONE = { x: 0, y: 100, width: 400, height: 600 };

function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomena.length === 0; i++) s = tick(s, 1).state;
  if (s.stats.phenomena.length === 0) throw new Error('no phenomenon');
  return s;
}

const energy = (s: GameState) => s.resources.energy.toString();

beforeEach(() => {
  resetUiStore();
  useFxStore.setState({ items: [], waitingTitles: [] });
  jest.mocked(emitVisual).mockClear();
  setCanvasFrame({ x: 0, y: 0, width: 400, height: 800 });
  setCosmosZone(ZONE);
});

describe('CosmosZone catching a phenomenon for real', () => {
  it('a press on the center catches it: reward paid, no tap pay and no heat', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    await fireEvent(screen.getByLabelText(es.universe.catchPhenomenon), 'pressIn', {
      nativeEvent: { locationX: PHENOMENON_HIT_DP, locationY: PHENOMENON_HIT_DP },
    });
    const after = useGameStore.getState().game;
    expect(after.prestige.phenomenaCaught.quantum).toBe(1);
    expect(after.stats.phenomena).toEqual([]);
    // Exactamente la recompensa del engine: ni un toque más.
    expect(energy(after)).toBe(energy(catchPhenomenon(game, game.stats.phenomena[0].n)));
    const items = useFxStore.getState().items;
    expect(
      items.some(
        (i) =>
          i.kind === 'float' &&
          i.text === es.fx.phenomenon.replace('{{seconds}}', String(PHENOMENON.rewardSeconds)),
      ),
    ).toBe(true);
    expect(jest.mocked(emitVisual).mock.calls.map(([e]) => e.type)).toEqual(['phenomenonCaught']);
  });

  it('a press on a corner is a normal tap there: the phenomenon stays', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    await fireEvent(screen.getByLabelText(es.universe.catchPhenomenon), 'pressIn', {
      nativeEvent: { locationX: 0, locationY: 0 },
    });
    const after = useGameStore.getState().game;
    expect(after.stats.phenomena).toHaveLength(1);
    expect(after.prestige.phenomenaCaught.quantum).toBe(0);
    expect(energy(after)).toBe(energy(tap(game, 0)));
    expect(jest.mocked(emitVisual).mock.calls.map(([e]) => e.type)).toEqual(['tap']);
  });

  it('the screen reader catches it once and nothing is left to catch', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const button = screen.getByLabelText(es.universe.catchPhenomenon);
    const action = { nativeEvent: { actionName: 'activate' } };
    await fireEvent(button, 'accessibilityAction', action);
    expect(useGameStore.getState().game.prestige.phenomenaCaught.quantum).toBe(1);
    expect(energy(useGameStore.getState().game)).toBe(
      energy(catchPhenomenon(game, game.stats.phenomena[0].n)),
    );
    expect(screen.queryByLabelText(es.universe.catchPhenomenon)).toBeNull();
  });
});
