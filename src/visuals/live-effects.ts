import {
  FINAL_PROJECT,
  type EraId,
  type GameState,
  type MilestoneId,
  type ProgressEvents,
} from '@/engine';
import type { LiveChange } from '@/store/live-handler';
import { FINALE_CLOCK_FROM_MS } from './cosmos/sequences/finale';
import { cosmosStage } from './cosmos-stage';
import type { FlashKind } from './flash-limiter';
import { TITLE_MS } from './fx/title-timing';
import {
  COOLING_IMPACT_AT,
  COOLING_SWAP_AFTER_MS,
  CRUNCH_PULSES,
  DARK_AGES_IGNITE_STEP_MS,
  DARK_AGES_SOUND_STARS,
  DISK_MERGE_MS,
  SEQUENCES,
  crunchPulseArrivalMs,
  phaseStart,
  totalMs,
} from './sequence/timeline';
import type { SequenceKind, VisualEvent } from './visual-events';

export const SUPERNOVA_LEAD_MS = 1400;
const MILESTONE_BURSTS = 5;
const ERA_BURSTS = 4;

export type SoundCue =
  | { kind: 'newEra'; era: EraId }
  | { kind: 'milestone'; id: MilestoneId }
  | { kind: 'crunch' }
  | { kind: 'fusionHit'; level: 1 | 2 }
  | { kind: 'ignite' }
  /** Un latido de vibración sin sonido (1 suave, 3 fuerte). */
  | { kind: 'rumble'; level: 1 | 2 | 3 }
  /** Corta el barrido del crunch (al saltearlo). */
  | { kind: 'stopCrunch' };

/** `subtitleEra`: la era cuyo rótulo de tiempo (`era.<id>.time`) va debajo del título. */
export type TitleCue = { subtitleEra?: EraId } & (
  | { key: 'fx.newEra'; era: EraId }
  | { key: 'fx.milestone'; id: MilestoneId }
  | { key: 'fx.bigBang' }
  /** Los dos títulos del final. */
  | { key: 'fx.today' }
  | { key: 'fx.youAreHere' }
);

/** Un hito de JS de una secuencia (datos puros: el handler lo traduce a un `Cue` del director). */
export interface SequenceCue {
  atMs: number;
  title?: TitleCue;
  sound?: SoundCue;
  /** Pasa al rótulo de tiempo siguiente. */
  rollLabel?: boolean;
  /** Enciende o apaga el reloj de años del final. */
  clock?: 'start' | 'stop';
  /** Efecto de ambiente que no se ejecuta si se saltea la secuencia. */
  skippable?: boolean;
}

/** Un rótulo de tiempo: el de una era (`era.<id>.time`) o el de la recombinación. */
export type TimeLabel = EraId | 'recombination';

/** Una transición de era a pantalla completa, con su director. */
export interface SequenceSpec {
  kind: SequenceKind;
  /** La era que se anuncia; el Big Crunch no anuncia ninguna. */
  era?: EraId;
  /** Rótulos de tiempo que ruedan arriba del cosmos durante la secuencia. */
  labels: readonly TimeLabel[];
  cues: SequenceCue[];
  /** Corre al cerrar la secuencia (fin natural, salteo o reemplazo). */
  endSound?: SoundCue;
}

export interface LiveStep {
  delayMs: number;
  /** Si está, el paso arranca esta secuencia (y no usa `title`/`sound`: son cues). */
  sequence?: SequenceSpec;
  visuals: VisualEvent[];
  title: TitleCue | null;
  sound: SoundCue | null;
  flash: FlashKind | null;
}

/**
 * La secuencia que abre cada era; `quantum` no tiene: la abre el Big Bang.
 */
export function eraTransition(era: EraId, state: GameState): SequenceKind | null {
  switch (era) {
    case 'nucleosynthesis':
      return 'cooling';
    case 'stellar':
      return 'darkAges';
    case 'planet':
      // Con la Zona habitable, la cámara se acerca a la futura Tierra en vez de ver el disco juntarse.
      return state.upgrades.includes('habitableZone') ? 'approach' : 'disk';
    case 'galactic':
      return 'galaxy';
    case 'solar':
      return 'dawn';
    case 'livingEarth':
      return 'ocean';
    default:
      return null;
  }
}

/** Cuánto antes del final de `cooling` empieza el último golpe. */
const LAST_HIT_MS = SEQUENCES.cooling[SEQUENCES.cooling.length - 1].ms;
/**
 * El título y el sonido de la era entran en el pico del destello, no al empezar el golpe: el pico llega
 * `COOLING_SWAP_AFTER_MS` después y el renderer arranca su reloj un par de cuadros después del director.
 */
const COOLING_TITLE_AT_HIT3_MS = COOLING_SWAP_AFTER_MS + 60;

/** Cuándo suena el choque de `hit1` o `hit2`: al impacto, no al empezar la fase. */
const hitAt = (name: 'hit1' | 'hit2'): number =>
  phaseStart('cooling', name) +
  SEQUENCES.cooling.find((p) => p.name === name)!.ms * COOLING_IMPACT_AT;

export function coolingSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  const total = totalMs('cooling', reduceMotion);
  return {
    kind: 'cooling',
    era,
    labels: ['quantum', era],
    cues: [
      // Con movimiento reducido es un fundido de 500 ms: sin golpes.
      ...(reduceMotion
        ? []
        : ([
            { atMs: hitAt('hit1'), sound: { kind: 'fusionHit', level: 1 }, skippable: true },
            { atMs: hitAt('hit2'), sound: { kind: 'fusionHit', level: 2 }, skippable: true },
          ] as SequenceCue[])),
      {
        atMs: reduceMotion ? total : total - LAST_HIT_MS + COOLING_TITLE_AT_HIT3_MS,
        title: { key: 'fx.newEra', era, subtitleEra: era },
        sound: { kind: 'newEra', era },
        rollLabel: true,
      },
    ],
  };
}

/**
 * "Edad oscura y primera luz": el gas se apaga, la telaraña cósmica se enciende de a poco, nueve
 * estrellas se prenden una por una (las seis primeras suenan) y la luz inunda todo. El título de la
 * era entra con el destello (`light`), que es también el cambio de paleta.
 */
export function darkAgesSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  const total = totalMs('darkAges', reduceMotion);
  const light = phaseStart('darkAges', 'light');
  const ignite = phaseStart('darkAges', 'ignite');
  const title: SequenceCue = {
    atMs: reduceMotion ? total : light,
    title: { key: 'fx.newEra', era, subtitleEra: era },
    sound: { kind: 'newEra', era },
    rollLabel: true,
  };
  // Con movimiento reducido no hay recorrido: el rótulo es directamente el de la era nueva.
  if (reduceMotion) return { kind: 'darkAges', era, labels: [era], cues: [title] };
  const labels: TimeLabel[] = ['nucleosynthesis', 'recombination', era];
  const ignites: SequenceCue[] = [];
  for (let k = 0; k < DARK_AGES_SOUND_STARS; k++) {
    ignites.push({
      atMs: ignite + k * DARK_AGES_IGNITE_STEP_MS,
      sound: { kind: 'ignite' },
      skippable: true,
    });
  }
  return {
    kind: 'darkAges',
    era,
    labels,
    cues: [{ atMs: phaseStart('darkAges', 'web'), rollLabel: true }, ...ignites, title],
  };
}

/**
 * "El disco": la cámara se acerca a una estrella joven, los restos de la supernova entran en
 * órbita, el polvo se junta en grumos que se funden (los cuatro primeros choques suenan, el último
 * golpe suena más fuerte) y la última fusión es el pico del destello, que es también el cambio de
 * paleta: ahí entra el título de la era (con su rótulo de tiempo) y su fanfarria.
 */
export function diskSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  const total = totalMs('disk', reduceMotion);
  const ember = phaseStart('disk', 'ember');
  const title: SequenceCue = {
    atMs: reduceMotion ? total : ember,
    title: { key: 'fx.newEra', era, subtitleEra: era },
    sound: { kind: 'newEra', era },
    rollLabel: true,
  };
  // Con movimiento reducido no hay recorrido: el rótulo es directamente el de la era nueva.
  if (reduceMotion) return { kind: 'disk', era, labels: [era], cues: [title] };
  const clump = phaseStart('disk', 'clump');
  const fusions: SequenceCue[] = DISK_MERGE_MS.map((ms, i) => ({
    atMs: clump + ms,
    sound: { kind: 'fusionHit', level: i === DISK_MERGE_MS.length - 1 ? 2 : 1 },
    skippable: true,
  }));
  return { kind: 'disk', era, labels: ['solar', era], cues: [...fusions, title] };
}

/**
 * "La gran galaxia": las estrellas se juntan en un punto de luz y el punto resulta ser el núcleo de la
 * galaxia. El título de la era (con su rótulo de tiempo) y su fanfarria entran cuando el punto se
 * despliega en el disco.
 */
export function galaxySpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  return cameraSpec('galaxy', era, 'stellar', phaseStart('galaxy', 'unfold'), reduceMotion);
}

/**
 * Un viaje de cámara de las eras nuevas: un solo cue, con el título de la era (y su rótulo de tiempo) y
 * su fanfarria a los `titleAt` ms; los rótulos ruedan desde la era `from`.
 */
function cameraSpec(
  kind: SequenceKind,
  era: EraId,
  from: TimeLabel,
  titleAt: number,
  reduceMotion: boolean,
): SequenceSpec {
  const title: SequenceCue = {
    atMs: reduceMotion ? totalMs(kind, true) : titleAt,
    title: { key: 'fx.newEra', era, subtitleEra: era },
    sound: { kind: 'newEra', era },
    rollLabel: true,
  };
  // Con movimiento reducido no hay recorrido: el rótulo es directamente el de la era nueva.
  if (reduceMotion) return { kind, era, labels: [era], cues: [title] };
  return { kind, era, labels: [from, era], cues: [title] };
}

/** Cuánto después de empezar a encenderse el Sol entra el título de la Era solar. */
const DAWN_TITLE_AFTER_MS = 400;

/**
 * "El amanecer": se entra al disco de la galaxia, del negro sale el disco solar visto desde adentro, el
 * Sol se enciende (ahí, el título) y la cámara sube hasta verlo de frente.
 */
export function dawnSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  const titleAt = phaseStart('dawn', 'ignite') + DAWN_TITLE_AFTER_MS;
  return cameraSpec('dawn', era, 'galactic', titleAt, reduceMotion);
}

/**
 * "Los primeros mares": la lava se apaga, salen las nubes y, cuando suben los mares, el título de
 * Tierra viva.
 */
export function oceanSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  return cameraSpec('ocean', era, 'planet', phaseStart('ocean', 'seas'), reduceMotion);
}

/**
 * "El acercamiento": la cámara sigue a la futura Tierra entre los tres embriones y se zambulle en ella; el
 * título de la era planetaria y su fanfarria entran cuando el destello la vuelve el globo de lava.
 */
export function approachSpec(era: EraId, reduceMotion: boolean): SequenceSpec {
  return cameraSpec('approach', era, 'solar', phaseStart('approach', 'ember'), reduceMotion);
}

/**
 * "El universo se contrae": todo cae en espiral a un punto y llega el silencio. No trae título: el
 * prólogo que sigue es la pantalla. La vibración es un crescendo que sigue a las ondas que llegan al
 * centro (cada una antes que la anterior); la última, al empezar el silencio, es el golpe seco. Son
 * efectos de ambiente: al saltear no se ejecutan. El sonido del crunch lo dispara el paso (no es cue)
 * y trae su propio barrido y su golpe final. Con movimiento reducido es un fundido de 500 ms, sin golpes.
 */
export function crunchSpec(reduceMotion: boolean): SequenceSpec {
  if (reduceMotion) return { kind: 'crunch', labels: [], cues: [] };
  const silenceAt = phaseStart('crunch', 'silence');
  const cues: SequenceCue[] = [];
  for (let p = 1; p <= CRUNCH_PULSES; p++) {
    const atMs = crunchPulseArrivalMs(p);
    const q = atMs / silenceAt;
    cues.push({
      atMs,
      sound: { kind: 'rumble', level: q < 0.4 ? 1 : q < 0.75 ? 2 : 3 },
      skippable: true,
    });
  }
  // El barrido del crunch dura toda la secuencia: al saltearla se corta para no sonar sobre el prólogo.
  return { kind: 'crunch', labels: [], cues, endSound: { kind: 'stopCrunch' } };
}

/**
 * El final: las dos primeras divisiones suenan, el reloj corre de la primera vida a "Hoy" y, sobre la
 * galaxia, "Estás acá". Todo se descarta al saltear (la repetición): un título sobre el universo real no
 * tiene sentido. Con movimiento reducido es un fundido de 500 ms con el título "Hoy".
 */
export function finaleSpec(reduceMotion: boolean): SequenceSpec {
  const today: SequenceCue = {
    atMs: reduceMotion ? 0 : 15400,
    title: { key: 'fx.today' },
    sound: { kind: 'newEra', era: 'livingEarth' },
    skippable: true,
  };
  if (reduceMotion) return { kind: 'finale', labels: [], cues: [today] };
  return {
    kind: 'finale',
    labels: [],
    cues: [
      { atMs: 5750, sound: { kind: 'ignite' }, skippable: true },
      { atMs: 7500, sound: { kind: 'ignite' }, skippable: true },
      { atMs: FINALE_CLOCK_FROM_MS, clock: 'start', skippable: true },
      today,
      {
        atMs: 26000,
        title: { key: 'fx.youAreHere' },
        sound: { kind: 'milestone', id: 'firstLife' },
        skippable: true,
      },
      { atMs: 29200, clock: 'stop', skippable: true },
    ],
  };
}

const NONE: ProgressEvents = { eras: [], milestones: [] };

function titleMs(cue: TitleCue): number {
  switch (cue.key) {
    case 'fx.milestone':
      return TITLE_MS.milestone;
    case 'fx.bigBang':
      return TITLE_MS.bigBang;
    case 'fx.newEra':
    case 'fx.today':
    case 'fx.youAreHere':
      return TITLE_MS.era;
  }
}

/** Hitos que se animan pero cuyo modal de logro se sigue encolando. */
const KEEP_MODAL: readonly MilestoneId[] = ['firstWorld', 'firstLife'];

/**
 * Un título a la vez: el siguiente espera a que termine el anterior. El título se separa en su
 * propio paso para que el sonido y las animaciones de ese paso no se atrasen.
 */
function staggerTitles(steps: LiveStep[]): LiveStep[] {
  const result: LiveStep[] = [];
  const reserved = steps.flatMap((s) =>
    (s.sequence?.cues ?? [])
      .filter((cue) => cue.title)
      .map((cue) => ({ from: s.delayMs + cue.atMs, to: s.delayMs + cue.atMs + TITLE_MS.era })),
  );
  let free = 0;
  // Por hora de inicio y, a igual hora, la era primero: es la noticia principal.
  const rank = (s: LiveStep) => (s.title?.key === 'fx.newEra' ? 0 : 1);
  const ordered = [...steps].sort((a, b) => a.delayMs - b.delayMs || rank(a) - rank(b));
  for (const current of ordered) {
    if (!current.title) {
      result.push(current);
      continue;
    }
    let at = Math.max(current.delayMs, free);
    // El título de era de una secuencia sale como cue: un título de hito no se le superpone.
    for (const window of reserved) {
      if (at < window.to && at + titleMs(current.title) > window.from) at = window.to;
    }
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
      steps: [
        step({
          sequence: crunchSpec(reduceMotion),
          visuals: [{ type: 'crunch' }],
          // Con movimiento reducido (500 ms) el barrido de 3 s no cabe: sin sonido.
          sound: reduceMotion ? null : { kind: 'crunch' },
        }),
      ],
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
  for (const id of milestones) {
    // La primera célula es el final del juego: su hito sale una sola vez y trae la animación entera.
    steps.push(
      id === 'firstLife' ? step({ sequence: finaleSpec(reduceMotion) }) : milestoneStep(id, holdMs),
    );
  }
  // En otro universo el hito ya no vuelve a salir: volver a comprarla es un festejo corto.
  const cellBought =
    !prev.projects.includes(FINAL_PROJECT) && next.projects.includes(FINAL_PROJECT);
  if (cellBought && !events.milestones.includes('firstLife')) {
    steps.push(milestoneStep('firstLife', 0));
  }
  for (const era of events.eras) {
    // Las eras sin secuencia propia usan la disolución de siempre.
    const transition = eraTransition(era, next);
    if (transition !== null) {
      const spec =
        transition === 'cooling'
          ? coolingSpec
          : transition === 'darkAges'
            ? darkAgesSpec
            : transition === 'galaxy'
              ? galaxySpec
              : transition === 'dawn'
                ? dawnSpec
                : transition === 'ocean'
                  ? oceanSpec
                  : transition === 'approach'
                    ? approachSpec
                    : diskSpec;
      steps.push(step({ delayMs: holdMs, sequence: spec(era, reduceMotion) }));
      continue;
    }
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
