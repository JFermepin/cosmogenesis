import type { EraId, UpgradeId } from '@/engine';
import type { Threshold } from './celebrations';

/** Punto en dp desde la esquina del canvas del cosmos (y de la capa de efectos). */
export interface Point {
  x: number;
  y: number;
}

export type SequenceKind =
  /** Prólogo → Big Bang. */
  | 'detonation'
  /** Cuántica → nucleosíntesis. */
  | 'cooling'
  /** Nucleosíntesis → estelar. */
  | 'darkAges'
  /** Solar → planetaria: los grumos chocan y la brasa crece hasta ser el globo de lava. */
  | 'disk'
  /** Solar → planetaria con la Zona habitable: la cámara sigue a la futura Tierra, se zambulle en ella y es el globo de lava. */
  | 'approach'
  /** Estelar → galáctica: las estrellas se juntan en un punto de luz, que es el núcleo de la galaxia. */
  | 'galaxy'
  /** Galáctica → solar: se entra al disco, el Sol se enciende y la cámara sube. */
  | 'dawn'
  /** Planetaria → Tierra viva: la lava se apaga, salen las nubes, suben los mares y la cámara se acerca. */
  | 'ocean'
  /** El final, al comprar la primera célula: de tu Tierra a la galaxia y de vuelta. */
  | 'finale'
  /** Big Crunch: el universo cae en espiral a un punto y queda el silencio. */
  | 'crunch';

/**
 * Lo que el canvas tiene que animar. Las coordenadas van en dp del canvas. Las cantidades de
 * partículas, ondas y sacudidas salen del prototipo; el renderer las ignora con reducir movimiento.
 */
export type VisualEvent =
  /** Toque: estallido, onda, latido del núcleo y sacudida leve. `heat` 0..1. */
  | { type: 'tap'; x: number; y: number; heat: number }
  /** Sale un proyectil: los actores `hide` no se dibujan hasta su `land` (o 1,5 s). */
  | { type: 'launch'; hide: string[] }
  /** Llega el proyectil: aparecen los actores, estallido, onda y pausa de impacto. */
  | { type: 'land'; x: number; y: number; reveal: string[]; threshold: Threshold | null }
  | { type: 'shake'; amount: number }
  /** "¡Al rojo vivo!": explosión desde el núcleo. */
  | { type: 'redHot' }
  /** `count` explosiones en puntos al azar de la zona (hitos, era nueva). */
  | { type: 'bursts'; count: number; shake: number }
  /** El próximo cambio de era se disuelve en vez de cortar. Si había una escena congelada, termina. */
  | { type: 'dissolve' }
  /** La niebla de la nucleosíntesis se despeja de a poco (recombinación). */
  | { type: 'fog' }
  /** El planeta crece desde cero. */
  | { type: 'planet' }
  /** El primer halo oscuro del universo: la lente gravitatoria curva la luz unos segundos. */
  | { type: 'lens' }
  /** Supernova en una estrella; `holdMs` > 0 congela la escena hasta la próxima disolución. */
  | { type: 'supernova'; holdMs: number }
  /** Big Crunch: el universo viejo se congela (lo anima la secuencia `crunch`) y al terminar vuelve el prólogo. */
  | { type: 'crunch' }
  /** Empieza una secuencia a pantalla completa. `durationMs` ya incluye reducir movimiento. */
  | { type: 'sequence'; kind: SequenceKind; durationMs: number }
  /** El director terminó (o el jugador salteó): el renderer salta al final de la secuencia. */
  /** `skipped`: lo cortó un salteo o un reemplazo y no el fin natural (el renderer decide cómo salir). */
  | { type: 'sequenceEnd'; skipped?: boolean }
  /** Un toque del prólogo; `progress` 0..1 = toques / meta. */
  | { type: 'prologueTap'; x: number; y: number; progress: number }
  /** El jugador tocó durante el revelado de la intro: el vacío termina de aparecer rápido (sin cortarse). */
  | { type: 'introSkip' }
  /** La capa de una mejora recién comprada nace en (x, y) dp del canvas. */
  | { type: 'layerBorn'; upgrade: UpgradeId; x: number; y: number }
  /** Se cazó un fenómeno del cuadrante `slot` en (x, y) dp del canvas: estalla integrado al fondo. */
  | {
      type: 'phenomenonCaught';
      era: EraId;
      x: number;
      y: number;
      slot: number;
      /** Dónde va a brotar su eco (Espuma en cascada); sin el campo, no hay. */
      echo?: Point;
    };

export interface QueuedEvent {
  id: number;
  event: VisualEvent;
}

export interface EventQueue {
  nextId: number;
  items: QueuedEvent[];
}

/** Más que esto sin consumir solo pasa con el canvas en pausa: los viejos ya no importan. */
export const MAX_QUEUED = 32;

/**
 * Los ids crecen dentro de una misma cola. No se reemplaza la cola por `EMPTY_QUEUE` mientras haya
 * un consumidor con `lastId`: si se reemplaza, el consumidor tiene que reiniciar su `lastId` a 0.
 */
export const EMPTY_QUEUE: EventQueue = { nextId: 1, items: [] };

export function pushEvent(queue: EventQueue, event: VisualEvent): EventQueue {
  'worklet';
  const start = Math.max(0, queue.items.length - MAX_QUEUED + 1);
  const items = queue.items.slice(start);
  items.push({ id: queue.nextId, event });
  return { nextId: queue.nextId + 1, items };
}

/** Resultado compartido cuando no hay nada nuevo: no se aloca por frame. No mutar. */
const NO_EVENTS: QueuedEvent[] = [];

export function eventsAfter(queue: EventQueue, lastId: number): QueuedEvent[] {
  'worklet';
  const { items } = queue;
  if (items.length === 0 || items[items.length - 1].id <= lastId) return NO_EVENTS;
  return queue.items.filter((item) => item.id > lastId);
}
