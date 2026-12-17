export const ERA_IDS = [
  'quantum',
  'nucleosynthesis',
  'stellar',
  'galactic',
  'solar',
  'planet',
  'livingEarth',
] as const;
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
  'darkMatter',
  'dwarfGalaxy',
  'galaxy',
  'rareElement',
  'dust',
  'planetesimal',
  'ice',
  'protoplanet',
  'magma',
  'iron',
  'rock',
  'vapor',
  'water',
  'organic',
  'rna',
  'protocell',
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
  'darkHalo',
  'dwarfGalaxy',
  'galaxyMerger',
  'neutronMerger',
  'solarNebula',
  'accretion',
  'iceLine',
  'planetEmbryo',
  'bombardment',
  'ironCore',
  'crust',
  'volcano',
  'rainfall',
  'hydrothermalVent',
  'rnaWorld',
  'protocell',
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
  'darkPull',
  'hotHalo',
  'quasars',
  'cosmicWeb',
  'coldDarkMatter',
  'tidalTails',
  'starburstMergers',
  'kilonova',
  'galacticCannibalism',
  'spiralArms',
  'relativisticJet',
  'solarWind',
  'solarIgnition',
  'comets',
  'orbitalOrder',
  'nebulaCollapse',
  'stickyDust',
  'frozenGrains',
  'runawayGrowth',
  'jupiterMigration',
  'nearbySupernova',
  'splitComet',
  'meteorRain',
  'magmaOcean',
  'meteorites',
  'livingCrust',
  'lateAccretion',
  'ironCatastrophe',
  'graniteRoots',
  'outgassing',
  'plateTectonics',
  'theia',
  'lateBombardment',
  'firstRain',
  'warmSeas',
  'storms',
  'selfSustainingLife',
  'waterCycle',
  'mineralCatalysis',
  'ribozymes',
  'lipidMembranes',
  'cometWater',
  'selfCopy',
  'primordialSoup',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export const PROJECT_IDS = ['rockyPlanet', 'firstCell'] as const;

/** Momentos especiales que la UI muestra con un modal en lugar de un aviso simple. */
export const MILESTONE_EVENTS = ['recombination', 'earthFormed', 'gameComplete'] as const;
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
  'galaxyEra',
  'cosmicGold',
  'solarEra',
  'firstProtoplanet',
  'moltenWorld',
  'firstWorld',
  'firstOcean',
  'firstLife',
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
  'darkScaffolding',
  'solarSeeds',
  'planetaryMemory',
  'sparkOfLife',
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
