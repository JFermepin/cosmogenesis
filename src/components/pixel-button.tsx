import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  steps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, spacing, type } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SHEEN = {
  from: { left: '-15%' },
  '60%': { left: '110%' },
  to: { left: '110%' },
};

export interface PixelButtonProps {
  label: string;
  onPress: () => void;
  /** Alcanza el saldo: magenta con brillo. Si no, violeta apagado (pero se puede tocar). */
  ready: boolean;
  /** Acción siempre válida con estilo apagado (cancelar): sin brillo y sin anunciarse deshabilitada. */
  secondary?: boolean;
  /** Cada cambio dispara un destello blanco (compra lograda). */
  flash?: number;
  /** Cada cambio dispara un temblor lateral (compra rechazada). No con reducir movimiento. */
  nope?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function PixelButton({
  label,
  onPress,
  ready,
  secondary = false,
  flash,
  nope,
  accessibilityLabel,
  accessibilityHint,
  style,
}: PixelButtonProps) {
  const reduceMotion = useReducedMotion();
  const lit = ready && !secondary;
  const [pressed, setPressed] = useState(false);
  const shake = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const press = useSharedValue(0);
  const previous = useRef({ flash, nope });

  useEffect(() => {
    const last = previous.current;
    previous.current = { flash, nope };
    if (flash !== last.flash)
      flashOpacity.set(
        withSequence(withTiming(1, { duration: 0 }), withTiming(0, { duration: 250 })),
      );
    if (nope !== last.nope && !reduceMotion) {
      shake.set(
        withSequence(
          withTiming(-5, { duration: 60 }),
          withTiming(5, { duration: 100 }),
          withTiming(0, { duration: 60 }),
        ),
      );
    }
  }, [flash, nope, reduceMotion, flashOpacity, shake]);

  const moveStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }, { translateY: press.get() }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashOpacity.get() }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={secondary ? undefined : { disabled: !ready }}
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        press.set(3);
      }}
      onPressOut={() => {
        setPressed(false);
        press.set(0);
      }}
      style={[
        styles.button,
        lit ? styles.ready : styles.idle,
        pressed && styles.pressed,
        style,
        moveStyle,
      ]}
    >
      {lit && !reduceMotion && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.sheen,
            {
              animationName: SHEEN,
              animationDuration: '1.6s',
              animationIterationCount: 'infinite',
              animationTimingFunction: steps(12),
            },
          ]}
        />
      )}
      <View pointerEvents="none">
        <Text style={[type.button, lit ? styles.readyText : styles.idleText]}>{label}</Text>
      </View>
      {flash !== undefined && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.flash, flashStyle]}
        />
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  ready: { backgroundColor: colors.accent, boxShadow: `0px 3px 0px ${colors.accentShadow}` },
  idle: {
    backgroundColor: colors.accentDisabled,
    boxShadow: `0px 3px 0px ${colors.accentDisabledShadow}`,
  },
  pressed: { boxShadow: 'none' },
  flash: { backgroundColor: '#ffffff' },
  sheen: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 18,
    backgroundColor: '#ffffff66',
    transform: [{ skewX: '-20deg' }],
  },
  readyText: {
    textShadowColor: colors.accentShadow,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0.1,
  },
  idleText: { color: colors.textMuted },
});
