import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import { GENERATORS_BY_ERA, PROJECTS_BY_ERA } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import {
  useFoldMinHeight,
  useFoldTopInset,
  useSheetScrollHandler,
} from '@/components/sheet/sheet-scroll';
import { useGameStore } from '@/store/game-store';
import { spacing } from '@/theme';
import { AutobuyToggle } from './autobuy-toggle';
import { BuyAmountSelector } from './buy-amount-selector';
import { GeneratorRow } from './generator-row';
import { MechanicCards } from './mechanic-cards';
import { mechanicsOfEra } from './mechanic-model';
import { MemoryTag } from './memory-tag';
import { NextEraRow } from './next-era-row';
import { ProjectRow } from './project-row';

export function UniverseScreen() {
  const era = useSelectedEra();
  const onScroll = useSheetScrollHandler();
  const minHeight = useFoldMinHeight();
  const topInset = useFoldTopInset();
  const generators = useGameStore(
    useShallow((s) =>
      GENERATORS_BY_ERA[era].filter((id) => s.game.unlocked.generators.includes(id)),
    ),
  );
  const mechanics = useGameStore((s) => mechanicsOfEra(s.game.upgrades, era).length);
  const projects = useGameStore(
    useShallow((s) => PROJECTS_BY_ERA[era].filter((id) => s.game.unlocked.projects.includes(id))),
  );

  return (
    <View style={styles.container}>
      <Animated.ScrollView
        key={era}
        testID="universe-list"
        contentContainerStyle={[styles.content, { minHeight, paddingTop: spacing.md + topInset }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <MemoryTag />
        {/* El interruptor va primero: no se mueve cuando el selector aparece o se oculta. */}
        <AutobuyToggle />
        <BuyAmountSelector />
        <MechanicCards era={era} startIndex={0} />
        {generators.map((id, i) => (
          <GeneratorRow key={id} id={id} index={mechanics + i} />
        ))}
        {projects.map((id, i) => (
          <ProjectRow key={id} id={id} index={mechanics + generators.length + i} />
        ))}
        <NextEraRow index={mechanics + generators.length + projects.length} />
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
});
