import { UPGRADE_IDS } from '@/engine';
import { EMPTY_QUEUE, MAX_QUEUED, eventsAfter, pushEvent, type VisualEvent } from './visual-events';

const shake = (amount: number): VisualEvent => ({ type: 'shake', amount });

describe('visual event queue', () => {
  it('numbers events in order', () => {
    const queue = pushEvent(pushEvent(EMPTY_QUEUE, shake(1)), shake(2));
    expect(queue.items.map((item) => item.id)).toEqual([1, 2]);
    expect(queue.nextId).toBe(3);
  });

  it('keeps only the newest MAX_QUEUED events', () => {
    let queue = EMPTY_QUEUE;
    for (let i = 0; i < MAX_QUEUED + 5; i++) queue = pushEvent(queue, shake(i));
    expect(queue.items).toHaveLength(MAX_QUEUED);
    expect(queue.items[0].event).toEqual(shake(5));
  });

  it('returns the events after an id', () => {
    const queue = pushEvent(pushEvent(pushEvent(EMPTY_QUEUE, shake(1)), shake(2)), shake(3));
    expect(eventsAfter(queue, 1).map((item) => item.id)).toEqual([2, 3]);
    expect(eventsAfter(queue, 3)).toEqual([]);
  });

  it('does not mutate the queue it receives', () => {
    const queue = pushEvent(EMPTY_QUEUE, shake(1));
    pushEvent(queue, shake(2));
    expect(queue.items).toHaveLength(1);
  });
});

describe('sequence events', () => {
  const events: VisualEvent[] = [
    { type: 'sequence', kind: 'cooling', durationMs: 4400 },
    { type: 'sequenceEnd' },
    { type: 'prologueTap', x: 10, y: 20, progress: 0.5 },
    { type: 'layerBorn', upgrade: UPGRADE_IDS[0], x: 1, y: 2 },
    { type: 'phenomenonCaught', era: 'quantum', x: 3, y: 4, slot: 2 },
  ];

  it('travel through the queue in order', () => {
    let queue = EMPTY_QUEUE;
    for (const event of events) queue = pushEvent(queue, event);
    expect(eventsAfter(queue, 0).map((item) => item.event)).toEqual(events);
    expect(eventsAfter(queue, 2).map((item) => item.event.type)).toEqual([
      'prologueTap',
      'layerBorn',
      'phenomenonCaught',
    ]);
  });
});
