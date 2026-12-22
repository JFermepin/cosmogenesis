import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { D, ERA_IDS, createInitialState } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { timelinePages } from '@/screens/timeline/timeline-model';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { colors, hardShadow, outline } from '@/theme';
import { EraDots } from './era-dots';
import { EraTitle } from './era-title';

jest.setTimeout(30_000);

// Cuenta cuántas veces se renderiza EraDots (el real, envuelto).
const dotsRenders = { count: 0 };
jest.mock('./era-dots', () => {
  const actual = jest.requireActual('./era-dots');
  return {
    EraDots: (props: object) => {
      dotsRenders.count += 1;
      return actual.EraDots(props);
    },
  };
});

let mockPathname = '/';
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  usePathname: () => mockPathname,
}));

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  mockPathname = '/';
  jest.mocked(router.push).mockClear();
  resetUiStore();
  resetGameStore(createInitialState());
});

// Los puntitos son decorativos: el botón ya lleva la etiqueta, así que están ocultos a accesibilidad.
const HIDDEN = { includeHiddenElements: true };

const styleOf = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(`era-dot-${id}`, HIDDEN).props.style as never);

describe('EraTitle', () => {
  it('opens Mi universo, once even if pressed twice', async () => {
    await render(<EraTitle />);
    await fireEvent.press(screen.getByRole('button'));
    await fireEvent.press(screen.getByRole('button'));
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/my-universe');
  });

  it('can be opened again after coming back', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
    const view = await render(<EraTitle />);
    await fireEvent.press(screen.getByRole('button'));
    mockPathname = '/my-universe';
    await view.rerender(<EraTitle />);
    mockPathname = '/';
    await view.rerender(<EraTitle />);
    now.mockReturnValue(10_800);
    await fireEvent.press(screen.getByRole('button'));
    expect(router.push).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });

  it('does nothing away from the main screen', async () => {
    mockPathname = '/settings';
    await render(<EraTitle />);
    await fireEvent.press(screen.getByRole('button'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does nothing during a sequence', async () => {
    useUiStore.getState().setSequence('galaxy');
    await render(<EraTitle />);
    await fireEvent.press(screen.getByRole('button'));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('era title label names the era and the time', async () => {
    await render(<EraTitle />);
    const era = es.era[ERA_IDS[0]].name;
    const label = screen.getByRole('button').props.accessibilityLabel as string;
    // El tiempo cambia con el juego: se compara el resto de la etiqueta, armada con las mismas piezas de i18n.
    const [head, tail] = es.hud.eraA11y.replace('{{era}}', era).split('{{time}}');
    expect(label.startsWith(head)).toBe(true);
    expect(label.endsWith(tail)).toBe(true);
    expect(label).toContain(es.hud.sinceBigBang.replace('{{time}}', '').trim());
  });

  it('draws name and years in two layers: hard shadow behind, outline in front', async () => {
    await render(<EraTitle />);
    for (const id of ['era-title-name', 'era-title-years']) {
      const front = StyleSheet.flatten(screen.getByTestId(id).props.style as never);
      const back = screen.getByTestId(`${id}-back`, HIDDEN);
      const backStyle = StyleSheet.flatten(back.props.style as never);
      expect(front.textShadowRadius).toBe(outline.textShadowRadius);
      expect(front.textShadowOffset).toEqual(outline.textShadowOffset);
      expect(backStyle.textShadowRadius).toBe(hardShadow.textShadowRadius);
      expect(backStyle.textShadowOffset).toEqual(hardShadow.textShadowOffset);
      expect(backStyle.fontSize).toBe(front.fontSize);
      expect(backStyle.textAlignVertical).toBe(front.textAlignVertical);
      expect(back.props.accessibilityElementsHidden).toBe(true);
      expect(back.props.importantForAccessibility).toBe('no-hide-descendants');
    }
  });

  it('hides the dots from screen readers', async () => {
    await render(<EraTitle />);
    let node = screen.getByTestId(`era-dot-${ERA_IDS[0]}`, HIDDEN).parent;
    while (node && node.props.accessibilityElementsHidden !== true) node = node.parent;
    expect(node?.props.accessibilityElementsHidden).toBe(true);
    expect(node?.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('does not rebuild the dots when the game ticks without changing eras', async () => {
    await render(<EraTitle />);
    const before = dotsRenders.count;
    const game = createInitialState();
    game.resources.energy = D(5);
    resetGameStore(game);
    expect(dotsRenders.count).toBe(before);
  });

  it('keeps a touch area of at least 48 dp', async () => {
    await render(<EraTitle />);
    const style = StyleSheet.flatten(screen.getByRole('button').props.style as never);
    expect(style.minHeight).toBeGreaterThanOrEqual(48);
    expect(style.borderLeftWidth).toBe(4);
    expect(style.borderLeftColor).toBe(colors.accent);
  });

  it('shows only the seven eras, not the Big Bang', async () => {
    await render(<EraTitle />);
    for (const id of ERA_IDS) expect(screen.getByTestId(`era-dot-${id}`, HIDDEN)).toBeTruthy();
    expect(screen.queryByTestId('era-dot-bigBang', HIDDEN)).toBeNull();
  });
});

describe('EraDots', () => {
  it('dots mark past, current and future eras', async () => {
    const game = createInitialState();
    game.unlocked.eras = ERA_IDS.slice(0, 3);
    const pages = timelinePages(game);
    await render(<EraDots pages={pages} size="large" />);
    const [first, second, third, fourth] = ERA_IDS;
    expect(styleOf(first).backgroundColor).toBe(colors.textMuted);
    expect(styleOf(second).backgroundColor).toBe(colors.textMuted);
    expect(styleOf(third).backgroundColor).toBe(colors.accent);
    expect(styleOf(fourth).backgroundColor).toBe(colors.border);
    expect(styleOf(third).width).toBeGreaterThan(styleOf(second).width as number);
    expect(styleOf(third).borderColor).toBe(colors.shadow);
    expect(screen.getByTestId('era-dot-bigBang', HIDDEN)).toBeTruthy();
  });
});
