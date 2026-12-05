import { createInitialState } from '@/engine';
import { CURRENT_SAVE_VERSION, migrate } from './migrations';
import { decodeSave, encodeSave, isRecord, type LoadedSave, type SaveData } from './serialize';
import type { KeyValueStorage } from './storage';

export type SlotId = 'a' | 'b';
const SLOTS: readonly SlotId[] = ['a', 'b'];
export const SLOT_KEYS: Readonly<Record<SlotId, string>> = { a: 'save_a', b: 'save_b' };
/** JSON `{"a"?: crudo, "b"?: crudo}` con los slots rechazados (nunca se sobrescribe). */
export const CORRUPT_KEY = 'save_corrupt';
/** Crudo del guardado de versión futura más nuevo (para no perderlo al volver a una app vieja). */
export const FUTURE_KEY = 'save_future';

export interface LoadResult extends LoadedSave {
  source: SlotId | 'new';
  /** Había guardado pero ningún slot cargó (y no es solo por versión futura): se arrancó de cero. */
  corrupted: boolean;
  /** Hay algún slot de una versión más nueva que la de esta app (se preserva en FUTURE_KEY). */
  futureSave: boolean;
  /** Slots con contenido que no cargó, sin contar los de versión futura (para reportarlos). */
  corruptSlots: SlotId[];
}

type SlotRead =
  | { kind: 'empty' }
  | { kind: 'corrupt'; raw: string | undefined; rawSeq: number }
  | { kind: 'future'; raw: string; rawSeq: number }
  | { kind: 'ok'; save: LoadedSave; rawSeq: number };

/** `sequence` crudo (entero seguro) de un JSON ya parseado; -Infinity si no hay. */
function rawSequence(parsed: unknown): number {
  const seq = isRecord(parsed) ? parsed.sequence : undefined;
  return typeof seq === 'number' && Number.isSafeInteger(seq) ? seq : -Infinity;
}

function rawSequenceOfString(raw: string | undefined): number {
  if (raw === undefined) return -Infinity;
  try {
    return rawSequence(JSON.parse(raw));
  } catch {
    return -Infinity;
  }
}

/** Nunca tira: cualquier error (storage, parseo, decodeSave) cuenta como slot corrupto. */
function readSlot(storage: KeyValueStorage, slot: SlotId): SlotRead {
  let raw: string | undefined;
  try {
    raw = storage.getString(SLOT_KEYS[slot]);
    if (raw === undefined) return { kind: 'empty' };
    const parsed: unknown = JSON.parse(raw);
    const rawSeq = rawSequence(parsed);
    const version = isRecord(parsed) ? parsed.saveVersion : undefined;
    if (
      typeof version === 'number' &&
      Number.isInteger(version) &&
      version > CURRENT_SAVE_VERSION
    ) {
      return { kind: 'future', raw, rawSeq };
    }
    const save = decodeSave(migrate(parsed));
    return save ? { kind: 'ok', save, rawSeq } : { kind: 'corrupt', raw, rawSeq };
  } catch {
    return { kind: 'corrupt', raw, rawSeq: rawSequenceOfString(raw) };
  }
}

/**
 * Escribe en el slot más viejo (o vacío, o rechazado). Nunca pisa un slot de versión futura.
 * Devuelve el slot escrito, o null si no se escribió (ambos futuros, o el estado no pasa
 * `decodeSave`: así un bug no pisa un guardado bueno con datos corruptos). La `sequence`
 * nueva sale del máximo crudo + 1, así que es monótona aunque un slot esté rechazado.
 */
export function saveGame(storage: KeyValueStorage, data: SaveData, now: number): SlotId | null {
  const reads = { a: readSlot(storage, 'a'), b: readSlot(storage, 'b') };
  const effective = (r: SlotRead) =>
    r.kind === 'ok' ? r.save.sequence : r.kind === 'future' ? Infinity : -Infinity;
  const effA = effective(reads.a);
  const effB = effective(reads.b);
  if (effA === Infinity && effB === Infinity) return null;
  const target: SlotId = effA <= effB ? 'a' : 'b';
  const rawSeq = (r: SlotRead) => (r.kind === 'empty' ? -Infinity : r.rawSeq);
  const sequence = Math.max(rawSeq(reads.a), rawSeq(reads.b), 0) + 1;
  const json = JSON.stringify(encodeSave(data, { sequence, savedAt: now }));
  if (decodeSave(JSON.parse(json)) === null) return null;
  storage.set(SLOT_KEYS[target], json);
  return target;
}

function newGame(corrupted: boolean, futureSave: boolean, corruptSlots: SlotId[]): LoadResult {
  return {
    state: createInitialState(),
    pendingEvents: [],
    sequence: 0,
    savedAt: 0,
    source: 'new',
    corrupted,
    futureSave,
    corruptSlots,
  };
}

/** Escribe `value` si la clave está vacía; nunca tira. */
function setIfEmpty(storage: KeyValueStorage, key: string, value: string): void {
  try {
    if (storage.getString(key) === undefined) storage.set(key, value);
  } catch {
    // preservar es best-effort: cargar la partida es más importante
  }
}

/**
 * Copia el crudo del slot futuro de mayor sequence a FUTURE_KEY. Regla: se escribe si la
 * clave está vacía o si el candidato tiene mayor sequence que la copia guardada; así la
 * copia siempre es el guardado futuro más nuevo visto y nunca se pierde uno por otro viejo.
 */
function preserveFuture(storage: KeyValueStorage, futures: { raw: string; rawSeq: number }[]) {
  if (futures.length === 0) return;
  const top = futures.reduce((m, f) => (f.rawSeq > m.rawSeq ? f : m));
  try {
    const stored = storage.getString(FUTURE_KEY);
    if (stored === undefined || (stored !== top.raw && top.rawSeq > rawSequenceOfString(stored))) {
      storage.set(FUTURE_KEY, top.raw);
    }
  } catch {
    // best-effort
  }
}

/**
 * Carga el slot válido más nuevo; si no hay ninguno, partida nueva. Nunca tira.
 * Preserva (solo si la clave está vacía) en CORRUPT_KEY un JSON `{"a": crudo, "b": crudo}`
 * con los slots rechazados que se perderían: todos si no cargó ninguno, o los más nuevos
 * que el que cargó.
 */
export function loadGame(storage: KeyValueStorage): LoadResult {
  const reads = SLOTS.map((slot) => ({ slot, read: readSlot(storage, slot) }));
  const corruptSlots = reads.filter((r) => r.read.kind === 'corrupt').map((r) => r.slot);
  const futures = reads.flatMap((r) => (r.read.kind === 'future' ? [r.read] : []));
  const futureSave = futures.length > 0;
  preserveFuture(storage, futures);
  let best: { slot: SlotId; save: LoadedSave } | null = null;
  for (const { slot, read } of reads) {
    if (read.kind === 'ok' && (best === null || read.save.sequence > best.save.sequence)) {
      best = { slot, save: read.save };
    }
  }
  const floor = best ? best.save.sequence : -Infinity;
  const lost: Partial<Record<SlotId, string>> = {};
  for (const { slot, read } of reads) {
    if (read.kind === 'corrupt' && read.raw !== undefined && (!best || read.rawSeq > floor)) {
      lost[slot] = read.raw;
    }
  }
  if (Object.keys(lost).length > 0) setIfEmpty(storage, CORRUPT_KEY, JSON.stringify(lost));
  if (best) return { ...best.save, source: best.slot, corrupted: false, futureSave, corruptSlots };
  return newGame(corruptSlots.length > 0, futureSave, corruptSlots);
}
