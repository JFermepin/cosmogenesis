import { ERA_IDS, GENERATORS, GENERATOR_IDS, type EraId } from './content';
import { buyGeneratorMany } from './actions';
import { hasUpgradeEffect } from './formulas';
import type { GameState } from './state';

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const AUTOBUY_ORDER = [...GENERATOR_IDS].reverse();
/**
 * Tope fijo de pasadas. Hace falta más de una porque una compra puede desbloquear un generador que
 * ya se recorrió (y se salteó por bloqueado) en la misma pasada. Normalmente converge en 2; si no
 * lo hiciera, se corta y se devuelve lo alcanzado: este código corre en el bucle del juego y no
 * puede lanzar ni colgarse.
 */
const MAX_AUTOBUY_PASSES = 10;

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
 * La llaman el bucle de juego de la app y el simulador antes de cada tick, y la ausencia offline
 * después de cada tramo de 60 s.
 */
export function autobuyStep(state: GameState): GameState {
  const eras = autobuyEras(state);
  if (eras.length === 0) return state;
  const ids = AUTOBUY_ORDER.filter((id) => eras.includes(GENERATORS[id].era));
  let s = state;
  for (let pass = 0; pass < MAX_AUTOBUY_PASSES; pass++) {
    const before = s;
    for (const id of ids) s = buyGeneratorMany(s, id, 'max');
    if (s === before) break;
  }
  return s;
}

/** Prende o apaga la autocompra de una era. Misma referencia si ya estaba así. */
export function setAutobuy(state: GameState, era: EraId, on: boolean): GameState {
  const off = state.prestige.autobuyOff;
  if (on !== off.includes(era)) return state;
  // En orden de eras, para que dos estados equivalentes se guarden igual.
  const autobuyOff = ERA_IDS.filter((id) => (id === era ? !on : off.includes(id)));
  return { ...state, prestige: { ...state.prestige, autobuyOff } };
}
