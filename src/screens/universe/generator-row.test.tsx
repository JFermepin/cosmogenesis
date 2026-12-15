import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { D, UPGRADE_IDS, UPGRADES, bulkCost, generatorCost, maxAffordable } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { TUTORIAL_DONE } from '@/tutorial/progress';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { formatNumber } from '@/utils/format-number';
import { GeneratorRow } from './generator-row';

jest.mock('@/visuals/fx/purchase-fx', () => ({ purchaseFx: { buyGenerator: jest.fn() } }));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));
jest.mock('@/visuals/fx/buy-origin', () => ({
  measureBuyOrigin: (_view: unknown, onOrigin: (from: { x: number; y: number }) => void) =>
    onOrigin({ x: 1, y: 2 }),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  // Tutorial terminado: el selector y los lotes están disponibles.
  resetTutorialStore(TUTORIAL_DONE);
  jest.mocked(purchaseFx.buyGenerator).mockClear();
});

const fmt = (value: ReturnType<typeof D>) => formatNumber(value, ',', 'ceil');
const many = (amount: number, cost: string) =>
  es.generators.buyMany
    .replace('{{amount}}', formatNumber(D(amount), ',', undefined))
    .replace('{{cost}}', cost)
    .replace('{{resource}}', es.resource.energy);

describe('GeneratorRow buy amount', () => {
  it('shows the bulk cost and amount of the selected option', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useUiStore.getState().setBuyAmount(10);
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    expect(screen.getByText(many(10, fmt(bulkCost(game, 'fluctuation', 10))))).toBeTruthy();
  });

  it('with max shows exactly the units it would buy', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useUiStore.getState().setBuyAmount('max');
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    const n = maxAffordable(game, 'fluctuation');
    expect(screen.getByText(many(n, fmt(bulkCost(game, 'fluctuation', n))))).toBeTruthy();
  });

  it('keeps the single-unit label at x1', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    expect(screen.queryByText(/Comprar ×/)).toBeNull();
  });

  it('x10 without balance for ten is not ready and is all or nothing', async () => {
    // Alcanza para 1 pero no para 10.
    const state = makeState();
    const energy = generatorCost(state, 'fluctuation').mul(2);
    resetGameStore(makeState({ resources: { energy } }));
    useUiStore.getState().setBuyAmount(10);
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    const label = es.generators.buyManyA11y
      .replace('{{amount}}', '10')
      .replace('{{name}}', es.generator.fluctuation.name)
      .replace('{{cost}}', fmt(bulkCost(game, 'fluctuation', 10)))
      .replace('{{resource}}', es.resource.energy);
    const button = screen.getByLabelText(label);
    expect(button.props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(button);
    expect(purchaseFx.buyGenerator).toHaveBeenCalledWith(
      'fluctuation',
      { x: 1, y: 2 },
      expect.any(Function),
      10,
    );
  });

  it('max with nothing affordable shows the cost of one and is not ready', async () => {
    resetGameStore(makeState());
    useUiStore.getState().setBuyAmount('max');
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const game = useGameStore.getState().game;
    const text = es.generators.buy
      .replace('{{cost}}', fmt(generatorCost(game, 'fluctuation')))
      .replace('{{resource}}', es.resource.energy);
    expect(screen.getByText(text)).toBeTruthy();
    const button = screen.getByRole('button', {
      name: es.generators.buyA11y
        .replace('{{name}}', es.generator.fluctuation.name)
        .replace('{{cost}}', fmt(generatorCost(game, 'fluctuation')))
        .replace('{{resource}}', es.resource.energy),
    });
    expect(button.props.accessibilityState).toEqual({ disabled: true });
  });

  it('passes the chosen amount to the purchase on tap', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useUiStore.getState().setBuyAmount('max');
    await render(<GeneratorRow id="fluctuation" index={0} />);
    await fireEvent.press(screen.getAllByRole('button')[0]);
    expect(purchaseFx.buyGenerator).toHaveBeenCalledWith(
      'fluctuation',
      { x: 1, y: 2 },
      expect.any(Function),
      'max',
    );
  });

  it('buys and shows one at a time during the tutorial, whatever was chosen', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    resetTutorialStore(1);
    useUiStore.getState().setBuyAmount(10);
    await render(<GeneratorRow id="fluctuation" index={0} />);
    expect(screen.queryByText(/Comprar ×/)).toBeNull();
    await fireEvent.press(screen.getAllByRole('button')[0]);
    expect(purchaseFx.buyGenerator).toHaveBeenCalledWith(
      'fluctuation',
      { x: 1, y: 2 },
      expect.any(Function),
      1,
    );
    // Lo elegido sigue guardado.
    expect(useUiStore.getState().buyAmount).toBe(10);
  });
});

describe('GeneratorRow with autobuy', () => {
  // La mejora de autocompra de la era cuántica, leída del contenido.
  const autobuyUpgrade = UPGRADE_IDS.find(
    (id) => UPGRADES[id].effect.type === 'autobuy' && UPGRADES[id].era === 'quantum',
  )!;

  it('shows the Auto indicator instead of the buy button while autobuy is on', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 }, upgrades: [autobuyUpgrade] }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    expect(screen.getByText(es.generators.auto)).toBeTruthy();
    expect(screen.getByText(es.generators.autoNote)).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(
      screen.getByLabelText(
        es.generators.autoA11y.replace('{{name}}', es.generator.fluctuation.name),
      ),
    ).toBeTruthy();
  });

  it('brings the buy button back when autobuy is switched off', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 }, upgrades: [autobuyUpgrade] }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    await act(async () => useGameStore.getState().setAutobuy('quantum', false));
    expect(screen.queryByText(es.generators.auto)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('keeps the buy button when the era has no autobuy', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    expect(screen.queryByText(es.generators.auto)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('GeneratorRow Auto indicator layout', () => {
  const autobuyUpgrade = UPGRADE_IDS.find(
    (id) => UPGRADES[id].effect.type === 'autobuy' && UPGRADES[id].era === 'quantum',
  )!;
  const spaceOf = (node: { props: { style?: unknown } }) => {
    const style = StyleSheet.flatten(node.props.style as never) as {
      marginTop?: number;
      minHeight?: number;
    };
    return (style.marginTop ?? 0) + (style.minHeight ?? 0);
  };

  it('takes the same vertical space as the buy button, margin included', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    const withButton = await render(<GeneratorRow id="fluctuation" index={0} />);
    const buttonSpace = spaceOf(screen.getAllByRole('button')[0]);
    await withButton.unmount();
    resetGameStore(makeState({ resources: { energy: 1e6 }, upgrades: [autobuyUpgrade] }));
    await render(<GeneratorRow id="fluctuation" index={0} />);
    const auto = screen.getByLabelText(
      es.generators.autoA11y.replace('{{name}}', es.generator.fluctuation.name),
    );
    expect(spaceOf(auto)).toBe(buttonSpace);
  });
});
