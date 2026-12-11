import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RESOURCES, TAP_RESOURCE, tapValue, type EraId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { tapCosmos } from '@/visuals/tap';

const TAP_ERA = RESOURCES[TAP_RESOURCE].era;

/**
 * La capa de toque del cosmos: ocupa toda la pantalla, detrás del HUD y de la hoja, y deja ver el
 * canvas. Con la Era cuántica elegida es el botón de toque (produce energía); con otra era, tocar es
 * solo visual y el lector de pantalla la ignora. Solo recibe toques: nunca arrastra.
 */
export function CosmosZone({ era }: { era: EraId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const producing = era === TAP_ERA;
  const value = useGameStore((s) => format(tapValue(s.game)));
  const ref = useRef<ComponentRef<typeof View>>(null);
  // Origen de la capa en la ventana: el toque llega en coordenadas de la capa.
  const origin = useRef({ x: 0, y: 0 });
  const measure = () => {
    ref.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
    });
  };

  return (
    <View ref={ref} collapsable={false} style={StyleSheet.absoluteFill} onLayout={measure}>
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
          // Una acción de TalkBack no genera toques: se cuenta aparte para el modo contemplar.
          useUiStore.getState().markInteraction();
          // El lector de pantalla no da coordenadas: el toque va al centro de la capa.
          ref.current?.measureInWindow((x, y, w, h) => tapCosmos(x + w / 2, y + h / 2, producing));
        }}
        onPressIn={({ nativeEvent }) =>
          tapCosmos(
            origin.current.x + nativeEvent.locationX,
            origin.current.y + nativeEvent.locationY,
            producing,
          )
        }
      />
    </View>
  );
}
