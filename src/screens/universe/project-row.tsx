import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PROJECTS, canBuyProject, type ProjectId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function ProjectRow({ id }: { id: ProjectId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = PROJECTS[id];
  const owned = useGameStore((s) => s.game.projects.includes(id));
  const affordable = useGameStore((s) => canBuyProject(s.game, id));
  const buy = useGameStore((s) => s.buyProject);
  const name = t(`project.${id}.name`);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.description}>{t(`project.${id}.description`)}</Text>
      {owned ? (
        <Text style={styles.completed}>{t('projects.completed')}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('projects.buyA11y', { name, cost, resource })}
          accessibilityState={{ disabled: !affordable }}
          disabled={!affordable}
          onPress={() => buy(id)}
          style={({ pressed }) => [
            styles.buy,
            !affordable && styles.buyDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.buyText, !affordable && styles.buyTextDisabled]}>
            {t('projects.buy', { cost, resource })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderColor: colors.energy,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  name: { color: colors.text, fontSize: 18, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  completed: {
    color: colors.energy,
    fontWeight: '700',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  buy: {
    backgroundColor: colors.energy,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  buyTextDisabled: { color: colors.textMuted },
});
