import { fireEvent, render, screen } from '@testing-library/react-native';
import { PixelButton } from './pixel-button';

jest.setTimeout(30_000);

describe('PixelButton', () => {
  it('sin saldo anuncia disabled pero sigue llamando a onPress', async () => {
    const onPress = jest.fn();
    await render(<PixelButton ready={false} label="Comprar" onPress={onPress} />);
    const button = screen.getByRole('button');
    expect(button.props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('secondary no se anuncia como deshabilitado', async () => {
    const onPress = jest.fn();
    await render(<PixelButton ready secondary label="Cancelar" onPress={onPress} />);
    const button = screen.getByRole('button');
    expect(button.props.accessibilityState?.disabled).toBeFalsy();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders when flash and nope change', async () => {
    const { rerender } = await render(
      <PixelButton ready label="Comprar" onPress={jest.fn()} flash={0} nope={0} />,
    );
    await rerender(<PixelButton ready label="Comprar" onPress={jest.fn()} flash={1} nope={0} />);
    await rerender(<PixelButton ready label="Comprar" onPress={jest.fn()} flash={1} nope={1} />);
    expect(screen.getByRole('button')).toBeOnTheScreen();
  });
});
