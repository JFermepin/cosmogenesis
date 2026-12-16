export const ERA_IDS = ['quantum', 'nucleosynthesis', 'stellar', 'planet'] as const;
export type EraId = (typeof ERA_IDS)[number];

export const RESOURCE_IDS = [
  'energy',
  'quark',
  'hadron',
  'hydrogen',
  'helium',
  'atom',
  'gas',
  'star',
  'carbon',
  'oxygen',
  'heavyElement',
] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const GENERATOR_IDS = [
  'fluctuation',
  'quarkField',
  'confinement',
  'protonCapture',
  'heliumSynthesis',
  'recombination',
  'gasCloud',
  'stellarCollapse',
  'tripleAlpha',
  'oxygenFusion',
  'supernova',
] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

export const UPGRADE_IDS = [
  'vacuumResonance',
  'glowingVacuum',
  'redHot',
  'strongerFluctuations',
  'quantumFoamBursts',
  'selfSustainingVacuum',
  'quarkCondensation',
  'gluonBinding',
  'cosmicInflation',
  'foamCascade',
  'materialization',
  'deuteriumSpark',
  'primordialFurnace',
  'fusionFlashes',
  'fusionChain',
  'deuteriumBottleneck',
  'neutronFreezeOut',
  'photonDecoupling',
  'cosmicCooling',
  'baryonAsymmetry',
  'reactionNetwork',
  'primordialLithium',
  'stellarWind',
  'burningCores',
  'collapsingClouds',
  'stellarGenerations',
  'jeansInstability',
  'protostellarAccretion',
  'hoyleResonance',
  'heliumShellBurning',
  'metallicity',
  'shockWaves',
  'reionization',
  'starburst',
  'rProcess',
  'kilonova',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export const PROJECT_IDS = ['rockyPlanet'] as const;

/** Momentos especiales que la UI muestra con un modal en lugar de un aviso simple. */
export const MILESTONE_EVENTS = ['recombination', 'mvpComplete'] as const;
export type MilestoneEvent = (typeof MILESTONE_EVENTS)[number];
export type ProjectId = (typeof PROJECT_IDS)[number];

export const MILESTONE_IDS = [
  'quantumVacuum',
  'firstQuark',
  'firstHadron',
  'firstThreeMinutes',
  'firstHelium',
  'lastScattering',
  'darkAges',
  'firstLight',
  'hoyleState',
  'stardust',
  'firstWorld',
] as const;
export type MilestoneId = (typeof MILESTONE_IDS)[number];

/** Constantes fundamentales, en orden de desbloqueo (cada una exige la anterior). */
export const CONSTANT_IDS = ['gravity', 'fineStructure', 'darkEnergy'] as const;
export type ConstantId = (typeof CONSTANT_IDS)[number];

export const PERMANENT_UPGRADE_IDS = [
  'quantumFoam',
  'cosmicInheritance',
  'primordialEchoes',
  'baryonSea',
  'stellarNurseries',
  'eternalInflation',
  'singularityResonance',
  'protoplanetaryDisk',
] as const;
export type PermanentUpgradeId = (typeof PERMANENT_UPGRADE_IDS)[number];

/** Arquetipos de universo. El orden es la prioridad: si una combinación cumple dos, gana el primero. */
export const ARCHETYPE_IDS = [
  'fineTuned',
  'extreme',
  'greatCollapse',
  'fiery',
  'bigFreeze',
  'luminous',
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];

/** Mejoras permanentes por niveles (Fase 6). */
export const TIERED_UPGRADE_IDS = ['stellarForge', 'phenomenonFrequency'] as const;
export type TieredUpgradeId = (typeof TIERED_UPGRADE_IDS)[number];
