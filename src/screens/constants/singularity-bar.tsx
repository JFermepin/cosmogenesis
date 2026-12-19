import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  makeMutable,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { canBigCrunch, singularityGain } from '@/engine';
import { sheetScrollY } from '@/components/sheet/sheet-scroll';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

/** Alto del renglón a la vista: también el área táctil mínima. */
const BAR_HEIGHT = 48;
/** Tope de la escala de fuente: a 19 dp x 1,3 el texto sigue entrando en los 44 dp interiores. */
const MAX_FONT_SCALE = 1.3;
/** Aire bajo el renglón; entra en el alto animado para que oculto no deje ni un dp. */
const BAR_GAP = spacing.xs;

/**
 * Dónde termina la tarjeta del Big Crunch dentro de la lista (dp desde el borde de arriba del
 * contenido). El renglón aparece cuando la tarjeta ya salió entera de la vista. Sin medir: nunca.
 */
export const crunchCardEnd = makeMutable(Number.POSITIVE_INFINITY);

/** Progreso 0..1 del renglón: lineal, tan largo como él, así el contenido no se corre mientras entra (worklet). */
export function barProgress(scrollY: number, cardEnd: number, reduceMotion: boolean): number {
  'worklet';
  const p = Math.min(1, Math.max(0, (scrollY - cardEnd) / (BAR_HEIGHT + BAR_GAP)));
  return reduceMotion ? (p >= 0.5 ? 1 : 0) : p;
}

let scrollToTop: (() => void) | null = null;

/**
 * La lista de Constantes registra aquí cómo volver arriba. Devuelve su baja, que solo borra el
 * registro si sigue siendo el propio: con dos listas solapadas (la nueva monta antes de que la vieja
 * se desmonte) la baja de la vieja no pisa a la nueva. `null` limpia sin condiciones.
 */
export function setConstantsScrollToTop(fn: (() => void) | null): () => void {
  scrollToTop = fn;
  return () => {
    if (scrollToTop === fn) scrollToTop = null;
  };
}

/** Vuelve la lista de Constantes a la tarjeta del Big Crunch; sin lista registrada, no hace nada. */
export function scrollConstantsToTop(): void {
  scrollToTop?.();
}

/**
 * Renglón fijo de Singularidades en la cabecera de la hoja. Oculto (alto 0, opacidad 0) mientras la
 * lista muestra la tarjeta del Big Crunch (ya se ve); aparece cuando la tarjeta salió entera de la vista. Lo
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
    () => barProgress(sheetScrollY.get(), crunchCardEnd.get(), false) >= 0.5,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setShown, now);
    },
  );

  const style = useAnimatedStyle(() => {
    const p = barProgress(sheetScrollY.get(), crunchCardEnd.get(), reduceMotion);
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
        <Text
          accessibilityLabel={t('constants.barBalanceA11y', { value: balance })}
          style={[type.amount, styles.balance]}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {t('constants.barBalance', { value: balance })}
        </Text>
        {available && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('constants.barCrunchA11y', { value: gain })}
            onPress={onGoToCrunch}
            style={styles.crunch}
          >
            <Text
              style={[type.amount, styles.crunchText]}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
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
  balance: { color: colors.number, flexShrink: 1 },
  crunch: { height: BAR_HEIGHT, justifyContent: 'center' },
  crunchText: { color: colors.accent },
});
