import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ResourceBar } from '@/components/resource-bar';
import { SettingsButton } from '@/components/settings-button';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useUiStore } from '@/store/ui-store';

/**
 * Lo que flota arriba del cosmos: los recursos de la era elegida (solo lectura) y Ajustes. Mide su
 * alto (con la barra de estado) y lo guarda en el store: la hoja y los avisos se ubican con él.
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
      <View style={styles.bar} pointerEvents="box-none">
        <ResourceBar era={era} />
      </View>
      <SettingsButton />
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bar: { flex: 1 },
});
