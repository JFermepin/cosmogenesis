import { act, render } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
import { FxLayer } from './fx-layer';
import { useFxStore } from './fx-store';

jest.setTimeout(30_000);
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
  scheduleOnUI: (fn: () => void) => fn(),
}));
jest.mock('../layout-registry', () => ({ cosmosZoneTop: () => 100 }));

const at = { x: 10, y: 10 };

beforeEach(() => useFxStore.setState({ items: [], flash: null }));

describe('FxLayer lifecycle', () => {
  it('removes every kind of item when its animation ends, landing a projectile once', async () => {
    const land = jest.fn();
    await render(<FxLayer />);
    await act(async () => {
      const fx = useFxStore.getState();
      fx.add({ kind: 'float', at, text: '+1', size: 26, tone: 'gain' });
      fx.add({ kind: 'float', at, text: '-1', size: 22, tone: 'spend' });
      fx.add({ kind: 'projectile', from: at, to: { x: 50, y: 50 }, land });
      fx.add({ kind: 'title', text: 'Hola', tone: 'era', size: 40 });
    });
    expect(useFxStore.getState().items).toEqual([]);
    expect(land).toHaveBeenCalledTimes(1);
  });

  it('also frees the slot, and lands once, when the animation is cancelled', async () => {
    jest.mocked(withTiming).mockImplementation(((
      value: unknown,
      _c: unknown,
      done?: (f: boolean) => void,
    ) => {
      done?.(false);
      return value;
    }) as never);
    const land = jest.fn();
    await render(<FxLayer />);
    await act(async () => {
      useFxStore.getState().add({ kind: 'projectile', from: at, to: at, land });
      useFxStore.getState().add({ kind: 'float', at, text: '+1', size: 26, tone: 'gain' });
    });
    expect(useFxStore.getState().items).toEqual([]);
    expect(land).toHaveBeenCalledTimes(1);
  });

  it('does not land a projectile twice when the cap already landed it', async () => {
    const land = jest.fn();
    await render(<FxLayer />);
    await act(async () => {
      const fx = useFxStore.getState();
      for (let i = 0; i < 8; i++) fx.add({ kind: 'projectile', from: at, to: at, land });
    });
    expect(land).toHaveBeenCalledTimes(8);
  });
});
