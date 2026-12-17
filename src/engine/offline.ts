import { RESOURCE_IDS, type EraId, type MilestoneId, type ResourceId } from './content';
import type { Decimal } from './decimal';
import { offlineEfficiency } from './formulas';
import { restartPhenomena } from './phenomena';
import { progressEvents } from './progress';
import { eraCounts, type GameState } from './state';
import { tick } from './tick';

/** Tope de tiempo offline acreditado (spec: 8 h). */
export const OFFLINE_CAP_SECONDS = 8 * 3600;

export interface OfflineSummary {
  /** Segundos reales acreditados (tras el tope). */
  seconds: number;
  /** Segundos ausentes antes del tope (0 si la entrada era inválida o negativa). */
  absentSeconds: number;
  efficiency: Decimal;
  /** Recursos que subieron (solo los > 0). */
  gains: Partial<Record<ResourceId, Decimal>>;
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
    eras: [],
    milestones: [],
  };
}

/**
 * Acredita una ausencia. Un solo tick es exacto: sin el jugador no se compra nada, así que
 * las tasas de producción no cambian durante la ausencia. El tiempo de juego avanza los
 * segundos reales; la producción, los efectivos (reales × eficiencia). Un brote en curso termina
 * al irse: no corre offline. La presión y la autocopia quedan en pausa, con el valor que tenían.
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
  const result = tick(before, efficiency.mul(credited).toNumber(), true);
  if (result.discarded) {
    return { state, summary: emptySummary(state, absent), discarded: true };
  }

  // Sin fenómenos offline: ni se crean ni se gastan. Los visibles se fueron y el próximo conserva
  // la espera que faltaba al irse (medida antes de la ausencia), contada desde el regreso. El
  // tick de arriba pudo crear o gastar uno: se vuelve a los datos de antes de la ausencia.
  const next: GameState = restartPhenomena(
    {
      ...result.state,
      stats: {
        ...result.state.stats,
        playTimeSeconds: state.stats.playTimeSeconds + credited,
        phenomena: state.stats.phenomena,
        phenomenaSeen: state.stats.phenomenaSeen,
        nextPhenomenonAt: state.stats.nextPhenomenonAt,
      },
      prestige: {
        ...result.state.prestige,
        lifetimeSeconds: state.prestige.lifetimeSeconds + credited,
      },
    },
    credited,
  );
  const gains: Partial<Record<ResourceId, Decimal>> = {};
  for (const id of RESOURCE_IDS) {
    const diff = next.resources[id].sub(state.resources[id]);
    if (diff.gt(0)) gains[id] = diff;
  }
  const events = progressEvents(state, next);
  return {
    state: next,
    summary: {
      seconds: credited,
      absentSeconds: absent,
      efficiency,
      gains,
      eras: events.eras,
      milestones: events.milestones,
    },
    discarded: false,
  };
}
