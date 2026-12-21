import { UPGRADE_IDS, type EraId, type GameState, type UpgradeId } from '@/engine';

/**
 * Capas visuales por mejora: cada mejora comprada suma una capa propia a la escena de su era. La
 * correspondencia mejora -> capa es puramente visual y vive acá; las capas se derivan del estado
 * (mejoras compradas), igual que los actores, así que no se guarda nada.
 *
 * Cada capa se funde con el universo: o modula el propio fondo (uniforms del shader: espuma,
 * ecos, rayos, nubes, banda, paleta, destellos) o cambia cómo se dibujan los actores reales
 * (grises, colores, gigantes), o nace de ellos (hilos entre chispas, discos de protoestrellas).
 * Las tres últimas de cada era son las mejoras con identidad (frente 2): ver `cosmos/layers/identity`.
 */
export type LayerKind =
  // Cuántica
  | 'foam'
  | 'echoRings'
  | 'quarkTrios'
  | 'gluonThreads'
  | 'stretchedPlasma'
  | 'vacuumPores'
  | 'setMatter'
  // Nucleosíntesis
  | 'orbitPairs'
  | 'greyDrift'
  | 'lightRays'
  | 'coolPalette'
  | 'antimatterIslands'
  | 'furnaceCurrents'
  | 'embers'
  // Estelar
  | 'gasClouds'
  | 'protostarDisks'
  | 'starColors'
  | 'redGiants'
  | 'galaxyBand'
  | 'remnants'
  | 'litGas'
  | 'starClusters'
  // Galáctica
  | 'goldDust'
  | 'kilonovaFlashes'
  | 'satellites'
  | 'spiralArms'
  | 'jet'
  // Solar
  | 'jupiter'
  | 'radioGrains'
  | 'iceBelt'
  | 'embryos'
  // Planetaria
  | 'cracks'
  | 'moon'
  | 'craters'
  | 'aurora'
  // Tierra viva
  | 'bigSeas'
  | 'swirls'
  | 'warmPools'
  | 'tides'
  // Eras nuevas: los ×2 refuerzan el rasgo de su generador (ver `slot`).
  | 'boost';

export const LAYER_KINDS: readonly LayerKind[] = [
  'foam',
  'echoRings',
  'quarkTrios',
  'gluonThreads',
  'stretchedPlasma',
  'vacuumPores',
  'setMatter',
  'orbitPairs',
  'greyDrift',
  'lightRays',
  'coolPalette',
  'antimatterIslands',
  'furnaceCurrents',
  'embers',
  'gasClouds',
  'protostarDisks',
  'starColors',
  'redGiants',
  'galaxyBand',
  'remnants',
  'litGas',
  'starClusters',
  'goldDust',
  'kilonovaFlashes',
  'satellites',
  'spiralArms',
  'jet',
  'jupiter',
  'radioGrains',
  'iceBelt',
  'embryos',
  'cracks',
  'moon',
  'craters',
  'aurora',
  'bigSeas',
  'swirls',
  'warmPools',
  'tides',
  'boost',
];

export interface SceneLayerDef {
  kind: LayerKind;
  era: EraId;
  /** Tope de elementos de la capa (burbujas, tríos, rayos...). Las que solo cambian a los actores o al fondo valen 1. */
  cap: number;
  /**
   * Eras nuevas: el ×2 de qué generador es (0 a 3, en el orden de `GENERATORS_BY_ERA`). Refuerza el
   * rasgo de ese generador en la escena, con un pulso de luz al comprarlo.
   */
  slot?: number;
}

/** Ninguna capa pide más elementos que esto. */
export const MAX_LAYER_ELEMENTS = 25;
/** Con todas las capas de una era compradas, la suma de topes no pasa de acá (quedan 300 partículas libres). */
export const ERA_LAYER_BUDGET = 120;
/** Segundos que tarda una capa en aparecer completa (los elementos nacen de a poco, con tramado). */
export const LAYER_FADE_SECONDS = 1.2;

/**
 * Las mejoras con capa propia. Las de la escalera (calor, fenómenos, autocompra) no tienen: ya se ven
 * por lo que hacen. `LAYERED_UPGRADE_IDS` lista las que sí.
 */
export const SCENE_LAYERS: Readonly<Partial<Record<UpgradeId, SceneLayerDef>>> = {
  strongerFluctuations: { kind: 'foam', era: 'quantum', cap: 20 },
  vacuumResonance: { kind: 'echoRings', era: 'quantum', cap: 3 },
  quarkCondensation: { kind: 'quarkTrios', era: 'quantum', cap: 8 },
  gluonBinding: { kind: 'gluonThreads', era: 'quantum', cap: 10 },
  cosmicInflation: { kind: 'stretchedPlasma', era: 'quantum', cap: 1 },
  foamCascade: { kind: 'vacuumPores', era: 'quantum', cap: 1 },
  materialization: { kind: 'setMatter', era: 'quantum', cap: 1 },
  deuteriumBottleneck: { kind: 'orbitPairs', era: 'nucleosynthesis', cap: 10 },
  neutronFreezeOut: { kind: 'greyDrift', era: 'nucleosynthesis', cap: 1 },
  photonDecoupling: { kind: 'lightRays', era: 'nucleosynthesis', cap: 3 },
  cosmicCooling: { kind: 'coolPalette', era: 'nucleosynthesis', cap: 1 },
  baryonAsymmetry: { kind: 'antimatterIslands', era: 'nucleosynthesis', cap: 4 },
  reactionNetwork: { kind: 'furnaceCurrents', era: 'nucleosynthesis', cap: 1 },
  primordialLithium: { kind: 'embers', era: 'nucleosynthesis', cap: 25 },
  jeansInstability: { kind: 'gasClouds', era: 'stellar', cap: 4 },
  protostellarAccretion: { kind: 'protostarDisks', era: 'stellar', cap: 6 },
  hoyleResonance: { kind: 'starColors', era: 'stellar', cap: 1 },
  heliumShellBurning: { kind: 'redGiants', era: 'stellar', cap: 4 },
  metallicity: { kind: 'galaxyBand', era: 'stellar', cap: 24 },
  shockWaves: { kind: 'remnants', era: 'stellar', cap: 3 },
  reionization: { kind: 'litGas', era: 'stellar', cap: 9 },
  starburst: { kind: 'starClusters', era: 'stellar', cap: 25 },
  rProcess: { kind: 'goldDust', era: 'galactic', cap: 24 },
  coldDarkMatter: { kind: 'boost', era: 'galactic', cap: 1, slot: 0 },
  tidalTails: { kind: 'boost', era: 'galactic', cap: 1, slot: 1 },
  starburstMergers: { kind: 'boost', era: 'galactic', cap: 1, slot: 2 },
  kilonova: { kind: 'kilonovaFlashes', era: 'galactic', cap: 2, slot: 3 },
  galacticCannibalism: { kind: 'satellites', era: 'galactic', cap: 1 },
  spiralArms: { kind: 'spiralArms', era: 'galactic', cap: 1 },
  relativisticJet: { kind: 'jet', era: 'galactic', cap: 1 },
  nebulaCollapse: { kind: 'boost', era: 'solar', cap: 1, slot: 0 },
  stickyDust: { kind: 'boost', era: 'solar', cap: 1, slot: 1 },
  frozenGrains: { kind: 'boost', era: 'solar', cap: 1, slot: 2 },
  runawayGrowth: { kind: 'boost', era: 'solar', cap: 1, slot: 3 },
  jupiterMigration: { kind: 'jupiter', era: 'solar', cap: 1 },
  nearbySupernova: { kind: 'radioGrains', era: 'solar', cap: 1 },
  splitComet: { kind: 'iceBelt', era: 'solar', cap: 1 },
  habitableZone: { kind: 'embryos', era: 'solar', cap: 1 },
  lateAccretion: { kind: 'boost', era: 'planet', cap: 1, slot: 0 },
  ironCatastrophe: { kind: 'boost', era: 'planet', cap: 1, slot: 1 },
  graniteRoots: { kind: 'boost', era: 'planet', cap: 1, slot: 2 },
  outgassing: { kind: 'boost', era: 'planet', cap: 1, slot: 3 },
  plateTectonics: { kind: 'cracks', era: 'planet', cap: 1 },
  theia: { kind: 'moon', era: 'planet', cap: 1 },
  lateBombardment: { kind: 'craters', era: 'planet', cap: 25 },
  magneticField: { kind: 'aurora', era: 'planet', cap: 1 },
  waterCycle: { kind: 'boost', era: 'livingEarth', cap: 1, slot: 0 },
  mineralCatalysis: { kind: 'boost', era: 'livingEarth', cap: 1, slot: 1 },
  ribozymes: { kind: 'boost', era: 'livingEarth', cap: 1, slot: 2 },
  lipidMembranes: { kind: 'boost', era: 'livingEarth', cap: 1, slot: 3 },
  cometWater: { kind: 'bigSeas', era: 'livingEarth', cap: 1 },
  selfCopy: { kind: 'swirls', era: 'livingEarth', cap: 1 },
  primordialSoup: { kind: 'warmPools', era: 'livingEarth', cap: 1 },
  tides: { kind: 'tides', era: 'livingEarth', cap: 1 },
};

/** Las mejoras que tienen capa, en el orden de `UPGRADE_IDS`. */
export const LAYERED_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_IDS.filter(
  (id) => SCENE_LAYERS[id] !== undefined,
);

/** Las capas de la escena de `era`: mejoras compradas de esa era, en el orden de `UPGRADE_IDS`. */
export function sceneLayers(state: GameState, era: EraId): UpgradeId[] {
  return LAYERED_UPGRADE_IDS.filter(
    (id) => state.upgrades.includes(id) && SCENE_LAYERS[id]?.era === era,
  );
}
