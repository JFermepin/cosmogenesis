import { ERA_GATE_UPGRADES } from '@/engine';
import { LAYERED_UPGRADE_IDS } from './scene-layers';

describe('era gate upgrades and their layers', () => {
  it('every upgrade with a visual effect that gates an era has its own layer, and only those', () => {
    expect([...LAYERED_UPGRADE_IDS]).toEqual([...ERA_GATE_UPGRADES]);
  });
});
