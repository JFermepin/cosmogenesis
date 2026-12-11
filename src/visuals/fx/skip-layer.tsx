import { useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDirector } from '../sequence/instance';

/**
 * Los toques de este margen inicial se ignoran: el último toque del prólogo (o un doble toque al
 * comprar una era) no debe saltear la animación que acaba de empezar. Con movimiento reducido la
 * secuencia dura 500 ms: se acaba antes de que el salteo esté disponible.
 */
export const SKIP_GRACE_MS = 800;

/**
 * Toque a pantalla completa que saltea la secuencia en curso. El montaje lo decide quien la usa
 * (solo mientras `ui-store.sequence` no es null, y no en el prólogo previo a la detonación).
 */
export function SkipLayer() {
  const { t } = useTranslation();
  const mountedAt = useRef(Date.now());
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      accessibilityRole="button"
      accessibilityLabel={t('sequence.skip')}
      onPress={() => {
        if (Date.now() - mountedAt.current >= SKIP_GRACE_MS) getDirector()?.skip();
      }}
    />
  );
}
