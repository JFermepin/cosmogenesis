import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, hardShadow, type } from '@/theme';
import { LOGO_MS, LOGO_REDUCED_MS, logoLook } from './logo-model';

/** Instante (0..1) en el que el texto ya está abierto y fijo; con movimiento reducido se usa siempre. */
const HOLD_U = 0.6;
const LINE_WIDTH = 220;
const LINE_HEIGHT = 2;

interface StudioLogoProps {
  onDone: () => void;
  durationMs?: number;
}

/**
 * Logo del estudio: una línea de barrido se abre como un tubo catódico, el texto parpadea un
 * instante y todo (fondo incluido) se funde hacia el juego que corre debajo. Un toque lo saltea.
 */
export function StudioLogo({ onDone, durationMs }: StudioLogoProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const duration = durationMs ?? (reduceMotion ? LOGO_REDUCED_MS : LOGO_MS);
  const progress = useSharedValue(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    progress.set(
      withTiming(1, { duration, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
    // Una sola corrida: el padre desmonta el logo al terminar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rootStyle = useAnimatedStyle(() => ({ opacity: logoLook(progress.get()).out }));
  const lineStyle = useAnimatedStyle(() => {
    const look = logoLook(reduceMotion ? HOLD_U : progress.get());
    return { transform: [{ scaleX: look.lineWidth }], opacity: 1 - look.lineHeight };
  });
  const textStyle = useAnimatedStyle(() => {
    const look = logoLook(reduceMotion ? HOLD_U : progress.get());
    return { opacity: look.text, transform: [{ scaleY: Math.max(look.lineHeight, 0.001) }] };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('sequence.skip')}
        onPress={finish}
      />
      <View pointerEvents="none" style={styles.stage}>
        <Animated.Text style={[styles.text, textStyle]}>{t('brand.studio')}</Animated.Text>
        <Animated.View style={[styles.line, lineStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.background },
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  text: { ...type.title, fontSize: 56, lineHeight: 64, ...hardShadow },
  line: {
    position: 'absolute',
    width: LINE_WIDTH,
    height: LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
});
