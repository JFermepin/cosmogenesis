import { D, type Decimal } from './decimal';
import {
  GENERATOR_IDS,
  RESOURCE_IDS,
  type EraId,
  type GeneratorId,
  type ResourceId,
  type UpgradeId,
} from './content';
import { updateUnlocks } from './conditions';

export interface GameState {
  resources: Record<ResourceId, Decimal>;
  /** Cantidad comprada de cada generador. */
  generators: Record<GeneratorId, Decimal>;
  /** Mejoras compradas (de una sola compra). */
  upgrades: readonly UpgradeId[];
  /**
   * Ids ya revelados al jugador; nunca se quitan dentro de una partida.
   * Orden de descubrimiento, no de contenido: la UI debe iterar los *_IDS y filtrar con includes.
   */
  unlocked: {
    eras: readonly EraId[];
    generators: readonly GeneratorId[];
    upgrades: readonly UpgradeId[];
  };
  /** Metadatos: number a propósito, no son valores del juego. */
  stats: { playTimeSeconds: number };
}

function zeroRecord<K extends string>(ids: readonly K[]): Record<K, Decimal> {
  return Object.fromEntries(ids.map((id) => [id, D(0)])) as Record<K, Decimal>;
}

export function createInitialState(): GameState {
  return updateUnlocks({
    resources: zeroRecord(RESOURCE_IDS),
    generators: zeroRecord(GENERATOR_IDS),
    upgrades: [],
    unlocked: { eras: [], generators: [], upgrades: [] },
    stats: { playTimeSeconds: 0 },
  });
}
