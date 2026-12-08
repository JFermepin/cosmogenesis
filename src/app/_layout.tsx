import '@/i18n';
import { useEffect } from 'react';
import { Jersey10_400Regular, useFonts } from '@expo-google-fonts/jersey-10';
import { PixelifySans_400Regular } from '@expo-google-fonts/pixelify-sans';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router/stack';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Sentry from '@sentry/react-native';
import { ErrorFallback } from '@/components/error-fallback';
import { GameRuntime } from '@/components/game-runtime';
import { NoticeHost } from '@/components/notice-host';
import { initSentry } from '@/services/sentry';
import { reportError } from '@/store/report';
import { startGame } from '@/store/persistence';
import { colors, fonts } from '@/theme';

// Antes de todo, para reportar también los errores del arranque.
initSentry();
// Antes del primer render: MMKV es síncrono, así la partida guardada aparece directo.
startGame();

// Fuera del componente: el splash queda hasta que la fuente esté lista.
SplashScreen.preventAutoHideAsync().catch(() => {});

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surfaceSolid,
    text: colors.text,
    border: colors.border,
    primary: colors.accent,
  },
};

/** Si se abre directo en /settings (deep link), las tabs quedan debajo del modal. */
export const unstable_settings = { anchor: '(tabs)' };

function RootLayout() {
  const { t } = useTranslation();
  const [fontsLoaded, fontError] = useFonts({
    Jersey10_400Regular,
    PixelifySans_400Regular,
  });
  useEffect(() => {
    if (fontError) reportError('font failed', { error: String(fontError) });
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);
  // Si la fuente falla, se sigue con la del sistema: nunca bloquear el juego por una fuente.
  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <View style={styles.root}>
        <Sentry.ErrorBoundary fallback={({ resetError }) => <ErrorFallback onRetry={resetError} />}>
          {/* Primero: sus efectos corren antes que los de las pantallas. */}
          <GameRuntime />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: { fontFamily: fonts.pixel, fontSize: 24 },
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
