import {
  D,
  GENERATORS_BY_ERA,
  PHENOMENON_ECHO,
  UPGRADES,
  UPGRADE_IDS,
  createInitialState,
  type EraId,
  type UpgradeEffect,
  type UpgradeId,
} from '@/engine';
import type { Actor } from './actors';
import { LENS_SECONDS } from './deep-features';
import { NO_MECHANICS, type ScenePhenomenon, type SceneSurge } from './cosmos/types';
import { useIdentityPreview, type PreviewScene } from './identity-preview-store';
import { PHENOMENON_PREVIEW_SECONDS, phenomenonSpot } from './phenomenon-spot';
import { sceneActorsFor } from './scene-input';
import { SCENE_LAYERS } from './scene-layers';
import type { Point, VisualEvent } from './visual-events';

const IDENTITY_EFFECTS: readonly UpgradeEffect['type'][] = [
  'generatorSynergy',
  'generatorCostGrowth',
  'phenomenonEcho',
  'phenomenonTrace',
  'phenomenonSurge',
  // Las mecánicas de las eras nuevas.
  'merge',
  'orbit',
  'pressure',
  'selfCopy',
];

/** Las mejoras con identidad, en el orden del contenido: un botón cada una en Ajustes. */
export const IDENTITY_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_IDS.filter(
  // Una de una era nueva aparece cuando su escena le da capa (parte 2 del frente 5).
  (id) =>
    SCENE_LAYERS[id] !== undefined &&
    // Las Mareas son un ×2, pero su capa (la Luna y el mar que respira) también tiene su botón.
    (IDENTITY_EFFECTS.includes(UPGRADES[id].effect.type) || id === 'tides'),
);

/** Cuándo nace la capa, aparece el fenómeno, se caza y termina la vista previa (ms). */
export const PREVIEW_BORN_MS = 900;
export const PREVIEW_PHENOMENON_MS = 2600;
export const PREVIEW_CAUGHT_MS = 4600;
export const PREVIEW_STILL_END_MS = 7000;
export const PREVIEW_REACTION_END_MS = 14000;
/** En la vista previa del eco, cuánto después de brotar se caza. */
const PREVIEW_ECHO_MS = 3000;
/** El brote de la vista previa dura menos que el real: alcanza para ver cómo se agota. */
const PREVIEW_SURGE_SECONDS = 8;
/** Brasas que ya están juntas al empezar: se ven los grupos y la nueva que viaja. */
const PREVIEW_TRACES = 12;
/** Unidades de cada generador de la era en los actores de muestra (y en los rasgos de las eras nuevas). */
const PREVIEW_UNITS = 40;
/** La lente: cuándo se curva la luz y cuándo vuelve la escena real (ms). */
export const PREVIEW_LENS_AT_MS = 900;
export const PREVIEW_LENS_END_MS = PREVIEW_LENS_AT_MS + LENS_SECONDS * 1000 + 800;

/** Los rasgos de muestra de una era: unas cuantas unidades de cada generador. */
function previewFeatures(era: EraId): number[] {
  return GENERATORS_BY_ERA[era].map(() => PREVIEW_UNITS);
}

const STAGES: Readonly<Record<EraId, PreviewScene['stage']>> = {
  quantum: 'plasma',
  nucleosynthesis: 'plasma',
  stellar: 'stellar',
  galactic: 'planet',
  solar: 'planet',
  planet: 'planet',
  livingEarth: 'planet',
};

export interface IdentityPreviewDeps {
  emit: (event: VisualEvent) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
}

/** Actores de muestra de una era: los de una partida con unas cuantas unidades de cada generador. */
export function previewActors(era: EraId): Actor[] {
  const initial = createInitialState();
  const generators = { ...initial.generators };
  for (const id of GENERATORS_BY_ERA[era]) generators[id] = D(PREVIEW_UNITS);
  return sceneActorsFor({ ...initial, generators }, era);
}

/** Los timers de la vista previa en curso: este módulo es el dueño de su ciclo de vida. */
let timers: ReturnType<typeof setTimeout>[] = [];
/** Ids negativos y lejos de los de `phenomenon-preview` (-1, -2, ...): nunca chocan. */
let lastId = -1_000_000;
/** Identifica cada brote de muestra (el renderer los distingue por `endsAt`); negativo: no es real. */
let lastSurge = 0;

function phenomenonAt(era: EraId, slot: number): ScenePhenomenon {
  const id = --lastId;
  const spot = phenomenonSpot(id, slot, era);
  const seconds = PHENOMENON_PREVIEW_SECONDS;
  return { era, slot, x: spot.x, y: spot.y, id, seconds, preview: true };
}

function patch(change: Partial<PreviewScene>): void {
  const { scene } = useIdentityPreview.getState();
  if (scene !== null) useIdentityPreview.setState({ scene: { ...scene, ...change } });
}

/** Corta la vista previa en curso y devuelve la escena real. */
export function stopIdentityPreview(): void {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  if (useIdentityPreview.getState().scene !== null) useIdentityPreview.setState({ scene: null });
}

/**
 * La lente gravitatoria del primer halo oscuro: la galaxia de muestra, la luz curvada unos segundos
 * y de vuelta a la escena real. No toca la partida.
 */
export function startLensPreview(deps: IdentityPreviewDeps): void {
  stopIdentityPreview();
  const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
  deps.emit({ type: 'dissolve' });
  useIdentityPreview.setState({
    scene: {
      era: 'galactic',
      stage: STAGES.galactic,
      intensity: 0.5,
      planetFormed: false,
      life: 0,
      finaleReady: false,
      layers: [],
      phenomena: [],
      traces: 0,
      surge: null,
      prologue: false,
      features: previewFeatures('galactic'),
      mechanics: NO_MECHANICS,
    },
  });
  at(PREVIEW_LENS_AT_MS, () => deps.emit({ type: 'lens' }));
  at(PREVIEW_LENS_END_MS, () => {
    deps.emit({ type: 'dissolve' });
    stopIdentityPreview();
  });
}

/**
 * Muestra la escena de la era de la mejora con su capa naciendo y vuelve sola a la real. Si la mejora
 * reacciona a los fenómenos, aparece uno y se caza: se ve la oleada y el eco, la brasa que viaja o el
 * brote. No toca la partida y nada de lo que muestra se puede cazar.
 */
export function startIdentityPreview(upgrade: UpgradeId, deps: IdentityPreviewDeps): void {
  stopIdentityPreview();
  const { era, effect } = UPGRADES[upgrade];
  const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms));
  const finish = () => {
    deps.emit({ type: 'dissolve' });
    stopIdentityPreview();
  };
  // La capa queda escondida hasta `layerBorn`, como al comprarla.
  deps.emit({ type: 'dissolve' });
  deps.emit({ type: 'launch', hide: [`layer:${upgrade}`] });
  useIdentityPreview.setState({
    scene: {
      era,
      stage: STAGES[era],
      intensity: 0.5,
      // En la planetaria, sin La Tierra: su borde azul taparía lo que se muestra.
      planetFormed: era === 'livingEarth',
      life: 0,
      finaleReady: false,
      layers: [upgrade],
      phenomena: [],
      traces: effect.type === 'phenomenonTrace' ? PREVIEW_TRACES : 0,
      surge: null,
      prologue: false,
      features: previewFeatures(era),
      mechanics: NO_MECHANICS,
    },
  });
  at(PREVIEW_BORN_MS, () => {
    const center = deps.zoneToCanvas({ x: 0.5, y: 0.5 });
    deps.emit({ type: 'layerBorn', upgrade, x: center.x, y: center.y });
  });
  const reacts =
    effect.type === 'phenomenonEcho' ||
    effect.type === 'phenomenonTrace' ||
    effect.type === 'phenomenonSurge';
  if (effect.type === 'merge') {
    // Fusionar: un satélite cae sobre el núcleo, como al tocar la mecánica.
    at(PREVIEW_PHENOMENON_MS, () => patch({ mechanics: { ...NO_MECHANICS, merges: 1 } }));
    at(PREVIEW_REACTION_END_MS, finish);
    return;
  }
  if (effect.type === 'orbit') {
    // Mover la órbita: Júpiter va afuera y vuelve adentro.
    at(PREVIEW_PHENOMENON_MS, () => patch({ mechanics: { ...NO_MECHANICS, orbitOuter: true } }));
    at(PREVIEW_CAUGHT_MS + 2000, () => patch({ mechanics: NO_MECHANICS }));
    at(PREVIEW_REACTION_END_MS, finish);
    return;
  }
  if (effect.type === 'selfCopy') {
    // La autocopia: crece hasta su techo (los remolinos se extienden) y vuelve a empezar.
    at(PREVIEW_PHENOMENON_MS, () => patch({ mechanics: { ...NO_MECHANICS, copy: 1 } }));
    at(PREVIEW_CAUGHT_MS + 3000, () => patch({ mechanics: NO_MECHANICS }));
    at(PREVIEW_REACTION_END_MS, finish);
    return;
  }
  if (effect.type === 'pressure') {
    // La presión: se llena, las grietas brillan cada vez más, y se libera en un estallido.
    at(PREVIEW_PHENOMENON_MS, () => patch({ mechanics: { ...NO_MECHANICS, pressure: 1 } }));
    at(PREVIEW_CAUGHT_MS + 1000, () => patch({ mechanics: NO_MECHANICS }));
    at(PREVIEW_REACTION_END_MS, finish);
    return;
  }
  if (!reacts) {
    at(PREVIEW_STILL_END_MS, finish);
    return;
  }
  const first = phenomenonAt(era, 0);
  const echo = effect.type === 'phenomenonEcho' ? phenomenonAt(era, 3) : null;
  const burst = (p: ScenePhenomenon, next: ScenePhenomenon | null) => {
    const point = deps.zoneToCanvas({ x: p.x, y: p.y });
    deps.emit({
      type: 'phenomenonCaught',
      era,
      x: point.x,
      y: point.y,
      slot: p.slot,
      ...(next !== null && { echo: deps.zoneToCanvas({ x: next.x, y: next.y }) }),
    });
  };
  at(PREVIEW_PHENOMENON_MS, () => patch({ phenomena: [first] }));
  at(PREVIEW_CAUGHT_MS, () => {
    burst(first, echo);
    const total = PREVIEW_SURGE_SECONDS;
    const surge: SceneSurge | null =
      effect.type === 'phenomenonSurge' ? { endsAt: --lastSurge, left: total, total } : null;
    const traces = effect.type === 'phenomenonTrace' ? PREVIEW_TRACES + 1 : 0;
    patch({ phenomena: [], traces, surge });
  });
  if (echo !== null) {
    const born = PREVIEW_CAUGHT_MS + PHENOMENON_ECHO.delaySeconds * 1000;
    at(born, () => patch({ phenomena: [echo] }));
    at(born + PREVIEW_ECHO_MS, () => {
      burst(echo, null);
      patch({ phenomena: [] });
    });
  }
  at(PREVIEW_REACTION_END_MS, finish);
}
