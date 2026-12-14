import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cosmicTimeSeconds, visibleResources, type EraId } from '@/engine';
import { heroResource } from '@/components/hud-model';
import { ResourceHero } from '@/components/resource-hero';
import { SettingsButton } from '@/components/settings-button';
import { useCurrentEra } from '@/hooks/use-current-era';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { spacing, type } from '@/theme';
import { cosmicTimeParts } from '@/utils/format-cosmic-time';

/**
 * Lo que flota arriba del cosmos: nombre de la era elegida, tiempo cósmico desde el Big Bang, el recurso héroe
 * de la era (solo lectura) y Ajustes. Mide su alto (con la barra de estado) y lo guarda en el
 * store: la hoja y los avisos se ubican con él. El resto de los recursos vive en la hoja.
 */
export function Hud() {
  const insets = useSafeAreaInsets();
  // El título y el héroe siguen a la era actual, no a la que se mira en la hoja.
  const era = useCurrentEra();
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
        <Hero />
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

/** Tiempo cósmico desde el Big Bang: sube con las compras. Se actualiza cuando cambia el texto. */
function UniverseClock() {
  const { t, i18n } = useTranslation();
  const text = useGameStore((s) => {
    const parts = cosmicTimeParts(cosmicTimeSeconds(s.game));
    const value = i18n.language.startsWith('es') ? parts.value.replace('.', ',') : parts.value;
    return t(`hud.cosmic.${parts.key}`, { value });
  });
  return (
    <Text style={[type.muted, styles.clock]} numberOfLines={1} pointerEvents="none">
      {t('hud.sinceBigBang', { time: text })}
    </Text>
  );
}

function Hero() {
  const hero = useGameStore((s) => heroResource(s.game.unlocked.eras, visibleResources(s.game)));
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
