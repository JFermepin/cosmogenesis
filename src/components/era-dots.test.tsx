import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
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
    expect(style.width).toBeGreaterThanOrEqual(21);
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

  it('keeps the decorative mode hidden from screen readers when there is no onSelect', async () => {
    await render(<EraDots pages={pages()} size="small" />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
