import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
} from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { D, type EraId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { markInteraction, useUiStore } from '@/store/ui-store';
import { useIdentityPreview } from '@/visuals/identity-preview-store';
import { cosmosZoneWindow, subscribeCosmosZone } from '@/visuals/layout-registry';
import { catchablePhenomena } from '@/visuals/phenomenon-catch';
import { PHENOMENON_HIT_DP, phenomenonSeed } from '@/visuals/phenomenon-spot';
import { currentTapGain } from '@/visuals/tap-gain';
import { catchPhenomenonById, tapCosmos } from '@/visuals/tap';
import { SurgeBadge } from './surge-badge';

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
  // Un solo selector de valor simple (un string "era:id:cuadrante:segundos:x:y" por fenómeno, separados
  // por ";"): los que dibuja la escena y se pueden cazar (la misma lista que el toque). Cambia al aparecer o
  // irse alguno, no con el paso del tiempo.
  const sequence = useUiStore((s) => s.sequence);
  const previewing = useIdentityPreview((s) => s.scene !== null);
  const phenomenaKey = useGameStore((s) =>
    catchablePhenomena(s.game, sequence, previewing)
      .map((p) => `${p.era}:${p.id}:${p.slot}:${p.reward ?? 0}:${p.x}:${p.y}`)
      .join(';'),
  );
  const phenomena = useMemo(
    () =>
      phenomenaKey === ''
        ? []
        : phenomenaKey.split(';').map((item) => {
            const [era, id, slot, reward, x, y] = item.split(':');
            return {
              era: era as EraId,
              id: Number(id),
              slot: Number(slot),
              reward: Number(reward),
              x: Number(x),
              y: Number(y),
            };
          }),
    [phenomenaKey],
  );
  // TalkBack no ve el cosmos: avisa una sola vez de cada fenómeno nuevo (dura pocos segundos y
  // aparece en cualquier lado), uno por uno. No avisa de los que ya estaban al montar, al irse ni
  // durante una cinemática (entonces no son cazables); el que reaparece tras la cinemática ya se
  // había avisado. La pantalla principal sigue montada debajo de Ajustes: solo anuncia con la ruta
  // a la vista; al volver, los todavía cazables y sin anunciar se anuncian una vez.
  const onMain = usePathname() === '/';
  const announced = useRef<Set<number> | null>(null);
  announced.current ??= new Set(phenomena.map((p) => p.id));
  // Los anunciados se podan con los fenómenos de la partida (no con los cazables, que se vacían en
  // las cinemáticas): al reiniciar el progreso los ids se repiten y se vuelven a anunciar, y el
  // conjunto no crece. Las referencias solo cambian cuando cambia la lista (no hay trabajo por tick).
  const gamePhenomena = useGameStore((s) => s.game.stats.phenomena);
  const crunches = useGameStore((s) => s.game.prestige.crunches);
  useEffect(() => {
    const seen = announced.current;
    if (seen === null || seen.size === 0) return;
    const alive = new Set(gamePhenomena.map((p) => phenomenonSeed(crunches, p.n)));
    for (const id of seen) if (!alive.has(id)) seen.delete(id);
  }, [gamePhenomena, crunches]);
  useEffect(() => {
    if (!onMain) return;
    const seen = announced.current;
    if (seen === null) return;
    for (const p of phenomena) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      AccessibilityInfo.announceForAccessibility(
        t('universe.phenomenonAppeared', { name: t(`phenomenon.${p.era}`) }),
      );
    }
  }, [onMain, phenomena, t]);
  // La zona del cosmos cambia (HUD, rotación): los botones la siguen, como el dibujo.
  const zone = useSyncExternalStore(subscribeCosmosZone, cosmosZoneWindow);
  // Un botón por fenómeno visible, con clave estable (su id): cazar uno no mueve ni reinicia los demás.
  const catchButtons =
    zone === null
      ? null
      : phenomena.map((p) => {
          // El lugar con el que lo dibuja la escena (depende de su era).
          const spot = { x: p.x, y: p.y };
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={t('universe.catchPhenomenon', {
                name: t(`phenomenon.${p.era}`),
                place: t(`universe.phenomenonPlace.${p.slot as 0 | 1 | 2 | 3}`),
              })}
              accessibilityHint={t('universe.catchPhenomenonHint', {
                name: t(`phenomenon.${p.era}`),
                seconds: p.reward,
              })}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={() => {
                // Una acción de TalkBack no genera toques: se cuenta aparte para el modo contemplar.
                markInteraction();
                catchPhenomenonById(p.id);
              }}
              // Para el dedo es lo mismo que tocar el cosmos: caza el fenómeno más cercano al dedo
              // dentro de su círculo, fuera de todos es un toque normal en ese lugar (decide
              // `tapCosmos` por distancia, no por cuál botón recibió el toque).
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
        });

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
      {catchButtons}
      {zone !== null && sequence === null && (
        <SurgeBadge top={zone.y - origin.y} left={zone.x - origin.x} width={zone.width} />
      )}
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
