import type { Director } from './director';

let director: Director | null = null;

/** El director de la pantalla principal; `null` hasta montarla (como `setLiveHandler`). */
export function getDirector(): Director | null {
  return director;
}

export function setDirector(next: Director | null): void {
  director = next;
}
