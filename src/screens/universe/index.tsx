import { ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { GENERATOR_IDS } from '@/engine';
import { ResourceBar } from '@/components/resource-bar';
import { useGameStore } from '@/store/game-store';
import { spacing } from '@/theme';
import { GeneratorRow } from './generator-row';
import { TapButton } from './tap-button';

export function UniverseScreen() {
  const ids = useGameStore(
    useShallow((s) => GENERATOR_IDS.filter((id) => s.game.unlocked.generators.includes(id))),
  );

  return (
    <View style={styles.container}>
      <ResourceBar />
      <ScrollView contentContainerStyle={styles.content}>
        <TapButton />
        {ids.map((id) => (
          <GeneratorRow key={id} id={id} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
});
