import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { stopSceneMeter, useSceneMeter } from '@/visuals/perf/scene-meter-store';
import { SettingsScreen } from '.';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
// Solo el build `perf` tiene el medidor.
jest.mock('@/visuals/perf/enabled', () => ({ PERF_ENABLED: true }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
afterEach(() => stopSceneMeter());

describe('Settings in the perf build', () => {
  it('"measure scenes" starts the scene meter and goes back to the cosmos', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.sectionMeasure));
    await fireEvent.press(screen.getByText(es.settings.sceneMeter));
    expect(useSceneMeter.getState().active).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
