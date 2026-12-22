import { act, render, screen } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
import { FxLayer } from './fx-layer';
import '@/i18n';
import { FX_CAPS, useFxStore } from './fx-store';

jest.setTimeout(30_000);
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
  scheduleOnUI: (fn: () => void) => fn(),
}));
jest.mock('../layout-registry', () => ({ cosmosZoneTop: () => 100 }));

const at = { x: 10, y: 10 };

const instant = jest.mocked(withTiming).getMockImplementation()!;
beforeEach(() => useFxStore.setState({ items: [], flash: null }));
afterEach(() => jest.mocked(withTiming).mockImplementation(instant));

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
    const callbacks: ((finished: boolean) => void)[] = [];
    jest.mocked(withTiming).mockImplementation(((
      value: unknown,
      _c: unknown,
      done?: (f: boolean) => void,
    ) => {
      if (done) callbacks.push(done);
      return value;
    }) as never);
    const lands = Array.from({ length: FX_CAPS.projectile + 1 }, () => jest.fn());
    await render(<FxLayer />);
    await act(async () => {
      lands.forEach((land) =>
        useFxStore.getState().add({ kind: 'projectile', from: at, to: at, land }),
      );
    });
    // El tope expulsó al primero y lo aterrizó; los demás siguen volando.
    expect(lands[0]).toHaveBeenCalledTimes(1);
    expect(useFxStore.getState().items).toHaveLength(FX_CAPS.projectile);
    await act(async () => callbacks.forEach((done) => done(true)));
    lands.forEach((land) => expect(land).toHaveBeenCalledTimes(1));
    expect(useFxStore.getState().items).toEqual([]);
  });

  it('removes a trail and bumps its counter once when it ends', async () => {
    useFxStore.setState({ bumps: {} });
    await render(<FxLayer />);
    await act(async () => {
      useFxStore
        .getState()
        .add({ kind: 'trail', from: at, to: { x: 50, y: 50 }, resource: 'energy' });
    });
    expect(useFxStore.getState().items).toEqual([]);
    expect(useFxStore.getState().bumps.energy).toBe(1);
  });
});

describe('FxLayer cosmic clock', () => {
  it('shows it only while the store says so', async () => {
    await render(<FxLayer />);
    const clock = () => screen.queryByText(/9[.,]8/, { includeHiddenElements: true });
    expect(clock()).toBeNull();
    await act(async () => useFxStore.getState().setCosmicClock(true));
    expect(clock()).not.toBeNull();
    await act(async () => useFxStore.getState().hideTimeLabels());
    expect(clock()).toBeNull();
  });
});
