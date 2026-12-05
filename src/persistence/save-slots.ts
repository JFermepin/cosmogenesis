import { createInitialState } from '@/engine';
import { migrate } from './migrations';
import { decodeSave, encodeSave, isRecord, type LoadedSave, type SaveData } from './serialize';
import type { KeyValueStorage } from './storage';

export type SlotId = 'a' | 'b';
const SLOTS: readonly SlotId[] = ['a', 'b'];
export const SLOT_KEYS: Readonly<Record<SlotId, string>> = { a: 'save_a', b: 'save_b' };
/** Copia cruda del primer guardado irrecuperable (nunca se sobrescribe). */
export const CORRUPT_KEY = 'save_corrupt';

export interface LoadResult extends LoadedSave {
  source: SlotId | 'new';
  /** Había guardado pero ningún slot cargó: se arrancó de cero. */
  corrupted: boolean;
  /** Slots con contenido que no cargó (para reportarlos). */
  corruptSlots: SlotId[];
}

/** `sequence` de un slot sin validarlo entero; -Infinity si está vacío o ilegible. */
function slotSequence(storage: KeyValueStorage, slot: SlotId): number {
  const raw = storage.getString(SLOT_KEYS[slot]);
  if (raw === undefined) return -Infinity;
  try {
    const parsed: unknown = JSON.parse(raw);
    const seq = isRecord(parsed) ? parsed.sequence : undefined;
    return typeof seq === 'number' && Number.isInteger(seq) ? seq : -Infinity;
  } catch {
    return -Infinity;
  }
}

/** Escribe en el slot más viejo (o vacío, o ilegible). Devuelve el slot escrito. */
export function saveGame(storage: KeyValueStorage, data: SaveData, now: number): SlotId {
  const seqA = slotSequence(storage, 'a');
  const seqB = slotSequence(storage, 'b');
  const target: SlotId = seqA <= seqB ? 'a' : 'b';
  const sequence = Math.max(seqA, seqB, 0) + 1;
  storage.set(SLOT_KEYS[target], JSON.stringify(encodeSave(data, { sequence, savedAt: now })));
  return target;
}

type SlotRead =
  { kind: 'empty' } | { kind: 'corrupt'; raw: string } | { kind: 'ok'; save: LoadedSave };

function readSlot(storage: KeyValueStorage, slot: SlotId): SlotRead {
  const raw = storage.getString(SLOT_KEYS[slot]);
  if (raw === undefined) return { kind: 'empty' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'corrupt', raw };
  }
  const save = decodeSave(migrate(parsed));
  return save ? { kind: 'ok', save } : { kind: 'corrupt', raw };
}

function newGame(corrupted: boolean, corruptSlots: SlotId[]): LoadResult {
  return {
    state: createInitialState(),
    pendingEvents: [],
    sequence: 0,
    savedAt: 0,
    source: 'new',
    corrupted,
    corruptSlots,
  };
}

/** Carga el slot válido más nuevo; si no hay ninguno, partida nueva (nunca tira). */
export function loadGame(storage: KeyValueStorage): LoadResult {
  const reads = SLOTS.map((slot) => ({ slot, read: readSlot(storage, slot) }));
  const corruptSlots = reads.filter((r) => r.read.kind === 'corrupt').map((r) => r.slot);
  let best: { slot: SlotId; save: LoadedSave } | null = null;
  for (const { slot, read } of reads) {
    if (read.kind === 'ok' && (best === null || read.save.sequence > best.save.sequence)) {
      best = { slot, save: read.save };
    }
  }
  if (best) return { ...best.save, source: best.slot, corrupted: false, corruptSlots };
  if (corruptSlots.length === 0) return newGame(false, []);
  const first = reads.find((r) => r.read.kind === 'corrupt')!.read as { raw: string };
  if (storage.getString(CORRUPT_KEY) === undefined) storage.set(CORRUPT_KEY, first.raw);
  return newGame(true, corruptSlots);
}
