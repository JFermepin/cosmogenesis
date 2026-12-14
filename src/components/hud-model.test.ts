import type { EraId, ResourceId } from '@/engine';
import { currentEra, heroResource, stripResources } from './hud-model';

const QUANTUM: EraId[] = ['quantum'];
const NUCLEO: EraId[] = ['quantum', 'nucleosynthesis'];
const STELLAR: EraId[] = ['quantum', 'nucleosynthesis', 'stellar'];

describe('currentEra', () => {
  it('is the most advanced unlocked era', () => {
    expect(currentEra(QUANTUM)).toBe('quantum');
    expect(currentEra(STELLAR)).toBe('stellar');
    // El orden de ERA_IDS manda, no el de la lista.
    expect(currentEra(['stellar', 'quantum'])).toBe('stellar');
  });

  it('falls back to the quantum era', () => {
    expect(currentEra([])).toBe('quantum');
  });
});

describe('heroResource', () => {
  it('is the tap resource of the current era once it is visible', () => {
    expect(heroResource(QUANTUM, ['energy', 'quark'])).toBe('energy');
    expect(heroResource(NUCLEO, ['energy', 'hadron', 'hydrogen'])).toBe('hydrogen');
    expect(heroResource(STELLAR, ['hydrogen', 'gas', 'star'])).toBe('gas');
  });

  it('keeps the previous era hero until the new element appears', () => {
    expect(heroResource(NUCLEO, ['energy', 'quark', 'hadron'])).toBe('energy');
    expect(heroResource(STELLAR, ['hydrogen', 'helium', 'atom'])).toBe('hydrogen');
  });

  it('is null with no visible resources', () => {
    expect(heroResource(QUANTUM, [])).toBeNull();
  });
});

describe('stripResources', () => {
  const quantum: ResourceId[] = ['energy', 'quark', 'hadron'];

  it('lists the visible resources of the selected era except the hero, in order', () => {
    expect(stripResources(['gas', 'star', 'carbon'], 'gas')).toEqual(['star', 'carbon']);
  });

  it('shows the whole previous era once its element is no longer the hero', () => {
    expect(stripResources(quantum, 'gas')).toEqual(quantum);
  });

  it('is empty when the hero is the only resource', () => {
    expect(stripResources(['energy'], 'energy')).toEqual([]);
    expect(stripResources([], null)).toEqual([]);
  });
});
