import '@/i18n';
import { Stack } from 'expo-router/stack';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useGameLoop } from '@/store/use-game-loop';
import { colors } from '@/theme';

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.surfaceAlt,
    primary: colors.accent,
  },
};

/** Si se abre directo en /settings (deep link), las tabs quedan debajo del modal. */
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  useGameLoop();
  const { t } = useTranslation();

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {/* freezeOnBlur: las tabs no re-renderizan a 10 Hz detrás del modal. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, freezeOnBlur: true }} />
        <Stack.Screen
          name="settings"
          options={{ presentation: 'modal', title: t('settings.title') }}
        />
      </Stack>
    </ThemeProvider>
  );
}
