import { ERA_IDS, GENERATOR_IDS, MILESTONE_IDS, PROJECT_IDS, UPGRADE_IDS } from './content';
import { buyGenerator, buyProject, buyUpgrade, tap } from './actions';
import { productionPerSecond } from './formulas';
import { createInitialState, type GameState } from './state';
import { tick } from './tick';

/** Segundos simulados por paso. */
const DT = 5;
/** Tope de pasos: 6000 × 5 s ≈ 8,3 h de juego. Con el contenido provisorio alcanza en ~2,2 h. */
const MAX_STEPS = 6000;
/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
const BUY_ORDER = [...GENERATOR_IDS].reverse();

/** Compra todo lo que alcance, repitiendo hasta que no se pueda comprar nada más. */
function buyEverything(state: GameState): GameState {
  let s = state;
  for (;;) {
    const before = s;
    for (const id of UPGRADE_IDS) s = buyUpgrade(s, id);
    for (const id of PROJECT_IDS) s = buyProject(s, id);
    for (const id of BUY_ORDER) s = buyGenerator(s, id);
    if (s === before) return s;
  }
}

/** Jugador codicioso: toca 5 veces por segundo mientras la energía automática sea baja. */
function step(state: GameState): GameState {
  let s = state;
  if (productionPerSecond(s, 'fluctuation').lt(10)) {
    for (let i = 0; i < 5 * DT; i++) s = tap(s);
  }
  s = buyEverything(s);
  const result = tick(s, DT);
  if (result.discarded) throw new Error('tick discarded');
  return result.state;
}

describe('full playthrough', () => {
  it('a greedy player goes from nothing to the rocky planet', () => {
    let s = createInitialState();
    let steps = 0;
    while (!s.projects.includes('rockyPlanet') && steps < MAX_STEPS) {
      s = step(s);
      steps += 1;
    }
    expect(s.projects).toEqual(['rockyPlanet']);
    expect(s.unlocked.eras).toEqual([...ERA_IDS]);
    expect([...s.milestones].sort()).toEqual([...MILESTONE_IDS].sort());
    expect(s.upgrades.length).toBe(UPGRADE_IDS.length);
  }, 60_000);
});
