import { useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDirector } from '../sequence/instance';
import { phaseStart } from '../sequence/timeline';
import type { SequenceKind } from '../visual-events';

/**
 * Los toques de este margen inicial se ignoran: el último toque del prólogo (o un doble toque al
 * comprar una era) no debe saltear la animación que acaba de empezar. Con movimiento reducido la
 * secuencia dura 500 ms: se acaba antes de que el salteo esté disponible.
 */
export const SKIP_GRACE_MS = 800;

/**
 * El Big Crunch lo confirma un toque en un modal de Constantes que se cierra y navega al Universo: el
 * margen cubre ese cierre, la navegación y un doble toque, más que el de las demás secuencias.
 */
export const CRUNCH_SKIP_GRACE_MS = 1300;

/**
 * Margen de toques ignorados de la secuencia `kind`. La detonación sigue al prólogo, donde el jugador
 * toca rápido: el salteo recién se habilita al empezar `blast` (el golpe); después sí se puede saltear.
 * El crunch sigue a un toque de confirmación: ver `CRUNCH_SKIP_GRACE_MS`.
 */
export function skipGraceMs(kind: SequenceKind | null, reduceMotion: boolean): number {
  if (kind === 'detonation' && !reduceMotion) return phaseStart('detonation', 'blast');
  if (kind === 'crunch' && !reduceMotion) return CRUNCH_SKIP_GRACE_MS;
  return SKIP_GRACE_MS;
}

/**
 * Toque a pantalla completa que saltea la secuencia en curso. El montaje lo decide quien la usa
 * (solo mientras `ui-store.sequence` no es null, y no en el prólogo previo a la detonación).
 */
export function SkipLayer({ graceMs = SKIP_GRACE_MS }: { graceMs?: number }) {
  const { t } = useTranslation();
  const mountedAt = useRef(Date.now());
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      accessibilityRole="button"
      accessibilityLabel={t('sequence.skip')}
      onPress={() => {
        if (Date.now() - mountedAt.current >= graceMs) getDirector()?.skip();
      }}
    />
  );
}
