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
    // La era con la mejora sí compró.
    expect(next.generators.fluctuation.gt(s.generators.fluctuation)).toBe(true);
    for (const id of GENERATORS_BY_ERA.nucleosynthesis) {
      expect(next.generators[id].eq(s.generators[id])).toBe(true);
    }
  });
});

describe('autobuyStep order and scope', () => {
  it('buys from the top of the chain down: quarkField before fluctuation when only one fits', () => {
    const s = makeState({ upgrades: ['selfSustainingVacuum'], resources: { energy: 400 } });
    expect(s.unlocked.generators).toContain('quarkField');
    const next = autobuyStep(s);
    expect(next.generators.quarkField.toNumber()).toBe(1);
    expect(next.generators.fluctuation.toNumber()).toBe(0);
  });

  it('buys in several eras at once when each has its autobuy', () => {
    const s = makeState({
      era: 'nucleosynthesis',
      upgrades: ['selfSustainingVacuum', 'fusionChain'],
      resources: { energy: 1e6, hadron: 1e6 },
    });
    const next = autobuyStep(s);
    expect(next.generators.fluctuation.gt(0)).toBe(true);
    expect(next.generators.protonCapture.gt(0)).toBe(true);
  });

  it('ignores locked generators', () => {
    const s = makeState({
      upgrades: ['selfSustainingVacuum', 'fusionChain'],
      resources: { energy: 100, hadron: 1e6 },
    });
    expect(s.unlocked.generators).not.toContain('quarkField');
    expect(s.unlocked.generators).not.toContain('protonCapture');
    const next = autobuyStep(s);
    expect(next.generators.fluctuation.gt(0)).toBe(true);
    expect(next.generators.quarkField.eq(0)).toBe(true);
    expect(next.generators.protonCapture.eq(0)).toBe(true);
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
    const s = setAutobuy(
      makeState({ starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }),
      'stellar',
      false,
    );
    expect(bigCrunch(s).prestige.autobuyOff).toEqual(['stellar']);
  });

  it('the upgrade is lost in a Big Crunch but the preference stays', () => {
    const s = setAutobuy(
      makeState({
        upgrades: ['selfSustainingVacuum'],
        starsProduced: 1e6,
        generators: { dwarfGalaxy: 1 },
      }),
      'quantum',
      false,
    );
    expect(hasAutobuy(s, 'quantum')).toBe(true);
    const next = bigCrunch(s);
    expect(hasAutobuy(next, 'quantum')).toBe(false);
    expect(next.prestige.autobuyOff).toEqual(['quantum']);
  });

  it('stores autobuyOff in era order, whatever order it was turned off in', () => {
    const base = makeState();
    const a = setAutobuy(setAutobuy(base, 'stellar', false), 'quantum', false);
    const b = setAutobuy(setAutobuy(base, 'quantum', false), 'stellar', false);
    expect(a.prestige.autobuyOff).toEqual(['quantum', 'stellar']);
    expect(b.prestige.autobuyOff).toEqual(a.prestige.autobuyOff);
  });
});
