import { ARCHETYPES, ARCHETYPE_IDS, D, type Decimal } from '@/engine';
import { archetypeText } from './archetype-text';

/** Formato de prueba: el número con su valor exacto, para comparar contra el contenido. */
const plain = (value: Decimal) => String(value.toNumber());

describe('archetypeText', () => {
  it.each(ARCHETYPE_IDS)('derives the %s value from its effect in the content', (id) => {
    const effect = ARCHETYPES[id].effect;
    const factor = D(effect.factor).toNumber();
    const expected =
      effect.type === 'projectCost'
        ? 100 - factor * 100
        : effect.type === 'offlineEfficiency'
          ? factor * 100 - 100
          : factor;
    expect(Number(archetypeText(id, plain).value)).toBeCloseTo(expected, 6);
  });

  it('uses the given formatter', () => {
    const { value } = archetypeText(ARCHETYPE_IDS[0], () => 'X');
    expect(value).toBe('X');
  });
});
