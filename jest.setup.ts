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
  const { useEffect, useRef } = require('react');
  const { ScrollView, Text, View } = require('react-native');
  const noop = (value: unknown) => value;
  return {
    __esModule: true,
    default: { View, Text, ScrollView, createAnimatedComponent: (component: unknown) => component },
    useReducedMotion: jest.fn(() => false),
    steps: () => 'steps',
    Easing: {
      linear: 'linear',
      quad: 'quad',
      in: noop,
      out: noop,
      inOut: noop,
      steps: () => 'steps',
    },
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
    // Valor compartido suelto (fuera de un componente), igual que el de `useSharedValue`.
    makeMutable: (initial: unknown) => {
      const shared = {
        value: initial,
        get: () => shared.value,
        set: (next: unknown) => {
          shared.value = next;
        },
      };
      return shared;
    },
    // Corre en cada render (no hay hilo de UI que observe el valor): la prueba cambia el valor y re-renderiza.
    useAnimatedReaction: (prepare: () => unknown, react: (now: unknown, prev: unknown) => void) => {
      const prev = useRef(null as unknown);
      useEffect(() => {
        const now = prepare();
        if (now !== prev.current) {
          const before = prev.current;
          prev.current = now;
          react(now, before);
        }
      });
    },
    useAnimatedScrollHandler: (handler: unknown) => {
      const onScroll = typeof handler === 'function' ? handler : (handler as any)?.onScroll;
      return (event: any) => onScroll?.(event?.nativeEvent ?? event);
    },
    // Termina al instante: el callback de fin corre con `finished = true`.
    withTiming: jest.fn((value: unknown, _config?: unknown, done?: (finished: boolean) => void) => {
      done?.(true);
      return value;
    }),
    cancelAnimation: jest.fn(),
    withSpring: noop,
    withRepeat: noop,
    withDelay: (_delay: number, value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    interpolate: noop,
    // Animaciones de entrada y salida: no se simulan.
    FadeIn: { duration: () => undefined },
    FadeOut: { duration: () => undefined },
  };
});
