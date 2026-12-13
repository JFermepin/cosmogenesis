import { fireEvent, render, screen } from '@testing-library/react-native';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { SectionBar } from './section-bar';

// El ancla del tutorial arrastra el registro de layout (Reanimated/worklets nativos).
jest.mock('@/tutorial/use-tutorial-anchor', () => ({
  useTutorialAnchor: () => ({ onLayout: () => {} }),
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('SectionBar', () => {
  it('shows the 4 sections with their text and marks the selected one', async () => {
    await render(<SectionBar selected="upgrades" onSelect={jest.fn()} constantsBadge={false} />);
    for (const label of [es.tabs.generate, es.tabs.upgrades, es.tabs.constants, es.tabs.journal]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs.map((tab) => tab.props.accessibilityState.selected)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it('calls onSelect with the pressed section', async () => {
    const onSelect = jest.fn();
    await render(<SectionBar selected="generate" onSelect={onSelect} constantsBadge={false} />);
    await fireEvent.press(screen.getByText(es.tabs.journal));
    expect(onSelect).toHaveBeenCalledWith('journal');
  });

  it('shows the dot on Constants only when the crunch unlocks a purchase', async () => {
    const { rerender } = await render(
      <SectionBar selected="generate" onSelect={jest.fn()} constantsBadge={false} />,
    );
    expect(screen.queryByTestId('crunch-dot')).toBeNull();
    await rerender(<SectionBar selected="generate" onSelect={jest.fn()} constantsBadge />);
    expect(screen.getByTestId('crunch-dot')).toBeTruthy();
    expect(screen.getByLabelText(es.tabs.constantsReadyA11y)).toBeTruthy();
  });
});
