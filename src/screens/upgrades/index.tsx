import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { UPGRADES_BY_ERA } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { LockedUpgradeRow } from './locked-upgrade-row';
import { UpgradeRow } from './upgrade-row';

export function UpgradesScreen() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  // Un desbloqueo es permanente: manda `unlocked.upgrades`, no el saldo actual.
  const available = useGameStore(
    useShallow((s) =>
      UPGRADES_BY_ERA[era].filter(
        (id) => s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );
  const locked = useGameStore(
    useShallow((s) =>
      UPGRADES_BY_ERA[era].filter(
        (id) => !s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {available.length + locked.length === 0 ? (
          <Text style={[type.muted, styles.empty]}>{t('upgrades.allBought')}</Text>
        ) : (
          <>
            {available.map((id, i) => (
              <UpgradeRow key={id} id={id} index={i} />
            ))}
            {locked.map((id, i) => (
              <LockedUpgradeRow key={id} id={id} index={available.length + i} />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
  empty: { textAlign: 'center', marginTop: spacing.xl },
});
