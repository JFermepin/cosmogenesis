import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { activeArchetype, pendingArchetype } from '@/engine';
import { Card } from '@/components/card';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

/**
 * Qué universo formarían las constantes elegidas (vista previa del próximo) y cuál es el actual,
 * que queda fijo hasta el próximo Big Crunch.
 */
export function ArchetypePreview({ index = 0 }: { index?: number }) {
  const { t } = useTranslation();
  const pending = useGameStore((s) => pendingArchetype(s.game));
  const current = useGameStore((s) => activeArchetype(s.game));
  const isNew = useGameStore(
    (s) => pending !== null && !s.game.prestige.discoveredArchetypes.includes(pending),
  );

  return (
    <Card index={index}>
      <View style={styles.row}>
        <Text style={[type.heading, styles.text]}>
          {t('archetype.preview', {
            name: pending === null ? t('archetype.none') : t(`archetype.${pending}.name`),
          })}
        </Text>
        {isNew && <Text style={[type.amount, styles.badge]}>{t('archetype.new')}</Text>}
      </View>
      <Text style={[type.muted, styles.current]}>
        {current === null
          ? t('archetype.currentNone')
          : t('archetype.current', { name: t(`archetype.${current}.name`) })}
      </Text>
      <Text style={type.muted}>{t('archetype.currentHint')}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flexShrink: 1 },
  badge: {
    color: colors.accent,
    borderColor: colors.accent,
    borderWidth: 2,
    paddingHorizontal: spacing.xs,
  },
  current: { marginTop: spacing.sm },
});
