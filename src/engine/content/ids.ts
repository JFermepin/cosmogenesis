export const ERA_IDS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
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
  'strongerFluctuations',
  'vacuumResonance',
  'quarkCondensation',
  'gluonBinding',
  'deuteriumBottleneck',
  'neutronFreezeOut',
  'photonDecoupling',
  'cosmicCooling',
  'jeansInstability',
  'protostellarAccretion',
  'hoyleResonance',
  'heliumShellBurning',
  'metallicity',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
