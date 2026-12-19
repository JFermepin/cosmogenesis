import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { visibleResources } from '@/engine';
import { EraTitle } from '@/components/era-title';
import { heroResource } from '@/components/hud-model';
import { ResourceHero } from '@/components/resource-hero';
import { SettingsButton } from '@/components/settings-button';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { spacing } from '@/theme';

/**
 * Lo que flota arriba del cosmos: título de la era actual (nombre, años y puntitos; abre la línea de tiempo), el recurso héroe
 * de la era (solo lectura) y Ajustes. Mide su alto (con la barra de estado) y lo guarda en el
 * store: la hoja y los avisos se ubican con él. El resto de los recursos vive en la hoja.
 */
export function Hud() {
  const insets = useSafeAreaInsets();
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
        <EraTitle />
        <Hero />
      </View>
      <SettingsButton />
    </View>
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
});
