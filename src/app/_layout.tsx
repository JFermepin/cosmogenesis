import '@/i18n';
import { useEffect, useState } from 'react';
import { Jersey10_400Regular, useFonts } from '@expo-google-fonts/jersey-10';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router/stack';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTranslation } from 'react-i18next';
import * as Sentry from '@sentry/react-native';
import { ErrorFallback } from '@/components/error-fallback';
import { GameRuntime } from '@/components/game-runtime';
import { NoticeHost } from '@/components/notice-host';
import { initSentry } from '@/services/sentry';
import { reportError } from '@/store/report';
import { startGame } from '@/store/persistence';
import { markLogoShown, shouldShowLogo } from '@/screens/logo/logo-model';
import { introProfile } from '@/screens/logo/intro-model';
import { StudioLogo } from '@/screens/logo/studio-logo';
import { useGameStore } from '@/store/game-store';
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

/** Si se abre directo en /settings (deep link), la pantalla principal queda debajo del modal. */
export const unstable_settings = { anchor: 'index' };

/** Cuánto después de que se va el logo entra el resumen de la ausencia (o cualquier otro aviso). */
const NOTICES_AFTER_LOGO_MS = 450;

function RootLayout() {
  const { t } = useTranslation();
  // Una vez por arranque en frío; la puerta se cierra al terminar, no al montar.
  const [logoDone, setLogoDone] = useState(() => !shouldShowLogo());
  // Los avisos esperan al logo y entran un instante después de que se va (no encima de él).
  const [noticesReady, setNoticesReady] = useState(() => !shouldShowLogo());
  useEffect(() => {
    if (!logoDone || noticesReady) return;
    const timer = setTimeout(() => setNoticesReady(true), NOTICES_AFTER_LOGO_MS);
    return () => clearTimeout(timer);
  }, [logoDone, noticesReady]);
  // La partida ya está cargada (`startGame` corre antes del primer render): el perfil se fija una vez.
  const [introKind] = useState(() => introProfile(useGameStore.getState().game.bigBangDone));
  const [fontsLoaded, fontError] = useFonts({ Jersey10_400Regular });
  useEffect(() => {
    if (fontError) reportError('font failed', { error: String(fontError) });
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);
  // Si la fuente falla, se sigue con la del sistema: nunca bloquear el juego por una fuente.
  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <GestureHandlerRootView style={styles.root}>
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
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen
              name="settings"
              options={{ presentation: 'modal', title: t('settings.title') }}
            />
            {/* Acá y no en la ruta: puestas desde adentro, la cabecera nativa parpadea al entrar. */}
            <Stack.Screen
              name="my-universe/index"
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="my-universe/all"
              options={{ headerShown: false, animation: 'fade' }}
            />
          </Stack>
          <NoticeHost paused={!noticesReady} />
          {!logoDone && (
            <StudioLogo
              profile={introKind}
              onDone={() => {
                markLogoShown();
                setLogoDone(true);
              }}
            />
          )}
        </Sentry.ErrorBoundary>
      </GestureHandlerRootView>
    </ThemeProvider>
  );
}

export default Sentry.wrap(RootLayout);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
