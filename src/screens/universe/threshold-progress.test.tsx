import { render, screen } from '@testing-library/react-native';
import { D, GENERATOR_THRESHOLDS, THRESHOLD_FACTOR } from '@/engine';
import { formatNumber } from '@/utils/format-number';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ThresholdProgress, thresholdFraction } from './threshold-progress';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('thresholdFraction', () => {
  it('is owned over the next threshold', () => {
    expect(thresholdFraction(5, 10)).toBe(0.5);
  });

  it('is 0 with nothing owned', () => {
    expect(thresholdFraction(0, GENERATOR_THRESHOLDS[0])).toBe(0);
  });

  it('is clamped to [0, 1]', () => {
    expect(thresholdFraction(30, 10)).toBe(1);
    expect(thresholdFraction(-2, 10)).toBe(0);
  });

  it('is 0 for a non-positive or invalid threshold', () => {
    expect(thresholdFraction(3, 0)).toBe(0);
    expect(thresholdFraction(3, Number.NaN)).toBe(0);
  });
});

describe('ThresholdProgress', () => {
  it('shows the next threshold and its factor', async () => {
    const at = GENERATOR_THRESHOLDS[0];
    resetGameStore(makeState({ generators: { fluctuation: D(at - 4) } }));
    await render(<ThresholdProgress id="fluctuation" />);
    const factor = formatNumber(D(THRESHOLD_FACTOR), ',');
    expect(
      screen.getByText(
        es.generators.nextThreshold
          .replace('{{at}}', formatNumber(D(at), ','))
          .replace('{{factor}}', factor),
      ),
    ).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('shows nothing once every threshold was reached', async () => {
    const last = GENERATOR_THRESHOLDS[GENERATOR_THRESHOLDS.length - 1];
    resetGameStore(makeState({ generators: { fluctuation: D(last) } }));
    await render(<ThresholdProgress id="fluctuation" />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/Próximo bono/)).toBeNull();
  });
});
