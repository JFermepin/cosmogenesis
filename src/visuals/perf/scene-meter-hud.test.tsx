import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { SceneMeterHud } from './scene-meter-hud';
import {
  setMeterReport,
  startSceneMeter,
  stopSceneMeter,
  useSceneMeter,
} from './scene-meter-store';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeAll(() => setLanguage('es'));
afterEach(() => stopSceneMeter());

describe('SceneMeterHud', () => {
  it('shows nothing while the meter is off', async () => {
    await render(<SceneMeterHud />);
    expect(screen.queryByText(es.perf.meter.close)).toBeNull();
  });

  it('chooses the scene and the quality, and shows the result', async () => {
    startSceneMeter();
    await render(<SceneMeterHud />);
    expect(screen.getByText(es.perf.meter.waiting)).toBeTruthy();
    await fireEvent.press(screen.getByText(es.era.solar.name));
    expect(useSceneMeter.getState().era).toBe('solar');
    await fireEvent.press(screen.getByText(es.settings.qualityOptions.low));
    expect(useSceneMeter.getState().quality).toBe('low');
    await act(async () =>
      setMeterReport({ p95: 17.25, slowPercent: 3.5, frames: 600, deep: true }),
    );
    expect(screen.getByText('p95 17.3 ms · lentos 3.50 % · 600 cuadros')).toBeTruthy();
    expect(screen.getByText(es.perf.meter.program.deep)).toBeTruthy();
  });

  it('ends the measurement', async () => {
    startSceneMeter();
    await render(<SceneMeterHud />);
    await fireEvent.press(screen.getByText(es.perf.meter.close));
    expect(useSceneMeter.getState().active).toBe(false);
  });
});
