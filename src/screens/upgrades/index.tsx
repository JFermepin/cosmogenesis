import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { UPGRADES_BY_ERA } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import {
  useFoldMinHeight,
  useFoldTopInset,
  useSheetScrollHandler,
} from '@/components/sheet/sheet-scroll';
import { useGameStore } from '@/store/game-store';
import { spacing } from '@/theme';
import { LockedUpgradeRow } from './locked-upgrade-row';
import { UpgradeRow } from './upgrade-row';

export function UpgradesScreen() {
  const era = useSelectedEra();
  const onScroll = useSheetScrollHandler();
  const minHeight = useFoldMinHeight();
  const topInset = useFoldTopInset();
  // Un desbloqueo es permanente: manda `unlocked.upgrades`, no el saldo actual.
  const locked = useGameStore(
    useShallow((s) =>
      UPGRADES_BY_ERA[era].filter(
        (id) => !s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );

  // Orden fijo, el del contenido: ninguna tarjeta se mueve al desbloquearla o comprarla.
  return (
    <View style={styles.container}>
      <Animated.ScrollView
        testID="upgrades-list"
        key={era}
        contentContainerStyle={[styles.content, { minHeight, paddingTop: spacing.md + topInset }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {UPGRADES_BY_ERA[era].map((id, i) =>
          locked.includes(id) ? (
            <LockedUpgradeRow key={id} id={id} index={i} />
          ) : (
            <UpgradeRow key={id} id={id} index={i} />
          ),
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
});
