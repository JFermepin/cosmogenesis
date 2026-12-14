import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { D, createInitialState } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { ResourceHero } from './resource-hero';
import { ResourceStrip } from './resource-strip';

jest.setTimeout(30_000);

jest.mock('expo-router', () => ({ useFocusEffect: () => {} }));
// El registro de anclas usa worklets, que en Jest no tienen runtime nativo.
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));

beforeAll(() => setLanguage('es'));

const heightOf = (text: { props: { style?: unknown } }) =>
  StyleSheet.flatten(text.props.style as never)?.height;

async function renderHeroWithGas(amount: number) {
  const game = createInitialState();
  game.resources.gas = D(amount);
  resetGameStore(game);
  await render(<ResourceHero id="gas" />);
  const item = within(screen.getByLabelText(new RegExp(`^${es.resource.gas}:`)));
  return [
    item.getByText(formatNumber(D(amount), ',')),
    item.getByText(es.resourceBar.rate.replace('{{value}}', '0')),
  ];
}

describe('ResourceHero', () => {
  it.each([1.5, 99.99, 123, 999_999, 123_450_000])(
    'keeps the amount and the rate on one line (%d gas)',
    async (amount) => {
      const [value, rate] = await renderHeroWithGas(amount);
      expect(value.props.numberOfLines).toBe(1);
      expect(rate.props.numberOfLines).toBe(1);
    },
  );

  it('gives the amount a fixed height so long numbers do not move the block', async () => {
    const [short] = await renderHeroWithGas(1.5);
    expect(heightOf(short)).toEqual(expect.any(Number));
    const [long] = await renderHeroWithGas(123_450_000);
    expect(heightOf(long)).toBe(heightOf(short));
  });

  it('does not capture touches, so they reach the cosmos', async () => {
    await renderHeroWithGas(10);
    const item = screen.getByLabelText(new RegExp(`^${es.resource.gas}:`));
    expect(item.props.pointerEvents).toBe('none');
  });
});

describe('ResourceStrip', () => {
  it('lists the visible resources of the era except the hero', async () => {
    const game = createInitialState();
    game.resources.gas = D(10);
    game.resources.star = D(5);
    game.resources.carbon = D(3);
    resetGameStore(game);
    await render(<ResourceStrip era="stellar" />);
    expect(screen.queryByText(es.resource.gas)).toBeNull();
    expect(screen.getByText(es.resource.star)).toBeTruthy();
    expect(screen.getByText(es.resource.carbon)).toBeTruthy();
  });

  it('renders nothing when the hero is the only resource', async () => {
    const game = createInitialState();
    game.resources.gas = D(10);
    resetGameStore(game);
    await render(<ResourceStrip era="stellar" />);
    expect(screen.queryByText(es.resource.gas)).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });
});
