import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ERA_IDS, createInitialState } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { timelinePages } from '@/screens/timeline/timeline-model';
import { resetGameStore } from '@/store/game-store';
import { contemplationBlocked, resetUiStore, useUiStore } from '@/store/ui-store';
import { colors } from '@/theme';
import { EraDots } from './era-dots';
import { EraTitle } from './era-title';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  resetGameStore(createInitialState());
});

// Los puntitos son decorativos: el bot�n ya lleva la etiqueta, as� que est�n ocultos a accesibilidad.
const HIDDEN = { includeHiddenElements: true };

const styleOf = (id: string) =>
  StyleSheet.flatten(screen.getByTestId(`era-dot-${id}`, HIDDEN).props.style as never);

describe('EraTitle', () => {
  it('era title opens the timeline', async () => {
    await render(<EraTitle />);
    expect(useUiStore.getState().timelineOpen).toBe(false);
    fireEvent.press(screen.getByRole('button'));
    expect(useUiStore.getState().timelineOpen).toBe(true);
  });

  it('era title label names the era and the time', async () => {
    await render(<EraTitle />);
    const era = es.era[ERA_IDS[0]].name;
    const label = screen.getByRole('button').props.accessibilityLabel as string;
    expect(label.startsWith(`${era}, `)).toBe(true);
    expect(label.endsWith(es.hud.eraA11y.split('. ')[1])).toBe(true);
    expect(label).toContain(es.hud.sinceBigBang.replace('{{time}}', '').trim());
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

describe('ui store timeline', () => {
  it('contemplation is blocked while the timeline is open', () => {
    expect(contemplationBlocked(useUiStore.getState())).toBe(false);
    useUiStore.getState().setTimelineOpen(true);
    expect(contemplationBlocked(useUiStore.getState())).toBe(true);
    resetUiStore();
    expect(useUiStore.getState().timelineOpen).toBe(false);
  });
});
