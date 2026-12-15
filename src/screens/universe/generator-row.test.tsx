import { render, screen } from '@testing-library/react-native';
import { D, bulkCost, maxAffordable } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { formatNumber } from '@/utils/format-number';
import { GeneratorRow } from './generator-row';

jest.mock('@/visuals/fx/purchase-fx', () => ({ purchaseFx: { buyGenerator: jest.fn() } }));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => resetUiStore());

const fmt = (value: ReturnType<typeof D>) => formatNumber(value, ',', 'ceil');

describe('GeneratorRow buy amount', () => {
  it('shows the bulk cost and amount of the selected option', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useUiStore.getState().setBuyAmount(10);
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    const text = es.generators.buyMany
      .replace('{{amount}}', '10')
      .replace('{{cost}}', fmt(bulkCost(game, 'fluctuation', 10)))
      .replace('{{resource}}', es.resource.energy);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('with max shows exactly the units it would buy', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useUiStore.getState().setBuyAmount('max');
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    const n = maxAffordable(game, 'fluctuation');
    const text = es.generators.buyMany
      .replace('{{amount}}', formatNumber(D(n), ',', undefined))
      .replace('{{cost}}', fmt(bulkCost(game, 'fluctuation', n)))
      .replace('{{resource}}', es.resource.energy);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('keeps the single-unit label at x1', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    expect(screen.queryByText(/Comprar ×/)).toBeNull();
  });
});
