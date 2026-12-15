import { StyleSheet } from 'react-native';
import { act, render, screen, within } from '@testing-library/react-native';
import { D, UPGRADES, UPGRADES_BY_ERA } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { colors } from '@/theme';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { TUTORIAL_DONE } from '@/tutorial/progress';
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
  it('lists available upgrades first and locked ones after, each group in content order', async () => {
    resetGameStore(makeState({}));
    await render(<UpgradesScreen />);
    const unlocked = useGameStore.getState().game.unlocked.upgrades;
    const expected = [
      ...quantum.filter((id) => unlocked.includes(id)),
      ...quantum.filter((id) => !unlocked.includes(id)),
    ];
    const titles = screen.getAllByText(/./).map((n) => n.props.children);
    const positions = expected.map((id) => titles.indexOf(name(id)));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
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

  it('shows the all-bought message when nothing is left', async () => {
    resetGameStore(makeState({ upgrades: [...quantum] }));
    await render(<UpgradesScreen />);
    expect(screen.getByText(es.upgrades.allBought)).toBeTruthy();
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
