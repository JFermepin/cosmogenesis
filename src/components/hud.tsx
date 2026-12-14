import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { ERA_RESOURCES, visibleResources, type EraId } from '@/engine';
import { heroResource } from '@/components/hud-model';
import { ResourceHero } from '@/components/resource-hero';
import { SettingsButton } from '@/components/settings-button';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { spacing, type } from '@/theme';
import { durationParts } from '@/utils/format-duration';

/**
 * Lo que flota arriba del cosmos: nombre de la era elegida, tiempo del universo, el recurso héroe
 * de la era (solo lectura) y Ajustes. Mide su alto (con la barra de estado) y lo guarda en el
 * store: la hoja y los avisos se ubican con él. El resto de los recursos vive en la hoja.
 */
export function Hud() {
  const insets = useSafeAreaInsets();
  const era = useSelectedEra();
  return (
    <View
      // Lo que no es un contador deja pasar el toque al cosmos.
      pointerEvents="box-none"
      style={[styles.hud, { paddingTop: insets.top }]}
      onLayout={({ nativeEvent }) =>
        useUiStore.getState().setHeaderHeight(nativeEvent.layout.height)
      }
    >
      <View style={styles.left} pointerEvents="box-none">
        <EraTitle era={era} />
        <UniverseClock />
        <Hero era={era} />
      </View>
      <SettingsButton />
    </View>
  );
}

function EraTitle({ era }: { era: EraId }) {
  const { t } = useTranslation();
  return (
    <Text style={[type.heading, styles.title]} numberOfLines={1} pointerEvents="none">
      {t(`era.${era}.name`)}
    </Text>
  );
}

/** Tiempo del universo actual desde el Big Bang. Se actualiza cuando cambia el texto, no en cada tick. */
function UniverseClock() {
  const { t } = useTranslation();
  const text = useGameStore((s) => {
    const parts = durationParts(s.game.stats.playTimeSeconds);
    return t(`duration.${parts.key}`, {
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
    });
  });
  return (
    <Text style={[type.muted, styles.clock]} numberOfLines={1} pointerEvents="none">
      {t('hud.sinceBigBang', { time: text })}
    </Text>
  );
}

function Hero({ era }: { era: EraId }) {
  const hero = useGameStore(
    useShallow((s) =>
      heroResource(
        era,
        visibleResources(s.game).filter((id) => ERA_RESOURCES[era].includes(id)),
      ),
    ),
  );
  return hero === null ? null : <ResourceHero id={hero} />;
}

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  left: { flex: 1, paddingLeft: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  title: { height: 24, textAlignVertical: 'center' },
  clock: { height: 18, textAlignVertical: 'center', marginBottom: spacing.xs },
});
