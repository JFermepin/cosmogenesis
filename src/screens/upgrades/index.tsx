import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { UPGRADES_BY_ERA } from '@/engine';
import { EraSelector } from '@/components/era-selector';
import { ResourceBar } from '@/components/resource-bar';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { UpgradeRow } from './upgrade-row';

export function UpgradesScreen() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  const ids = useGameStore(
    useShallow((s) =>
      UPGRADES_BY_ERA[era].filter(
        (id) => s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );
  const allBought = useGameStore(
    (s) =>
      UPGRADES_BY_ERA[era].length > 0 &&
      UPGRADES_BY_ERA[era].every((id) => s.game.upgrades.includes(id)),
  );

  return (
    <View style={styles.container}>
      <EraSelector />
      <ResourceBar era={era} />
      <ScrollView contentContainerStyle={styles.content}>
        {ids.length === 0 ? (
          <Text style={[type.muted, styles.empty]}>
            {t(allBought ? 'upgrades.allBought' : 'upgrades.empty')}
          </Text>
        ) : (
          ids.map((id, i) => <UpgradeRow key={id} id={id} index={i} />)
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
