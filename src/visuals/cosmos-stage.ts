import { D, ERAS, ERA_IDS, GENERATORS_BY_ERA, type EraId, type GameState } from '@/engine';

export type Stage = 'plasma' | 'transparent' | 'nebula' | 'stellar' | 'planet';

export interface CosmosStage {
  /** Era más nueva desbloqueada: decide la paleta. */
  era: EraId;
  stage: Stage;
  /** 0..1 en pasos de 0,05: unidades compradas de la era actual, sobre 100 (1 en planeta). */
  intensity: number;
  planetFormed: boolean;
}

export function newestEra(state: GameState): EraId {
  return ERA_IDS.reduce<EraId>(
    (newest, id) =>
      state.unlocked.eras.includes(id) && ERAS[id].order > ERAS[newest].order ? id : newest,
    'quantum',
  );
}

/**
 * Los hitos sobreviven al Big Crunch pero el universo se recalienta, así que un hito solo
 * cuenta si el universo actual también llegó ahí (era desbloqueada y datos que se resetean).
 */
function stageOf(state: GameState): Stage {
  const { unlocked, milestones, generators, stats } = state;
  if (unlocked.eras.includes('planet')) return 'planet';
  if (unlocked.eras.includes('stellar')) {
    // starsProduced y no el saldo: gastar las estrellas no apaga el cielo.
    return milestones.includes('firstLight') && stats.starsProduced.gte(1) ? 'stellar' : 'nebula';
  }
  const recombined =
    unlocked.eras.includes('nucleosynthesis') &&
    milestones.includes('lastScattering') &&
    generators.recombination.gt(0);
  return recombined ? 'transparent' : 'plasma';
}

function intensityOf(state: GameState, era: EraId): number {
  // Una era sin generadores (planeta) no tiene qué contar: va a pleno.
  if (GENERATORS_BY_ERA[era].length === 0) return 1;
  const units = GENERATORS_BY_ERA[era].reduce((sum, id) => sum.add(state.generators[id]), D(0));
  // 100 unidades = 20 pasos de 5; dividir enteros evita valores como 0.35000000000000003.
  return Math.floor(units.min(100).toNumber() / 5) / 20;
}

export function cosmosStage(state: GameState): CosmosStage {
  const era = newestEra(state);
  return {
    era,
    stage: stageOf(state),
    intensity: intensityOf(state, era),
    // El proyecto y no el hito firstWorld: el hito queda para los universos siguientes.
    planetFormed: state.projects.includes('rockyPlanet'),
  };
}
