import { useEffect, useState } from 'react';
import type { SequenceKind } from '@/visuals/visual-events';
import { crunchFallMs } from './prologue-model';

/**
 * `true` mientras el canvas muestra la secuencia de un Big Crunch recién hecho. El estado ya es el del
 * universo nuevo (`bigBangDone` en false), pero el prólogo no debe aparecer ni recibir toques hasta que
 * la secuencia termine (fin natural o salteo: el director deja `sequence` en null). Si la secuencia
 * nunca llega (no hay director), un temporizador la da por terminada. Se calcula durante el render:
 * ni un frame del prólogo antes de tiempo.
 */
export function useCrunchFall(
  bigBangDone: boolean,
  reduceMotion: boolean,
  sequence: SequenceKind | null,
): boolean {
  const [previous, setPrevious] = useState(bigBangDone);
  const [falling, setFalling] = useState(false);
  /** La secuencia `crunch` ya se vio activa: cuando deje de estarlo, la caída terminó. */
  const [started, setStarted] = useState(false);
  const running = sequence === 'crunch';
  if (previous !== bigBangDone) {
    setPrevious(bigBangDone);
    // Solo el paso hecho → pendiente es un crunch; cargar una partida a medio prólogo no lo es.
    setFalling(previous && !bigBangDone);
    setStarted(false);
  } else if (falling && running && !started) {
    setStarted(true);
  } else if (falling && started && !running) {
    setFalling(false);
    setStarted(false);
  }
  useEffect(() => {
    if (!falling) return;
    const timer = setTimeout(() => setFalling(false), crunchFallMs(reduceMotion));
    return () => clearTimeout(timer);
  }, [falling, reduceMotion]);
  return falling;
}
