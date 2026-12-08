import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { ERA_IDS } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { spacing } from '@/theme';
import { ChipGroup } from './chip-group';

/** Chips de las eras desbloqueadas. Se oculta mientras haya una sola. */
export function EraSelector() {
  const { t } = useTranslation();
  const eras = useGameStore(
    useShallow((s) => ERA_IDS.filter((id) => s.game.unlocked.eras.includes(id))),
  );
  const selected = useSelectedEra();
  const selectEra = useUiStore((s) => s.selectEra);
  if (eras.length < 2) return null;
  return (
    <View style={styles.container}>
      <ChipGroup
        options={eras.map((id) => ({ key: id, label: t(`era.${id}.name`) }))}
        selected={selected}
        accessibilityLabel={t('eraSelector.a11y')}
        onSelect={selectEra}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
});
