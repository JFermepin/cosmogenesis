import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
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
  style?: StyleProp<ViewStyle>;
}

/** Tarjeta de la identidad: borde de 2 dp, sombra dura y bamboleo suave (no con reducir movimiento). */
export function Card({ children, index = 0, borderColor, style }: CardProps) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View
      style={[
        styles.card,
        borderColor !== undefined && { borderColor },
        !reduceMotion && {
          animationName: WOBBLE,
          animationDuration: '3s',
          animationDelay: `${-(index % 3)}s`,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        },
        style,
      ]}
    >
      {children}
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
