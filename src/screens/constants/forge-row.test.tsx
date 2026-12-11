import { fireEvent, render, screen } from '@testing-library/react-native';
import { D, TIERED_UPGRADES, buyTier, tierValue } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { ForgeRow } from './forge-row';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn() },
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const tiers = TIERED_UPGRADES.stellarForge.tiers;
const fmt = (value: unknown, mode?: 'ceil') => formatNumber(D(value as number), ',', mode);

/** Forja en `level` comprada con la acción real; `left` Singularidades de sobra. */
function forged(level: number, left: number) {
  const total = tiers.reduce((sum, tier) => sum.add(tier.cost), D(left));
  let state = makeState({ prestige: { singularities: total } });
  for (let i = 0; i < level; i++) state = buyTier(state, 'stellarForge');
  return state;
}

describe('ForgeRow', () => {
  it('at level 0 shows the ceiling without forge and the first tier', async () => {
    resetGameStore(forged(0, 0));
    await render(<ForgeRow />);
    expect(
      screen.getByText(
        es.constants.forge.level
          .replace('{{value}}', '0')
          .replace('{{total}}', String(tiers.length)),
      ),
    ).toBeTruthy();
    // Sin Forja el techo es el valor base de tierValue.
    const base = fmt(tierValue(makeState(), 'stellarForge', 1));
    expect(screen.getByText(es.constants.forge.ceiling.replace('{{value}}', base))).toBeTruthy();
    expect(
      screen.getByText(es.constants.forge.nextCeiling.replace('{{value}}', fmt(tiers[0].value))),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.forge.buy.replace('{{value}}', fmt(tiers[0].cost, 'ceil'))),
    ).toBeTruthy();
  });

  it('buys the next level when affordable', async () => {
    resetGameStore(forged(0, 0));
    await render(<ForgeRow />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.stellarForge).toBe(1);
    expect(
      screen.getByText(es.constants.forge.ceiling.replace('{{value}}', fmt(tiers[0].value))),
    ).toBeTruthy();
  });

  it('does not buy without enough Singularities', async () => {
    resetGameStore(makeState());
    await render(<ForgeRow />);
    expect(screen.getByRole('button').props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.stellarForge).toBe(0);
  });

  it('shows an intermediate level and its next cost', async () => {
    resetGameStore(forged(1, 0));
    await render(<ForgeRow />);
    expect(
      screen.getByText(es.constants.forge.ceiling.replace('{{value}}', fmt(tiers[0].value))),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.forge.buy.replace('{{value}}', fmt(tiers[1].cost, 'ceil'))),
    ).toBeTruthy();
  });

  it('at the maximum level there is no button', async () => {
    resetGameStore(forged(tiers.length, 0));
    await render(<ForgeRow />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(es.constants.forge.max)).toBeTruthy();
    expect(
      screen.getByText(
        es.constants.forge.ceiling.replace('{{value}}', fmt(tiers[tiers.length - 1].value)),
      ),
    ).toBeTruthy();
  });
});
