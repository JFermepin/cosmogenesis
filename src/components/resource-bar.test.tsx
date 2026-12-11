import { render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { D, createInitialState } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { ResourceBar } from './resource-bar';

jest.setTimeout(30_000);

jest.mock('expo-router', () => ({ useFocusEffect: () => {} }));
// El registro de anclas usa worklets, que en Jest no tienen runtime nativo.
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));

beforeAll(() => setLanguage('es'));

/** Barra de la era Estelar con un saldo de átomos dado. */
async function renderWithAtoms(amount: number) {
  const game = createInitialState();
  game.resources.atom = D(amount);
  resetGameStore(game);
  await render(<ResourceBar era="stellar" />);
  // El ítem es el contenedor accesible cuyo label nombra al recurso.
  const item = within(screen.getByLabelText(new RegExp(`^${es.resource.atom}:`)));
  return [
    item.getByText(es.resource.atom),
    item.getByText(formatNumber(D(amount), ',')),
    item.getByText(es.resourceBar.rate.replace('{{value}}', '0')),
  ];
}

const heightOf = (text: { props: { style?: unknown } }) =>
  StyleSheet.flatten(text.props.style as never)?.height;

describe('ResourceBar', () => {
  it.each([1.5, 99.99, 123, 999_999, 123_450_000])(
    'keeps every line on one line with a fixed height (%d atoms)',
    async (amount) => {
      const [name, value, rate] = await renderWithAtoms(amount);
      for (const line of [name, value, rate]) expect(line.props.numberOfLines).toBe(1);
      // El número y la tasa se achican para entrar: su alto no puede seguir al tamaño de letra.
      expect(heightOf(value)).toEqual(expect.any(Number));
      expect(heightOf(rate)).toEqual(expect.any(Number));
    },
  );

  it('gives the same line heights to short and long numbers', async () => {
    const short = (await renderWithAtoms(1.5)).map(heightOf);
    const long = (await renderWithAtoms(123_450_000)).map(heightOf);
    expect(long).toEqual(short);
  });
});
