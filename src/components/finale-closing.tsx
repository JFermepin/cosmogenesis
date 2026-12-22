import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { canBigCrunch, MILESTONE_IDS } from '@/engine';
import { PixelButton } from '@/components/pixel-button';
import { useDuration } from '@/hooks/use-duration';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

export interface FinaleClosingHandle {
  stay: () => void;
}

/** Pantalla de cierre: agradece, resume la partida y deja quedarse o empezar otro universo. */
export function FinaleClosing({
  onStay,
  ref,
}: {
  onStay: () => void;
  /** Para el botón Atrás del Modal, que cuenta como elegir quedarse. */
  ref?: Ref<FinaleClosingHandle>;
}) {
  const { t } = useTranslation();
  const duration = useDuration();
  const bigCrunch = useGameStore((s) => s.bigCrunch);
  // Foto al abrir: tras el Big Crunch el contenido sigue a la vista mientras el modal se funde.
  const [game] = useState(() => useGameStore.getState().game);
  const available = canBigCrunch(game);
  const universes = game.prestige.crunches + 1;
  const data = [
    duration(game.prestige.lifetimeSeconds),
    universes === 1
      ? t('notices.gameComplete.oneUniverse')
      : t('notices.gameComplete.universes', { value: universes }),
    t('journalScreen.progress', { value: game.milestones.length, total: MILESTONE_IDS.length }),
  ].join(' · ');
  // Durante el fundido los botones siguen tocables: solo vale la primera elección.
  const chosen = useRef(false);
  const choose = (action: () => void) => () => {
    if (chosen.current) return;
    chosen.current = true;
    action();
  };
  useImperativeHandle(ref, () => ({ stay: choose(onStay) }));
  // Mismo orden que la confirmación del Big Crunch: cerrar el Modal, ir a Universo y colapsar.
  const newUniverse = () => {
    onStay();
    router.navigate('/');
    bigCrunch();
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.dialog} accessibilityViewIsModal>
        {/* Con fuente grande el texto se desplaza y los botones quedan siempre a la vista. */}
        <ScrollView testID="finale-scroll" style={styles.scroll}>
          <Text style={[type.title, styles.title]} accessibilityRole="header">
            {t('notices.gameComplete.title')}
          </Text>
          <Text style={[type.body, styles.body]}>{t('notices.gameComplete.body')}</Text>
          <Text style={[type.body, styles.data]}>{data}</Text>
        </ScrollView>
        <PixelButton
          ready
          label={t('notices.gameComplete.action')}
          onPress={choose(onStay)}
          style={styles.action}
        />
        {available && (
          <>
            <PixelButton
              ready
              secondary
              label={t('notices.gameComplete.newUniverse')}
              onPress={choose(newUniverse)}
              style={styles.secondary}
            />
            <Text style={[type.body, styles.body]}>{t('crunch.confirmKeeps')}</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    backgroundColor: colors.surfaceSolid,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
    padding: spacing.xl,
    maxHeight: '100%',
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { textAlign: 'center' },
  body: { color: colors.textMuted, marginTop: spacing.md, textAlign: 'center' },
  data: { marginTop: spacing.md, textAlign: 'center', fontVariant: ['tabular-nums'] },
  action: { marginTop: spacing.xl },
  secondary: { marginTop: spacing.md },
});
