import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { UPGRADES, type GameState, type UpgradeId } from '@/engine';
import { makeState, type StateOverrides } from '@/engine/testing';
import { feedback } from '@/audio';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { MechanicCards } from './mechanic-cards';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn(), mechanic: jest.fn() },
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const game = () => useGameStore.getState().game;
const title = (id: UpgradeId) => es.upgrade[id].name;

function load(overrides: StateOverrides, stats: Partial<GameState['stats']> = {}): void {
  const s = makeState(overrides);
  resetGameStore({ ...s, stats: { ...s.stats, ...stats } });
}

describe('MechanicCards', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
  });
  afterEach(() => announce.mockRestore());

  it('shows nothing without the upgrades', async () => {
    load({ era: 'livingEarth' });
    await render(<MechanicCards />);
    expect(screen.toJSON()).toBeNull();
  });

  it('shows every bought mechanic, the newest era first', async () => {
    const bought: UpgradeId[] = [
      'galacticCannibalism',
      'jupiterMigration',
      'plateTectonics',
      'selfCopy',
    ];
    load({ era: 'livingEarth', upgrades: bought });
    await render(<MechanicCards />);
    const tree = JSON.stringify(screen.toJSON());
    const at = bought.map((id) => tree.indexOf(`"${title(id)}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => b - a));
  });

  it('goes away with the Big Crunch', async () => {
    load({
      era: 'galactic',
      upgrades: ['galacticCannibalism'],
      generators: { dwarfGalaxy: 40 },
      starsProduced: 1e10,
    });
    await render(<MechanicCards />);
    expect(screen.getByRole('button')).toBeTruthy();
    await act(async () => useGameStore.getState().bigCrunch());
    expect(screen.toJSON()).toBeNull();
    expect(game().stats.merges).toBe(0);
  });

  describe('merge', () => {
    const upgrades: UpgradeId[] = ['galacticCannibalism'];

    it('says what is missing and does not merge', async () => {
      load({ era: 'galactic', upgrades, generators: { dwarfGalaxy: 14 } });
      await render(<MechanicCards />);
      const button = screen.getByRole('button', {
        name: 'Fusionar galaxias enanas: tenés 14 de 20',
      });
      expect(screen.getByText('Tenés 14 de 20 galaxias enanas')).toBeTruthy();
      expect(button.props.accessibilityState).toEqual({ disabled: true });
      await fireEvent.press(button);
      expect(game().stats.merges).toBe(0);
      expect(feedback.buyFailed).toHaveBeenCalledTimes(1);
      expect(announce).not.toHaveBeenCalled();
    });

    it('merges half of the units, sounds like a milestone and announces it once', async () => {
      load({ era: 'galactic', upgrades, generators: { dwarfGalaxy: 29 } });
      await render(<MechanicCards />);
      expect(screen.getByText('Era galáctica ×1')).toBeTruthy();
      const name = 'Fusionar 14 galaxias enanas: la era galáctica suma 50 %';
      await fireEvent.press(screen.getByRole('button', { name }));
      expect(game().stats.merges).toBe(1);
      expect(game().generators.dwarfGalaxy.toNumber()).toBe(15);
      expect(feedback.mechanic).toHaveBeenCalledTimes(1);
      expect(announce.mock.calls).toEqual([
        ['Fusionaste 14 galaxias enanas. La era galáctica produce ×1,5.'],
      ]);
      expect(screen.getByText('Era galáctica ×1,5')).toBeTruthy();
    });
  });

  describe('orbit', () => {
    const upgrades: UpgradeId[] = ['jupiterMigration'];
    const side = (text: string) => screen.getByRole('radio', { name: new RegExp(`^${text}: `) });

    it('marks the current side and says what each one does', async () => {
      load({ era: 'solar', upgrades });
      await render(<MechanicCards />);
      expect(side(es.mechanic.orbit.inner).props.accessibilityState).toEqual({
        checked: true,
        disabled: false,
      });
      const { accretion, iceLine } = es.generator;
      expect(side(es.mechanic.orbit.outer).props.accessibilityLabel).toBe(
        `${es.mechanic.orbit.outer}: ${iceLine.name} ×2, ${accretion.name} ×0,75`,
      );
    });

    it('moves it, then waits for the cooldown', async () => {
      load({ era: 'solar', upgrades });
      await render(<MechanicCards />);
      await fireEvent.press(side(es.mechanic.orbit.outer));
      expect(game().stats.orbit).toBe('outer');
      expect(feedback.buy).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Podés moverla de nuevo en 60 s')).toBeTruthy();
      expect(side(es.mechanic.orbit.inner).props.accessibilityState).toEqual({
        checked: false,
        disabled: true,
      });
      await fireEvent.press(side(es.mechanic.orbit.inner));
      expect(game().stats.orbit).toBe('outer');
      expect(feedback.buyFailed).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledTimes(1);
    });

    it('does nothing when pressing the side it is already on', async () => {
      load({ era: 'solar', upgrades });
      await render(<MechanicCards />);
      await fireEvent.press(side(es.mechanic.orbit.inner));
      expect(feedback.buy).not.toHaveBeenCalled();
      expect(feedback.buyFailed).not.toHaveBeenCalled();
    });
  });

  describe('pressure', () => {
    const upgrades: UpgradeId[] = ['plateTectonics'];

    it('cannot be released below the minimum', async () => {
      load({ era: 'planet', upgrades }, { pressureSeconds: 59 });
      await render(<MechanicCards />);
      expect(screen.getByText('Presión: 24 %')).toBeTruthy();
      const name = 'Liberar la presión: falta presión';
      await fireEvent.press(screen.getByRole('button', { name }));
      expect(screen.getByText(es.mechanic.pressure.low)).toBeTruthy();
      expect(game().stats.pressureSeconds).toBe(59);
      expect(feedback.buyFailed).toHaveBeenCalledTimes(1);
    });

    it('releases it and announces what it gave', async () => {
      load({ era: 'planet', upgrades }, { pressureSeconds: 120 });
      await render(<MechanicCards />);
      expect(screen.getByText('Liberar · +15 s')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button'));
      expect(game().stats.pressureSeconds).toBe(0);
      expect(feedback.mechanic).toHaveBeenCalledTimes(1);
      expect(announce.mock.calls).toEqual([
        ['Erupción: se adelantaron 15 segundos de producción.'],
      ]);
    });
  });

  it('pays the pressure once on a double tap', async () => {
    load({ era: 'planet', upgrades: ['plateTectonics'] }, { pressureSeconds: 240 });
    await render(<MechanicCards />);
    const press = screen.getByRole('button').props.onClick as () => void;
    // Los dos toques caen antes de que la tarjeta se vuelva a dibujar.
    await act(async () => {
      press();
      press();
    });
    expect(feedback.mechanic).toHaveBeenCalledTimes(1);
    expect(feedback.buyFailed).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  describe('self copy', () => {
    const upgrades: UpgradeId[] = ['selfCopy'];
    const { effect } = UPGRADES.selfCopy;
    const full = effect.type === 'selfCopy' ? effect.fullSeconds : 0;

    it('says how much it multiplies and how long until its maximum', async () => {
      load({ era: 'livingEarth', upgrades }, { copySeconds: full - 370 });
      await render(<MechanicCards />);
      expect(screen.getByText('Llega al máximo en 6:10')).toBeTruthy();
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('says when it is at its maximum', async () => {
      load({ era: 'livingEarth', upgrades }, { copySeconds: full });
      await render(<MechanicCards />);
      expect(screen.getByText('Mundo de ARN ×3')).toBeTruthy();
      expect(screen.getByText(es.mechanic.selfCopy.full)).toBeTruthy();
    });
  });
});
