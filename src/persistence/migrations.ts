/** Versión del formato de guardado que escribe esta app. */
export const CURRENT_SAVE_VERSION = 2;

export type SaveMigration = (envelope: Record<string, unknown>) => Record<string, unknown>;

/**
 * `MIGRATIONS[n]` convierte un sobre de la versión n en uno de la n + 1 (sobre JSON
 * parseado, antes de `decodeSave`). Al cambiar el formato: subir CURRENT_SAVE_VERSION,
 * agregar la migración y un fixture nuevo; los fixtures viejos no se tocan.
 */
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * v1 → v2 (Fase 6): el Big Bang no existía, así que toda partida v1 ya lo pasó. Los demás
 * campos nuevos de la v2 los completa `decodeSave` con su default.
 */
export const MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: (envelope) => ({
    ...envelope,
    state: isRecord(envelope.state) ? { ...envelope.state, bigBangDone: true } : envelope.state,
  }),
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
