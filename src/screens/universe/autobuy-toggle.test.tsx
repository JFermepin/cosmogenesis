import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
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

  it('starts on and turns the era autobuy off and on again', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    const toggle = screen.getByLabelText(label);
    expect(toggle.props.value).toBe(true);
    await fireEvent(toggle, 'valueChange', false);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual(['quantum']);
    await fireEvent(screen.getByLabelText(label), 'valueChange', true);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual([]);
  });

  it('explains under the label that it can be turned off', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    expect(screen.getByText(es.universe.autobuy)).toBeTruthy();
    expect(screen.getByText(es.universe.autobuyNote)).toBeTruthy();
  });
});
