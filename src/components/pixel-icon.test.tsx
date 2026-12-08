import { render, screen } from '@testing-library/react-native';
import { PixelIcon, runsOf } from './pixel-icon';

describe('runsOf', () => {
  it('joins consecutive cells of a row', () => {
    expect(runsOf(['##.#', '....', '.###'])).toEqual([
      { x: 0, y: 0, length: 2 },
      { x: 3, y: 0, length: 1 },
      { x: 1, y: 2, length: 3 },
    ]);
  });
});

describe('PixelIcon', () => {
  it('draws one view per run', async () => {
    await render(<PixelIcon grid={['##.#', '.###']} color="#fff" size={8} testID="icon" />);
    expect(screen.getByTestId('icon', { includeHiddenElements: true }).children).toHaveLength(3);
  });
});
