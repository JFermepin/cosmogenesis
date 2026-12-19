import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/theme';
import { HighlightText, highlightParts, stripHighlight } from './highlight-text';

jest.setTimeout(30_000);

describe('highlightParts', () => {
  it('splits normal and highlighted runs', () => {
    expect(highlightParts('La acreción produce <hl>×2</hl>.')).toEqual([
      { text: 'La acreción produce ', hl: false },
      { text: '×2', hl: true },
      { text: '.', hl: false },
    ]);
  });

  it('handles several marks and none', () => {
    expect(highlightParts('<hl>a</hl> y <hl>b</hl>')).toEqual([
      { text: 'a', hl: true },
      { text: ' y ', hl: false },
      { text: 'b', hl: true },
    ]);
    expect(highlightParts('sin marcas')).toEqual([{ text: 'sin marcas', hl: false }]);
    expect(highlightParts('')).toEqual([]);
  });

  it('treats an unclosed tag as text', () => {
    expect(highlightParts('x <hl>y')).toEqual([{ text: 'x <hl>y', hl: false }]);
  });
});

describe('stripHighlight', () => {
  it('removes the marks', () => {
    expect(stripHighlight('La acreción produce <hl>×2</hl>.')).toBe('La acreción produce ×2.');
  });
});

describe('HighlightText', () => {
  it('renders the highlighted run in the number color', async () => {
    await render(<HighlightText text="Produce <hl>×2</hl>." style={{ fontSize: 14 }} />);
    const run = screen.getByText('×2');
    expect(StyleSheet.flatten(run.props.style).color).toBe(colors.number);
  });
});
