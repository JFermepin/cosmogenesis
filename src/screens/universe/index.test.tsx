import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { useFoldMetrics } from '@/components/sheet/sheet-scroll';
import { spacing } from '@/theme';
import { UPGRADE_IDS, UPGRADES } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { TUTORIAL_DONE } from '@/tutorial/progress';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { GeneratorRow } from './generator-row';
import { UniverseScreen } from './index';

jest.mock('@/audio', () => ({ feedback: { buy: jest.fn(), buyFailed: jest.fn() } }));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));
jest.mock('@/visuals/fx/purchase-fx', () => ({ purchaseFx: {} }));

jest.mock('./generator-row', () => ({
  GeneratorRow: jest.fn(() => null),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  jest.mocked(GeneratorRow).mockClear();
  resetUiStore();
  resetTutorialStore(TUTORIAL_DONE);
});

const autobuyUpgrade = UPGRADE_IDS.find(
  (id) => UPGRADES[id].effect.type === 'autobuy' && UPGRADES[id].era === 'quantum',
)!;

describe('UniverseScreen', () => {
  it('reserves the floating resource box as top padding of the list', async () => {
    resetGameStore(makeState({}));
    useFoldMetrics.setState({ boxOverflow: 40 });
    try {
      await render(<UniverseScreen />);
      const style = screen.getByTestId('universe-list').props.contentContainerStyle;
      expect(StyleSheet.flatten(style).paddingTop).toBe(spacing.md + 40);
    } finally {
      useFoldMetrics.setState({ boxOverflow: 0 });
    }
  });

  it('puts the autobuy switch before the amount selector, so it does not move when the selector comes and goes', async () => {
    // Autocompra comprada pero apagada: el interruptor y el selector se ven a la vez.
    resetGameStore(
      makeState({ upgrades: [autobuyUpgrade], prestige: { autobuyOff: ['quantum'] } }),
    );
    await render(<UniverseScreen />);
    const tree = JSON.stringify(screen.toJSON());
    const switchAt = tree.indexOf('"accessibilityRole":"switch"');
    const selectorAt = tree.indexOf('"accessibilityRole":"radiogroup"');
    expect(switchAt).toBeGreaterThan(-1);
    expect(selectorAt).toBeGreaterThan(-1);
    expect(switchAt).toBeLessThan(selectorAt);
  });

  it('generators continue the cascade after the mechanic cards', async () => {
    resetGameStore(
      makeState({
        era: 'galactic',
        upgrades: ['galacticCannibalism'],
        generators: { dwarfGalaxy: 40 },
      }),
    );
    await render(<UniverseScreen />);
    const calls = jest.mocked(GeneratorRow).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    // Una sola mecánica en la Galáctica: el primer generador va en el índice 1.
    expect(calls[0][0].index).toBe(1);
  });
});
