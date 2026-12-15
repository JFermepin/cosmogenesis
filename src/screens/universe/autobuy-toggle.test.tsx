import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { AutobuyToggle } from './autobuy-toggle';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => resetUiStore());

const label = es.universe.autobuyA11y.replace('{{era}}', es.era.quantum.name);

describe('AutobuyToggle', () => {
  it('is hidden until the era has its autobuy upgrade', async () => {
    resetGameStore(makeState({ era: 'quantum' }));
    await render(<AutobuyToggle />);
    expect(screen.queryByLabelText(label)).toBeNull();
    expect(screen.queryByText(es.universe.autobuyNote)).toBeNull();
  });

  it('pressing the whole row turns the era autobuy off and on again', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    expect(screen.getByRole('switch', { name: label })).toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: label }));
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual(['quantum']);
    expect(screen.getByRole('switch', { name: label })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: label }));
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual([]);
    expect(screen.getByRole('switch', { name: label })).toBeChecked();
  });

  it('starts off when the era is already in autobuyOff', async () => {
    resetGameStore(
      makeState({
        era: 'quantum',
        upgrades: ['selfSustainingVacuum'],
        prestige: { autobuyOff: ['quantum'] },
      }),
    );
    await render(<AutobuyToggle />);
    expect(screen.getByRole('switch', { name: label })).not.toBeChecked();
  });

  it('follows the selected era', async () => {
    resetGameStore(
      makeState({
        era: 'nucleosynthesis',
        upgrades: ['selfSustainingVacuum', 'fusionChain'],
        prestige: { autobuyOff: ['quantum'] },
      }),
    );
    await render(<AutobuyToggle />);
    const fusion = es.universe.autobuyA11y.replace('{{era}}', es.era.nucleosynthesis.name);
    expect(screen.getByRole('switch', { name: fusion })).toBeChecked();
    await act(() => useUiStore.getState().selectEra('quantum'));
    expect(screen.getByRole('switch', { name: label })).not.toBeChecked();
  });

  it('exposes a single element to screen readers: the Switch is decorative', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(screen.getAllByLabelText(label)).toHaveLength(1);
  });

  it('explains under the label that it can be turned off', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    expect(screen.getByText(es.universe.autobuy)).toBeTruthy();
    expect(screen.getByText(es.universe.autobuyNote)).toBeTruthy();
  });
});
