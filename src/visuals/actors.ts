import { GENERATORS_BY_ERA, type EraId, type GameState, type GeneratorId } from '@/engine';
import { isDeepEra } from './deep-features';
import { THRESHOLDS, type Threshold } from './celebrations';

export const MAX_ACTORS = 70;
/** La era del planeta no tiene generadores: su disco de polvo es fijo. */
export const PLANET_DUST = 24;

export type OwnedGenerators = Readonly<GameState['generators']>;

export type UnitActorKind = 'spark' | 'atom' | 'star' | 'dust';

/** Actor especial ganado al llegar a un umbral de un generador. */
export interface SpecialRef {
  generator: GeneratorId;
  threshold: Threshold;
}

interface ActorBase {
  /** Estable entre llamadas: sirve de key y para detectar actores nuevos. */
  id: string;
  /** Posición base, 0..1 dentro de la zona del cosmos. */
  x: number;
  y: number;
  /** Desfase de la animación, 0..1. */
  phase: number;
  /** Velocidad y sentido de giro, -1..1. */
  speed: number;
}

export type Actor =
  | (ActorBase & { kind: UnitActorKind; generator: GeneratorId | null })
  | (ActorBase & SpecialRef & { kind: 'special' });

const KIND_BY_ERA: Readonly<Record<EraId, UnitActorKind>> = {
  quantum: 'spark',
  nucleosynthesis: 'atom',
  stellar: 'star',
  galactic: 'star',
  solar: 'dust',
  planet: 'dust',
  livingEarth: 'dust',
};

/** Número pseudoaleatorio 0..1 fijo para un texto (FNV-1a con mezcla final). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

export const unitActorId = (generator: GeneratorId, index: number) => `${generator}:${index}`;
export const specialActorId = (generator: GeneratorId, threshold: Threshold) =>
  `${generator}:t${threshold}`;

/** Todo sale del id: comprar más no mueve a los que ya están. */
export function placeActor(id: string): ActorBase {
  return {
    id,
    x: 0.06 + hash(`${id}/x`) * 0.88,
    y: 0.08 + hash(`${id}/y`) * 0.84,
    phase: hash(`${id}/phase`),
    speed: hash(`${id}/speed`) * 2 - 1,
  };
}

export function specialsFor(era: EraId, owned: OwnedGenerators): SpecialRef[] {
  return GENERATORS_BY_ERA[era].flatMap((generator) =>
    THRESHOLDS.filter((threshold) => owned[generator].gte(threshold)).map((threshold) => ({
      generator,
      threshold,
    })),
  );
}

/**
 * Reparte hasta `size` actores de unidad por turnos de índice (la unidad 0 de cada generador,
 * después la 1…): así un generador con pocas unidades nunca se queda sin las suyas.
 */
function pickUnits(
  generators: readonly GeneratorId[],
  owned: OwnedGenerators,
  size: number,
): { generator: GeneratorId; index: number }[] {
  const picked: { generator: GeneratorId; index: number }[] = [];
  for (let index = 0; index < size; index++) {
    for (const generator of generators) {
      if (picked.length < size && owned[generator].gt(index)) picked.push({ generator, index });
    }
  }
  return picked;
}

/**
 * Actores de la escena: uno por unidad comprada de la era, más los especiales (al final, para
 * dibujarse encima), hasta MAX_ACTORS. Los especiales entran siempre. Posición e id salen de
 * (generador, índice), así que nada se mueve; solo con el tope lleno una compra puede cambiar
 * qué unidades se ven.
 */
export function actorsFor(
  era: EraId,
  owned: OwnedGenerators,
  specials: readonly SpecialRef[],
): Actor[] {
  // En las eras nuevas cada generador hace crecer un rasgo de la escena: no hay actores sueltos.
  if (isDeepEra(era)) return [];
  const generators = GENERATORS_BY_ERA[era];
  const kind = KIND_BY_ERA[era];

  if (generators.length === 0) {
    return Array.from({ length: PLANET_DUST }, (_, i) => ({
      ...placeActor(`${era}:${i}`),
      kind,
      generator: null,
    }));
  }

  const special: Actor[] = specials
    .filter(({ generator }) => generators.includes(generator))
    .map(({ generator, threshold }) => ({
      ...placeActor(specialActorId(generator, threshold)),
      kind: 'special',
      generator,
      threshold,
    }));
  const units: Actor[] = pickUnits(generators, owned, MAX_ACTORS - special.length).map(
    ({ generator, index }) => ({ ...placeActor(unitActorId(generator, index)), kind, generator }),
  );
  return [...units, ...special];
}
