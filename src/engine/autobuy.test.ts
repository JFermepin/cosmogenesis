import { canBuyGenerator } from './actions';
import { autobuyEras, autobuyStep, hasAutobuy, setAutobuy } from './autobuy';
import { GENERATORS_BY_ERA } from './content';
import { bigCrunch } from './prestige';
import { makeState } from './testing';

const vacuum = () =>
  makeState({
    upgrades: ['selfSustainingVacuum'],
    resources: { energy: 1e6 },
    generators: { fluctuation: 10 },
  });

describe('autobuyStep', () => {
  it('does nothing without the autobuy upgrade of the era', () => {
    const s = makeState({ resources: { energy: 1e6 }, generators: { fluctuation: 10 } });
    expect(autobuyStep(s)).toBe(s);
  });

  it('buys every generator of the era it can afford', () => {
    const s = vacuum();
    const next = autobuyStep(s);
    expect(next.generators.fluctuation.gt(10)).toBe(true);
    for (const id of GENERATORS_BY_ERA.quantum) expect(canBuyGenerator(next, id)).toBe(false);
    // Ya no queda nada por comprar: otra pasada no cambia nada.
    expect(autobuyStep(next)).toBe(next);
  });

  it('only buys generators of the eras that have it', () => {
    const s = makeState({
      era: 'nucleosynthesis',
      upgrades: ['selfSustainingVacuum'],
      resources: { energy: 1e6, hydrogen: 1e6, helium: 1e6 },
      generators: { fluctuation: 10 },
    });
    const next = autobuyStep(s);
    for (const id of GENERATORS_BY_ERA.nucleosynthesis) {
      expect(next.generators[id].eq(s.generators[id])).toBe(true);
    }
  });
});

describe('setAutobuy', () => {
  it('turns an era off and on; off stops the purchases', () => {
    const off = setAutobuy(vacuum(), 'quantum', false);
    expect(off.prestige.autobuyOff).toEqual(['quantum']);
    expect(hasAutobuy(off, 'quantum')).toBe(true);
    expect(autobuyEras(off)).toEqual([]);
    expect(autobuyStep(off)).toBe(off);
    expect(setAutobuy(off, 'quantum', false)).toBe(off);
    expect(setAutobuy(off, 'quantum', true).prestige.autobuyOff).toEqual([]);
  });

  it('the preference survives a Big Crunch', () => {
    const s = setAutobuy(makeState({ starsProduced: 1e6 }), 'stellar', false);
    expect(bigCrunch(s).prestige.autobuyOff).toEqual(['stellar']);
  });
});
