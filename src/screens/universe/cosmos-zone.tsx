import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { markInteraction } from '@/store/ui-store';
import { currentTapGain } from '@/visuals/tap-gain';
import { tapCosmos } from '@/visuals/tap';

/**
 * La capa de toque del cosmos: ocupa toda la pantalla, detrás del HUD y de la hoja, y deja ver el
 * canvas. Es el botón de toque: produce el recurso de cada era desbloqueada, sin importar la era
 * elegida. Solo recibe toques: nunca arrastra.
 */
export function CosmosZone() {
  const { t } = useTranslation();
  const format = useFormat();
  // Selectores de valores simples: un objeto nuevo en cada lectura rompería el store.
  const value = useGameStore((s) => format(currentTapGain(s.game, 0)?.amount ?? D(0)));
  const gainId = useGameStore((s) => currentTapGain(s.game, 0)?.resource);
  const resource = gainId === undefined ? '' : t(`resource.${gainId}`).toLowerCase();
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
        accessibilityRole="button"
        accessibilityLabel={t('universe.tap')}
        accessibilityHint={t('universe.tapHint', { value, resource })}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          // Una acción de TalkBack no genera toques: se cuenta aparte para el modo contemplar.
          markInteraction();
          // El lector de pantalla no da coordenadas: el toque va al centro de la capa.
          ref.current?.measureInWindow((x, y, w, h) => tapCosmos(x + w / 2, y + h / 2));
        }}
        onPressIn={({ nativeEvent }) =>
          tapCosmos(
            origin.current.x + nativeEvent.locationX,
            origin.current.y + nativeEvent.locationY,
          )
        }
      />
    </View>
  );
}
