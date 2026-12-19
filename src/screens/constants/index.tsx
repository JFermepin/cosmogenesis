import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, PERMANENT_UPGRADE_IDS } from '@/engine';
import { constantsUnlocked } from '@/components/sheet/sheet-locks';
import { useSheetScrollHandler } from '@/components/sheet/sheet-scroll';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { ArchetypeList } from './archetype-list';
import { ArchetypePreview } from './archetype-preview';
import { ConstantRow } from './constant-row';
import { ConstantsLocked } from './constants-locked';
import { CrunchCard } from './crunch-card';
import { ForgeRow } from './forge-row';
import { FrequencyRow } from './frequency-row';
import { PermanentRow } from './permanent-row';
import { crunchCardEnd, setConstantsScrollToTop } from './singularity-bar';

export function ConstantsScreen() {
  const unlocked = useGameStore((s) => constantsUnlocked(s.game));
  return unlocked ? <ConstantsList /> : <ConstantsLocked />;
}

/** La lista real: solo existe con Constantes desbloqueada, así que solo entonces se registra el regreso arriba. */
function ConstantsList() {
  const { t } = useTranslation();
  const ref = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const onScroll = useSheetScrollHandler();
  const reduceMotion = useReducedMotion();
  // El renglón de Singularidades (en la cabecera de la hoja) vuelve la lista a la tarjeta del Big Crunch.
  useEffect(
    () => setConstantsScrollToTop(() => ref.current?.scrollTo({ y: 0, animated: !reduceMotion })),
    [reduceMotion],
  );
  // Sin lista no hay tarjeta que medir: el renglón de la cabecera no debe aparecer.
  useEffect(() => () => crunchCardEnd.set(Number.POSITIVE_INFINITY), []);
  return (
    <Animated.ScrollView
      ref={ref}
      contentContainerStyle={styles.content}
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      <View onLayout={({ nativeEvent: { layout } }) => crunchCardEnd.set(layout.y + layout.height)}>
        <CrunchCard />
      </View>
      <Text style={[type.heading, styles.section]} accessibilityRole="header">
        {t('constants.sectionConstants')}
      </Text>
      <Text style={[type.muted, styles.hint]}>{t('constants.nextUniverseHint')}</Text>
      {CONSTANT_IDS.map((id, i) => (
        <ConstantRow key={id} id={id} index={i} />
      ))}
      <ArchetypePreview index={CONSTANT_IDS.length} />
      <ArchetypeList index={CONSTANT_IDS.length + 1} />
      <Text style={[type.heading, styles.section]} accessibilityRole="header">
        {t('constants.sectionPermanents')}
      </Text>
      <ForgeRow index={CONSTANT_IDS.length + 2} />
      <FrequencyRow index={CONSTANT_IDS.length + 3} />
      {PERMANENT_UPGRADE_IDS.map((id, i) => (
        <PermanentRow key={id} id={id} index={CONSTANT_IDS.length + 4 + i} />
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  section: { marginBottom: spacing.xs },
  hint: { marginBottom: spacing.md },
});
