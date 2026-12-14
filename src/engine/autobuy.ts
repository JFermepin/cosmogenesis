import { ERA_IDS, GENERATORS, GENERATOR_IDS, type EraId } from './content';
import { buyGeneratorMany } from './actions';
import { hasUpgradeEffect } from './formulas';
import type { GameState } from './state';

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const AUTOBUY_ORDER = [...GENERATOR_IDS].reverse();
/** Tope de pasadas: tiene que fallar, no colgarse, si el contenido se rompe. */
const MAX_AUTOBUY_PASSES = 100;

/** Si la era tiene comprada su mejora de autocompra (esté prendida o no). */
export function hasAutobuy(state: GameState, era: EraId): boolean {
  return hasUpgradeEffect(state, (e) => e.type === 'autobuy' && e.era === era);
}

/** Eras cuya autocompra está comprada y prendida, en orden de eras. */
export function autobuyEras(state: GameState): EraId[] {
  return ERA_IDS.filter(
    (era) => hasAutobuy(state, era) && !state.prestige.autobuyOff.includes(era),
  );
}

/**
 * Compra sola los generadores de las eras con autocompra: misma regla que el jugador simulado
 * (primero los de más arriba en la cadena, todo lo que alcance). Misma referencia si no compra.
 * No corre offline: la llaman el bucle de juego de la app y el simulador antes de cada tick.
 */
export function autobuyStep(state: GameState): GameState {
  const eras = autobuyEras(state);
  if (eras.length === 0) return state;
  const ids = AUTOBUY_ORDER.filter((id) => eras.includes(GENERATORS[id].era));
  let s = state;
  for (let pass = 0; pass < MAX_AUTOBUY_PASSES; pass++) {
    const before = s;
    for (const id of ids) s = buyGeneratorMany(s, id, 'max');
    if (s === before) return s;
  }
  throw new Error('autobuyStep did not settle');
}

/** Prende o apaga la autocompra de una era. Misma referencia si ya estaba así. */
export function setAutobuy(state: GameState, era: EraId, on: boolean): GameState {
  const off = state.prestige.autobuyOff;
  if (on !== off.includes(era)) return state;
  const autobuyOff = on ? off.filter((id) => id !== era) : [...off, era];
  return { ...state, prestige: { ...state.prestige, autobuyOff } };
}
