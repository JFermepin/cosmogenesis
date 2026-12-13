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
  const { useRef } = require('react');
  const { Text, View } = require('react-native');
  const noop = (value: unknown) => value;
  return {
    __esModule: true,
    default: { View, Text, createAnimatedComponent: (component: unknown) => component },
    useReducedMotion: jest.fn(() => false),
    steps: () => 'steps',
    Easing: { linear: 'linear', quad: 'quad', out: noop, inOut: noop, steps: () => 'steps' },
    // Un valor compartido de mentira: guarda el último valor asignado.
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as any);
      if (ref.current === null) {
        const shared = {
          value: initial,
          get: () => shared.value,
          set: (next: unknown) => {
            shared.value = next;
          },
        };
        ref.current = shared;
      }
      return ref.current;
    },
    useAnimatedStyle: () => ({}),
    // Termina al instante: el callback de fin corre con `finished = true`.
    withTiming: jest.fn((value: unknown, _config?: unknown, done?: (finished: boolean) => void) => {
      done?.(true);
      return value;
    }),
    withSpring: noop,
    withRepeat: noop,
    withDelay: (_delay: number, value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    interpolate: noop,
  };
});
