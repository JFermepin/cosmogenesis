/** Versión del formato de guardado que escribe esta app. */
export const CURRENT_SAVE_VERSION = 5;

export type SaveMigration = (envelope: Record<string, unknown>) => Record<string, unknown>;

/**
 * `MIGRATIONS[n]` convierte un sobre de la versión n en uno de la n + 1 (sobre JSON
 * parseado, antes de `decodeSave`). Al cambiar el formato: subir CURRENT_SAVE_VERSION,
 * agregar la migración y un fixture nuevo; los fixtures viejos no se tocan.
 */
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** `list` con `id` al final, si no estaba (un valor que no es array cuenta como vacío). */
const withId = (list: unknown, id: string): unknown[] => {
  const ids = Array.isArray(list) ? list : [];
  return ids.includes(id) ? ids : [...ids, id];
};

/** `list` sin `id` (un valor que no es array cuenta como vacío). */
const withoutId = (list: unknown, id: string): unknown[] =>
  Array.isArray(list) ? list.filter((item) => item !== id) : [];

/** El orden de la Era estelar, escrito acá: una migración no cambia aunque cambie el contenido. */
const STELLAR_ORDER = 3;

/**
 * v1 → v2 (Fase 6): el Big Bang no existía, así que toda partida v1 ya lo pasó.
 * v2 → v3 (Fase 6b, frente 1): la ráfaga al rojo vivo pasa a pedir la mejora `redHot`; una partida
 * que ya pasó el Big Bang la recibe comprada, para no perder la ráfaga que ya tenía.
 * v3 → v4 (Fase 6b, frente 5): la vieja era `planet`, que se abría con elementos pesados, es ahora la
 * Galáctica, y el planeta rocoso pasa a una era más lejana: sale de los proyectos (el logro queda).
 * Quien ya hizo un Big Crunch recibe la memoria cósmica hasta la Estelar.
 * v4 → v5 (Fase 6b, "Mi universo"): aparece el historial de universos; los ya cerrados no quedaron
 * registrados.
 * Los demás campos nuevos de cada versión los completa `decodeSave` con su default.
 */
export const MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: (envelope) => ({
    ...envelope,
    state: isRecord(envelope.state) ? { ...envelope.state, bigBangDone: true } : envelope.state,
  }),
  2: (envelope) => {
    const state = envelope.state;
    // Igual que decodeSave: un bigBangDone ausente cuenta como hecho; solo `false` es el prólogo.
    if (!isRecord(state) || state.bigBangDone === false) return envelope;
    const unlocked = isRecord(state.unlocked) ? state.unlocked : {};
    return {
      ...envelope,
      state: {
        ...state,
        upgrades: withId(state.upgrades, 'redHot'),
        unlocked: { ...unlocked, upgrades: withId(unlocked.upgrades, 'redHot') },
      },
    };
  },
  3: (envelope) => {
    const state = envelope.state;
    if (!isRecord(state)) return envelope;
    const unlocked = isRecord(state.unlocked) ? state.unlocked : {};
    const eras = Array.isArray(unlocked.eras) ? unlocked.eras : [];
    const prestige = state.prestige;
    const crunched =
      isRecord(prestige) && typeof prestige.crunches === 'number' && prestige.crunches > 0;
    return {
      ...envelope,
      state: {
        ...state,
        projects: withoutId(state.projects, 'rockyPlanet'),
        unlocked: {
          ...unlocked,
          eras: eras.map((id) => (id === 'planet' ? 'galactic' : id)),
          projects: withoutId(unlocked.projects, 'rockyPlanet'),
        },
        ...(isRecord(prestige)
          ? { prestige: { ...prestige, furthestEra: crunched ? STELLAR_ORDER : 0 } }
          : {}),
      },
    };
  },
  4: (envelope) => {
    const state = envelope.state;
    if (!isRecord(state) || !isRecord(state.prestige)) return envelope;
    return { ...envelope, state: { ...state, prestige: { ...state.prestige, history: [] } } };
  },
};

/** Lleva un sobre a la versión actual; null si la versión es inválida, futura o falla. */
export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, SaveMigration>> = MIGRATIONS,
  current: number = CURRENT_SAVE_VERSION,
): Record<string, unknown> | null {
  if (!isRecord(raw)) return null;
  const version = raw.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return null;
  if (version < 1 || version > current) return null;
  let envelope = raw;
  try {
    for (let v = version; v < current; v++) {
      const step = migrations[v];
      if (!step) return null;
      envelope = { ...step(envelope), saveVersion: v + 1 };
    }
  } catch {
    return null;
  }
  return envelope;
}
