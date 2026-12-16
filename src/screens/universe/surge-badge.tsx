import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { D, type UpgradeId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { activeSurge } from '@/screens/upgrade-now';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

/**
 * El brote en curso, arriba en la zona del cosmos: qué lo da y cuánto le queda, para verlo sin abrir
 * Mejoras. No recibe toques. El lector de pantalla lo anuncia una vez al empezar, no cada segundo.
 */
export function SurgeBadge({ top, left, width }: { top: number; left: number; width: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const onMain = usePathname() === '/';
  // Un valor simple ("id:factor:segundos"): cambia una vez por segundo, no en cada tick.
  const key = useGameStore((s) => {
    const surge = activeSurge(s.game);
    return surge === null ? '' : `${surge.id}:${surge.factor}:${surge.seconds}`;
  });
  const active = key !== '';
  const [id, factor, seconds] = key.split(':');
  const name = active ? t(`upgrade.${id as UpgradeId}.name`) : '';
  const value = active ? format(D(factor)) : '';

  // Uno que ya corría al montar no se anuncia; cazar otra nube lo alarga, tampoco.
  const announced = useRef(active);
  useEffect(() => {
    if (!active) {
      announced.current = false;
      return;
    }
    if (announced.current || !onMain) return;
    announced.current = true;
    AccessibilityInfo.announceForAccessibility(
      t('universe.surgeStarted', { name, value, seconds }),
    );
  }, [active, onMain, t, name, value, seconds]);

  if (!active) return null;
  return (
    <View pointerEvents="none" style={[styles.row, { top: top + spacing.sm, left, width }]}>
      <Text style={styles.badge}>{t('universe.surge', { name, value, seconds })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', alignItems: 'center' },
  badge: {
    ...type.body,
    color: colors.number,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
});
