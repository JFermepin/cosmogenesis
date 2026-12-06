describe('sentry service', () => {
  const original = process.env.EXPO_PUBLIC_SENTRY_DSN;
  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    else process.env.EXPO_PUBLIC_SENTRY_DSN = original;
    jest.resetModules();
  });

  function load() {
    jest.resetModules();
    const Sentry = require('@sentry/react-native');
    const svc = require('./sentry');
    return { Sentry, svc };
  }

  it('sin DSN no inicializa', () => {
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    const { Sentry, svc } = load();
    svc.initSentry();
    expect(Sentry.init).not.toHaveBeenCalled();
    expect(svc.isSentryEnabled()).toBe(false);
  });

  it('con DSN inicializa una sola vez', () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = 'https://key@example.invalid/1';
    const { Sentry, svc } = load();
    svc.initSentry();
    svc.initSentry();
    expect(Sentry.init).toHaveBeenCalledTimes(1);
    expect(svc.isSentryEnabled()).toBe(true);
  });
});
