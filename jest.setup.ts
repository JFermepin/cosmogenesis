jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureMessage: jest.fn(),
  captureException: jest.fn(),
  wrap: (component: unknown) => component,
  ErrorBoundary: ({ children }: { children: unknown }) => children,
}));
