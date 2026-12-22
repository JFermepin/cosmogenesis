import {
  COSMIC_NOW_SECONDS,
  COSMIC_TIME_K,
  ERA_COSMIC_START_SECONDS,
  ERA_IDS,
  FINAL_PROJECT,
  FIRST_LIFE_SECONDS,
  GENERATORS_BY_ERA,
  PROJECTS_BY_ERA,
  UPGRADES_BY_ERA,
} from './content';
import type { GameState } from './state';

/**
 * Tiempo cósmico desde el Big Bang, en segundos. Dentro de la era actual sube con las compras
 * (escala logarítmica) y nunca llega al inicio de la siguiente: al comprar la era salta a su
 * inicio real. La última era frena en la primera vida hasta comprar el proyecto final, que lleva
 * el reloj a hoy. Solo depende del estado: no hace falta guardar nada.
 */
export function cosmicTimeSeconds(state: GameState): number {
  if (state.projects.includes(FINAL_PROJECT)) return COSMIC_NOW_SECONDS;
  const index = ERA_IDS.reduce(
    (last, era, i) => (state.unlocked.eras.includes(era) ? i : last),
    -1,
  );
  if (index < 0) return 0;
  const era = ERA_IDS[index];
  const start = ERA_COSMIC_START_SECONDS[era];
  const next = ERA_IDS[index + 1];
  const end = next === undefined ? FIRST_LIFE_SECONDS : ERA_COSMIC_START_SECONDS[next];
  const bought = GENERATORS_BY_ERA[era].reduce(
    (sum, id) => sum + Math.log1p(state.generators[id].toNumber()),
    0,
  );
  const upgrades = UPGRADES_BY_ERA[era].filter((id) => state.upgrades.includes(id)).length;
  const projects = PROJECTS_BY_ERA[era].filter((id) => state.projects.includes(id)).length;
  const fraction = 1 - Math.exp(-(bought + upgrades + projects) / COSMIC_TIME_K);
  return start * Math.pow(end / start, fraction);
}
