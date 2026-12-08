import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { GENERATORS_BY_ERA, PROJECTS_BY_ERA, RESOURCES, TAP_RESOURCE } from '@/engine';
import { EraSelector } from '@/components/era-selector';
import { ResourceBar } from '@/components/resource-bar';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { GeneratorRow } from './generator-row';
import { ProjectRow } from './project-row';
import { TapButton } from './tap-button';

/** El toque produce un recurso de una era concreta; el botón solo aparece en esa era. */
const TAP_ERA = RESOURCES[TAP_RESOURCE].era;

export function UniverseScreen() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  const generators = useGameStore(
    useShallow((s) =>
      GENERATORS_BY_ERA[era].filter((id) => s.game.unlocked.generators.includes(id)),
    ),
  );
  const projects = useGameStore(
    useShallow((s) => PROJECTS_BY_ERA[era].filter((id) => s.game.unlocked.projects.includes(id))),
  );
  // Sin el Disco protoplanetario la era planetaria no muestra ningún proyecto: decir por qué.
  const planetLocked = useGameStore(
    (s) =>
      era === 'planet' &&
      !s.game.unlocked.projects.includes('rockyPlanet') &&
      !s.game.projects.includes('rockyPlanet'),
  );

  return (
    <View style={styles.container}>
      <EraSelector />
      <ResourceBar era={era} />
      <ScrollView contentContainerStyle={styles.content}>
        {era === TAP_ERA && <TapButton />}
        {generators.map((id, i) => (
          <GeneratorRow key={id} id={id} index={i} />
        ))}
        {projects.map((id, i) => (
          <ProjectRow key={id} id={id} index={generators.length + i} />
        ))}
        {planetLocked && (
          <Text style={[type.muted, styles.hint]}>
            {t('universe.rockyPlanetHint', { name: t('permanent.protoplanetaryDisk.name') })}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
  hint: { marginTop: spacing.md, textAlign: 'center' },
});
