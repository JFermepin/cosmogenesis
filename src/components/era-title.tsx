import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { cosmicTimeSeconds } from '@/engine';
import { EraDots } from '@/components/era-dots';
import { useCurrentEra } from '@/hooks/use-current-era';
import { timelinePages } from '@/screens/timeline/timeline-model';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { colors, outline, spacing, type } from '@/theme';
import { cosmicTimeParts } from '@/utils/format-cosmic-time';

/** Tiempo cósmico desde el Big Bang, ya traducido ("9,2 mil millones de años desde el Big Bang"). */
function useSinceBigBang(): string {
  const { t, i18n } = useTranslation();
  return useGameStore((s) => {
    const parts = cosmicTimeParts(cosmicTimeSeconds(s.game));
    const value = i18n.language.startsWith('es') ? parts.value.replace('.', ',') : parts.value;
    return t('hud.sinceBigBang', { time: t(`hud.cosmic.${parts.key}`, { value }) });
  });
}

/** Solo cuentan las eras: el Big Bang es una página de la línea de tiempo, no un puntito del título. */
function useEraPages() {
  const game = useGameStore((s) => s.game);
  return timelinePages(game).filter((page) => page.key !== 'bigBang');
}

/**
 * Texto con sombra dura de 2 dp y contorno de 1 dp a la vez. Android admite una sola sombra por
 * Text, así que son dos capas iguales: atrás la de `hardShadow` (absoluta, solo decorativa) y
 * adelante la de `outline`, que es la que da el tamaño. Ver `outline` en theme.ts.
 */
function OutlinedText({
  style,
  children,
  numberOfLines = 1,
}: {
  style: TextStyle;
  children: React.ReactNode;
  numberOfLines?: number;
}) {
  return (
    <View>
      <Text
        style={[style, StyleSheet.absoluteFill]}
        numberOfLines={numberOfLines}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </Text>
      <Text style={[style, outline, styles.front]} numberOfLines={numberOfLines}>
        {children}
      </Text>
    </View>
  );
}

/**
 * Título de la era del HUD: nombre, años desde el Big Bang y puntitos de las eras, todo en un solo
 * botón con barra rosa a la izquierda. Al tocarlo se abre la línea de tiempo.
 */
export function EraTitle() {
  const { t } = useTranslation();
  const era = useCurrentEra();
  const time = useSinceBigBang();
  const pages = useEraPages();
  const name = t(`era.${era}.name`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('hud.eraA11y', { era: name, time })}
      onPress={() => useUiStore.getState().setTimelineOpen(true)}
      style={styles.block}
    >
      <Text style={[type.eraTitle, outline, styles.front]} numberOfLines={1}>
        {name}
        <Text style={styles.arrow}>{' ▸'}</Text>
      </Text>
      <OutlinedText style={styles.years}>{time}</OutlinedText>
      <EraDots pages={pages} size="small" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    minHeight: 48,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    paddingLeft: spacing.sm,
    paddingVertical: spacing.xs,
    gap: 2,
  },
  front: { textAlignVertical: 'center' },
  arrow: { color: colors.accent },
  years: { ...type.muted, color: colors.text },
});
