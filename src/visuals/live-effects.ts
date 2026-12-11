import type { EraId, MilestoneId, ProgressEvents } from '@/engine';
import type { LiveChange } from '@/store/live-handler';
import { cosmosStage } from './cosmos-stage';
import type { FlashKind } from './flash-limiter';
import { TITLE_MS } from './fx/title-timing';
import type { VisualEvent } from './visual-events';

export const SUPERNOVA_LEAD_MS = 1400;
const MILESTONE_BURSTS = 5;
const ERA_BURSTS = 4;

export type SoundCue =
  { kind: 'newEra'; era: EraId } | { kind: 'milestone'; id: MilestoneId } | { kind: 'crunch' };

/** `subtitleEra`: la era cuyo rótulo de tiempo (`era.<id>.time`) va debajo del título. */
export type TitleCue = { subtitleEra?: EraId } & (
  | { key: 'fx.newEra'; era: EraId }
  | { key: 'fx.milestone'; id: MilestoneId }
  | { key: 'fx.bigBang' }
);

export interface LiveStep {
  delayMs: number;
  visuals: VisualEvent[];
  title: TitleCue | null;
  sound: SoundCue | null;
  flash: FlashKind | null;
}

const NONE: ProgressEvents = { eras: [], milestones: [] };

const titleMs = (cue: TitleCue): number =>
  TITLE_MS[cue.key === 'fx.newEra' ? 'era' : cue.key === 'fx.milestone' ? 'milestone' : 'bigBang'];

/** Hitos que se animan pero cuyo modal de logro se sigue encolando. */
const KEEP_MODAL: readonly MilestoneId[] = ['firstWorld'];

/**
 * Un título a la vez: el siguiente espera a que termine el anterior. El título se separa en su
 * propio paso para que el sonido y las animaciones de ese paso no se atrasen.
 */
function staggerTitles(steps: LiveStep[]): LiveStep[] {
  const result: LiveStep[] = [];
  let free = 0;
  // Por hora de inicio y, a igual hora, la era primero: es la noticia principal.
  const rank = (s: LiveStep) => (s.title?.key === 'fx.newEra' ? 0 : 1);
  const ordered = [...steps].sort((a, b) => a.delayMs - b.delayMs || rank(a) - rank(b));
  for (const current of ordered) {
    if (!current.title) {
      result.push(current);
      continue;
    }
    const at = Math.max(current.delayMs, free);
    free = at + titleMs(current.title);
    if (at === current.delayMs) {
      result.push(current);
    } else {
      result.push({ ...current, title: null }, step({ delayMs: at, title: current.title }));
    }
  }
  return result;
}

const step = (patch: Partial<LiveStep>): LiveStep => ({
  delayMs: 0,
  visuals: [],
  title: null,
  sound: null,
  flash: null,
  ...patch,
});

function milestoneStep(id: MilestoneId, holdMs: number): LiveStep {
  const base = {
    title: { key: 'fx.milestone', id } as const,
    sound: { kind: 'milestone', id } as const,
  };
  switch (id) {
    case 'stardust':
      return step({ ...base, visuals: [{ type: 'supernova', holdMs }], flash: 'normal' });
    // La niebla y el planeta los anima el cambio de etapa: acá solo título y sacudida.
    case 'lastScattering':
    case 'firstWorld':
      return step({ ...base, visuals: [{ type: 'shake', amount: 0.6 }] });
    default:
      return step({
        ...base,
        visuals: [{ type: 'bursts', count: MILESTONE_BURSTS, shake: 0.6 }],
        flash: 'normal',
      });
  }
}

/**
 * Qué animar por un cambio en vivo. La recombinación y el planeta salen del cambio de etapa de
 * `cosmosStage` y no del hito (los hitos sobreviven al Big Crunch y no se vuelven a emitir).
 */
export function liveEffects(
  { prev, next, events, crunch }: LiveChange,
  reduceMotion: boolean,
): { steps: LiveStep[]; handled: ProgressEvents } {
  if (crunch) {
    // El título y el destello del Big Bang salen en la detonación (secuencia `detonation`).
    return {
      steps: [step({ visuals: [{ type: 'crunch' }], sound: { kind: 'crunch' } })],
      handled: NONE,
    };
  }
  // Encender el Big Bang abre la primera era: la anuncia la detonación, no un aviso.
  if (!prev.bigBangDone && next.bigBangDone) {
    return { steps: [], handled: { eras: events.eras, milestones: [] } };
  }
  const steps: LiveStep[] = [];
  const before = cosmosStage(prev);
  const after = cosmosStage(next);
  if (before.stage === 'plasma' && after.stage === 'transparent') {
    steps.push(step({ visuals: [{ type: 'fog' }] }));
  }
  if (!before.planetFormed && after.planetFormed)
    steps.push(step({ visuals: [{ type: 'planet' }] }));

  const supernovaFirst = events.milestones.includes('stardust') && events.eras.length > 0;
  const holdMs = supernovaFirst ? SUPERNOVA_LEAD_MS : 0;
  const milestones = [...events.milestones].sort(
    (a, b) => Number(b === 'stardust') - Number(a === 'stardust'),
  );
  for (const id of milestones) steps.push(milestoneStep(id, holdMs));
  for (const era of events.eras) {
    steps.push(
      step({
        delayMs: holdMs,
        visuals: [{ type: 'dissolve' }, { type: 'bursts', count: ERA_BURSTS, shake: 0.45 }],
        title: { key: 'fx.newEra', era },
        sound: { kind: 'newEra', era },
      }),
    );
  }
  const handled: ProgressEvents = {
    eras: events.eras,
    milestones: events.milestones.filter((id) => !KEEP_MODAL.includes(id)),
  };
  return { steps: staggerTitles(steps), handled };
}
