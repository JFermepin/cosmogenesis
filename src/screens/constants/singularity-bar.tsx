import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { canBigCrunch, singularityGain } from '@/engine';
import { collapseProgress, foldProgress, sheetScrollY } from '@/components/sheet/sheet-scroll';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

/** Alto del renglón a la vista: también el área táctil mínima. */
const BAR_HEIGHT = 48;
/** Aire bajo el renglón; entra en el alto animado para que oculto no deje ni un dp. */
const BAR_GAP = spacing.xs;

let scrollToTop: (() => void) | null = null;

/** La lista de Constantes registra aquí cómo volver arriba (`null` al desmontarse). */
export function setConstantsScrollToTop(fn: (() => void) | null): void {
  scrollToTop = fn;
}

/** Vuelve la lista de Constantes a la tarjeta del Big Crunch; sin lista registrada, no hace nada. */
export function scrollConstantsToTop(): void {
  scrollToTop?.();
}

/**
 * Renglón fijo de Singularidades en la cabecera de la hoja. Oculto (alto 0, opacidad 0) mientras la
 * lista está arriba, porque la tarjeta del Big Crunch ya se ve; aparece entero al desplazarla. Lo
 * anima el mismo valor compartido que el recuadro de recursos, en el hilo de UI.
 */
export function SingularityBar({ onGoToCrunch }: { onGoToCrunch: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  const reduceMotion = useReducedMotion();
  const balance = useGameStore((s) => format(s.game.prestige.singularities));
  const gain = useGameStore((s) => format(singularityGain(s.game)));
  const available = useGameStore((s) => canBigCrunch(s.game));
  const [shown, setShown] = useState(false);

  // Cruzar la mitad avisa a JS: el renglón oculto no recibe toques ni lo lee el lector de pantalla.
  useAnimatedReaction(
    () => collapseProgress(sheetScrollY.get()) >= 0.5,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setShown, now);
    },
  );

  const style = useAnimatedStyle(() => {
    const p = foldProgress(sheetScrollY.get(), reduceMotion);
    return { height: (BAR_HEIGHT + BAR_GAP) * p, opacity: p };
  });

  return (
    <Animated.View
      testID="singularity-bar"
      style={[styles.clip, style]}
      pointerEvents={shown ? 'auto' : 'none'}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!shown}
    >
      <View style={styles.bar}>
        <Text style={[type.number, styles.balance]} numberOfLines={1}>
          {t('constants.barBalance', { value: balance })}
        </Text>
        {available && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('constants.barCrunchA11y', { value: gain })}
            onPress={onGoToCrunch}
            style={styles.crunch}
          >
            <Text style={[type.amount, styles.crunchText]} numberOfLines={1}>
              {t('constants.barCrunch', { value: gain })}
            </Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { marginHorizontal: spacing.md, overflow: 'hidden' },
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.accent,
    borderWidth: 2,
    borderRadius: radius.md,
  },
  balance: { fontSize: 20, flexShrink: 1 },
  crunch: { height: BAR_HEIGHT, justifyContent: 'center' },
  crunchText: { color: colors.accent },
});
