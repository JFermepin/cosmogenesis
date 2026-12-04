export const ERA_IDS = ['quantum', 'nucleosynthesis'] as const;
export type EraId = (typeof ERA_IDS)[number];

export const RESOURCE_IDS = ['energy', 'quark', 'hadron', 'hydrogen', 'helium', 'atom'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const GENERATOR_IDS = [
  'fluctuation',
  'quarkField',
  'confinement',
  'protonCapture',
  'heliumSynthesis',
  'recombination',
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
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
