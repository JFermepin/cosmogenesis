import { fireEvent, render, screen } from '@testing-library/react-native';
import { D, PHENOMENON, TIERED_UPGRADES, buyTier, type DecimalSource } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { FrequencyRow } from './frequency-row';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn() },
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const tiers = TIERED_UPGRADES.phenomenonFrequency.tiers;
const seconds = (value: DecimalSource) =>
  String(Math.round(D(value).mul(PHENOMENON.intervalSeconds).toNumber()));
const cost = (value: DecimalSource) => formatNumber(D(value), ',', 'ceil');

/** Frecuencia en `level` comprada con la acción real; `left` Singularidades de sobra. */
function tuned(level: number, left: number) {
  const total = tiers.reduce((sum, tier) => sum.add(tier.cost), D(left));
  let state = makeState({ prestige: { singularities: total } });
  for (let i = 0; i < level; i++) state = buyTier(state, 'phenomenonFrequency');
  return state;
}

describe('FrequencyRow', () => {
  it('at level 0 shows the base interval and the first tier', async () => {
    resetGameStore(tuned(0, 0));
    await render(<FrequencyRow />);
    expect(
      screen.getByText(
        es.constants.forge.level
          .replace('{{value}}', '0')
          .replace('{{total}}', String(tiers.length)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.frequency.interval.replace('{{value}}', seconds(1))),
    ).toBeTruthy();
    expect(
      screen.getByText(
        es.constants.frequency.nextInterval.replace('{{value}}', seconds(tiers[0].value)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.forge.buy.replace('{{value}}', cost(tiers[0].cost))),
    ).toBeTruthy();
  });

  it('buys the next level when affordable', async () => {
    resetGameStore(tuned(0, 0));
    await render(<FrequencyRow />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.phenomenonFrequency).toBe(1);
    expect(
      screen.getByText(
        es.constants.frequency.interval.replace('{{value}}', seconds(tiers[0].value)),
      ),
    ).toBeTruthy();
  });

  it('does not buy without enough Singularities', async () => {
    resetGameStore(makeState());
    await render(<FrequencyRow />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.phenomenonFrequency).toBe(0);
  });

  it('at the maximum level there is no button', async () => {
    resetGameStore(tuned(tiers.length, 0));
    await render(<FrequencyRow />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(es.constants.forge.max)).toBeTruthy();
  });
});
