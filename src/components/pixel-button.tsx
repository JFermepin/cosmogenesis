import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { steps, useReducedMotion } from 'react-native-reanimated';
import { colors, radius, spacing, type } from '@/theme';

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
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function PixelButton({
  label,
  onPress,
  ready,
  secondary = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: PixelButtonProps) {
  const reduceMotion = useReducedMotion();
  const lit = ready && !secondary;
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={secondary ? undefined : { disabled: !ready }}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.button, lit ? styles.ready : styles.idle, pressed && styles.pressed, style]}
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
    </Pressable>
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
  pressed: { transform: [{ translateY: 3 }], boxShadow: 'none' },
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
