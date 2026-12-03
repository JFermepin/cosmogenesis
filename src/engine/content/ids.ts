export const ERA_IDS = ['quantum'] as const;
export type EraId = (typeof ERA_IDS)[number];

export const RESOURCE_IDS = ['energy', 'quark', 'hadron'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const GENERATOR_IDS = ['fluctuation', 'quarkField', 'confinement'] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

export const UPGRADE_IDS = [
  'strongerFluctuations',
  'vacuumResonance',
  'quarkCondensation',
  'gluonBinding',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
