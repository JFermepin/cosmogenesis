import { useEffect, useRef, useState } from 'react';
import { persistSeenAnimation } from '@/store/persistence';
import { useSeenStore } from '@/store/seen-store';
import { totalMs } from '../sequence/timeline';
import type { SequenceKind } from '../visual-events';

/** Margen con el que una secuencia corrida hasta el final se cuenta como vista (reloj del director vs. el nuestro). */
const COMPLETE_MARGIN_MS = 400;

/** La secuencia corrió casi todo lo que dura: se la vio, no se la salteó ni se la reemplazó. */
export function watchedFully(
  kind: SequenceKind,
  elapsedMs: number,
  reduceMotion: boolean,
): boolean {
  return elapsedMs >= totalMs(kind, reduceMotion) - COMPLETE_MARGIN_MS;
}

/**
 * La primera vez que se ve cada secuencia a pantalla completa no se puede saltear: obliga a verla. Cuando
 * una termina de verse entera queda marcada y desde entonces sí. Las vistas previas de desarrollo siempre
 * se pueden saltear y no marcan nada. `markPreview` se llama justo antes de reproducir una.
 */
export function useFirstViewLock(
  sequence: SequenceKind | null,
  reduceMotion: boolean,
): { skippable: boolean; markPreview: () => void } {
  const seen = useSeenStore((s) => s.seen);
  const [preview, setPreview] = useState(false);
  const previewRef = useRef(false);
  const previous = useRef<SequenceKind | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    if (sequence !== null) {
      if (previous.current !== sequence) startedAt.current = Date.now();
    } else if (previous.current !== null) {
      if (
        !previewRef.current &&
        watchedFully(previous.current, Date.now() - startedAt.current, reduceMotion)
      ) {
        persistSeenAnimation(previous.current);
      }
      previewRef.current = false;
      setPreview(false);
    }
    previous.current = sequence;
  }, [sequence, reduceMotion]);

  return {
    skippable: sequence !== null && (preview || seen.includes(sequence)),
    markPreview: () => {
      previewRef.current = true;
      setPreview(true);
    },
  };
}
