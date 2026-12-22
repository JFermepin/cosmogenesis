export * from './content';
export { D, Decimal, isValidDecimal, snapDecimal, type DecimalSource } from './decimal';
export {
  constantLevels,
  createInitialPrestige,
  createInitialState,
  eraCounts,
  tieredLevels,
  type ActivePhenomenon,
  type GameState,
  type OrbitSide,
  type PendingEcho,
  type PrestigeState,
  type UniverseRecord,
} from './state';
export {
  isConditionMet,
  isMilestoneConditionMet,
  updateUnlocks,
  visibleResources,
} from './conditions';
export { activeArchetype, archetypeFor, pendingArchetype } from './archetypes';
export { progressEvents, updateMilestones, updateProgress, type ProgressEvents } from './progress';
export { milestoneProgress, type MilestoneProgress } from './milestone-progress';
export {
  constantEffects,
  bulkCost,
  constantFactor,
  cosmicMemory,
  eraTapMultiplier,
  generatorCost,
  generatorGrowth,
  generatorMultiplier,
  hasUpgradeEffect,
  heatCap,
  heatTapMultiplier,
  levelFactor,
  maxAffordable,
  nextThreshold,
  offlineEfficiency,
  permanentFactor,
  permanentGeneratorMultiplier,
  productionPerSecond,
  projectCost,
  resourceRatePerSecond,
  surgeSecondsLeft,
  synergyMultiplier,
  tapGains,
  tapValue,
  thresholdMultiplier,
  tierValue,
  traceCount,
  traceMultiplier,
  type ConstantEffectView,
  type TapGain,
} from './formulas';
export {
  bigCrunch,
  buyPermanentUpgrade,
  buyTier,
  canBigCrunch,
  canBuyPermanentUpgrade,
  canBuyTier,
  canUnlockConstant,
  constantUnlockStatus,
  setPendingConstant,
  singularityGain,
  singularityGainExact,
  unlockConstant,
  type ConstantUnlockStatus,
} from './prestige';
export { isStateValid } from './validate';
export { cosmicTimeSeconds } from './cosmic-time';
export { addProduction, tick, type TickResult } from './tick';
export {
  advancePhenomena,
  catchPhenomenon,
  frontierEra,
  phenomenaEra,
  phenomenonDelay,
  phenomenonInterval,
  phenomenonReward,
  restartPhenomena,
} from './phenomena';
export {
  mergeGenerators,
  mergeStatus,
  moveOrbit,
  orbitStatus,
  pressureStatus,
  releasePressure,
  selfCopyStatus,
  type MergeStatus,
  type OrbitStatus,
  type PressureStatus,
  type SelfCopyStatus,
} from './mechanics';
export { missingGateUpgrades } from './era-gate';
export { AUTOBUY_ORDER, autobuyEras, autobuyStep, hasAutobuy, setAutobuy } from './autobuy';
export {
  buyEra,
  buyGenerator,
  buyGeneratorMany,
  buyProject,
  buyUpgrade,
  canBuyEra,
  canBuyGenerator,
  canBuyGeneratorMany,
  canBuyProject,
  canBuyUpgrade,
  canRedHotBurst,
  igniteBigBang,
  isEraLocked,
  nextEra,
  prologueTaps,
  redHotBurst,
  tap,
} from './actions';
export {
  OFFLINE_CAP_SECONDS,
  simulateOffline,
  type OfflineResult,
  type OfflineSummary,
} from './offline';
