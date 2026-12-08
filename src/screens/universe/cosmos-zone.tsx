import { useCallback, useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RESOURCES, TAP_RESOURCE, tapValue, type EraId } from '@/engine';
import { EraSelector } from '@/components/era-selector';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { cosmosZoneWindow, setCosmosZone } from '@/visuals/layout-registry';
import { tapCosmos } from '@/visuals/tap';
import { cosmosZoneHeight } from './cosmos-zone-height';

/** Posición del toque en la ventana: zona registrada + posición dentro de la zona. */
function tapInZone(locationX: number, locationY: number, gain: string | null): void {
  const zone = cosmosZoneWindow();
  tapCosmos((zone?.x ?? 0) + locationX, (zone?.y ?? 0) + locationY, gain);
}

const TAP_ERA = RESOURCES[TAP_RESOURCE].era;

/**
 * La zona del cosmos: transparente, deja ver el canvas. Con la Era cuántica elegida es el botón de
 * toque (produce energía); con otra era, tocar es solo visual y el lector de pantalla la ignora.
 */
export function CosmosZone({ era }: { era: EraId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { height } = useWindowDimensions();
  const producing = era === TAP_ERA;
  const value = useGameStore((s) => format(tapValue(s.game)));
  const ref = useRef<ComponentRef<typeof View>>(null);

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, h) => setCosmosZone({ x, y, width, height: h }));
  }, []);
  // Al volver a Universo se mide de nuevo: el canvas comparte la zona con las otras pestañas.
  useFocusEffect(measure);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{ height: cosmosZoneHeight(height) }}
      onLayout={measure}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        accessible={producing}
        accessibilityElementsHidden={!producing}
        importantForAccessibility={producing ? 'yes' : 'no-hide-descendants'}
        accessibilityRole="button"
        accessibilityLabel={t('universe.tap')}
        accessibilityHint={t('universe.tapHint', { value })}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          // El lector de pantalla no da coordenadas: el toque va al centro de la zona.
          ref.current?.measureInWindow((x, y, w, h) =>
            tapCosmos(x + w / 2, y + h / 2, producing ? value : null),
          );
        }}
        onPressIn={({ nativeEvent }) =>
          tapInZone(nativeEvent.locationX, nativeEvent.locationY, producing ? value : null)
        }
      />
      <View style={styles.selector} pointerEvents="box-none">
        <EraSelector />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  selector: { position: 'absolute', top: 0, left: 0, right: 0 },
});
