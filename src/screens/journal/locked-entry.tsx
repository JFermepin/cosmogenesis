import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, milestoneProgress, type MilestoneId } from '@/engine';
import { Card } from '@/components/card';
import { useFormat } from '@/hooks/use-format';
import { eraDiscovered } from '@/screens/timeline/timeline-model';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

/** Los hitos que se consiguen al abrir su era: antes de abrirla solo se ve el texto genérico. */
export const HINTLESS = [
  'firstThreeMinutes',
  'darkAges',
  'galaxyEra',
  'solarEra',
  'moltenWorld',
] as const;

type HintedId = Exclude<MilestoneId, (typeof HINTLESS)[number]>;
const hasHint = (id: MilestoneId): id is HintedId =>
  !(HINTLESS as readonly MilestoneId[]).includes(id);

/** Entrada del Diario todavía no conseguida: la pista y cuánto falta, si su era ya se vio. */
export function LockedEntry({ id, index }: { id: MilestoneId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { era } = MILESTONES[id];
  const known = useGameStore((s) => hasHint(id) && eraDiscovered(s.game, era));
  // Un string: la tarjeta solo se vuelve a dibujar cuando cambia lo que muestra.
  const progress = useGameStore((s) => {
    const p = milestoneProgress(s.game, id);
    if (p === null) return null;
    return `${format(p.current)}|${format(p.target)}|${p.current.div(p.target).toNumber()}`;
  });
  const [current, target, fraction] = progress?.split('|') ?? [];
  const hint =
    known && hasHint(id)
      ? t(`journal.${id}.hint`, { target: target ?? '' })
      : t('journalScreen.farHint');
  // Con meta 1 es de sí o no: sin barra.
  const bar = known && progress !== null && target !== '1';

  return (
    // Un solo nodo para el lector de pantalla: "???" leído en voz alta no dice nada.
    <View
      style={styles.locked}
      accessible
      accessibilityLabel={t('journalScreen.lockedA11y')}
      accessibilityHint={
        bar ? `${hint} ${t('journalScreen.progressA11y', { value: current, total: target })}` : hint
      }
    >
      <Card index={index}>
        {known && <Text style={[type.amount, styles.era]}>{t(`era.${era}.name`)}</Text>}
        <Text style={[type.heading, styles.title]}>{t('journalScreen.locked')}</Text>
        <Text style={[type.muted, styles.hint]}>{hint}</Text>
        {bar && (
          <View style={styles.progressRow}>
            <View style={styles.track}>
              <View
                testID="journal-progress"
                style={[styles.fill, { width: `${Number(fraction) * 100}%` }]}
              />
            </View>
            <Text style={type.muted}>
              {t('journalScreen.progressCount', { value: current, total: target })}
            </Text>
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  locked: { opacity: 0.6 },
  era: { fontSize: 15 },
  title: { color: colors.textMuted },
  hint: { marginTop: spacing.xs },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  track: { flex: 1, height: 6, borderWidth: 1, borderColor: colors.border },
  fill: { height: '100%', backgroundColor: colors.accent },
});
