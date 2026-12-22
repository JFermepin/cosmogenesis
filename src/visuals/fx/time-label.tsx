import { memo, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts } from '@/theme';

const SIZE = 16;
/** Cuánto sube el rótulo viejo y baja el nuevo, en dp. */
const TRAVEL = 18;

interface Props {
  labels: readonly string[];
  /** Rótulo visible; al cambiar, el viejo sube y sale y el nuevo entra desde abajo. */
  index: number;
  /** Duración del paso del rodado. */
  stepMs: number;
  /** Posición vertical en dp del canvas. */
  top: number;
}

/**
 * Rótulo de tiempo ("3 minutos", "380.000 años") que rueda de un texto al siguiente. Con
 * movimiento reducido corta sin animar. No recibe toques.
 */
export const TimeLabel = memo(function TimeLabel({ labels, index, stepMs, top }: Props) {
  const reduceMotion = useReducedMotion();
  const p = useSharedValue(1);
  // Estado derivado: el rótulo anterior se fija durante el render en que cambia `index`.
  const [shown, setShown] = useState({ index, from: index });
  if (shown.index !== index) setShown({ index, from: shown.index });
  const from = shown.from;

  useEffect(() => {
    if (from === index) return;
    // El último rótulo es el subtítulo del título, que ya lo anuncia.
    if (index < labels.length - 1) AccessibilityInfo.announceForAccessibility(labels[index]);
    if (reduceMotion) {
      p.set(1);
    } else {
      p.set(0);
      p.set(withTiming(1, { duration: stepMs, easing: Easing.steps(4) }));
    }
  }, [from, index, labels, p, reduceMotion, stepMs]);

  const outgoing = useAnimatedStyle(() => {
    const t = p.get();
    return { opacity: 1 - t, transform: [{ translateY: interpolate(t, [0, 1], [0, -TRAVEL]) }] };
  });
  const incoming = useAnimatedStyle(() => {
    const t = p.get();
    return { opacity: t, transform: [{ translateY: interpolate(t, [0, 1], [TRAVEL, 0]) }] };
  });

  return (
    <>
      {from !== index && (
        <Animated.Text style={[styles.label, { top }, outgoing]}>{labels[from]}</Animated.Text>
      )}
      <Animated.Text style={[styles.label, { top }, incoming]}>{labels[index]}</Animated.Text>
    </>
  );
});

const styles = StyleSheet.create({
  label: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: fonts.pixel,
    fontSize: SIZE,
    color: colors.text,
    textShadowColor: colors.accent,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0.1,
  },
});

/** El estilo del rótulo, que comparte el reloj del final. */
export const timeLabelStyle = styles.label;
