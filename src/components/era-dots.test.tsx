import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { spacing } from '@/theme';
import { ERA_IDS, createInitialState } from '@/engine';
import { timelinePages } from '@/screens/timeline/timeline-model';
import { EraDots } from './era-dots';

function pages() {
  const game = createInitialState();
  game.unlocked.eras = ERA_IDS.slice(0, 3);
  return timelinePages(game);
}

describe('EraDots interactive mode', () => {
  it('makes each dot a button of at least 48 dp tall, with its label and selected state', async () => {
    const onSelect = jest.fn();
    await render(
      <EraDots
        pages={pages()}
        size="large"
        selected={2}
        onSelect={onSelect}
        labelFor={(page) => `go ${page.key}`}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(ERA_IDS.length + 1);
    const hit = screen.getByTestId(`era-dot-hit-${ERA_IDS[1]}`);
    const style = StyleSheet.flatten(hit.props.style as never);
    expect(style.height).toBeGreaterThanOrEqual(48);
    expect(style.width).toBe(48);
    expect(hit.props.hitSlop).toBeUndefined();
    expect(hit.props.accessibilityLabel).toBe(`go ${ERA_IDS[1]}`);
    // `selected` vive solo en el botón (el aro blanco va en el puntito).
    expect(screen.getByTestId('era-dot-hit-bigBang').props.accessibilityState.selected).toBe(false);
    expect(screen.getByTestId('era-dot-hit-quantum').props.accessibilityState.selected).toBe(false);
    expect(
      screen.getByTestId('era-dot-hit-nucleosynthesis').props.accessibilityState.selected,
    ).toBe(true);
    expect(screen.getByTestId('era-dot-nucleosynthesis').props.accessibilityState).toBeUndefined();
    await fireEvent.press(hit);
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('makes the dots as wide as fits on a narrow screen', async () => {
    const before = Dimensions.get('window');
    Dimensions.set({ window: { ...before, width: 360 } });
    await render(<EraDots pages={pages()} size="large" onSelect={jest.fn()} />);
    const hit = screen.getByTestId(`era-dot-hit-${ERA_IDS[0]}`);
    const width = StyleSheet.flatten(hit.props.style as never).width;
    expect(width).toBe(Math.min(48, Math.floor((360 - 2 * spacing.md) / (ERA_IDS.length + 1))));
    expect(width).toBeLessThan(48);
    await act(async () => {
      Dimensions.set({ window: before });
    });
  });

  it('keeps the decorative mode hidden from screen readers when there is no onSelect', async () => {
    await render(<EraDots pages={pages()} size="small" />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
