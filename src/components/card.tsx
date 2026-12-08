import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SPRINGS } from '@/visuals/fx/motion';
import { colors, radius, spacing } from '@/theme';

const WOBBLE = {
  from: { transform: [{ rotate: '-0.7deg' }, { translateY: 0 }] },
  '50%': { transform: [{ rotate: '0.7deg' }, { translateY: -2 }] },
  to: { transform: [{ rotate: '-0.7deg' }, { translateY: 0 }] },
};

interface CardProps {
  children: ReactNode;
  /** Desfasa el bamboleo para que las tarjetas no se muevan al unísono. */
  index?: number;
  /** Borde de otro color (proyectos). */
  borderColor?: string;
  /** Cada cambio aplasta la tarjeta (compra lograda). No en el primer render ni con reducir movimiento. */
  squash?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Tarjeta de la identidad: borde de 2 dp, sombra dura y bamboleo suave (no con reducir movimiento).
 * El bamboleo va en la vista exterior y el aplastado en la interior, para no pisarse.
 */
export function Card({ children, index = 0, borderColor, squash, style }: CardProps) {
  const reduceMotion = useReducedMotion();
  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);
  const tilt = useSharedValue(0);
  const last = useRef(squash);

  useEffect(() => {
    if (squash === last.current) return;
    last.current = squash;
    if (reduceMotion) return;
    scaleX.set(
      withSequence(
        withTiming(1.06, { duration: 80 }),
        withTiming(0.97, { duration: 120 }),
        withSpring(1, SPRINGS.bouncy),
      ),
    );
    scaleY.set(
      withSequence(
        withTiming(0.9, { duration: 80 }),
        withTiming(1.05, { duration: 120 }),
        withSpring(1, SPRINGS.bouncy),
      ),
    );
    tilt.set(
      withSequence(
        withTiming(-3, { duration: 80 }),
        withTiming(2, { duration: 120 }),
        withSpring(0, SPRINGS.bouncy),
      ),
    );
  }, [squash, reduceMotion, scaleX, scaleY, tilt]);

  const squashStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: scaleX.get() }, { scaleY: scaleY.get() }, { rotate: `${tilt.get()}deg` }],
  }));

  return (
    <Animated.View
      style={
        !reduceMotion && {
          animationName: WOBBLE,
          animationDuration: '3s',
          animationDelay: `${-(index % 3)}s`,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        }
      }
    >
      <Animated.View
        style={[styles.card, borderColor !== undefined && { borderColor }, style, squashStyle]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
});
