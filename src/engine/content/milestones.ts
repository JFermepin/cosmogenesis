import type { MilestoneId } from './ids';
import type { MilestoneDef } from './types';

export const MILESTONES: Readonly<Record<MilestoneId, Readonly<MilestoneDef>>> = {
  quantumVacuum: {
    id: 'quantumVacuum',
    era: 'quantum',
    condition: { type: 'generatorAtLeast', generator: 'fluctuation', count: 1 },
  },
  firstQuark: {
    id: 'firstQuark',
    era: 'quantum',
    condition: { type: 'resourceAtLeast', resource: 'quark', amount: 1 },
  },
  firstHadron: {
    id: 'firstHadron',
    era: 'quantum',
    condition: { type: 'generatorAtLeast', generator: 'confinement', count: 25 },
  },
  vacuumEnergy: {
    id: 'vacuumEnergy',
    era: 'quantum',
    condition: { type: 'generatorAtLeast', generator: 'fluctuation', count: 100 },
  },
  firstThreeMinutes: {
    id: 'firstThreeMinutes',
    era: 'nucleosynthesis',
    condition: { type: 'eraUnlocked', era: 'nucleosynthesis' },
  },
  firstHelium: {
    id: 'firstHelium',
    era: 'nucleosynthesis',
    condition: { type: 'generatorAtLeast', generator: 'heliumSynthesis', count: 50 },
  },
  lastScattering: {
    id: 'lastScattering',
    era: 'nucleosynthesis',
    condition: { type: 'resourceAtLeast', resource: 'atom', amount: 1 },
    event: 'recombination',
  },
  mostlyHydrogen: {
    id: 'mostlyHydrogen',
    era: 'nucleosynthesis',
    condition: { type: 'generatorAtLeast', generator: 'protonCapture', count: 100 },
  },
  darkAges: {
    id: 'darkAges',
    era: 'stellar',
    condition: { type: 'eraUnlocked', era: 'stellar' },
  },
  firstLight: {
    id: 'firstLight',
    era: 'stellar',
    condition: { type: 'resourceAtLeast', resource: 'star', amount: 1 },
  },
  hoyleState: {
    id: 'hoyleState',
    era: 'stellar',
    condition: { type: 'generatorAtLeast', generator: 'tripleAlpha', count: 25 },
  },
  stardust: {
    id: 'stardust',
    era: 'stellar',
    condition: { type: 'resourceAtLeast', resource: 'heavyElement', amount: 1 },
  },
  galaxyEra: {
    id: 'galaxyEra',
    era: 'galactic',
    condition: { type: 'eraUnlocked', era: 'galactic' },
  },
  cosmicGold: {
    id: 'cosmicGold',
    era: 'galactic',
    condition: { type: 'resourceAtLeast', resource: 'rareElement', amount: 1 },
  },
  cyclicUniverse: {
    id: 'cyclicUniverse',
    era: 'galactic',
    condition: { type: 'crunches', count: 1 },
  },
  quasarLight: {
    id: 'quasarLight',
    era: 'galactic',
    condition: { type: 'phenomenaCaught', era: 'galactic', count: 5 },
  },
  tailoredUniverse: {
    id: 'tailoredUniverse',
    era: 'galactic',
    condition: { type: 'archetypes', count: 1 },
  },
  solarEra: {
    id: 'solarEra',
    era: 'solar',
    condition: { type: 'eraUnlocked', era: 'solar' },
  },
  firstProtoplanet: {
    id: 'firstProtoplanet',
    era: 'solar',
    condition: { type: 'resourceAtLeast', resource: 'protoplanet', amount: 1 },
  },
  cometMessengers: {
    id: 'cometMessengers',
    era: 'solar',
    condition: { type: 'phenomenaCaught', era: 'solar', count: 10 },
  },
  moltenWorld: {
    id: 'moltenWorld',
    era: 'planet',
    condition: { type: 'eraUnlocked', era: 'planet' },
  },
  movingPlates: {
    id: 'movingPlates',
    era: 'planet',
    condition: { type: 'upgradeOwned', upgrade: 'livingCrust' },
  },
  firstWorld: {
    id: 'firstWorld',
    era: 'planet',
    condition: { type: 'projectOwned', project: 'rockyPlanet' },
    event: 'earthFormed',
  },
  firstOcean: {
    id: 'firstOcean',
    era: 'livingEarth',
    condition: { type: 'resourceAtLeast', resource: 'water', amount: 1 },
  },
  deepOasis: {
    id: 'deepOasis',
    era: 'livingEarth',
    condition: { type: 'generatorAtLeast', generator: 'hydrothermalVent', count: 50 },
  },
  firstLife: {
    id: 'firstLife',
    era: 'livingEarth',
    condition: { type: 'projectOwned', project: 'firstCell' },
    event: 'gameComplete',
  },
};
