import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, hardShadow, spacing, type } from '@/theme';
import { currentLogoTint, startIntro } from './intro';
import { logoDurationMs, logoOutAt, type IntroProfile } from './intro-model';
import { LabBeaker } from './lab-beaker';
import { logoAnimU, logoFade, logoLook, resumeVeil } from './logo-model';

/** Instante (0..1) en el que el texto ya está abierto y fijo; con movimiento reducido se usa siempre. */
const HOLD_U = 0.6;
const LINE_WIDTH = 260;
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
  const [tint] = useState(() => currentLogoTint());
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
  // El conjunto (marco, vaso y texto) se abre como un tubo catódico, con el parpadeo del fósforo.
  const lockupStyle = useAnimatedStyle(() => {
    const look = logoLook(reduceMotion ? HOLD_U : logoAnimU(progress.get(), outAt));
    return { opacity: look.text, transform: [{ scaleY: Math.max(look.lineHeight, 0.001) }] };
  });
  // Al retomar, debajo del logo está la escena viva de la era: un velo de su color la deja asomar de a poco.
  const veilStyle = useAnimatedStyle(() => ({ opacity: resumeVeil(progress.get()) }));

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: profile === 'prologue' ? colors.background : 'transparent' },
        rootStyle,
      ]}
    >
      {profile === 'resume' && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tint }, veilStyle]}
        />
      )}
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('sequence.skip')}
        onPress={skip}
      />
      <View pointerEvents="none" style={styles.stage}>
        <Animated.View style={[styles.frame, lockupStyle]}>
          <LabBeaker progress={progress} outAt={outAt} still={reduceMotion} />
          <Text style={styles.text}>{t('brand.studio')}</Text>
        </Animated.View>
        <Animated.View style={[styles.line, lineStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // El marco es parte del logotipo: un rectángulo pixel con el vaso arriba y el nombre abajo.
  frame: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  text: { ...type.title, fontSize: 44, lineHeight: 52, ...hardShadow },
  line: {
    position: 'absolute',
    width: LINE_WIDTH,
    height: LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
});
