import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { setCanvasFrame, setCosmosZone } from '@/visuals/layout-registry';
import { PHENOMENON_HIT_DP, phenomenonSeed, phenomenonSpot } from '@/visuals/phenomenon-spot';
import { catchPhenomenonAt, tapCosmos } from '@/visuals/tap';
import { getLastInteractionAt, resetUiStore, useUiStore } from '@/store/ui-store';
import { CosmosZone } from './cosmos-zone';

jest.mock('@/visuals/tap', () => ({ tapCosmos: jest.fn(), catchPhenomenonAt: jest.fn() }));
jest.mock('@/visuals/visual-bus', () => ({ cosmosLayout: { set: jest.fn() } }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('CosmosZone', () => {
  it('counts a screen reader activation as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetUiStore();
    resetGameStore(makeState());
    await render(<CosmosZone />);
    now.mockReturnValue(8_000);
    await fireEvent(screen.getByLabelText(es.universe.tap), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(getLastInteractionAt()).toBe(8_000);
    now.mockRestore();
  });
});

/** Cuántica con fenómenos y uno ya visible. */
function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomenon === null; i++) s = tick(s, 1).state;
  if (s.stats.phenomenon === null) throw new Error('no phenomenon');
  return s;
}

const ZONE = { x: 10, y: 100, width: 400, height: 600 };
const catchLabel = es.universe.catchPhenomenon;

/** Centro del fenómeno en coordenadas de ventana, con la zona `zone`. */
function centerOf(game: GameState, zone = ZONE) {
  const p = game.stats.phenomenon!;
  const spot = phenomenonSpot(phenomenonSeed(game.prestige.crunches, p.appearedAt));
  return { x: zone.x + spot.x * zone.width, y: zone.y + spot.y * zone.height };
}

describe('CosmosZone phenomenon button', () => {
  beforeEach(() => {
    jest.mocked(tapCosmos).mockClear();
    jest.mocked(catchPhenomenonAt).mockClear();
    resetUiStore();
    setCanvasFrame({ x: 0, y: 0, width: 420, height: 800 });
    setCosmosZone(ZONE);
  });

  it('appears only while a phenomenon is visible', async () => {
    resetGameStore(makeState());
    await render(<CosmosZone />);
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
    await act(async () => resetGameStore(withPhenomenon()));
    expect(screen.getByLabelText(catchLabel)).toBeTruthy();
  });

  it('is a circle-sized button centered on the drawn phenomenon', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const style = StyleSheet.flatten(screen.getByLabelText(catchLabel).props.style);
    const c = centerOf(game);
    expect(style.left).toBeCloseTo(c.x - PHENOMENON_HIT_DP);
    expect(style.top).toBeCloseTo(c.y - PHENOMENON_HIT_DP);
    expect(style.width).toBe(PHENOMENON_HIT_DP * 2);
    expect(style.height).toBe(PHENOMENON_HIT_DP * 2);
  });

  it('follows the cosmos zone when it changes size', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const next = { x: 10, y: 100, width: 300, height: 400 };
    await act(async () => setCosmosZone(next));
    const style = StyleSheet.flatten(screen.getByLabelText(catchLabel).props.style);
    expect(style.left).toBeCloseTo(centerOf(game, next).x - PHENOMENON_HIT_DP);
    expect(style.top).toBeCloseTo(centerOf(game, next).y - PHENOMENON_HIT_DP);
  });

  it('has no button for a phenomenon that is not drawn: another era on stage or a sequence', async () => {
    const game = withPhenomenon();
    // La escena ya está en otra era: el renderer no dibuja el fenómeno de la anterior.
    resetGameStore({ ...game, unlocked: makeState({ era: 'nucleosynthesis' }).unlocked });
    await render(<CosmosZone />);
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
    await act(async () => resetGameStore(game));
    expect(screen.getByLabelText(catchLabel)).toBeTruthy();
    await act(async () => useUiStore.getState().setSequence('cooling'));
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
  });

  it('a finger press goes through the cosmos tap with window coordinates, center or corner', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const c = centerOf(game);
    const button = screen.getByLabelText(catchLabel);
    await fireEvent(button, 'pressIn', {
      nativeEvent: { locationX: PHENOMENON_HIT_DP, locationY: PHENOMENON_HIT_DP },
    });
    expect(tapCosmos).toHaveBeenLastCalledWith(c.x, c.y);
    // La esquina del cuadrado: la misma entrada, el cosmos decide si es toque normal.
    await fireEvent(button, 'pressIn', { nativeEvent: { locationX: 0, locationY: 0 } });
    expect(tapCosmos).toHaveBeenLastCalledWith(c.x - PHENOMENON_HIT_DP, c.y - PHENOMENON_HIT_DP);
    expect(tapCosmos).toHaveBeenCalledTimes(2);
    expect(catchPhenomenonAt).not.toHaveBeenCalled();
  });

  it('the accessibility action catches it without coordinates and counts as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetGameStore(withPhenomenon());
    await render(<CosmosZone />);
    now.mockReturnValue(9_000);
    await fireEvent(screen.getByLabelText(catchLabel), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(catchPhenomenonAt).toHaveBeenCalledTimes(1);
    expect(catchPhenomenonAt).toHaveBeenCalledWith(null);
    expect(tapCosmos).not.toHaveBeenCalled();
    expect(getLastInteractionAt()).toBe(9_000);
    now.mockRestore();
  });
});
