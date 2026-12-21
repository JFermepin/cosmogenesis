import { StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { stripHighlight } from '@/components/highlight-text';
import { D, UPGRADES, UPGRADES_BY_ERA } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { COLLAPSE_DISTANCE, sheetScrollY, useFoldMetrics } from '@/components/sheet/sheet-scroll';
import { colors, spacing } from '@/theme';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { TUTORIAL_DONE } from '@/tutorial/progress';
import { clearAnchor } from '@/visuals/layout-registry';
import { UpgradesScreen } from './index';

jest.mock('@/visuals/fx/purchase-fx', () => ({ purchaseFx: { buyUpgrade: jest.fn() } }));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));
jest.mock('@/visuals/fx/buy-origin', () => ({
  measureBuyOrigin: (_view: unknown, onOrigin: (from: { x: number; y: number }) => void) =>
    onOrigin({ x: 1, y: 2 }),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  resetTutorialStore(TUTORIAL_DONE);
});

const quantum = UPGRADES_BY_ERA.quantum;
const name = (id: keyof typeof es.upgrade) => es.upgrade[id].name;

describe('UpgradesScreen', () => {
  it('reserves the floating resource box as top padding of the list', async () => {
    resetGameStore(makeState({ era: 'quantum' }));
    useFoldMetrics.setState({ boxOverflow: 40 });
    try {
      await render(<UpgradesScreen />);
      const style = screen.getByTestId('upgrades-list').props.contentContainerStyle;
      expect(StyleSheet.flatten(style).paddingTop).toBe(spacing.md + 40);
    } finally {
      useFoldMetrics.setState({ boxOverflow: 0 });
    }
  });

  describe('min content height to fold the header', () => {
    // Cuerpo B = 600 compartido por panel y lista; tira T = 40: plegada, la lista ve 560 y necesita
    // 560 + COLLAPSE_DISTANCE para llegar al final del plegado.
    const BODY = 600;
    const STRIP = 40;
    const minHeightOf = () =>
      StyleSheet.flatten(screen.getByTestId('upgrades-list').props.contentContainerStyle).minHeight;
    beforeEach(() => {
      resetGameStore(makeState({ era: 'quantum' }));
      useFoldMetrics.setState({ stripHeight: STRIP, body: BODY });
    });
    afterEach(() => {
      useFoldMetrics.setState({ stripHeight: null, body: 0 });
      sheetScrollY.set(0);
    });

    it('is body minus strip plus the collapse distance', async () => {
      await render(<UpgradesScreen />);
      expect(minHeightOf()).toBe(BODY - STRIP + COLLAPSE_DISTANCE);
    });

    it('does not depend on the scroll progress, the list viewport or reduced motion', async () => {
      await render(<UpgradesScreen />);
      const expected = BODY - STRIP + COLLAPSE_DISTANCE;
      for (const y of [0, 20, COLLAPSE_DISTANCE / 2, COLLAPSE_DISTANCE]) {
        sheetScrollY.set(y);
        await fireEvent(screen.getByTestId('upgrades-list'), 'layout', {
          nativeEvent: { layout: { width: 360, height: 400 + y } },
        });
        expect(minHeightOf()).toBe(expected);
      }
      (useReducedMotion as jest.Mock).mockReturnValue(true);
      sheetScrollY.set(COLLAPSE_DISTANCE / 2);
      await fireEvent(screen.getByTestId('upgrades-list'), 'layout', {
        nativeEvent: { layout: { width: 360, height: 430 } },
      });
      expect(minHeightOf()).toBe(expected);
      (useReducedMotion as jest.Mock).mockReturnValue(false);
    });

    it('follows the measured strip height (font scale)', async () => {
      await render(<UpgradesScreen />);
      await act(async () => useFoldMetrics.setState({ stripHeight: 2 * STRIP }));
      expect(minHeightOf()).toBe(BODY - 2 * STRIP + COLLAPSE_DISTANCE);
    });

    it('has no min height without a resource panel', async () => {
      useFoldMetrics.setState({ stripHeight: null });
      await render(<UpgradesScreen />);
      expect(minHeightOf()).toBeUndefined();
    });
  });

  /** Nombres de las mejoras cuánticas, en el orden en que se ven. */
  const shownOrder = () => {
    const names = quantum.map(name);
    return screen
      .getAllByText(/./)
      .map((n) => n.props.children as string)
      .filter((text) => names.includes(text));
  };

  it('keeps every card in content order, whether locked, available or bought', async () => {
    resetGameStore(makeState({ upgrades: ['vacuumResonance', 'redHot'] }));
    await render(<UpgradesScreen />);
    expect(shownOrder()).toEqual(quantum.map(name));
  });

  it('shows a locked upgrade as one accessible element with its hint', async () => {
    resetGameStore(makeState({}));
    await render(<UpgradesScreen />);
    const hint = es.upgrades.unlock.upgrade.replace('{{name}}', name('vacuumResonance'));
    expect(screen.getByText(hint)).toBeTruthy();
    const escaped = hint.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const label = new RegExp(`^Bloqueada: ${name('glowingVacuum')}\\. .+ ${escaped}$`);
    expect(screen.getAllByLabelText(label)).toHaveLength(1);
    expect(screen.getByTestId('lock-glowingVacuum', { includeHiddenElements: true })).toBeTruthy();
  });

  it('shows progress capped at the target for generator conditions', async () => {
    const cond = UPGRADES.quarkCondensation.unlock;
    if (cond.type !== 'generatorAtLeast') throw new Error('content changed');
    const state = makeState({ generators: { [cond.generator]: 2 } });
    // Sin updateUnlocks previo no se desbloquea: lo dejamos bloqueado a propósito.
    resetGameStore({
      ...state,
      unlocked: {
        ...state.unlocked,
        upgrades: state.unlocked.upgrades.filter((id) => id !== 'quarkCondensation'),
      },
    });
    await render(<UpgradesScreen />);
    const text = es.upgrades.unlock.generator
      .replace('{{name}}', es.generator[cond.generator].name)
      .replace(/\{\{target\}\}/g, String(D(cond.count).toNumber()))
      .replace('{{current}}', '2');
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('keeps an unlocked upgrade buyable even if the balance drops', async () => {
    const state = makeState({});
    resetGameStore({
      ...state,
      unlocked: { ...state.unlocked, upgrades: [...state.unlocked.upgrades, 'glowingVacuum'] },
    });
    await render(<UpgradesScreen />);
    expect(screen.queryByTestId('lock-glowingVacuum', { includeHiddenElements: true })).toBeNull();
    expect(
      screen.queryByText(es.upgrades.unlock.upgrade.replace('{{name}}', name('vacuumResonance'))),
    ).toBeNull();
  });

  it('turns a locked card into a buyable one when it unlocks', async () => {
    resetGameStore(makeState({}));
    await render(<UpgradesScreen />);
    expect(screen.getByTestId('lock-glowingVacuum', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => {
      const g = useGameStore.getState().game;
      useGameStore.setState({
        game: {
          ...g,
          unlocked: { ...g.unlocked, upgrades: [...g.unlocked.upgrades, 'glowingVacuum'] },
        },
      });
    });
    expect(screen.queryByTestId('lock-glowingVacuum', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText(name('glowingVacuum'))).toBeTruthy();
  });

  it('marks a bought card in green, with its description and no button', async () => {
    resetGameStore(makeState({ upgrades: ['redHot'] }));
    await render(<UpgradesScreen />);
    const card = screen.getByLabelText(new RegExp(`^Adquirida: ${name('redHot')}\\. .+`));
    expect(within(card).getByText(stripHighlight(es.upgrade.redHot.description))).toBeTruthy();
    expect(screen.queryByLabelText(new RegExp(`^Comprar ${name('redHot')}`))).toBeNull();
    expect(StyleSheet.flatten(card.parent?.props.style)).toMatchObject({
      borderColor: colors.good,
    });
  });

  it('bought card has no bought tag nor check icon', async () => {
    resetGameStore(makeState({ upgrades: ['redHot'] }));
    await render(<UpgradesScreen />);
    expect(screen.queryByText('Ya adquirida')).toBeNull();
    expect(screen.queryByTestId('check-redHot', { includeHiddenElements: true })).toBeNull();
  });

  it('bought card shows the current value in parentheses after the description', async () => {
    resetGameStore(makeState({ upgrades: ['materialization'], generators: { fluctuation: 30 } }));
    await render(<UpgradesScreen />);
    expect(screen.getByText(/\(ahora ×/)).toBeTruthy();
  });

  it('descriptions are read without highlight marks', async () => {
    resetGameStore(makeState({ upgrades: ['materialization'], generators: { fluctuation: 30 } }));
    await render(<UpgradesScreen />);
    const labels = screen
      .getAllByLabelText(/./, { includeHiddenElements: true })
      .map((n) => String(n.props.accessibilityLabel));
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) expect(label).not.toContain('<hl>');
  });

  it('shows what a bought synergy gives now, also in its label, and follows the game', async () => {
    resetGameStore(makeState({ upgrades: ['materialization'], generators: { fluctuation: 30 } }));
    await render(<UpgradesScreen />);
    const label = new RegExp(`^Adquirida: ${name('materialization')}\\. .+ \\(ahora ×1,3\\)$`);
    expect(within(screen.getByLabelText(label)).getByText(/\(ahora ×1,3\)$/)).toBeTruthy();
    await act(async () =>
      resetGameStore(makeState({ upgrades: ['materialization'], generators: { fluctuation: 54 } })),
    );
    expect(screen.getByText(/\(ahora ×1,54\)$/)).toBeTruthy();
  });

  it('keeps the card in place when it is bought', async () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    await render(<UpgradesScreen />);
    expect(screen.queryByText('Ya adquirida')).toBeNull();
    const before = shownOrder();
    await act(async () => useGameStore.getState().buyUpgrade('vacuumResonance'));
    expect(shownOrder()).toEqual(before);
    expect(screen.queryByLabelText(new RegExp(`^Comprar ${name('vacuumResonance')}`))).toBeNull();
    expect(
      screen.getByLabelText(new RegExp(`^Adquirida: ${name('vacuumResonance')}`)),
    ).toBeTruthy();
  });

  it('releases the tutorial anchor when the button goes away', async () => {
    resetTutorialStore(0);
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    await render(<UpgradesScreen />);
    jest.mocked(clearAnchor).mockClear();
    await act(async () => useGameStore.getState().buyUpgrade('vacuumResonance'));
    expect(clearAnchor).toHaveBeenCalledWith('tutorial:buy:vacuumResonance', expect.anything());
  });

  it('keeps the text of a bought card at 4.5:1', async () => {
    resetGameStore(makeState({ upgrades: ['vacuumResonance'] }));
    await render(<UpgradesScreen />);
    const card = screen.getByLabelText(new RegExp(`^Adquirida: ${name('vacuumResonance')}`));
    const alpha = parseInt(colors.surface.slice(7, 9), 16) / 255;
    const surface = [1, 3, 5]
      .map((i) => parseInt(colors.surfaceSolid.slice(i, i + 2), 16))
      .map((c) => Math.round(c * alpha + 255 * (1 - alpha)));
    const surfaceHex = '#' + surface.map((c) => c.toString(16).padStart(2, '0')).join('');
    for (const text of within(card).getAllByText(/./)) {
      const style = StyleSheet.flatten(text.props.style) as { color?: string };
      expect(contrast(style.color ?? colors.text, surfaceHex)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

/** Luminancia relativa (WCAG) de un color #rrggbb. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe('locked upgrade legibility', () => {
  it('keeps every text at 4.5:1 even over a light cosmos, with no global dimming', async () => {
    resetGameStore(makeState({}));
    await render(<UpgradesScreen />);
    const label = new RegExp(`^Bloqueada: ${name('glowingVacuum')}`);
    const card = screen.getByLabelText(label);
    const texts = within(card).getAllByText(/./);
    expect(texts.length).toBe(3);
    // Peor caso: la tarjeta (semitransparente) sobre un fondo claro.
    const alpha = parseInt(colors.surface.slice(7, 9), 16) / 255;
    const surface = [1, 3, 5]
      .map((i) => parseInt(colors.surfaceSolid.slice(i, i + 2), 16))
      .map((c) => Math.round(c * alpha + 255 * (1 - alpha)));
    const surfaceHex = '#' + surface.map((c) => c.toString(16).padStart(2, '0')).join('');
    for (const text of texts) {
      const style = StyleSheet.flatten(text.props.style) as { color?: string };
      expect(contrast(style.color ?? colors.text, surfaceHex)).toBeGreaterThanOrEqual(4.5);
    }
    // Nada atenúa por opacidad (bajaría el contraste): se lee bloqueada por el candado y el título.
    let node: typeof card | null = card;
    while (node) {
      const opacity = (StyleSheet.flatten(node.props.style) as { opacity?: number } | undefined)
        ?.opacity;
      expect(opacity === undefined || opacity === 1).toBe(true);
      node = node.parent;
    }
  });
});
