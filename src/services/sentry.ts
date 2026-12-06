import * as Sentry from '@sentry/react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
let enabled = false;

/** Activa Sentry si hay DSN. En desarrollo también (environment 'development'). */
export function initSentry(): void {
  if (!DSN || enabled) return;
  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? 'development' : (process.env.EXPO_PUBLIC_APP_ENV ?? 'production'),
    sendDefaultPii: false,
  });
  enabled = true;
}

export function isSentryEnabled(): boolean {
  return enabled;
}

export function sendTestError(): void {
  try {
    Sentry.captureException(new Error('Cosmogenesis test error'));
  } catch {
    // Reportar nunca debe romper la app.
  }
}
