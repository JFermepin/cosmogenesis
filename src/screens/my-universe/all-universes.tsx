import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GameState, UniverseRecord } from '@/engine';
import { colors, spacing, type } from '@/theme';
import { durationParts } from '@/utils/format-duration';
import { universeList, type UniverseList } from './model';
import { SampleSource } from './sample-source';
import { useUniverseData } from './source';
import { UniverseRow } from './universe-row';
import { MAX_FIXED_SCALE } from './switch';
import { useTapGuard } from './use-tap-guard';

type Row = { item: UniverseRecord } | { current: UniverseList['current'] };

/** Lo que se ve de la lista: del universo en curso, la duración cambia como mucho una vez por segundo. */
function listKey(game: GameState): string {
  const { crunches, activeArchetype, history } = game.prestige;
  const { hours, minutes, seconds } = durationParts(game.stats.playTimeSeconds);
  const shown = hours > 0 || minutes > 0 ? `${hours}:${minutes}` : `${seconds}`;
  return [
    crunches,
    history.length,
    history[history.length - 1]?.number,
    activeArchetype,
    game.unlocked.eras.length,
    shown,
  ].join('|');
}

const keyOf = (row: Row) => ('item' in row ? String(row.item.number) : 'current');
const renderRow = ({ item }: { item: Row }) => <UniverseRow {...item} />;

export function AllUniversesScreen() {
  return (
    <SampleSource>
      <AllUniverses />
    </SampleSource>
  );
}

/** Todos los universos: el que está en curso y los cerrados, del más nuevo al más viejo. */
function AllUniverses() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { current, closed, unrecorded } = useUniverseData(listKey, universeList);
  const goBack = useTapGuard(() => router.back());
  const rows: Row[] = [{ current }, ...closed.map((item) => ({ item }))];
  return (
    <View testID="all-universes" style={styles.root}>
      <View style={[styles.head, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('timeline.backA11y')}
          onPress={goBack}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Text style={[type.button, styles.muted]} maxFontSizeMultiplier={MAX_FIXED_SCALE}>
            {t('timeline.back')}
          </Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[type.heading, styles.title]}
          maxFontSizeMultiplier={MAX_FIXED_SCALE}
        >
          {t('myUniverse.yourUniverses')}
        </Text>
        <View style={styles.back} />
      </View>
      <FlatList
        data={rows}
        keyExtractor={keyOf}
        renderItem={renderRow}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.lg }]}
        ListFooterComponent={
          unrecorded > 0 ? (
            <Text style={[type.muted, styles.footer]}>
              {t('myUniverse.unrecorded', { n: unrecorded })}
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md },
  back: { minWidth: 80, minHeight: 48, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  muted: { color: colors.textMuted },
  title: { flex: 1, textAlign: 'center' },
  list: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  footer: { paddingTop: spacing.md, textAlign: 'center' },
});
