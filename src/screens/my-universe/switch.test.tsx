import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { UniverseSwitch } from './switch';

beforeAll(() => setLanguage('es'));

describe('UniverseSwitch', () => {
  it('is two tabs of 48 dp or more that say which one is selected', async () => {
    await render(<UniverseSwitch value="facts" onChange={jest.fn()} />);
    const [facts, history] = screen.getAllByRole('tab');
    expect(facts.props.accessibilityState).toEqual({ selected: true });
    expect(history.props.accessibilityState).toEqual({ selected: false });
    for (const tab of [facts, history]) {
      expect(StyleSheet.flatten(tab.props.style as never).minHeight).toBeGreaterThanOrEqual(48);
    }
    expect(screen.getByText(es.myUniverse.tab.facts)).toBeTruthy();
    expect(screen.getByText(es.myUniverse.tab.history)).toBeTruthy();
  });

  it('lets the tab text shrink with large fonts', async () => {
    await render(<UniverseSwitch value="facts" onChange={jest.fn()} />);
    const text = screen.getByText(es.myUniverse.tab.history);
    expect(StyleSheet.flatten(text.props.style as never).flexShrink).toBe(1);
  });

  it('reports the other side when it is pressed', async () => {
    const onChange = jest.fn();
    await render(<UniverseSwitch value="facts" onChange={onChange} />);
    await fireEvent.press(screen.getByText(es.myUniverse.tab.history));
    expect(onChange).toHaveBeenCalledWith('history');
  });
});
