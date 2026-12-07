import '@/i18n';
import { useEffect } from 'react';
import { Stack } from 'expo-router/stack';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Sentry from '@sentry/react-native';
import { feedback } from '@/audio';
import { ErrorFallback } from '@/components/error-fallback';
import { NoticeHost } from '@/components/notice-host';
import { initSentry } from '@/services/sentry';
import { connectAudioSettings } from '@/store/connect-audio-settings';
import { startGame } from '@/store/persistence';
import { useGameLoop } from '@/store/use-game-loop';
import { usePersistence } from '@/store/use-persistence';
import { colors } from '@/theme';

// Antes de todo, para reportar también los errores del arranque.
initSentry();
// Antes del primer render: MMKV es síncrono, así la partida guardada aparece directo.
startGame();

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

function RootLayout() {
  useGameLoop();
  usePersistence();
  useEffect(() => connectAudioSettings(feedback), []);
  const { t } = useTranslation();

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <View style={styles.root}>
        <Sentry.ErrorBoundary fallback={({ resetError }) => <ErrorFallback onRetry={resetError} />}>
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
          <NoticeHost />
        </Sentry.ErrorBoundary>
      </View>
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
