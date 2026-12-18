import { act, renderHook } from '@testing-library/react-native';
import { useSettingsStore } from '@/store/settings-store';
import { useIdentityPreview } from '../identity-preview-store';
import { QUALITY } from '../quality';
import { useRenderQuality } from '../use-render-quality';
import { renderConfig } from '../visual-bus';

jest.mock('../visual-bus', () => {
  let config: unknown = null;
  return { renderConfig: { get: () => config, set: (c: unknown) => (config = c) } };
});

const meterKey = { get: () => useSceneMeter.getState().key };
import { meterScene } from './scene-meter';
import {
  chooseMeterEra,
  chooseMeterQuality,
  setMeterReport,
  startSceneMeter,
  stopSceneMeter,
  useSceneMeter,
} from './scene-meter-store';

afterEach(() => stopSceneMeter());

describe('scene meter store', () => {
  it('starts on the galaxy in medium, replacing the scene without touching the game', () => {
    startSceneMeter();
    const s = useSceneMeter.getState();
    expect(s).toMatchObject({ active: true, era: 'galactic', quality: 'medium' });
    expect(useIdentityPreview.getState().scene).toEqual(meterScene('galactic'));
    expect(meterKey.get()).toBeGreaterThan(0);
  });

  it('a new era or quality shows it and starts the measurement over', () => {
    startSceneMeter();
    const first = meterKey.get();
    setMeterReport({ p95: 20, slowPercent: 50, frames: 99, deep: true });
    chooseMeterEra('stellar');
    expect(useIdentityPreview.getState().scene?.era).toBe('stellar');
    expect(useSceneMeter.getState().report.frames).toBe(0);
    const second = meterKey.get();
    expect(second).not.toBe(first);
    chooseMeterQuality('low');
    expect(useSceneMeter.getState().quality).toBe('low');
    expect(meterKey.get()).not.toBe(second);
  });

  it('stopping gives the real scene back and turns the measurement off', () => {
    startSceneMeter();
    stopSceneMeter();
    expect(useSceneMeter.getState().active).toBe(false);
    expect(useIdentityPreview.getState().scene).toBeNull();
    expect(meterKey.get()).toBe(0);
  });

  it('puts the scene back when a sequence or a purchase clears it while measuring', () => {
    startSceneMeter();
    const before = meterKey.get();
    useIdentityPreview.setState({ scene: null });
    expect(useIdentityPreview.getState().scene).toEqual(meterScene(useSceneMeter.getState().era));
    // La medición vuelve a empezar: lo medido en la otra escena no vale.
    expect(meterKey.get()).not.toBe(before);
  });

  it('does not put the scene back once the meter is off', () => {
    startSceneMeter();
    stopSceneMeter();
    useIdentityPreview.setState({ scene: null });
    expect(useIdentityPreview.getState().scene).toBeNull();
  });

  it('while it runs the canvas uses the chosen level, not the setting', async () => {
    useSettingsStore.setState({ quality: 'high' });
    await renderHook(() => useRenderQuality());
    expect(renderConfig.get()).toMatchObject(QUALITY.high);
    await act(async () => {
      startSceneMeter();
      chooseMeterQuality('low');
    });
    expect(renderConfig.get()).toMatchObject(QUALITY.low);
    await act(async () => stopSceneMeter());
    expect(renderConfig.get()).toMatchObject(QUALITY.high);
  });
});
