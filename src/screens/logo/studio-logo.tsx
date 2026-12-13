import { useEffect, useRef, useState } from 'react';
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
import { currentLogoTint, startIntro } from './intro';
import { logoDurationMs, logoOutAt, type IntroProfile } from './intro-model';
import { logoAnimU, logoFade, logoLook } from './logo-model';

/** Instante (0..1) en el que el texto ya está abierto y fijo; con movimiento reducido se usa siempre. */
const HOLD_U = 0.6;
const LINE_WIDTH = 220;
const LINE_HEIGHT = 2;

interface StudioLogoProps {
  /** `prologue`: el vacío reaparece debajo; `resume`: se funde sobre el juego, teñido con la era. */
  profile: IntroProfile;
  onDone: () => void;
  durationMs?: number;
}

/**
 * Logo del estudio: una línea de barrido se abre como un tubo catódico, el texto parpadea un
 * instante y todo (fondo incluido) se funde hacia el juego que corre debajo. Un toque lo saltea.
 */
export function StudioLogo({ profile, onDone, durationMs }: StudioLogoProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const duration = durationMs ?? logoDurationMs(profile, reduceMotion);
  const outAt = logoOutAt(profile, reduceMotion);
  // El tono se lee una vez: la partida no cambia mientras corre el logo.
  const [tint] = useState(() => (profile === 'resume' ? currentLogoTint() : colors.background));
  const progress = useSharedValue(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  // Un toque saltea el logo: el vacío de debajo ya no espera.
  const skip = () => {
    if (!done.current) startIntro(profile, reduceMotion, true);
    finish();
  };

  useEffect(() => {
    startIntro(profile, reduceMotion);
    progress.set(
      withTiming(1, { duration, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
    // Una sola corrida: el padre desmonta el logo al terminar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rootStyle = useAnimatedStyle(() => ({ opacity: logoFade(progress.get(), outAt) }));
  const lineStyle = useAnimatedStyle(() => {
    const look = logoLook(reduceMotion ? HOLD_U : logoAnimU(progress.get(), outAt));
    return { transform: [{ scaleX: look.lineWidth }], opacity: 1 - look.lineHeight };
  });
  const textStyle = useAnimatedStyle(() => {
    const look = logoLook(reduceMotion ? HOLD_U : logoAnimU(progress.get(), outAt));
    return { opacity: look.text, transform: [{ scaleY: Math.max(look.lineHeight, 0.001) }] };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tint }, rootStyle]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('sequence.skip')}
        onPress={skip}
      />
      <View pointerEvents="none" style={styles.stage}>
        <Animated.Text style={[styles.text, textStyle]}>{t('brand.studio')}</Animated.Text>
        <Animated.View style={[styles.line, lineStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  text: { ...type.title, fontSize: 56, lineHeight: 64, ...hardShadow },
  line: {
    position: 'absolute',
    width: LINE_WIDTH,
    height: LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
});
