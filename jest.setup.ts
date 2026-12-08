jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureMessage: jest.fn(),
  captureException: jest.fn(),
  wrap: (component: unknown) => component,
  ErrorBoundary: ({ children }: { children: unknown }) => children,
}));

// Agregar al mock lo que use cada componente nuevo.
// Reanimated (y worklets) necesitan el runtime nativo: en Jest se reemplazan por un mock m�nimo.
// Las animaciones CSS (`animationName`, `steps`) no se simulan; las pruebas no miran movimiento.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: jest.fn(() => false),
    steps: () => 'steps',
  };
});
