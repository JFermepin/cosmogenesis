import { D, type Decimal } from './decimal';
import {
  CONSTANT_IDS,
  ERA_IDS,
  GENERATOR_IDS,
  RESOURCE_IDS,
  TIERED_UPGRADE_IDS,
  type ArchetypeId,
  type ConstantId,
  type EraId,
  type GeneratorId,
  type MilestoneId,
  type PermanentUpgradeId,
  type ProjectId,
  type ResourceId,
  type TieredUpgradeId,
  type UpgradeId,
} from './content';
import { updateProgress } from './progress';

/** Un universo ya cerrado, como quedó al hacer el Big Crunch. */
export interface UniverseRecord {
  /** 1 para el primero. */
  number: number;
  /** El que estaba activo en ese universo. */
  archetype: ArchetypeId | null;
  /** La era más lejana abierta en ese universo. */
  era: EraId;
  /** Lo que duró, en segundos jugados (con el offline acreditado). */
  seconds: number;
  /** Lo que se ganó en su crunch. */
  singularities: Decimal;
}

/** Lo que sobrevive al Big Crunch (además de los hitos). */
export interface PrestigeState {
  /** Singularidades disponibles para gastar. */
  singularities: Decimal;
  /** Singularidades ganadas en total (estadística; nunca baja). */
  totalSingularities: Decimal;
  /** Cantidad de Big Crunches (number: contador, no valor del juego). */
  crunches: number;
  /**
   * Orden de la era más lejana abierta en un universo ya cerrado (0: ninguno). Se graba en el Big
   * Crunch y no baja: de acá sale la memoria cósmica.
   */
  furthestEra: number;
  /**
   * Segundos jugados en total, entre universos: tiempo activo más el offline acreditado.
   * number: metadato, no valor del juego.
   */
  lifetimeSeconds: number;
  /**
   * Niveles enteros de las constantes. `active` rige el universo actual; `pending` es lo que
   * eligió el jugador y pasa a `active` en el próximo Big Crunch.
   */
  constants: {
    active: Readonly<Record<ConstantId, number>>;
    pending: Readonly<Record<ConstantId, number>>;
  };
  unlockedConstants: readonly ConstantId[];
  permanentUpgrades: readonly PermanentUpgradeId[];
  /** Arquetipos que el jugador ya formó alguna vez (sobreviven al Big Crunch). */
  discoveredArchetypes: readonly ArchetypeId[];
  /**
   * Arquetipo del universo en curso: se fija al empezarlo (Big Crunch) y no cambia hasta el
   * próximo, aunque a mitad de universo se desbloquee una constante.
   */
  activeArchetype: ArchetypeId | null;
  /** Nivel de cada mejora por niveles (0 = sin comprar). */
  tieredLevels: Readonly<Record<TieredUpgradeId, number>>;
  /** Fenómenos atrapados por era, de por vida (number: contador, como `crunches`). */
  phenomenaCaught: Readonly<Record<EraId, number>>;
  /** Eras con la autocompra apagada por el jugador (preferencia; sobrevive al Big Crunch). */
  autobuyOff: readonly EraId[];
  /** Universos cerrados, del más viejo al más nuevo (como mucho `UNIVERSE_HISTORY_LIMIT`). */
  history: readonly UniverseRecord[];
}

/** Un fenómeno visible: de qué era es, cuándo apareció (tiempo de juego del universo) y dónde. */
export interface ActivePhenomenon {
  era: EraId;
  appearedAt: number;
  /** Número de orden en el universo (`phenomenaSeen` al aparecer): lo identifica. */
  n: number;
  /** Cuadrante que ocupa, 0..PHENOMENON_SLOTS - 1. Dos visibles nunca comparten. */
  slot: number;
  /** Lo hizo brotar otro fenómeno cazado: paga `PHENOMENON_ECHO.rewardSeconds` y no encadena. */
  echo: boolean;
}

/** De qué lado está la órbita de Júpiter (mecánica `orbit`). */
export type OrbitSide = 'inner' | 'outer';

/** Un eco que todavía no brotó: su cuadrante queda reservado hasta `at` (tiempo de juego). */
export interface PendingEcho {
  era: EraId;
  at: number;
  slot: number;
}

export interface GameState {
  resources: Record<ResourceId, Decimal>;
  /** Cantidad comprada de cada generador. */
  generators: Record<GeneratorId, Decimal>;
  /** Mejoras compradas (de una sola compra). */
  upgrades: readonly UpgradeId[];
  /** Proyectos completados (de una sola compra). */
  projects: readonly ProjectId[];
  /** Hitos alcanzados, en orden de alcance; nunca se quitan (sobreviven al Big Crunch). */
  milestones: readonly MilestoneId[];
  /**
   * Ids ya revelados al jugador; nunca se quitan dentro de un universo (el Big Crunch los
   * vuelve al estado inicial). Orden de descubrimiento, no de contenido: la UI debe iterar
   * los *_IDS y filtrar con includes.
   */
  unlocked: {
    eras: readonly EraId[];
    generators: readonly GeneratorId[];
    upgrades: readonly UpgradeId[];
    projects: readonly ProjectId[];
  };
  /** Estadísticas del universo actual (se resetean en el Big Crunch). */
  stats: {
    /** number a propósito: metadato, no valor del juego. */
    playTimeSeconds: number;
    /** Producción acumulada de PRESTIGE_RESOURCE en este universo (aunque se haya gastado). */
    starsProduced: Decimal;
    /** playTimeSeconds de la última ráfaga al rojo vivo; null si no hubo en este universo. */
    lastBurstAt: number | null;
    /** Fenómenos visibles ahora, por orden de aparición (como mucho `PHENOMENON.maxVisible`). */
    phenomena: readonly ActivePhenomenon[];
    /** Cuándo aparece el próximo (tiempo de juego); null si no hay uno programado. */
    nextPhenomenonAt: number | null;
    /** Fenómenos que aparecieron en este universo (semilla de la espera y del lugar). */
    phenomenaSeen: number;
    /** Ecos por brotar: con los visibles, nunca más de `PHENOMENON.maxVisible`. */
    echoes: readonly PendingEcho[];
    /** Fenómenos cazados por era desde que se compró su mejora `phenomenonTrace` (con su tope). */
    phenomenonTraces: Readonly<Record<EraId, number>>;
    /** Cuándo termina el brote de cada era (tiempo de juego); 0 si no hubo. */
    surgeEndsAt: Readonly<Record<EraId, number>>;
    /** Fusiones hechas (mecánica `merge`). */
    merges: number;
    orbit: OrbitSide;
    /** Cuándo se movió la órbita por última vez (tiempo de juego); null si nunca. */
    orbitMovedAt: number | null;
    /** Cuánto se llenó la presión, en segundos. Se detiene con el juego cerrado. */
    pressureSeconds: number;
    /** Cuánto creció la autocopia, en segundos. Se detiene con el juego cerrado. */
    copySeconds: number;
  };
  prestige: PrestigeState;
  /** false hasta detonar el Big Bang (prólogo); el Big Crunch lo vuelve a false. */
  bigBangDone: boolean;
}

function zeroRecord<K extends string>(ids: readonly K[]): Record<K, Decimal> {
  return Object.fromEntries(ids.map((id) => [id, D(0)])) as Record<K, Decimal>;
}

/** Niveles de las mejoras por niveles completos: los que falten valen 0. */
export function tieredLevels(
  levels: Partial<Record<TieredUpgradeId, number>> = {},
): Record<TieredUpgradeId, number> {
  return Object.fromEntries(TIERED_UPGRADE_IDS.map((id) => [id, levels[id] ?? 0])) as Record<
    TieredUpgradeId,
    number
  >;
}

/** Contador por era completo: las eras que falten valen 0. */
export function eraCounts(counts: Partial<Record<EraId, number>> = {}): Record<EraId, number> {
  return Object.fromEntries(ERA_IDS.map((id) => [id, counts[id] ?? 0])) as Record<EraId, number>;
}

/** Niveles de constantes completos: los que falten valen 0. */
export function constantLevels(
  levels: Partial<Record<ConstantId, number>> = {},
): Record<ConstantId, number> {
  return Object.fromEntries(CONSTANT_IDS.map((id) => [id, levels[id] ?? 0])) as Record<
    ConstantId,
    number
  >;
}

export function createInitialPrestige(): PrestigeState {
  return {
    singularities: D(0),
    totalSingularities: D(0),
    crunches: 0,
    furthestEra: 0,
    lifetimeSeconds: 0,
    constants: { active: constantLevels(), pending: constantLevels() },
    unlockedConstants: [],
    permanentUpgrades: [],
    discoveredArchetypes: [],
    activeArchetype: null,
    tieredLevels: tieredLevels(),
    phenomenaCaught: eraCounts(),
    autobuyOff: [],
    history: [],
  };
}

export function createInitialState(): GameState {
  return updateProgress({
    resources: zeroRecord(RESOURCE_IDS),
    generators: zeroRecord(GENERATOR_IDS),
    upgrades: [],
    projects: [],
    milestones: [],
    unlocked: { eras: [], generators: [], upgrades: [], projects: [] },
    stats: {
      playTimeSeconds: 0,
      starsProduced: D(0),
      lastBurstAt: null,
      phenomena: [],
      nextPhenomenonAt: null,
      phenomenaSeen: 0,
      echoes: [],
      phenomenonTraces: eraCounts(),
      surgeEndsAt: eraCounts(),
      merges: 0,
      orbit: 'inner',
      orbitMovedAt: null,
      pressureSeconds: 0,
      copySeconds: 0,
    },
    prestige: createInitialPrestige(),
    bigBangDone: false,
  });
}
