import {
  createInitialState,
  D,
  ERAS,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATORS_BY_ERA,
  MILESTONE_IDS,
  MILESTONES,
  PROJECTS,
  updateProgress,
  UPGRADES_BY_ERA,
  type ArchetypeId,
  type EraId,
  type GameState,
  type UniverseRecord,
} from '@/engine';

/** Los universos cerrados de la muestra: arquetipo, era a la que llegó, minutos y Singularidades. */
const UNIVERSES: readonly (readonly [ArchetypeId | null, EraId, number, number])[] = [
  [null, 'quantum', 18, 3],
  [null, 'stellar', 41, 9],
  ['fiery', 'galactic', 65, 18],
  ['greatCollapse', 'solar', 52, 30],
  ['luminous', 'solar', 70, 41],
  [null, 'planet', 48, 66],
  ['fineTuned', 'planet', 82, 95],
  ['extreme', 'livingEarth', 58, 140],
];

/**
 * Una partida avanzada para mirar "Mi universo" sin jugar horas: todas las eras abiertas, algo en cada
 * una, ocho universos en el historial y la Primera célula a medio juntar. No se guarda ni toca la real.
 */
export function sampleGame(): GameState {
  const base = createInitialState();
  const history: UniverseRecord[] = UNIVERSES.map(([archetype, era, minutes, gained], i) => ({
    number: i + 1,
    archetype,
    era,
    seconds: minutes * 60,
    singularities: D(gained),
  }));
  const generators = { ...base.generators };
  for (const era of ERA_IDS) {
    GENERATORS_BY_ERA[era].forEach((id, i) => {
      generators[id] = D(60 - 10 * i);
    });
  }
  const { resource, amount } = PROJECTS[FINAL_PROJECT].cost;
  const total = history.reduce((sum, u) => sum.add(u.singularities), D(0));
  return updateProgress({
    ...base,
    resources: { ...base.resources, [resource]: D(amount).mul(0.6) },
    generators,
    // Falta la última de cada era: así "Tu historia" muestra una cuenta a medias.
    upgrades: ERA_IDS.flatMap((era) => UPGRADES_BY_ERA[era].slice(0, -1)),
    milestones: MILESTONE_IDS.filter((id) => ERA_IDS.includes(MILESTONES[id].era)),
    unlocked: { ...base.unlocked, eras: [...ERA_IDS] },
    stats: { ...base.stats, playTimeSeconds: 47 * 60 },
    prestige: {
      ...base.prestige,
      crunches: history.length,
      furthestEra: ERAS[ERA_IDS[ERA_IDS.length - 1]].order,
      singularities: total,
      totalSingularities: total,
      lifetimeSeconds: history.reduce((sum, u) => sum + u.seconds, 0),
      activeArchetype: 'luminous',
      discoveredArchetypes: [...new Set(history.flatMap((u) => u.archetype ?? []))],
      phenomenaCaught: Object.fromEntries(ERA_IDS.map((era, i) => [era, 90 - 11 * i])) as Record<
        EraId,
        number
      >,
      history,
    },
    bigBangDone: true,
  });
}
