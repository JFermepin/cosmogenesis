import { useEffect, useState } from 'react';
import { crunchFallMs } from './prologue-model';

/**
 * `true` mientras el canvas muestra la caída de un Big Crunch recién hecho. El estado ya es el del
 * universo nuevo (`bigBangDone` en false), pero el prólogo no debe aparecer ni recibir toques
 * hasta que la caída termine. Se calcula durante el render: ni un frame del prólogo antes de tiempo.
 */
export function useCrunchFall(bigBangDone: boolean, reduceMotion: boolean): boolean {
  const [previous, setPrevious] = useState(bigBangDone);
  const [falling, setFalling] = useState(false);
  if (previous !== bigBangDone) {
    setPrevious(bigBangDone);
    // Solo el paso hecho → pendiente es un crunch; cargar una partida a medio prólogo no lo es.
    setFalling(previous && !bigBangDone);
  }
  useEffect(() => {
    if (!falling) return;
    const timer = setTimeout(() => setFalling(false), crunchFallMs(reduceMotion));
    return () => clearTimeout(timer);
  }, [falling, reduceMotion]);
  return falling;
}
