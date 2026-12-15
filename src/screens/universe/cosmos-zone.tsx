import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { D, PHENOMENON } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { markInteraction, useUiStore } from '@/store/ui-store';
import { cosmosZoneWindow, subscribeCosmosZone } from '@/visuals/layout-registry';
import { catchablePhenomenon } from '@/visuals/phenomenon-catch';
import { PHENOMENON_HIT_DP, phenomenonSpot, type PhenomenonEra } from '@/visuals/phenomenon-spot';
import { currentTapGain } from '@/visuals/tap-gain';
import { catchPhenomenonAt, tapCosmos } from '@/visuals/tap';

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
  // Origen de la capa en la ventana: el toque llega en coordenadas de la capa. Es estado y no una
  // ref: la medición llega después del primer layout y el botón del fenómeno tiene que reubicarse.
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const measure = () => {
    ref.current?.measureInWindow((x, y) => {
      setOrigin((current) => (current.x === x && current.y === y ? current : { x, y }));
    });
  };
  // Un solo selector de valor simple (un string "era:id", sin objetos nuevos): solo el fenómeno que
  // dibuja la escena y que se puede cazar (la misma regla que el toque). Cambia al aparecer o irse.
  const sequence = useUiStore((s) => s.sequence);
  const phenomenonKey = useGameStore((s) => {
    const p = catchablePhenomenon(s.game, sequence);
    return p === null ? null : `${p.era}:${p.id}:${p.slot}`;
  });
  const [phenomenonEra, rawId, rawSlot] =
    phenomenonKey === null ? [null, null, null] : phenomenonKey.split(':');
  const phenomenonId = rawId === null ? null : Number(rawId);
  // TalkBack no ve el cosmos: avisa una sola vez de cada fenómeno nuevo (dura pocos segundos y
  // aparece en cualquier lado). No avisa al montar con uno ya visible, al irse ni durante una
  // cinemática (entonces no es cazable); el que reaparece tras la cinemática ya se había avisado.
  // La pantalla principal sigue montada debajo de Ajustes: solo anuncia con la ruta a la vista. Al
  // volver, un fenómeno todavía cazable y sin anunciar se anuncia una vez.
  const onMain = usePathname() === '/';
  const announced = useRef<number | null>(phenomenonId);
  useEffect(() => {
    if (!onMain || phenomenonId === null || phenomenonId === announced.current) return;
    announced.current = phenomenonId;
    AccessibilityInfo.announceForAccessibility(
      t('universe.phenomenonAppeared', { name: t(`phenomenon.${phenomenonEra as PhenomenonEra}`) }),
    );
  }, [onMain, phenomenonId, phenomenonEra, t]);
  // La zona del cosmos cambia (HUD, rotación): el botón la sigue, como el dibujo.
  const zone = useSyncExternalStore(subscribeCosmosZone, cosmosZoneWindow);
  const spot =
    phenomenonId === null || rawSlot === null
      ? null
      : phenomenonSpot(phenomenonId, Number(rawSlot));
  const catchButton =
    phenomenonEra === null || spot === null || zone === null ? null : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('universe.catchPhenomenon')}
        accessibilityHint={t('universe.catchPhenomenonHint', {
          name: t(`phenomenon.${phenomenonEra as PhenomenonEra}`),
          seconds: PHENOMENON.rewardSeconds,
        })}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          // Una acción de TalkBack no genera toques: se cuenta aparte para el modo contemplar.
          markInteraction();
          catchPhenomenonAt(null);
        }}
        // Para el dedo es lo mismo que tocar el cosmos: dentro del círculo caza, fuera es un toque
        // normal en ese lugar (la decisión es de `tapCosmos`, sin perderlo ni contarlo doble).
        onPressIn={({ nativeEvent }) => {
          const now = cosmosZoneWindow() ?? zone;
          tapCosmos(
            now.x + spot.x * now.width - PHENOMENON_HIT_DP + nativeEvent.locationX,
            now.y + spot.y * now.height - PHENOMENON_HIT_DP + nativeEvent.locationY,
          );
        }}
        style={[
          styles.catch,
          {
            left: zone.x - origin.x + spot.x * zone.width - PHENOMENON_HIT_DP,
            top: zone.y - origin.y + spot.y * zone.height - PHENOMENON_HIT_DP,
          },
        ]}
      />
    );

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
          tapCosmos(origin.x + nativeEvent.locationX, origin.y + nativeEvent.locationY)
        }
      />
      {catchButton}
    </View>
  );
}

const styles = StyleSheet.create({
  catch: {
    position: 'absolute',
    width: PHENOMENON_HIT_DP * 2,
    height: PHENOMENON_HIT_DP * 2,
    borderRadius: PHENOMENON_HIT_DP,
  },
});
