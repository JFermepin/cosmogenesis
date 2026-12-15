import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { SettingsScreen } from '.';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  jest.mocked(router.back).mockClear();
});

describe('Settings dev previews of phenomena', () => {
  it('"several at once" asks for the several preview and goes back', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenonSeveral));
    expect(useUiStore.getState().phenomenonPreview).toBe('several');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('each kind asks for its own preview', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenon.stellar));
    expect(useUiStore.getState().phenomenonPreview).toBe('stellar');
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
