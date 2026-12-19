import { ERAS, UPGRADES, UPGRADE_IDS, type EraId, type UpgradeId } from '@/engine';

/** Las mejoras que traen una mecánica, la era más nueva primero. */
export const MECHANIC_UPGRADES: readonly UpgradeId[] = UPGRADE_IDS.filter((id) =>
  ['merge', 'orbit', 'pressure', 'selfCopy'].includes(UPGRADES[id].effect.type),
).sort((a, b) => ERAS[UPGRADES[b].era].order - ERAS[UPGRADES[a].era].order);

/** Las mecánicas compradas que pertenecen a la era elegida. */
export function mechanicsOfEra(owned: readonly UpgradeId[], era: EraId): UpgradeId[] {
  return MECHANIC_UPGRADES.filter((id) => owned.includes(id) && UPGRADES[id].era === era);
}
