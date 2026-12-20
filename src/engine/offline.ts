import {
  GENERATOR_IDS,
  RESOURCE_IDS,
  type EraId,
  type GeneratorId,
  type MilestoneId,
  type ResourceId,
} from './content';
import { autobuyEras, autobuyStep } from './autobuy';
import type { Decimal } from './decimal';
import { offlineEfficiency } from './formulas';
import { restartPhenomena } from './phenomena';
import { progressEvents } from './progress';
import { eraCounts, type GameState } from './state';
import { tick } from './tick';
import { isStateValid } from './validate';

/** Tope de tiempo offline acreditado (spec: 8 h). */
export const OFFLINE_CAP_SECONDS = 8 * 3600;

/** Largo de cada tramo offline: entre tramo y tramo corre la autocompra. */
export const OFFLINE_CHUNK_SECONDS = 60;

export interface OfflineSummary {
  /** Segundos reales acreditados (tras el tope). */
  seconds: number;
  /** Segundos ausentes antes del tope (0 si la entrada era inválida o negativa). */
  absentSeconds: number;
  efficiency: Decimal;
  /** Recursos que subieron (solo los > 0). */
  gains: Partial<Record<ResourceId, Decimal>>;
  /** Generadores que compró la autocompra durante la ausencia (solo los > 0). */
  generatorsBought: Partial<Record<GeneratorId, Decimal>>;
  eras: EraId[];
  milestones: MilestoneId[];
}

export interface OfflineResult {
  state: GameState;
  summary: OfflineSummary;
  /** true si el tick produjo números inválidos y se descartó (el estado no cambia). */
  discarded: boolean;
}

function emptySummary(state: GameState, absentSeconds: number): OfflineSummary {
  return {
    seconds: 0,
    absentSeconds,
    efficiency: offlineEfficiency(state),
    gains: {},
    generatorsBought: {},
    eras: [],
    milestones: [],
  };
}

/**
 * Acredita una ausencia en tramos de OFFLINE_CHUNK_SECONDS (el último, el resto). En cada tramo
 * corre un tick y después la autocompra de las eras que la tengan prendida: así las compras
 * cambian las tasas de un tramo al siguiente. Nunca se compran mejoras, eras ni proyectos. El
 * tiempo de juego avanza los segundos reales; la producción, los efectivos (reales × eficiencia).
 * Un brote en curso termina al irse: no corre offline. La presión y la autocopia quedan en pausa,
 * con el valor que tenían. Si algún tramo, o el estado final, da números inválidos se descarta
 * toda la ausencia. Sin ninguna autocompra prendida las tasas no cambian: un solo tick es exacto
 * y se evitan los 480 tramos.
 */
export function simulateOffline(state: GameState, seconds: number): OfflineResult {
  const absent = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  if (absent === 0 || !state.bigBangDone) {
    return {
      state,
      summary: emptySummary(state, state.bigBangDone ? absent : 0),
      discarded: false,
    };
  }

  const credited = Math.min(absent, OFFLINE_CAP_SECONDS);
  const efficiency = offlineEfficiency(state);
  const before: GameState = {
    ...state,
    stats: { ...state.stats, surgeEndsAt: eraCounts() },
  };
  let current = before;
  const chunkSeconds = autobuyEras(state).length === 0 ? credited : OFFLINE_CHUNK_SECONDS;
  for (let done = 0; done < credited; done += chunkSeconds) {
    const chunk = Math.min(chunkSeconds, credited - done);
    const result = tick(current, efficiency.mul(chunk).toNumber(), true);
    if (result.discarded) {
      return { state, summary: emptySummary(state, absent), discarded: true };
    }
    current = autobuyStep(result.state);
  }

  // Sin fenómenos offline: ni se crean ni se gastan. Los visibles se fueron y el próximo conserva
  // la espera que faltaba al irse (medida antes de la ausencia), contada desde el regreso. El
  // tramos pudieron crear o gastar uno: se vuelve a los datos de antes de la ausencia.
  const next: GameState = restartPhenomena(
    {
      ...current,
      stats: {
        ...current.stats,
        playTimeSeconds: state.stats.playTimeSeconds + credited,
        phenomena: state.stats.phenomena,
        phenomenaSeen: state.stats.phenomenaSeen,
        nextPhenomenonAt: state.stats.nextPhenomenonAt,
      },
      prestige: {
        ...current.prestige,
        lifetimeSeconds: state.prestige.lifetimeSeconds + credited,
      },
    },
    credited,
  );
  if (!isStateValid(next)) {
    return { state, summary: emptySummary(state, absent), discarded: true };
  }
  const gains: Partial<Record<ResourceId, Decimal>> = {};
  for (const id of RESOURCE_IDS) {
    const diff = next.resources[id].sub(state.resources[id]);
    if (diff.gt(0)) gains[id] = diff;
  }
  const generatorsBought: Partial<Record<GeneratorId, Decimal>> = {};
  for (const id of GENERATOR_IDS) {
    const diff = next.generators[id].sub(state.generators[id]);
    if (diff.gt(0)) generatorsBought[id] = diff;
  }
  const events = progressEvents(state, next);
  return {
    state: next,
    summary: {
      seconds: credited,
      absentSeconds: absent,
      efficiency,
      gains,
      generatorsBought,
      eras: events.eras,
      milestones: events.milestones,
    },
    discarded: false,
  };
}
