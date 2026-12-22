import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  D,
  ERAS,
  ERA_IDS,
  GENERATOR_IDS,
  MECHANIC_CLOCK_LIMITS,
  MILESTONES,
  MILESTONE_IDS,
  PERMANENT_UPGRADE_IDS,
  PHENOMENA_SEEN_LIMIT,
  PHENOMENON,
  PHENOMENON_ECHO,
  PHENOMENON_SLOTS,
  PROJECT_IDS,
  RESOURCE_IDS,
  TIERED_UPGRADES,
  TIERED_UPGRADE_IDS,
  UNIVERSE_HISTORY_LIMIT,
  UPGRADES,
  UPGRADE_IDS,
  archetypeFor,
  createInitialPrestige,
  createInitialState,
  eraCounts,
  isStateValid,
  isValidDecimal,
  updateProgress,
  type ActivePhenomenon,
  type ConstantId,
  type Decimal,
  type EraId,
  type GameState,
  type MilestoneId,
  type PendingEcho,
  type TieredUpgradeId,
  type UniverseRecord,
} from '@/engine';
import { CURRENT_SAVE_VERSION } from './migrations';

/** Lo que se guarda además del estado. */
export interface SaveData {
  state: GameState;
  /** Hitos con evento todavía no mostrados (sus modales se restauran al cargar). */
  pendingEvents: readonly MilestoneId[];
}

export interface SaveMeta {
  /** Crece en cada guardado: decide qué slot es el más nuevo. */
  sequence: number;
  /** Date.now() al guardar; solo se usa para calcular el offline. */
  savedAt: number;
}

export type LoadedSave = SaveData & SaveMeta;

type Levels = Record<ConstantId, number>;

export interface SerializedState {
  bigBangDone: boolean;
  resources: Record<string, string>;
  generators: Record<string, string>;
  upgrades: string[];
  projects: string[];
  milestones: string[];
  unlocked: { eras: string[]; generators: string[]; upgrades: string[]; projects: string[] };
  stats: {
    playTimeSeconds: number;
    starsProduced: string;
    lastBurstAt: number | null;
    phenomena: { era: string; appearedAt: number; n: number; slot: number; echo: boolean }[];
    nextPhenomenonAt: number | null;
    phenomenaSeen: number;
    echoes: { era: string; at: number; slot: number }[];
    phenomenonTraces: Record<string, number>;
    surgeEndsAt: Record<string, number>;
    merges: number;
    orbit: string;
    orbitMovedAt: number | null;
    pressureSeconds: number;
    copySeconds: number;
  };
  prestige: {
    singularities: string;
    totalSingularities: string;
    crunches: number;
    furthestEra: number;
    lifetimeSeconds: number;
    constants: { active: Levels; pending: Levels };
    unlockedConstants: string[];
    permanentUpgrades: string[];
    discoveredArchetypes: string[];
    activeArchetype: string | null;
    tieredLevels: Record<string, number>;
    phenomenaCaught: Record<string, number>;
    autobuyOff: string[];
    history: {
      number: number;
      archetype: string | null;
      era: string;
      seconds: number;
      singularities: string;
    }[];
  };
}

export interface SaveEnvelope extends SaveMeta {
  saveVersion: number;
  state: SerializedState;
  pendingEvents: string[];
}

/** 0 siempre como '0' (un -0 no daría un string canónico). */
const str = (d: Decimal): string => (d.eq(0) ? '0' : d.toString());

function strRecord<K extends string>(record: Record<K, Decimal>): Record<string, string> {
  return Object.fromEntries(Object.entries<Decimal>(record).map(([k, v]) => [k, str(v)]));
}

export function encodeSave(data: SaveData, meta: SaveMeta): SaveEnvelope {
  const { state } = data;
  const { prestige } = state;
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    sequence: meta.sequence,
    savedAt: meta.savedAt,
    state: {
      bigBangDone: state.bigBangDone,
      resources: strRecord(state.resources),
      generators: strRecord(state.generators),
      upgrades: [...state.upgrades],
      projects: [...state.projects],
      milestones: [...state.milestones],
      unlocked: {
        eras: [...state.unlocked.eras],
        generators: [...state.unlocked.generators],
        upgrades: [...state.unlocked.upgrades],
        projects: [...state.unlocked.projects],
      },
      stats: {
        playTimeSeconds: state.stats.playTimeSeconds,
        starsProduced: str(state.stats.starsProduced),
        lastBurstAt: state.stats.lastBurstAt,
        phenomena: state.stats.phenomena.map((p) => ({ ...p })),
        nextPhenomenonAt: state.stats.nextPhenomenonAt,
        phenomenaSeen: state.stats.phenomenaSeen,
        echoes: state.stats.echoes.map((e) => ({ ...e })),
        phenomenonTraces: { ...state.stats.phenomenonTraces },
        surgeEndsAt: { ...state.stats.surgeEndsAt },
        merges: state.stats.merges,
        orbit: state.stats.orbit,
        orbitMovedAt: state.stats.orbitMovedAt,
        pressureSeconds: state.stats.pressureSeconds,
        copySeconds: state.stats.copySeconds,
      },
      prestige: {
        singularities: str(prestige.singularities),
        totalSingularities: str(prestige.totalSingularities),
        crunches: prestige.crunches,
        furthestEra: prestige.furthestEra,
        lifetimeSeconds: prestige.lifetimeSeconds,
        constants: {
          active: { ...prestige.constants.active },
          pending: { ...prestige.constants.pending },
        },
        unlockedConstants: [...prestige.unlockedConstants],
        permanentUpgrades: [...prestige.permanentUpgrades],
        discoveredArchetypes: [...prestige.discoveredArchetypes],
        activeArchetype: prestige.activeArchetype,
        tieredLevels: { ...prestige.tieredLevels },
        phenomenaCaught: { ...prestige.phenomenaCaught },
        autobuyOff: [...prestige.autobuyOff],
        history: prestige.history.map((u) => ({ ...u, singularities: str(u.singularities) })),
      },
    },
    pendingEvents: [...data.pendingEvents],
  };
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Gramática de `Decimal.toString()`: número con exponente opcional (`1.5`, `1e300`), con prefijo
 * `e…` para la capa 2+ (`ee20`) o `(e^N)…` para capas altas.
 */
const DECIMAL_FORMAT = /^(?:\(e\^\d+\)|e+)?-?\d+(?:\.\d+)?(?:e[+-]?\d+(?:\.\d+)?)?$/;

/**
 * Decimal finito y ≥ 0 desde el string que escribe `encodeSave`. `new Decimal('abc')` da 0 sin
 * error y `'1,5'` da 15: por eso se valida el formato antes de convertir. No se exige que el
 * string vuelva idéntico, porque en valores diminutos (restos de coma flotante como 1.7e-15)
 * break_eternity no hace round-trip exacto de strings y se descartaría el guardado entero.
 */
export function parseDecimal(value: unknown): Decimal | null {
  if (typeof value !== 'string' || !DECIMAL_FORMAT.test(value)) return null;
  const d = D(value);
  if (!isValidDecimal(d) || d.lt(0)) return null;
  return d;
}

/** Señal interna: un número corrupto invalida el slot entero. */
class Corrupt extends Error {}

function decimalOr(value: unknown, fallback: Decimal): Decimal {
  if (value === undefined) return fallback;
  const d = parseDecimal(value);
  if (d === null) throw new Corrupt();
  return d;
}

/** Booleano opcional: si falta, el default; si no es booleano, el slot está corrupto. */
function bool(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Corrupt();
  return value;
}

function seconds(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Corrupt();
  return value;
}

function decimalRecord<K extends string>(raw: unknown, ids: readonly K[]): Record<K, Decimal> {
  if (!isRecord(raw)) throw new Corrupt();
  return Object.fromEntries(ids.map((id) => [id, decimalOr(raw[id], D(0))])) as Record<K, Decimal>;
}

/** Ids conocidos y sin repetir, en el orden guardado; si no es un array, vacío. */
function idList<K extends string>(raw: unknown, known: readonly K[]): K[] {
  if (!Array.isArray(raw)) return [];
  const out: K[] = [];
  for (const id of raw) {
    if (known.includes(id as K) && !out.includes(id as K)) out.push(id as K);
  }
  return out;
}

/** Niveles de las mejoras por niveles: si falta, 0; fuera de rango, el slot está corrupto. */
function tiered(raw: unknown): Record<TieredUpgradeId, number> {
  const source = isRecord(raw) ? raw : {};
  return Object.fromEntries(
    TIERED_UPGRADE_IDS.map((id) => {
      const l = source[id];
      if (l === undefined) return [id, 0];
      if (typeof l !== 'number' || !Number.isInteger(l) || l < 0) {
        throw new Corrupt();
      }
      // El tope sale de contenido que se recalibra: un nivel de más se recorta, no descarta.
      return [id, Math.min(l, TIERED_UPGRADES[id].tiers.length)];
    }),
  ) as Record<TieredUpgradeId, number>;
}

/** Contadores por era: si falta, 0; si no es un entero ≥ 0, el slot está corrupto (es progreso). */
function eraCounters(raw: unknown): Record<EraId, number> {
  const source = isRecord(raw) ? raw : {};
  return eraCounts(
    Object.fromEntries(
      ERA_IDS.map((id) => {
        const n = source[id];
        if (n === undefined) return [id, 0];
        if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Corrupt();
        return [id, n];
      }),
    ),
  );
}

/**
 * Los fenómenos visibles: no son progreso. Cada elemento se valida por separado y el que no tiene
 * sentido (era desconocida, tiempo inválido o "en el futuro", `n` o cuadrante fuera de rango o
 * repetidos, o de más) se descarta en vez de invalidar el slot. Un guardado con el campo viejo de
 * un solo fenómeno (`phenomenon`) carga sin fenómenos visibles.
 */
function phenomenaFrom(
  raw: unknown,
  playTimeSeconds: number,
  seen: number,
): readonly ActivePhenomenon[] {
  if (!Array.isArray(raw)) return [];
  const kept: ActivePhenomenon[] = [];
  for (const item of raw) {
    if (kept.length >= PHENOMENON.maxVisible) break;
    if (!isRecord(item)) continue;
    const era = ERA_IDS.find((id) => id === item.era);
    const { appearedAt: at, n, slot } = item;
    if (era === undefined || typeof at !== 'number' || !Number.isFinite(at)) continue;
    if (at < 0 || at > playTimeSeconds) continue;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > seen) continue;
    if (typeof slot !== 'number' || !Number.isInteger(slot)) continue;
    if (slot < 0 || slot >= PHENOMENON_SLOTS) continue;
    if (kept.some((p) => p.n === n || p.slot === slot)) continue;
    // Un guardado de antes de los ecos no trae `echo`: era uno normal.
    kept.push({ era, appearedAt: at, n, slot, echo: item.echo === true });
  }
  return kept;
}

/**
 * Los ecos por brotar, con el mismo criterio que los visibles: el que no tiene sentido (era
 * desconocida, hora inválida o más lejos que su demora, cuadrante ocupado, o de más) se descarta.
 */
function echoesFrom(
  raw: unknown,
  playTimeSeconds: number,
  visible: readonly ActivePhenomenon[],
): readonly PendingEcho[] {
  if (!Array.isArray(raw)) return [];
  const kept: PendingEcho[] = [];
  for (const item of raw) {
    if (visible.length + kept.length >= PHENOMENON.maxVisible) break;
    if (!isRecord(item)) continue;
    const era = ERA_IDS.find((id) => id === item.era);
    const { at, slot } = item;
    if (era === undefined || typeof at !== 'number' || !Number.isFinite(at)) continue;
    if (at < 0 || at > playTimeSeconds + PHENOMENON_ECHO.delaySeconds) continue;
    if (typeof slot !== 'number' || !Number.isInteger(slot)) continue;
    if (slot < 0 || slot >= PHENOMENON_SLOTS) continue;
    if ([...visible, ...kept].some((p) => p.slot === slot)) continue;
    kept.push({ era, at, slot });
  }
  return kept;
}

/** Trazas por era: si no es un entero ≥ 0, 0. Lo que pase del tope de la mejora vuelve al tope. */
function tracesFrom(raw: unknown): Record<EraId, number> {
  const counts = eraCounts();
  if (!isRecord(raw)) return counts;
  for (const id of UPGRADE_IDS) {
    const effect = UPGRADES[id].effect;
    if (effect.type !== 'phenomenonTrace') continue;
    counts[effect.era] = Math.min(effect.maxCatches, countOrZero(raw[effect.era]));
  }
  return counts;
}

/** Fin del brote de cada era: una hora inválida, o más lejos de lo que dura uno, es "sin brote". */
function surgesFrom(raw: unknown, playTimeSeconds: number): Record<EraId, number> {
  const ends = eraCounts();
  if (!isRecord(raw)) return ends;
  for (const id of UPGRADE_IDS) {
    const effect = UPGRADES[id].effect;
    if (effect.type !== 'phenomenonSurge') continue;
    const at = timeOrNull(raw[effect.era]) ?? 0;
    ends[effect.era] = at <= playTimeSeconds + effect.seconds ? at : 0;
  }
  return ends;
}

/**
 * Las mecánicas de las eras nuevas: cada dato inválido o fuera de rango vuelve a su valor inicial sin
 * tocar los demás (son de este universo, no progreso entre universos).
 */
function mechanicsFrom(raw: Record<string, unknown>, playTimeSeconds: number) {
  const movedAt = timeOrNull(raw.orbitMovedAt);
  // Lo que pase del tope vuelve al tope, como en las trazas.
  const clock = (value: unknown, limit: number) => Math.min(limit, timeOrNull(value) ?? 0);
  return {
    merges: countOrZero(raw.merges),
    orbit: raw.orbit === 'outer' ? ('outer' as const) : ('inner' as const),
    orbitMovedAt: movedAt !== null && movedAt <= playTimeSeconds ? movedAt : null,
    pressureSeconds: clock(raw.pressureSeconds, MECHANIC_CLOCK_LIMITS.pressureSeconds),
    copySeconds: clock(raw.copySeconds, MECHANIC_CLOCK_LIMITS.copySeconds),
  };
}

/** Un tiempo opcional: si no es un número finito ≥ 0, null (se reprograma solo). */
function timeOrNull(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null;
}

/** Un contador que no es progreso: si no es un entero ≥ 0, 0. */
function countOrZero(raw: unknown): number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : 0;
}

/** La era más lejana de otros universos: un orden que no existe vuelve a 0 (sin memoria cósmica). */
function furthest(raw: unknown): number {
  const order = countOrZero(raw);
  return order <= ERAS[ERA_IDS[ERA_IDS.length - 1]].order ? order : 0;
}

function levels(raw: unknown): Levels {
  const source = isRecord(raw) ? raw : {};
  return Object.fromEntries(
    CONSTANT_IDS.map((id) => {
      const l = source[id];
      if (l === undefined) return [id, 0];
      if (
        !Number.isInteger(l) ||
        (l as number) < CONSTANT_LEVELS.min ||
        (l as number) > CONSTANT_LEVELS.max
      ) {
        throw new Corrupt();
      }
      return [id, l];
    }),
  ) as Levels;
}

/**
 * El historial de universos: es memoria, no progreso, así que nunca invalida el guardado. La entrada
 * que no se entiende (o repite número, o es de un universo que no se cerró) se descarta.
 */
function decodeHistory(raw: unknown, crunches: number): UniverseRecord[] {
  if (!Array.isArray(raw)) return [];
  const byNumber = new Map<number, UniverseRecord>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const { number, seconds: duration } = item;
    if (typeof number !== 'number' || !Number.isInteger(number)) continue;
    if (number < 1 || number > crunches || byNumber.has(number)) continue;
    const era = ERA_IDS.find((id) => id === item.era);
    const archetype =
      item.archetype === null ? null : ARCHETYPE_IDS.find((id) => id === item.archetype);
    const singularities = parseDecimal(item.singularities);
    if (era === undefined || archetype === undefined || singularities === null) continue;
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) continue;
    byNumber.set(number, { number, archetype, era, seconds: duration, singularities });
  }
  return [...byNumber.values()].sort((a, b) => a.number - b.number).slice(-UNIVERSE_HISTORY_LIMIT);
}

function decodePrestige(raw: unknown): GameState['prestige'] {
  const initial = createInitialPrestige();
  if (raw === undefined) return initial;
  if (!isRecord(raw)) throw new Corrupt();
  const crunches = raw.crunches ?? 0;
  if (!Number.isInteger(crunches) || (crunches as number) < 0) throw new Corrupt();
  // Orden del contenido (G → α → Λ); las bloqueadas, en nivel 0.
  const unlocked = idList(raw.unlockedConstants, CONSTANT_IDS);
  const unlockedConstants = CONSTANT_IDS.filter((id) => unlocked.includes(id));
  const constants = isRecord(raw.constants) ? raw.constants : {};
  const lock = (l: Levels): Levels =>
    Object.fromEntries(
      CONSTANT_IDS.map((id) => [id, unlockedConstants.includes(id) ? l[id] : 0]),
    ) as Levels;
  const singularities = decimalOr(raw.singularities, initial.singularities);
  const total = decimalOr(raw.totalSingularities, initial.totalSingularities);
  const constantsActive = lock(levels(constants.active));
  // Sin foto guardada (guardado viejo o dato inválido): la que forman las constantes activas.
  const savedArchetype = ARCHETYPE_IDS.find((id) => id === raw.activeArchetype);
  const activeArchetype =
    raw.activeArchetype === null
      ? null
      : (savedArchetype ?? archetypeFor(constantsActive, unlockedConstants));
  return {
    singularities,
    totalSingularities: total.lt(singularities) ? singularities : total,
    crunches: crunches as number,
    furthestEra: furthest(raw.furthestEra),
    lifetimeSeconds: seconds(raw.lifetimeSeconds),
    constants: { active: constantsActive, pending: lock(levels(constants.pending)) },
    unlockedConstants,
    permanentUpgrades: idList(raw.permanentUpgrades, PERMANENT_UPGRADE_IDS),
    discoveredArchetypes: idList(raw.discoveredArchetypes, ARCHETYPE_IDS),
    activeArchetype,
    tieredLevels: tiered(raw.tieredLevels),
    phenomenaCaught: eraCounters(raw.phenomenaCaught),
    autobuyOff: idList(raw.autobuyOff, ERA_IDS),
    history: decodeHistory(raw.history, crunches as number),
  };
}

function decodeState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new Corrupt();
  const fresh = createInitialState();
  const unlocked = isRecord(raw.unlocked) ? raw.unlocked : {};
  const stats = raw.stats === undefined ? {} : raw.stats;
  if (!isRecord(stats)) throw new Corrupt();
  const playTimeSeconds = seconds(stats.playTimeSeconds);
  const seenRaw = countOrZero(stats.phenomenaSeen);
  // Un contador sin margen para seguir sumando (corrupto o editado) se repara como 0.
  const phenomenaSeen = seenRaw < PHENOMENA_SEEN_LIMIT ? seenRaw : 0;
  const burst = stats.lastBurstAt;
  if (
    burst !== undefined &&
    burst !== null &&
    (typeof burst !== 'number' || !Number.isFinite(burst) || burst < 0)
  ) {
    throw new Corrupt();
  }
  // Una ráfaga "en el futuro" (reloj de juego que retrocedió) se repara como sin ráfaga.
  const lastBurstAt = typeof burst === 'number' && burst <= playTimeSeconds ? burst : null;
  const phenomena = phenomenaFrom(stats.phenomena, playTimeSeconds, phenomenaSeen);
  return {
    // Si falta, se repara como hecho: nunca mostrar el prólogo en medio de una partida.
    bigBangDone: bool(raw.bigBangDone, true),
    resources: decimalRecord(raw.resources, RESOURCE_IDS),
    generators: decimalRecord(raw.generators, GENERATOR_IDS),
    upgrades: idList(raw.upgrades, UPGRADE_IDS),
    projects: idList(raw.projects, PROJECT_IDS),
    milestones: idList(raw.milestones, MILESTONE_IDS),
    unlocked: {
      eras: idList(unlocked.eras, ERA_IDS),
      generators: idList(unlocked.generators, GENERATOR_IDS),
      upgrades: idList(unlocked.upgrades, UPGRADE_IDS),
      projects: idList(unlocked.projects, PROJECT_IDS),
    },
    stats: {
      playTimeSeconds,
      starsProduced: decimalOr(stats.starsProduced, fresh.stats.starsProduced),
      lastBurstAt,
      phenomena,
      nextPhenomenonAt: timeOrNull(stats.nextPhenomenonAt),
      phenomenaSeen,
      echoes: echoesFrom(stats.echoes, playTimeSeconds, phenomena),
      phenomenonTraces: tracesFrom(stats.phenomenonTraces),
      surgeEndsAt: surgesFrom(stats.surgeEndsAt, playTimeSeconds),
      ...mechanicsFrom(stats, playTimeSeconds),
    },
    prestige: decodePrestige(raw.prestige),
  };
}

/**
 * Sobre de la versión actual → datos del juego, o null si no se puede usar. Es la única
 * barrera contra datos malos: repara lo que se puede reparar sin inventar progreso (ids
 * desconocidos, registros y constantes incompletos, prestige faltante) y rechaza solo
 * estructura faltante o números corruptos.
 */
export function decodeSave(raw: unknown): LoadedSave | null {
  if (!isRecord(raw)) return null;
  const { sequence, savedAt } = raw;
  if (!Number.isSafeInteger(sequence) || (sequence as number) < 0) return null;
  if ((sequence as number) >= Number.MAX_SAFE_INTEGER) return null; // `+ 1` debe seguir siendo seguro
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null;
  let state: GameState;
  try {
    state = decodeState(raw.state);
  } catch (error) {
    if (error instanceof Corrupt) return null;
    throw error;
  }
  if (!isStateValid(state)) return null;
  state = updateProgress(state);
  const pendingEvents = idList(raw.pendingEvents, MILESTONE_IDS).filter(
    (id) => state.milestones.includes(id) && MILESTONES[id].event !== undefined,
  );
  return { state, pendingEvents, sequence: sequence as number, savedAt };
}
