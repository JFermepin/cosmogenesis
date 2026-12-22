import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { cosmicTimeSeconds } from '@/engine';
import { EraDots } from '@/components/era-dots';
import { useCurrentEra } from '@/hooks/use-current-era';
import { useTapGuard } from '@/screens/my-universe/use-tap-guard';
import { timelinePages } from '@/screens/timeline/timeline-model';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { colors, hardShadow, outline, spacing, type } from '@/theme';
import { cosmicTimeText } from '@/utils/cosmic-time-text';

/** Tiempo cósmico desde el Big Bang, ya traducido ("9,2 mil millones de años desde el Big Bang"). */
function useSinceBigBang(): string {
  const { t, i18n } = useTranslation();
  return useGameStore((s) => {
    const time = cosmicTimeText(t, i18n.language, cosmicTimeSeconds(s.game));
    return t('hud.sinceBigBang', { time });
  });
}

/**
 * Páginas de las eras (sin el Big Bang: es una página de "Mi universo", no un puntito del
 * título). Depende solo de las eras abiertas y de la más lejana alcanzada; se selecciona esa clave
 * (un string) y no `game`, que cambia en cada tick. Así `EraDots` se renderiza únicamente cuando
 * cambia alguna era.
 */
function useEraPages() {
  const key = useGameStore(
    (s) => `${s.game.unlocked.eras.join(',')}|${s.game.prestige.furthestEra}`,
  );
  // La clave resume todo lo que lee `timelinePages`; el estado se lee fresco, sin suscribirse a él.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(
    () => timelinePages(useGameStore.getState().game).filter((page) => page.key !== 'bigBang'),
    [key],
  );
}

/**
 * Texto con sombra dura de 2 dp y contorno de 1 dp a la vez. Android admite una sola sombra por
 * Text, así que son dos capas con el mismo estilo y el mismo layout: atrás la de `hardShadow`
 * (absoluta, oculta a lectores de pantalla para que no se lea dos veces) y adelante la de
 * `outline`, que es la que da el tamaño. Ver `outline` en theme.ts.
 */
function OutlinedText({
  style,
  children,
  testID,
}: {
  style: TextStyle;
  children: React.ReactNode;
  testID?: string;
}) {
  const shared: TextStyle = { ...style, textAlignVertical: 'center' };
  return (
    <View>
      <Text
        testID={testID === undefined ? undefined : `${testID}-back`}
        style={[shared, hardShadow, StyleSheet.absoluteFill]}
        numberOfLines={1}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </Text>
      <Text testID={testID} style={[shared, outline]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

/**
 * Título de la era del HUD: nombre, años desde el Big Bang y puntitos de las eras, todo en un solo
 * botón con barra rosa a la izquierda. Al tocarlo se abre "Mi universo".
 */
export function EraTitle() {
  const { t } = useTranslation();
  const era = useCurrentEra();
  const time = useSinceBigBang();
  const pages = useEraPages();
  const name = t(`era.${era}.name`);
  const pathname = usePathname();
  const push = useTapGuard(() => router.push('/my-universe'));
  // Solo desde la pantalla principal y sin una secuencia en curso.
  const open = () => {
    if (pathname === '/' && useUiStore.getState().sequence === null) push();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('hud.eraA11y', { era: name, time })}
      onPress={open}
      style={({ pressed }) => [styles.block, pressed && styles.pressed]}
    >
      <OutlinedText style={type.eraTitle} testID="era-title-name">
        {name}
        <Text style={styles.arrow}>{' ▸'}</Text>
      </OutlinedText>
      <OutlinedText style={styles.years} testID="era-title-years">
        {time}
      </OutlinedText>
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
  pressed: { opacity: 0.7 },
  arrow: { color: colors.accent },
  years: { ...type.muted, color: colors.text },
});
