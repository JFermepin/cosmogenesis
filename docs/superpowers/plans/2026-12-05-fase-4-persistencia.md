# Fase 4 — Persistencia, offline y reporte de errores: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`) para seguimiento. Para todo lo que esté en `src/engine` y `src/persistence` es obligatorio superpowers:test-driven-development.

**Objetivo:** el progreso sobrevive a cerrar la app (MMKV, slots rotativos, migraciones), se acredita el progreso offline con tope de 8 h y eficiencia según Λ, el jugador ve un resumen al volver, y los errores llegan a Sentry.

**Arquitectura:** `src/engine/offline.ts` (puro) acredita la ausencia con un solo `tick`. `src/persistence/` (TypeScript sin nativo) serializa, repara, migra y rota slots sobre una interfaz `KeyValueStorage`; solo `mmkv-storage.ts` toca MMKV. `src/store/bootstrap.ts` (puro) arma la partida y los avisos al arrancar; `src/store/persistence.ts` y `use-persistence.ts` conectan con MMKV y `AppState`. `NoticeHost` pasa a tener un único `<Modal>`.

**Tech stack:** el de la Fase 3 (Expo SDK 58, expo-router, Zustand, break_eternity.js, i18next, Jest con jest-expo, tsx) + `expo-dev-client`, `react-native-mmkv` 4.x (usa `react-native-nitro-modules`), `@sentry/react-native` 8.x, EAS Build.

**Spec:** `docs/superpowers/specs/2026-12-05-fase-4-persistencia-design.md` (manda sobre la hoja de ruta).

---

## Convenciones para todas las tareas

- Shell: Git Bash en Windows 11. Repo: `d:/jerof/Documents/Repos y proyectos/cosmogenesis` (con espacios: siempre entre comillas). Rama: `fase-4-persistencia`.
- Tests junto al archivo: `foo.ts` + `foo.test.ts`.
- `src/engine/**` usa **solo imports relativos** y `break_eternity.js` (lo verifica `purity.test.ts`). `src/persistence/**` importa el engine con `@/engine` y **nada nativo** salvo `mmkv-storage.ts`, que ningún test importa. Fuera del engine, alias `@/`.
- **JSON de i18n:** editar `src/i18n/es.json` y `en.json` con la herramienta Edit, **nunca con sed**. Mismas claves y placeholders en ambos. Nunca `{{count}}`.
- **Zustand:** los selectores devuelven strings formateados, booleanos, números o referencias ya guardadas en el estado; un selector que arma un array va con `useShallow`; nada de hooks dentro de un selector; ningún componente se suscribe a `s.game` entero.
- **Números en pantalla:** `useFormat()`; floor (por defecto) para saldos, tasas y ganancias; `'ceil'` para costos.
- **Engine:** las acciones y `updateProgress` devuelven la misma referencia si no cambia nada. Los desbloqueos solo se agregan (excepción documentada: `bigCrunch`).
- **break_eternity:** `pow` no es exacto (`snapDecimal`); `new Decimal('abc')` da 0 sin error; `D(NaN).gte(1)` da true. Validar strings antes de convertirlos.
- **Excepciones a "todo es Decimal":** niveles de constantes, `prestige.crunches`, `stats.playTimeSeconds`, `prestige.lifetimeSeconds` (`number`), y los metadatos del guardado (`saveVersion`, `sequence`, `savedAt`).
- **Formato:** antes de commitear, `npx prettier --write <archivos tocados>` — **solo los archivos tocados, nunca carpetas**.
- **Commits:** uno por tarea, en inglés estilo conventional commits, con `git add` de **rutas explícitas** (nunca `-A` ni `.`), terminado en:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Verificación global:** `npm test` y `npm run typecheck` sin errores. El revisor verifica el commit con `git show --stat HEAD` y `git status`.
- **Tareas con ⚠️:** necesitan una acción del usuario; el implementador prepara todo, se detiene y el controlador le avisa al usuario.

## Mapa de archivos

```
src/engine/
  content/prestige.ts, content/constants.ts      ← Task 1  base 0,5 y comentario de Λ
  state.ts, tick.ts, validate.ts                  ← Task 1  prestige.lifetimeSeconds
  formulas.test.ts, tick.test.ts, validate.test.ts, prestige.test.ts ← Task 1
  offline.ts (+ .test.ts)                         ← Task 2 (nuevo)
  index.ts                                        ← Task 2
  sim/simulate.ts (+ .test.ts)                    ← Task 3  sessions, DEFAULT_DT
  sim/targets.ts (+ .test.ts)                     ← Task 3  sesiones, CONSTANT_LEVELS
  sim/balance.test.ts, content/permanent-upgrades.ts, invariants.test.ts ← Task 3 (comentarios/DT)
scripts/balance.ts                                ← Task 3  tabla de sesiones
docs/balance/report.json, report.html             ← Task 3 (generados)
src/persistence/
  storage.ts (+ .test.ts)                         ← Task 4 (nuevo) KeyValueStorage, memoria
  serialize.ts (+ .test.ts)                       ← Task 4 (nuevo)
  migrations.ts (+ .test.ts)                      ← Task 5 (nuevo)
  __fixtures__/save-v1.json                       ← Task 5 (nuevo)
  save-slots.ts (+ .test.ts)                      ← Task 6 (nuevo)
  settings.ts (+ .test.ts)                        ← Task 7 (nuevo)
  index.ts                                        ← Tasks 4–7 (nuevo)
  mmkv-storage.ts                                 ← Task 11 (nuevo, nativo)
src/i18n/languages.ts, index.ts, index.test.ts    ← Task 7
src/hooks/use-format.ts, src/screens/settings/index.tsx ← Tasks 7, 11, 12
src/store/
  notices.ts (+ .test.ts)                         ← Task 8 (nuevo)
  game-store.ts (+ .test.ts)                      ← Task 8  applyOffline, resetGameStore(game, notices)
  bootstrap.ts (+ .test.ts)                       ← Task 8 (nuevo)
  app-storage.ts, persistence.ts, use-persistence.ts ← Task 11 (nuevos)
  use-game-loop.ts                                ← Task 11
  report.ts                                       ← Task 12
src/utils/format-duration.ts (+ .test.ts)         ← Task 9 (nuevo)
src/components/notice-host.tsx                    ← Task 9
src/components/error-fallback.tsx                 ← Task 12 (nuevo)
src/services/sentry.ts                            ← Task 12 (nuevo)
src/app/_layout.tsx                               ← Tasks 11, 12
src/i18n/es.json, en.json                         ← Tasks 9, 12
app.json, app.config.ts, eas.json, metro.config.js, package.json ← Task 10
docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md ← Task 13
```

---

### Task 1: Eficiencia offline 0,5 y tiempo de juego de por vida

**Files:**
- Modify: `src/engine/content/prestige.ts`, `src/engine/content/constants.ts`, `src/engine/state.ts`, `src/engine/tick.ts`, `src/engine/validate.ts`
- Test: `src/engine/formulas.test.ts`, `src/engine/tick.test.ts`, `src/engine/validate.test.ts`, `src/engine/prestige.test.ts`

- [ ] **Step 1: Tests que fallan**

En `src/engine/formulas.test.ts`, el test de efectos por constante (alrededor de la línea 154) compara `offlineEfficiency` contra `perLevel ** level`; ahora es `base × perLevel^level`. Importar `OFFLINE_EFFICIENCY_BASE` desde `./content` y cambiar esa comparación a:

```ts
      if (e.type === 'offlineEfficiency') {
        expect(offlineEfficiency(s).toNumber()).toBeCloseTo(
          Number(OFFLINE_EFFICIENCY_BASE) * expected,
          10,
        );
        continue;
      }
```

Y agregar en el mismo archivo:

```ts
describe('offline efficiency values', () => {
  const withDarkEnergy = (level: number) =>
    makeState({
      prestige: {
        unlockedConstants: ['gravity', 'fineStructure', 'darkEnergy'],
        constants: {
          active: constantLevels({ darkEnergy: level }),
          pending: constantLevels({ darkEnergy: level }),
        },
      },
    });

  it('is 0.5 without dark energy', () => {
    expect(offlineEfficiency(withDarkEnergy(0)).toNumber()).toBe(0.5);
  });

  it('never exceeds active play: Λ+3 ≈ 0.98, Λ−3 ≈ 0.26', () => {
    expect(offlineEfficiency(withDarkEnergy(3)).toNumber()).toBeCloseTo(0.9765625, 10);
    expect(offlineEfficiency(withDarkEnergy(-3)).toNumber()).toBeCloseTo(0.256, 10);
  });
});
```
(`makeState` viene de `./testing`, `constantLevels` de `./state`: agregar los imports que falten.)

En `src/engine/tick.test.ts`:

```ts
  it('accumulates lifetime seconds', () => {
    const { state } = tick(createInitialState(), 0.5);
    expect(state.prestige.lifetimeSeconds).toBeCloseTo(0.5);
  });
```

En `src/engine/validate.test.ts`, junto a los casos de `playTimeSeconds`:

```ts
  it('rejects an invalid lifetime', () => {
    const base = createInitialState();
    const withLifetime = (lifetimeSeconds: number) => ({
      ...base,
      prestige: { ...base.prestige, lifetimeSeconds },
    });
    expect(isStateValid(withLifetime(NaN))).toBe(false);
    expect(isStateValid(withLifetime(-1))).toBe(false);
    expect(isStateValid(withLifetime(Infinity))).toBe(false);
    expect(isStateValid(withLifetime(12.5))).toBe(true);
  });
```

En `src/engine/prestige.test.ts`, dentro del `describe` de `bigCrunch`:

```ts
  it('keeps the lifetime play time', () => {
    const s = makeState({ starsProduced: 1e6, prestige: { lifetimeSeconds: 1234 } });
    expect(bigCrunch(s).prestige.lifetimeSeconds).toBe(1234);
  });
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine/formulas.test.ts src/engine/tick.test.ts src/engine/validate.test.ts src/engine/prestige.test.ts`
Expected: FAIL (`offlineEfficiency` da 1; `lifetimeSeconds` no existe — el typecheck de ts-jest/babel no frena, pero los `expect` fallan con `undefined`).

- [ ] **Step 3: Implementar**

`src/engine/content/prestige.ts`, reemplazar la última constante:

```ts
/**
 * Eficiencia offline sin constantes: lo que rinde la ausencia respecto de jugar. Con 0,5 y Λ
 * (×1,25 por nivel), Λ+3 ≈ 0,98: el offline nunca rinde más que jugar.
 */
export const OFFLINE_EFFICIENCY_BASE: DecimalSource = 0.5;
```

`src/engine/content/constants.ts`: reemplazar el comentario de `darkEnergy` por
`/** Λ: mejor progreso offline (eficiencia ×1,25 por nivel), estructuras más lentas. */`.

`src/engine/state.ts`, en `PrestigeState` después de `crunches`:

```ts
  /**
   * Segundos jugados en total, entre universos: tiempo activo más el offline acreditado.
   * number: metadato, no valor del juego.
   */
  lifetimeSeconds: number;
```
y en `createInitialPrestige()` agregar `lifetimeSeconds: 0,` después de `crunches: 0,`.

`src/engine/tick.ts`, en el objeto que se pasa a `updateProgress`, después de `stats`:

```ts
    prestige: {
      ...state.prestige,
      lifetimeSeconds: state.prestige.lifetimeSeconds + dtSeconds,
    },
```

`src/engine/validate.ts`, después de las dos líneas de `playTimeSeconds`:

```ts
    Number.isFinite(prestige.lifetimeSeconds) &&
    prestige.lifetimeSeconds >= 0 &&
```

`bigCrunch` ya hace `...prestige`: conserva el valor sin cambios.

- [ ] **Step 4: Correr todo**

Run: `npm test` y `npm run typecheck`
Expected: PASS. Si algún test existente compara un `PrestigeState` completo con `toEqual` y falla por el campo nuevo, agregarle `lifetimeSeconds` al objeto esperado (no cambiar la implementación).

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/content/prestige.ts src/engine/content/constants.ts src/engine/state.ts src/engine/tick.ts src/engine/validate.ts src/engine/formulas.test.ts src/engine/tick.test.ts src/engine/validate.test.ts src/engine/prestige.test.ts
git add src/engine/content/prestige.ts src/engine/content/constants.ts src/engine/state.ts src/engine/tick.ts src/engine/validate.ts src/engine/formulas.test.ts src/engine/tick.test.ts src/engine/validate.test.ts src/engine/prestige.test.ts
git commit -m "feat(engine): halve the base offline efficiency and track lifetime play time

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
(Sumar al `git add` cualquier otro test que haya habido que ajustar en el Step 4.)

---

### Task 2: `simulateOffline`

**Files:**
- Create: `src/engine/offline.ts`, `src/engine/offline.test.ts`
- Modify: `src/engine/index.ts`

- [ ] **Step 1: Tests que fallan**

`src/engine/offline.test.ts`:

```ts
import { D } from './decimal';
import { ERAS } from './content';
import { offlineEfficiency, productionPerSecond } from './formulas';
import { OFFLINE_CAP_SECONDS, simulateOffline } from './offline';
import { constantLevels, createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { tick } from './tick';

const producing = () => makeState({ generators: { fluctuation: 10 } });

function brokenState() {
  const base = producing();
  return { ...base, resources: { ...base.resources, energy: D(NaN) } };
}

describe('simulateOffline', () => {
  it.each([0, -5, NaN, Infinity, -Infinity])('ignores %p seconds', (seconds) => {
    const s = producing();
    const { state, summary, discarded } = simulateOffline(s, seconds);
    expect(state).toBe(s);
    expect(discarded).toBe(false);
    expect(summary.seconds).toBe(0);
    expect(summary.gains).toEqual({});
  });

  it('credits production × seconds × efficiency', () => {
    const s = producing();
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 100);
    expect(summary.efficiency.toNumber()).toBe(0.5);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * 100 * 0.5, 6);
    expect(summary.gains.energy?.toNumber()).toBeCloseTo(rate * 100 * 0.5, 6);
  });

  it('matches repeated one-second ticks at the same efficiency', () => {
    const s = producing();
    let ticked = s;
    for (let i = 0; i < 50; i++) ticked = tick(ticked, 1).state;
    const { state } = simulateOffline(s, 100);
    expect(state.resources.energy.toNumber()).toBeCloseTo(ticked.resources.energy.toNumber(), 6);
  });

  it('applies the dark energy efficiency', () => {
    const s = makeState({
      generators: { fluctuation: 10 },
      prestige: {
        unlockedConstants: ['gravity', 'fineStructure', 'darkEnergy'],
        constants: { active: constantLevels({ darkEnergy: 3 }), pending: constantLevels() },
      },
    });
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 100);
    expect(summary.efficiency.toNumber()).toBeCloseTo(offlineEfficiency(s).toNumber(), 10);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * 100 * 0.9765625, 6);
  });

  it('caps the credited time at 8 hours', () => {
    const s = producing();
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 10 * 3600);
    expect(OFFLINE_CAP_SECONDS).toBe(8 * 3600);
    expect(summary.seconds).toBe(OFFLINE_CAP_SECONDS);
    expect(summary.absentSeconds).toBe(10 * 3600);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * OFFLINE_CAP_SECONDS * 0.5, 4);
  });

  it('advances play time and lifetime by real credited seconds, not effective ones', () => {
    const s = producing();
    const { state } = simulateOffline(s, 10 * 3600);
    expect(state.stats.playTimeSeconds).toBe(s.stats.playTimeSeconds + OFFLINE_CAP_SECONDS);
    expect(state.prestige.lifetimeSeconds).toBe(s.prestige.lifetimeSeconds + OFFLINE_CAP_SECONDS);
  });

  it('counts stars produced offline for the Big Crunch', () => {
    const s = makeState({ resources: eraResources('stellar'), generators: { stellarCollapse: 5 } });
    const { state, summary } = simulateOffline(s, 600);
    expect(state.stats.starsProduced.gt(0)).toBe(true);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(summary.gains.star!.toNumber(), 6);
  });

  it('reports eras and milestones reached while away', () => {
    const unlock = ERAS.nucleosynthesis.unlock;
    if (unlock.type !== 'resourceAtLeast') throw new Error('unexpected unlock type');
    const s = makeState({ generators: { confinement: 1e9 } });
    const { summary } = simulateOffline(s, 3600);
    expect(summary.gains[unlock.resource]!.gte(unlock.amount)).toBe(true);
    expect(summary.eras).toContain('nucleosynthesis');
    expect(summary.milestones).toContain('firstThreeMinutes');
  });

  it('lists only resources that went up', () => {
    const { summary } = simulateOffline(producing(), 60);
    expect(Object.keys(summary.gains)).toEqual(['energy']);
  });

  it('keeps the state and flags a discarded tick', () => {
    const broken = brokenState();
    const { state, discarded, summary } = simulateOffline(broken, 100);
    expect(state).toBe(broken);
    expect(discarded).toBe(true);
    expect(summary.seconds).toBe(0);
  });

  it('does not mutate the input', () => {
    const s = createInitialState();
    const withGen = { ...s, generators: { ...s.generators, fluctuation: D(3) } };
    simulateOffline(withGen, 100);
    expect(withGen.resources.energy.eq(0)).toBe(true);
  });
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine/offline.test.ts`
Expected: FAIL ("Cannot find module './offline'").

- [ ] **Step 3: Implementar**

`src/engine/offline.ts`:

```ts
import { RESOURCE_IDS, type EraId, type MilestoneId, type ResourceId } from './content';
import type { Decimal } from './decimal';
import { offlineEfficiency } from './formulas';
import { progressEvents } from './progress';
import type { GameState } from './state';
import { tick } from './tick';

/** Tope de tiempo offline acreditado (spec: 8 h). */
export const OFFLINE_CAP_SECONDS = 8 * 3600;

export interface OfflineSummary {
  /** Segundos reales acreditados (tras el tope). */
  seconds: number;
  /** Segundos ausentes antes del tope (0 si la entrada era inválida o negativa). */
  absentSeconds: number;
  efficiency: Decimal;
  /** Recursos que subieron (solo los > 0). */
  gains: Partial<Record<ResourceId, Decimal>>;
  eras: EraId[];
  milestones: MilestoneId[];
}

export interface OfflineResult {
  state: GameState;
  summary: OfflineSummary;
  /** true si el tick produjo números inválidos y se descartó (el estado no cambia). */
  discarded: boolean;
}

function emptySummary(state: GameState, absentSeconds: number): OfflineSummary {
  return {
    seconds: 0,
    absentSeconds,
    efficiency: offlineEfficiency(state),
    gains: {},
    eras: [],
    milestones: [],
  };
}

/**
 * Acredita una ausencia. Un solo tick es exacto: sin el jugador no se compra nada, así que
 * las tasas de producción no cambian durante la ausencia. El tiempo de juego avanza los
 * segundos reales; la producción, los efectivos (reales × eficiencia).
 */
export function simulateOffline(state: GameState, seconds: number): OfflineResult {
  const absent = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  if (absent === 0) return { state, summary: emptySummary(state, 0), discarded: false };

  const credited = Math.min(absent, OFFLINE_CAP_SECONDS);
  const efficiency = offlineEfficiency(state);
  const result = tick(state, efficiency.mul(credited).toNumber());
  if (result.discarded) {
    return { state, summary: emptySummary(state, absent), discarded: true };
  }

  const next: GameState = {
    ...result.state,
    stats: { ...result.state.stats, playTimeSeconds: state.stats.playTimeSeconds + credited },
    prestige: {
      ...result.state.prestige,
      lifetimeSeconds: state.prestige.lifetimeSeconds + credited,
    },
  };
  const gains: Partial<Record<ResourceId, Decimal>> = {};
  for (const id of RESOURCE_IDS) {
    const diff = next.resources[id].sub(state.resources[id]);
    if (diff.gt(0)) gains[id] = diff;
  }
  const events = progressEvents(state, next);
  return {
    state: next,
    summary: {
      seconds: credited,
      absentSeconds: absent,
      efficiency,
      gains,
      eras: events.eras,
      milestones: events.milestones,
    },
    discarded: false,
  };
}
```

`src/engine/index.ts`, agregar:

```ts
export {
  OFFLINE_CAP_SECONDS,
  simulateOffline,
  type OfflineResult,
  type OfflineSummary,
} from './offline';
```

- [ ] **Step 4: Correr**

Run: `npx jest src/engine` y `npm run typecheck`
Expected: PASS (incluido `purity.test.ts`, que ahora también revisa `offline.ts`). Si `reports eras and milestones reached while away` falla porque `confinement: 1e9` no alcanza el umbral, subir la cantidad de generadores (no cambiar el contenido).

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/offline.ts src/engine/offline.test.ts src/engine/index.ts
git add src/engine/offline.ts src/engine/offline.test.ts src/engine/index.ts
git commit -m "feat(engine): add simulateOffline with an 8 h cap and dark energy efficiency

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Simulador con sesiones y limpieza del balance

**Files:**
- Modify: `src/engine/sim/simulate.ts`, `src/engine/sim/simulate.test.ts`, `src/engine/sim/targets.ts`, `src/engine/sim/targets.test.ts`, `src/engine/sim/balance.test.ts`, `scripts/balance.ts`, `src/engine/content/permanent-upgrades.ts`, `src/engine/invariants.test.ts`
- Generated: `docs/balance/report.json`, `docs/balance/report.html`

- [ ] **Step 1: Tests que fallan**

En `src/engine/sim/simulate.test.ts` (importar `DEFAULT_DT` junto a `simulate`):

```ts
describe('simulate with sessions', () => {
  it('alternates active play with offline time', () => {
    const r = simulate({
      dt: DEFAULT_DT,
      maxHours: 2,
      sessions: { activeSeconds: 600, offlineSeconds: 3000 },
    });
    expect(r.totalSeconds).toBe(7200);
    expect(r.activeSeconds).toBe(1200);
  });

  it('without sessions all the time is active', () => {
    const r = simulate({ dt: DEFAULT_DT, maxHours: 0.25 });
    expect(r.activeSeconds).toBe(r.totalSeconds);
    expect(r.planetActiveSeconds).toBeNull();
  });

  it('offline time counts in the total but not as active play', () => {
    const active = simulate({ dt: DEFAULT_DT, maxHours: 0.5 });
    const withOffline = simulate({
      dt: DEFAULT_DT,
      maxHours: 1,
      sessions: { activeSeconds: 1800, offlineSeconds: 1800 },
    });
    expect(withOffline.totalSeconds).toBe(3600);
    expect(withOffline.activeSeconds).toBe(active.activeSeconds);
    expect(withOffline.samples[withOffline.samples.length - 1].t).toBe(3600);
  });

  it.each([
    { activeSeconds: 0, offlineSeconds: 10 },
    { activeSeconds: 10, offlineSeconds: -1 },
    { activeSeconds: NaN, offlineSeconds: 10 },
  ])('rejects invalid sessions %p', (sessions) => {
    expect(() => simulate({ maxHours: 0.1, sessions })).toThrow();
  });

  it('DEFAULT_DT is 5 seconds', () => {
    expect(DEFAULT_DT).toBe(5);
  });
});
```

En `src/engine/sim/targets.test.ts`: agregar a `fakeReport` los campos nuevos (`activeSeconds: 8 * 3600, planetActiveSeconds: 8 * 3600,`) e importar `checkSessionTargets`. Agregar:

```ts
describe('checkSessionTargets', () => {
  const at = (name: string, hours: number | null) => ({
    name,
    report: fakeReport({ planetActiveSeconds: hours === null ? null : hours * 3600 }),
  });

  it('passes when every profile is within the ratio of the base active time', () => {
    expect(checkSessionTargets([at('base', 8), at('darkEnergy+3', 6)])).toEqual([]);
  });

  it('flags a profile outside the ratio', () => {
    const failures = checkSessionTargets([at('base', 8), at('darkEnergy-3', 16)]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('sessions darkEnergy-3');
  });

  it('flags a profile that never reaches the planet', () => {
    expect(checkSessionTargets([at('base', 8), at('gravity+3', null)])[0]).toContain(
      'sessions gravity+3',
    );
  });

  it('needs the base profile', () => {
    expect(checkSessionTargets([at('gravity+3', 8)])).toEqual(['sessions: missing base profile']);
  });
});
```

Y en el test de `summarize` existente, esperar el campo nuevo `planetActiveHours: 8` (si compara el objeto completo).

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine/sim/simulate.test.ts src/engine/sim/targets.test.ts`
Expected: FAIL (`DEFAULT_DT` y `checkSessionTargets` no existen).

- [ ] **Step 3: Implementar el simulador**

`src/engine/sim/simulate.ts`:

1. Importar `simulateOffline` desde `'../offline'`.
2. Reemplazar el comentario de `dt` en `SimOptions` y agregar la constante y la opción:

```ts
/**
 * Segundos por paso por defecto. Medido contra dt = 1 con el contenido actual: dt 5 desvía
 * < 1% el tiempo al planeta, dt 10 ~1% (la Era 2, ~3%), dt 20 ~3% y dt 30 ~5%. Subirlo casi no
 * acelera: el costo lo domina tocar mientras el toque rinde, proporcional al tiempo simulado.
 */
export const DEFAULT_DT = 5;

/** Patrón de juego: `activeSeconds` jugando y después `offlineSeconds` con la app cerrada. */
export interface SessionPattern {
  activeSeconds: number;
  offlineSeconds: number;
}
```
En `SimOptions`: `dt?` pasa a documentarse como "Default `DEFAULT_DT`. Mismas reglas que `playStep`." y se agrega:

```ts
  /**
   * Alterna juego activo con ausencias resueltas con `simulateOffline`. Las decisiones de
   * crunch solo se toman jugando. `maxHours` cuenta el tiempo total (activo + offline).
   */
  sessions?: SessionPattern;
```
3. En `SimReport` agregar:

```ts
  /** Segundos jugados activamente (sin sesiones, igual a totalSeconds). */
  activeSeconds: number;
  /** Tiempo activo al llegar al planeta (null si no llegó). */
  planetActiveSeconds: number | null;
```
4. En `simulate`: `const dt = options.dt ?? DEFAULT_DT;`, y después de validar `dt`:

```ts
  const sessions = options.sessions;
  if (sessions) {
    const { activeSeconds, offlineSeconds } = sessions;
    const activeOk = Number.isFinite(activeSeconds) && activeSeconds > 0;
    const offlineOk = Number.isFinite(offlineSeconds) && offlineSeconds >= 0;
    if (!activeOk || !offlineOk) {
      throw new Error(`simulate: invalid sessions ${JSON.stringify(sessions)}`);
    }
  }
```
Declarar junto a las demás variables: `let active = 0; let sessionActive = 0; let planetActiveSeconds: number | null = null;`.

Dentro del `while`, justo después de `t += dt;` agregar `active += dt; sessionActive += dt;`. En el bloque del planeta: `planetAt = t; planetActiveSeconds = active; break;`. Al final del cuerpo del `while`, **después** del bloque de muestras:

```ts
    if (sessions && sessionActive >= sessions.activeSeconds) {
      const before = s;
      const away = simulateOffline(s, sessions.offlineSeconds);
      if (away.discarded) throw new Error(`simulate: offline discarded at t=${t}`);
      s = away.state;
      t += away.summary.seconds;
      sessionActive = 0;
      const offlineEvents = progressEvents(before, s);
      for (const era of offlineEvents.eras) current.eraReachedAt[era] ??= t;
      for (const id of offlineEvents.milestones) milestoneAt[id] ??= t;
      if (offlineEvents.milestones.length > 0) changedSinceStart = true;
      if (t >= nextSample) {
        sample();
        nextSample = (Math.floor(t / sampleEvery) + 1) * sampleEvery;
      }
    }
```
Nota: `simulateOffline` tiene tope de 8 h; con `offlineSeconds` mayor, `t` avanza solo lo acreditado (el resto no cuenta como tiempo de juego).

En el objeto devuelto agregar `activeSeconds: active, planetActiveSeconds,`.

- [ ] **Step 4: Implementar objetivos y limpieza**

`src/engine/sim/targets.ts`:
- Importar `CONSTANT_LEVELS` de `'../content'` y cambiar `[-3, 3].map(` por `[CONSTANT_LEVELS.min, CONSTANT_LEVELS.max].map(`.
- Agregar al principio (después de `BALANCE_PROFILES`):

```ts
/** Perfil de sesiones del reporte: 1 h activa + 8 h con la app cerrada, repetido. */
export const SESSION_PATTERN = { activeSeconds: 3600, offlineSeconds: 8 * 3600 } as const;
```
- `SimSummary` suma `planetActiveHours: number | null;` y `summarize` lo calcula:
  `planetActiveHours: report.planetActiveSeconds === null ? null : report.planetActiveSeconds / 3600,`
- Agregar al final:

```ts
/**
 * Con sesiones (offline incluido), cada perfil tiene que llegar al planeta en un tiempo
 * activo dentro de `profilePlanetRatio` del perfil base: Λ no puede romper el ritmo.
 */
export function checkSessionTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['sessions: missing base profile'];
  const b = base.report.planetActiveSeconds;
  if (b === null) return [`sessions base: ${planetMissReason(base.report)}`];
  const range = BALANCE_TARGETS.profilePlanetRatio;
  const failures: string[] = [];
  for (const r of results) {
    if (r === base) continue;
    const v = r.report.planetActiveSeconds;
    if (v === null) {
      failures.push(`sessions ${r.name}: ${planetMissReason(r.report)}`);
      continue;
    }
    const ratio = v / b;
    if (!inRange(ratio, range)) {
      failures.push(
        `sessions ${r.name}: planet at ${ratio.toFixed(2)}× base active time (target ${range.join('–')})`,
      );
    }
  }
  return failures;
}
```

`src/engine/sim/balance.test.ts`: borrar `const DT = 5;` y su comentario, importar `DEFAULT_DT` de `'./simulate'` y usar `dt: DEFAULT_DT`.

Reemplazar las menciones a "Task 11" por una descripción del contenido:
- `src/engine/content/permanent-upgrades.ts:5`: "Costos ajustados con el simulador de balance (`npm run balance`)."
- `src/engine/invariants.test.ts:184` y `src/engine/sim/simulate.test.ts:126`: reescribir la frase sin "Task 11" ("con el contenido actual …"), sin cambiar los números.
Verificar con `grep -rn "Task 11" src scripts` → sin resultados.

`scripts/balance.ts`:
- Importar `DEFAULT_DT` (de `../src/engine/sim/simulate`) y `SESSION_PATTERN`, `checkSessionTargets` (de `../src/engine/sim/targets`); borrar `const DT = 5;` y usar `dt: DEFAULT_DT`.
- Después de la tabla actual:

```ts
/** Tope total (activo + offline) para el perfil de sesiones: 30 h activas. */
const SESSIONS_MAX_HOURS = 30 * 9;
const sessionResults: BalanceResult[] = BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({
    profile,
    dt: DEFAULT_DT,
    maxHours: SESSIONS_MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    sessions: SESSION_PATTERN,
  }),
}));
const baseActive = sessionResults.find((r) => r.name === 'base')?.report.planetActiveSeconds;
console.log('Sessions: 1 h active + 8 h offline');
console.table(
  sessionResults.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      crunches: s.crunches,
      'planet, active (h)': fixed(s.planetActiveHours, 2),
      'planet, total (h)': fixed(s.planetHours, 2),
      'vs base': fixed(
        report.planetActiveSeconds !== null && baseActive ? report.planetActiveSeconds / baseActive : null,
        2,
      ),
    };
  }),
);
```
- `const failures = [...checkTargets(results), ...checkSessionTargets(sessionResults)];` (reemplaza la línea actual) y escribir `sessionResults` en el JSON: `JSON.stringify({ failures, results, sessionResults }, null, 2)`. El HTML queda como está (`renderReportHtml(results, failures)`).

- [ ] **Step 5: Correr tests y el balance**

Run: `npx jest src/engine/sim` y `npm run typecheck`
Expected: PASS.

Run: `npm run balance`
Expected: dos tablas. **Reportar textualmente** ambas tablas y la lista de `Targets missed` en el informe de la tarea. **No ajustar contenido** en esta tarea: si los objetivos de sesiones fallan, el controlador decide con el usuario.

- [ ] **Step 6: Commit**

```bash
npx prettier --write src/engine/sim/simulate.ts src/engine/sim/simulate.test.ts src/engine/sim/targets.ts src/engine/sim/targets.test.ts src/engine/sim/balance.test.ts scripts/balance.ts src/engine/content/permanent-upgrades.ts src/engine/invariants.test.ts
git add src/engine/sim/simulate.ts src/engine/sim/simulate.test.ts src/engine/sim/targets.ts src/engine/sim/targets.test.ts src/engine/sim/balance.test.ts scripts/balance.ts src/engine/content/permanent-upgrades.ts src/engine/invariants.test.ts docs/balance/report.json docs/balance/report.html
git commit -m "feat(sim): simulate play sessions with offline time and report dark energy ratios

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Storage y serialización

**Files:**
- Create: `src/persistence/storage.ts`, `src/persistence/storage.test.ts`, `src/persistence/serialize.ts`, `src/persistence/serialize.test.ts`, `src/persistence/index.ts`

- [ ] **Step 1: Storage en memoria (test + implementación)**

`src/persistence/storage.test.ts`:

```ts
import { createMemoryStorage } from './storage';

describe('memory storage', () => {
  it('stores and reads strings', () => {
    const s = createMemoryStorage();
    expect(s.getString('k')).toBeUndefined();
    s.set('k', 'v');
    expect(s.getString('k')).toBe('v');
  });

  it('can start with data', () => {
    expect(createMemoryStorage({ a: '1' }).getString('a')).toBe('1');
  });
});
```

`src/persistence/storage.ts`:

```ts
/** Lo único que la persistencia necesita de un almacenamiento clave-valor (MMKV en la app). */
export interface KeyValueStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
}

/** Implementación en memoria para tests. */
export function createMemoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    getString: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value);
    },
  };
}
```

Run: `npx jest src/persistence/storage.test.ts` → PASS.

- [ ] **Step 2: Tests de serialización que fallan**

`src/persistence/serialize.test.ts`:

```ts
import {
  D,
  CONSTANT_IDS,
  constantLevels,
  createInitialPrestige,
  createInitialState,
  type GameState,
} from '@/engine';
import { makeState } from '@/engine/testing';
import { decodeSave, encodeSave, parseDecimal } from './serialize';

/** Pasa por JSON como en el storage real. */
const viaJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

function richState(): GameState {
  const base = makeState({
    resources: { energy: '1.5e300', quark: 12.25 },
    generators: { fluctuation: 7, quarkField: 2 },
    upgrades: ['strongerFluctuations'],
    starsProduced: 42,
    prestige: {
      singularities: D(3),
      totalSingularities: D(10),
      crunches: 2,
      lifetimeSeconds: 5000,
      unlockedConstants: ['gravity', 'fineStructure'],
      constants: {
        active: constantLevels({ gravity: 2 }),
        pending: constantLevels({ gravity: 3, fineStructure: -1 }),
      },
      permanentUpgrades: ['quantumFoam'],
    },
  });
  return { ...base, stats: { ...base.stats, playTimeSeconds: 321.5 } };
}

/** Sobre serializado y vuelto a parsear, para editarlo como lo haría un save viejo o roto. */
function rawSave(state: GameState = richState()): any {
  return viaJson(encodeSave({ state, pendingEvents: [] }, { sequence: 1, savedAt: 1000 }));
}

describe('parseDecimal', () => {
  it.each(['0', '1.5', '1e+300', 'ee20', '1.2345678899999535e1000'])('accepts %p', (s) => {
    expect(parseDecimal(s)?.toString()).toBe(s);
  });

  it.each(['abc', '', ' 12 ', '1,5', '1e', 'NaN', 'Infinity', '-5', '0x10', 12, null, undefined, {}])(
    'rejects %p',
    (value) => {
      expect(parseDecimal(value)).toBeNull();
    },
  );
});

describe('encodeSave / decodeSave', () => {
  it('round-trips a state exactly', () => {
    const state = richState();
    const loaded = decodeSave(rawSave(state));
    expect(loaded).not.toBeNull();
    expect(loaded!.state.resources.energy.eq(state.resources.energy)).toBe(true);
    expect(loaded!.state.resources.quark.eq(12.25)).toBe(true);
    expect(loaded!.state.generators.fluctuation.eq(7)).toBe(true);
    expect(loaded!.state.upgrades).toEqual(['strongerFluctuations']);
    expect(loaded!.state.stats.playTimeSeconds).toBe(321.5);
    expect(loaded!.state.stats.starsProduced.eq(42)).toBe(true);
    expect(loaded!.state.prestige.lifetimeSeconds).toBe(5000);
    expect(loaded!.state.prestige.constants.pending).toEqual(
      constantLevels({ gravity: 3, fineStructure: -1 }),
    );
    expect(loaded!.state.prestige.permanentUpgrades).toEqual(['quantumFoam']);
    expect(loaded!.sequence).toBe(1);
    expect(loaded!.savedAt).toBe(1000);
  });

  it('round-trips huge numbers and negative zero', () => {
    const base = createInitialState();
    const state = {
      ...base,
      resources: { ...base.resources, energy: D('ee20'), quark: D(5).sub(5).neg() },
    };
    const loaded = decodeSave(rawSave(state))!;
    expect(loaded.state.resources.energy.eq(D('ee20'))).toBe(true);
    expect(loaded.state.resources.quark.eq(0)).toBe(true);
  });

  it('encodes every Decimal as a string', () => {
    const raw = rawSave();
    expect(typeof raw.state.resources.energy).toBe('string');
    expect(typeof raw.state.prestige.singularities).toBe('string');
    expect(typeof raw.state.stats.starsProduced).toBe('string');
  });

  it.each([null, 'x', 1, [], {}])('rejects a non-save %p', (raw) => {
    expect(decodeSave(raw)).toBeNull();
  });

  it('rejects a save without state, resources or generators', () => {
    const a = rawSave();
    delete a.state;
    const b = rawSave();
    delete b.state.resources;
    const c = rawSave();
    c.state.generators = [];
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
    expect(decodeSave(c)).toBeNull();
  });

  it('rejects an invalid savedAt or sequence', () => {
    const a = rawSave();
    a.savedAt = 'yesterday';
    const b = rawSave();
    b.sequence = 1.5;
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
  });

  it.each(['NaN', 'Infinity', '-3', 'abc', 7])('rejects a corrupt number %p', (value) => {
    const raw = rawSave();
    raw.state.resources.energy = value;
    expect(decodeSave(raw)).toBeNull();
  });

  it('rejects corrupt prestige numbers and levels', () => {
    const a = rawSave();
    a.state.prestige.singularities = 'NaN';
    const b = rawSave();
    b.state.prestige.constants.active.gravity = 9;
    const c = rawSave();
    c.state.prestige.crunches = -1;
    const d = rawSave();
    d.state.stats.playTimeSeconds = -5;
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
    expect(decodeSave(c)).toBeNull();
    expect(decodeSave(d)).toBeNull();
  });

  it('fills a resource missing from an old save with 0 and drops unknown ones', () => {
    const raw = rawSave();
    delete raw.state.resources.heavyElement;
    raw.state.resources.phlogiston = '5';
    const loaded = decodeSave(raw)!;
    expect(loaded.state.resources.heavyElement.eq(0)).toBe(true);
    expect('phlogiston' in loaded.state.resources).toBe(false);
  });

  it('keeps the progress of a save without prestige', () => {
    const raw = rawSave();
    delete raw.state.prestige;
    delete raw.state.stats;
    const loaded = decodeSave(raw)!;
    expect(loaded.state.prestige).toEqual(createInitialPrestige());
    expect(loaded.state.resources.energy.eq(D('1.5e300'))).toBe(true);
    expect(loaded.state.stats.playTimeSeconds).toBe(0);
  });

  it('fills constants missing from an old save', () => {
    const raw = rawSave();
    delete raw.state.prestige.constants.active.darkEnergy;
    delete raw.state.prestige.constants.pending;
    const loaded = decodeSave(raw)!;
    expect(Object.keys(loaded.state.prestige.constants.active).sort()).toEqual(
      [...CONSTANT_IDS].sort(),
    );
    expect(loaded.state.prestige.constants.pending).toEqual(constantLevels());
  });

  it('filters unknown and duplicated ids from every list', () => {
    const raw = rawSave();
    raw.state.upgrades = ['strongerFluctuations', 'removedUpgrade', 'strongerFluctuations'];
    raw.state.projects = ['deathStar'];
    raw.state.milestones = ['quantumVacuum', 'bogus'];
    raw.state.unlocked.generators = ['fluctuation', 'warpDrive'];
    raw.state.prestige.permanentUpgrades = ['quantumFoam', 'renamedUpgrade'];
    raw.state.prestige.unlockedConstants = ['gravity', 'planck'];
    const loaded = decodeSave(raw)!;
    expect(loaded.state.upgrades).toEqual(['strongerFluctuations']);
    expect(loaded.state.projects).toEqual([]);
    expect(loaded.state.milestones).toContain('quantumVacuum');
    expect(loaded.state.milestones).not.toContain('bogus');
    expect(loaded.state.unlocked.generators).not.toContain('warpDrive');
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam']);
    expect(loaded.state.prestige.unlockedConstants).toEqual(['gravity']);
  });

  it('treats a list that is not an array as empty', () => {
    const raw = rawSave();
    raw.state.upgrades = 'strongerFluctuations';
    expect(decodeSave(raw)!.state.upgrades).toEqual([]);
  });

  it('orders unlocked constants and zeroes the levels of locked ones', () => {
    const raw = rawSave();
    raw.state.prestige.unlockedConstants = ['fineStructure', 'gravity'];
    raw.state.prestige.constants.active.darkEnergy = 2;
    raw.state.prestige.constants.pending.darkEnergy = -1;
    const { prestige } = decodeSave(raw)!.state;
    expect(prestige.unlockedConstants).toEqual(['gravity', 'fineStructure']);
    expect(prestige.constants.active.darkEnergy).toBe(0);
    expect(prestige.constants.pending.darkEnergy).toBe(0);
  });

  it('repairs total singularities below the available ones', () => {
    const raw = rawSave();
    raw.state.prestige.singularities = '20';
    raw.state.prestige.totalSingularities = '10';
    expect(decodeSave(raw)!.state.prestige.totalSingularities.eq(20)).toBe(true);
  });

  it('runs updateProgress on the loaded state', () => {
    const raw = rawSave();
    raw.state.unlocked = { eras: [], generators: [], upgrades: [], projects: [] };
    expect(decodeSave(raw)!.state.unlocked.eras).toContain('quantum');
  });

  it('keeps only reached milestones with an event as pending events', () => {
    const state = { ...richState(), milestones: ['quantumVacuum', 'lastScattering'] as const };
    const raw = viaJson(
      encodeSave(
        { state: state as GameState, pendingEvents: ['lastScattering', 'quantumVacuum', 'firstWorld'] },
        { sequence: 1, savedAt: 1 },
      ),
    );
    expect(decodeSave(raw)!.pendingEvents).toEqual(['lastScattering']);
  });
});
```

- [ ] **Step 3: Correr y ver que fallan**

Run: `npx jest src/persistence/serialize.test.ts`
Expected: FAIL ("Cannot find module './serialize'").

- [ ] **Step 4: Implementar**

`src/persistence/serialize.ts`:

```ts
import {
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  D,
  ERA_IDS,
  GENERATOR_IDS,
  MILESTONES,
  MILESTONE_IDS,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADE_IDS,
  createInitialPrestige,
  createInitialState,
  isStateValid,
  isValidDecimal,
  updateProgress,
  type ConstantId,
  type Decimal,
  type GameState,
  type MilestoneId,
} from '@/engine';
import { CURRENT_SAVE_VERSION } from './migrations';

/** Lo que se guarda además del estado. */
export interface SaveData {
  state: GameState;
  /** Hitos con evento todavía no mostrados (sus modales se restauran al cargar). */
  pendingEvents: readonly MilestoneId[];
}

export interface SaveMeta {
  /** Crece en cada guardado: decide qué slot es el más nuevo. */
  sequence: number;
  /** Date.now() al guardar; solo se usa para calcular el offline. */
  savedAt: number;
}

export type LoadedSave = SaveData & SaveMeta;

type Levels = Record<ConstantId, number>;

export interface SerializedState {
  resources: Record<string, string>;
  generators: Record<string, string>;
  upgrades: string[];
  projects: string[];
  milestones: string[];
  unlocked: { eras: string[]; generators: string[]; upgrades: string[]; projects: string[] };
  stats: { playTimeSeconds: number; starsProduced: string };
  prestige: {
    singularities: string;
    totalSingularities: string;
    crunches: number;
    lifetimeSeconds: number;
    constants: { active: Levels; pending: Levels };
    unlockedConstants: string[];
    permanentUpgrades: string[];
  };
}

export interface SaveEnvelope extends SaveMeta {
  saveVersion: number;
  state: SerializedState;
  pendingEvents: string[];
}

/** 0 siempre como '0' (un -0 no daría un string canónico). */
const str = (d: Decimal): string => (d.eq(0) ? '0' : d.toString());

function strRecord<K extends string>(record: Record<K, Decimal>): Record<string, string> {
  return Object.fromEntries(Object.entries<Decimal>(record).map(([k, v]) => [k, str(v)]));
}

export function encodeSave(data: SaveData, meta: SaveMeta): SaveEnvelope {
  const { state } = data;
  const { prestige } = state;
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    sequence: meta.sequence,
    savedAt: meta.savedAt,
    state: {
      resources: strRecord(state.resources),
      generators: strRecord(state.generators),
      upgrades: [...state.upgrades],
      projects: [...state.projects],
      milestones: [...state.milestones],
      unlocked: {
        eras: [...state.unlocked.eras],
        generators: [...state.unlocked.generators],
        upgrades: [...state.unlocked.upgrades],
        projects: [...state.unlocked.projects],
      },
      stats: {
        playTimeSeconds: state.stats.playTimeSeconds,
        starsProduced: str(state.stats.starsProduced),
      },
      prestige: {
        singularities: str(prestige.singularities),
        totalSingularities: str(prestige.totalSingularities),
        crunches: prestige.crunches,
        lifetimeSeconds: prestige.lifetimeSeconds,
        constants: {
          active: { ...prestige.constants.active },
          pending: { ...prestige.constants.pending },
        },
        unlockedConstants: [...prestige.unlockedConstants],
        permanentUpgrades: [...prestige.permanentUpgrades],
      },
    },
    pendingEvents: [...data.pendingEvents],
  };
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Decimal finito y ≥ 0 desde el string canónico que escribe `encodeSave`. `new Decimal('abc')`
 * da 0 sin error y `'1,5'` da 15: por eso se exige que el string vuelva idéntico.
 */
export function parseDecimal(value: unknown): Decimal | null {
  if (typeof value !== 'string') return null;
  const d = D(value);
  if (d.toString() !== value || !isValidDecimal(d) || d.lt(0)) return null;
  return d;
}

/** Señal interna: un número corrupto invalida el slot entero. */
class Corrupt extends Error {}

function decimalOr(value: unknown, fallback: Decimal): Decimal {
  if (value === undefined) return fallback;
  const d = parseDecimal(value);
  if (d === null) throw new Corrupt();
  return d;
}

function seconds(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Corrupt();
  return value;
}

function decimalRecord<K extends string>(raw: unknown, ids: readonly K[]): Record<K, Decimal> {
  if (!isRecord(raw)) throw new Corrupt();
  return Object.fromEntries(ids.map((id) => [id, decimalOr(raw[id], D(0))])) as Record<
    K,
    Decimal
  >;
}

/** Ids conocidos y sin repetir, en el orden guardado; si no es un array, vacío. */
function idList<K extends string>(raw: unknown, known: readonly K[]): K[] {
  if (!Array.isArray(raw)) return [];
  const out: K[] = [];
  for (const id of raw) {
    if (known.includes(id as K) && !out.includes(id as K)) out.push(id as K);
  }
  return out;
}

function levels(raw: unknown): Levels {
  const source = isRecord(raw) ? raw : {};
  return Object.fromEntries(
    CONSTANT_IDS.map((id) => {
      const l = source[id];
      if (l === undefined) return [id, 0];
      if (!Number.isInteger(l) || (l as number) < CONSTANT_LEVELS.min || (l as number) > CONSTANT_LEVELS.max) {
        throw new Corrupt();
      }
      return [id, l];
    }),
  ) as Levels;
}

function decodePrestige(raw: unknown): GameState['prestige'] {
  const initial = createInitialPrestige();
  if (raw === undefined) return initial;
  if (!isRecord(raw)) throw new Corrupt();
  const crunches = raw.crunches ?? 0;
  if (!Number.isInteger(crunches) || (crunches as number) < 0) throw new Corrupt();
  // Orden del contenido (G → α → Λ); las bloqueadas, en nivel 0.
  const unlocked = idList(raw.unlockedConstants, CONSTANT_IDS);
  const unlockedConstants = CONSTANT_IDS.filter((id) => unlocked.includes(id));
  const constants = isRecord(raw.constants) ? raw.constants : {};
  const lock = (l: Levels): Levels =>
    Object.fromEntries(
      CONSTANT_IDS.map((id) => [id, unlockedConstants.includes(id) ? l[id] : 0]),
    ) as Levels;
  const singularities = decimalOr(raw.singularities, initial.singularities);
  const total = decimalOr(raw.totalSingularities, initial.totalSingularities);
  return {
    singularities,
    totalSingularities: total.lt(singularities) ? singularities : total,
    crunches: crunches as number,
    lifetimeSeconds: seconds(raw.lifetimeSeconds),
    constants: { active: lock(levels(constants.active)), pending: lock(levels(constants.pending)) },
    unlockedConstants,
    permanentUpgrades: idList(raw.permanentUpgrades, PERMANENT_UPGRADE_IDS),
  };
}

function decodeState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new Corrupt();
  const fresh = createInitialState();
  const unlocked = isRecord(raw.unlocked) ? raw.unlocked : {};
  const stats = raw.stats === undefined ? {} : raw.stats;
  if (!isRecord(stats)) throw new Corrupt();
  return {
    resources: decimalRecord(raw.resources, RESOURCE_IDS),
    generators: decimalRecord(raw.generators, GENERATOR_IDS),
    upgrades: idList(raw.upgrades, UPGRADE_IDS),
    projects: idList(raw.projects, PROJECT_IDS),
    milestones: idList(raw.milestones, MILESTONE_IDS),
    unlocked: {
      eras: idList(unlocked.eras, ERA_IDS),
      generators: idList(unlocked.generators, GENERATOR_IDS),
      upgrades: idList(unlocked.upgrades, UPGRADE_IDS),
      projects: idList(unlocked.projects, PROJECT_IDS),
    },
    stats: {
      playTimeSeconds: seconds(stats.playTimeSeconds),
      starsProduced: decimalOr(stats.starsProduced, fresh.stats.starsProduced),
    },
    prestige: decodePrestige(raw.prestige),
  };
}

/**
 * Sobre de la versión actual → datos del juego, o null si no se puede usar. Es la única
 * barrera contra datos malos: repara lo que se puede reparar sin inventar progreso (ids
 * desconocidos, registros y constantes incompletos, prestige faltante) y rechaza solo
 * estructura faltante o números corruptos.
 */
export function decodeSave(raw: unknown): LoadedSave | null {
  if (!isRecord(raw)) return null;
  const { sequence, savedAt } = raw;
  if (!Number.isInteger(sequence) || (sequence as number) < 0) return null;
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null;
  let state: GameState;
  try {
    state = decodeState(raw.state);
  } catch (error) {
    if (error instanceof Corrupt) return null;
    throw error;
  }
  if (!isStateValid(state)) return null;
  state = updateProgress(state);
  const pendingEvents = idList(raw.pendingEvents, MILESTONE_IDS).filter(
    (id) => state.milestones.includes(id) && MILESTONES[id].event !== undefined,
  );
  return { state, pendingEvents, sequence: sequence as number, savedAt };
}
```

`src/persistence/migrations.ts` se crea completo en la Task 5; para que esta tarea compile, crearlo ahora con lo mínimo:

```ts
/** Versión del formato de guardado que escribe esta app. */
export const CURRENT_SAVE_VERSION = 1;
```

`src/persistence/index.ts`:

```ts
export { createMemoryStorage, type KeyValueStorage } from './storage';
export {
  decodeSave,
  encodeSave,
  parseDecimal,
  type LoadedSave,
  type SaveData,
  type SaveEnvelope,
  type SaveMeta,
} from './serialize';
export { CURRENT_SAVE_VERSION } from './migrations';
```

- [ ] **Step 5: Correr**

Run: `npx jest src/persistence` y `npm run typecheck`
Expected: PASS. Si `parseDecimal` rechaza alguno de los strings de "accepts" porque break_eternity no lo devuelve idéntico, cambiar el caso del test por `D(valor).toString()` del valor equivalente (lo que importa es que lo que escribe `encodeSave` vuelva exacto, y eso lo cubre el round-trip).

- [ ] **Step 6: Commit**

```bash
npx prettier --write src/persistence/storage.ts src/persistence/storage.test.ts src/persistence/serialize.ts src/persistence/serialize.test.ts src/persistence/migrations.ts src/persistence/index.ts
git add src/persistence/storage.ts src/persistence/storage.test.ts src/persistence/serialize.ts src/persistence/serialize.test.ts src/persistence/migrations.ts src/persistence/index.ts
git commit -m "feat(persistence): serialize saves and repair old or partial ones on load

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Migraciones y fixture v1

**Files:**
- Modify: `src/persistence/migrations.ts`, `src/persistence/index.ts`
- Create: `src/persistence/migrations.test.ts`, `src/persistence/__fixtures__/save-v1.json`

- [ ] **Step 1: Fixture**

`src/persistence/__fixtures__/save-v1.json` (fijo: **no se regenera nunca**; las versiones futuras tienen que seguir cargándolo):

```json
{
  "saveVersion": 1,
  "sequence": 7,
  "savedAt": 1764892800000,
  "state": {
    "resources": {
      "energy": "1234.5",
      "quark": "321",
      "hadron": "150",
      "hydrogen": "42",
      "helium": "0",
      "atom": "0",
      "gas": "0",
      "star": "0",
      "carbon": "0",
      "oxygen": "0",
      "heavyElement": "0"
    },
    "generators": {
      "fluctuation": "25",
      "quarkField": "10",
      "confinement": "5",
      "protonCapture": "2",
      "heliumSynthesis": "0",
      "recombination": "0",
      "gasCloud": "0",
      "stellarCollapse": "0",
      "tripleAlpha": "0",
      "oxygenFusion": "0",
      "supernova": "0"
    },
    "upgrades": ["strongerFluctuations"],
    "projects": [],
    "milestones": ["quantumVacuum", "firstQuark", "firstHadron", "firstThreeMinutes"],
    "unlocked": {
      "eras": ["quantum", "nucleosynthesis"],
      "generators": ["fluctuation", "quarkField", "confinement", "protonCapture"],
      "upgrades": ["strongerFluctuations"],
      "projects": []
    },
    "stats": { "playTimeSeconds": 900.5, "starsProduced": "0" },
    "prestige": {
      "singularities": "3",
      "totalSingularities": "12",
      "crunches": 2,
      "lifetimeSeconds": 20000,
      "constants": {
        "active": { "gravity": 1, "fineStructure": 0, "darkEnergy": 0 },
        "pending": { "gravity": 2, "fineStructure": -1, "darkEnergy": 0 }
      },
      "unlockedConstants": ["gravity", "fineStructure"],
      "permanentUpgrades": ["quantumFoam", "eternalInflation"]
    }
  },
  "pendingEvents": []
}
```

- [ ] **Step 2: Tests que fallan**

`src/persistence/migrations.test.ts`:

```ts
import fixtureV1 from './__fixtures__/save-v1.json';
import { CURRENT_SAVE_VERSION, migrate } from './migrations';
import { decodeSave } from './serialize';

describe('migrate', () => {
  it('passes a current save through unchanged', () => {
    const raw = { saveVersion: CURRENT_SAVE_VERSION, x: 1 };
    expect(migrate(raw)).toBe(raw);
  });

  it.each([
    null,
    'x',
    [],
    {},
    { saveVersion: 0 },
    { saveVersion: 1.5 },
    { saveVersion: '1' },
    { saveVersion: CURRENT_SAVE_VERSION + 1 },
  ])('rejects %p', (raw) => {
    expect(migrate(raw)).toBeNull();
  });

  it('applies migrations in sequence up to the current version', () => {
    const migrations = {
      1: (e: Record<string, unknown>) => ({ ...e, a: true }),
      2: (e: Record<string, unknown>) => ({ ...e, b: e.a === true }),
    };
    expect(migrate({ saveVersion: 1 }, migrations, 3)).toEqual({ saveVersion: 3, a: true, b: true });
  });

  it('rejects a save when a migration is missing or throws', () => {
    expect(migrate({ saveVersion: 1 }, {}, 2)).toBeNull();
    const boom = {
      1: () => {
        throw new Error('boom');
      },
    };
    expect(migrate({ saveVersion: 1 }, boom, 2)).toBeNull();
  });
});

describe('save v1 fixture', () => {
  it('still loads with the current code', () => {
    const migrated = migrate(JSON.parse(JSON.stringify(fixtureV1)));
    const loaded = decodeSave(migrated)!;
    expect(loaded).not.toBeNull();
    expect(loaded.sequence).toBe(7);
    expect(loaded.state.resources.energy.eq(1234.5)).toBe(true);
    expect(loaded.state.generators.fluctuation.eq(25)).toBe(true);
    expect(loaded.state.prestige.crunches).toBe(2);
    expect(loaded.state.prestige.singularities.eq(3)).toBe(true);
    expect(loaded.state.prestige.constants.pending.fineStructure).toBe(-1);
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam', 'eternalInflation']);
    expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
  });
});
```

Si TypeScript se queja del import de JSON, verificar que `resolveJsonModule` esté activo (lo trae `expo/tsconfig.base`; `src/i18n` ya importa JSON).

- [ ] **Step 3: Correr y ver que fallan**

Run: `npx jest src/persistence/migrations.test.ts`
Expected: FAIL (`migrate` no existe).

- [ ] **Step 4: Implementar**

`src/persistence/migrations.ts`:

```ts
/** Versión del formato de guardado que escribe esta app. */
export const CURRENT_SAVE_VERSION = 1;

export type SaveMigration = (envelope: Record<string, unknown>) => Record<string, unknown>;

/**
 * `MIGRATIONS[n]` convierte un sobre de la versión n en uno de la n + 1 (sobre JSON
 * parseado, antes de `decodeSave`). Al cambiar el formato: subir CURRENT_SAVE_VERSION,
 * agregar la migración y un fixture nuevo; los fixtures viejos no se tocan.
 */
export const MIGRATIONS: Readonly<Record<number, SaveMigration>> = {};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Lleva un sobre a la versión actual; null si la versión es inválida, futura o falla. */
export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, SaveMigration>> = MIGRATIONS,
  current: number = CURRENT_SAVE_VERSION,
): Record<string, unknown> | null {
  if (!isRecord(raw)) return null;
  const version = raw.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return null;
  if (version < 1 || version > current) return null;
  let envelope = raw;
  try {
    for (let v = version; v < current; v++) {
      const step = migrations[v];
      if (!step) return null;
      envelope = { ...step(envelope), saveVersion: v + 1 };
    }
  } catch {
    return null;
  }
  return envelope;
}
```

`src/persistence/index.ts`: cambiar la línea de migrations por
`export { CURRENT_SAVE_VERSION, migrate } from './migrations';`

- [ ] **Step 5: Correr**

Run: `npx jest src/persistence` y `npm run typecheck` → PASS.

- [ ] **Step 6: Commit**

```bash
npx prettier --write src/persistence/migrations.ts src/persistence/migrations.test.ts src/persistence/index.ts
git add src/persistence/migrations.ts src/persistence/migrations.test.ts src/persistence/index.ts src/persistence/__fixtures__/save-v1.json
git commit -m "feat(persistence): add save migrations and a fixed v1 save fixture

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Slots rotativos

**Files:**
- Create: `src/persistence/save-slots.ts`, `src/persistence/save-slots.test.ts`
- Modify: `src/persistence/index.ts`, `src/persistence/serialize.ts` (`sequence` con `Number.isSafeInteger`)

- [ ] **Step 1: Tests que fallan**

`src/persistence/save-slots.test.ts`:

```ts
import { D } from '@/engine';
import { makeState } from '@/engine/testing';
import * as serialize from './serialize';
import { createMemoryStorage } from './storage';
import { CORRUPT_KEY, FUTURE_KEY, SLOT_KEYS, loadGame, saveGame } from './save-slots';

const withEnergy = (energy: number) => makeState({ resources: { energy } });
const save = (storage: ReturnType<typeof createMemoryStorage>, energy: number, now = 1000) =>
  saveGame(storage, { state: withEnergy(energy), pendingEvents: [] }, now);

describe('saveGame / loadGame', () => {
  it('starts a new game when nothing was saved', () => {
    const r = loadGame(createMemoryStorage());
    expect(r.source).toBe('new');
    expect(r.corrupted).toBe(false);
    expect(r.corruptSlots).toEqual([]);
    expect(r.state.resources.energy.eq(0)).toBe(true);
  });

  it('alternates slots and loads the newest', () => {
    const storage = createMemoryStorage();
    expect(save(storage, 1)).toBe('a');
    expect(save(storage, 2)).toBe('b');
    expect(save(storage, 3)).toBe('a');
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.state.resources.energy.eq(3)).toBe(true);
    expect(r.sequence).toBe(3);
  });

  it('orders by sequence, not by the clock', () => {
    const storage = createMemoryStorage();
    save(storage, 1, 5000);
    save(storage, 2, 1000); // el reloj se atrasó
    expect(loadGame(storage).state.resources.energy.eq(2)).toBe(true);
  });

  it('keeps the savedAt and the pending events', () => {
    const storage = createMemoryStorage();
    const state = { ...withEnergy(1), milestones: ['lastScattering' as const] };
    saveGame(storage, { state, pendingEvents: ['lastScattering'] }, 4242);
    const r = loadGame(storage);
    expect(r.savedAt).toBe(4242);
    expect(r.pendingEvents).toEqual(['lastScattering']);
  });

  it('falls back to the other slot when the newest is corrupt', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    storage.set(SLOT_KEYS.b, '{"broken');
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.state.resources.energy.eq(1)).toBe(true);
    expect(r.corrupted).toBe(false);
    expect(r.corruptSlots).toEqual(['b']);
  });

  it('writes over a corrupt slot first', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    storage.set(SLOT_KEYS.b, 'garbage'); // el más nuevo, ilegible
    expect(save(storage, 3)).toBe('b');
    expect(loadGame(storage).state.resources.energy.eq(3)).toBe(true);
  });

  it('overwrites a rejected slot even if its raw sequence is the highest, and stays monotonic', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: 10 }));
    storage.set(SLOT_KEYS.b, JSON.stringify({ sequence: 11, state: 'nope' }));
    expect(save(storage, 2)).toBe('b');
    const r = loadGame(storage);
    expect(r.sequence).toBe(12);
    expect(r.state.resources.energy.eq(2)).toBe(true);
  });

  it('treats a sequence beyond the safe integers as invalid', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: 2 ** 53 }));
    const r = loadGame(storage);
    expect(r.corrupted).toBe(true);
    expect(r.corruptSlots).toEqual(['a']);
  });

  it('never throws when the storage does', () => {
    const base = createMemoryStorage({ [SLOT_KEYS.a]: 'x' });
    const badGet = {
      getString: () => {
        throw new Error('boom');
      },
      set: base.set,
    };
    expect(loadGame(badGet).source).toBe('new');
    const badSet = {
      getString: base.getString,
      set: () => {
        throw new Error('boom');
      },
    };
    expect(loadGame(badSet).corrupted).toBe(true);
  });

  it('refuses to write a state with corrupt numbers and leaves the slots intact', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const before = storage.getString(SLOT_KEYS.a);
    const bad = makeState({ resources: { energy: D(NaN) } });
    expect(saveGame(storage, { state: bad, pendingEvents: [] }, 1)).toBe('invalid');
    expect(storage.getString(SLOT_KEYS.a)).toBe(before);
    expect(storage.getString(SLOT_KEYS.b)).toBeUndefined();
  });

  it('treats a slot with corrupt numbers as corrupt', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    raw.state.resources.energy = 'NaN';
    storage.set(SLOT_KEYS.a, JSON.stringify(raw));
    expect(loadGame(storage).corruptSlots).toEqual(['a']);
  });

  it('starts over when both slots are corrupt and keeps a copy of both', () => {
    const storage = createMemoryStorage({ [SLOT_KEYS.a]: 'bad-a', [SLOT_KEYS.b]: 'bad-b' });
    const r = loadGame(storage);
    expect(r.source).toBe('new');
    expect(r.corrupted).toBe(true);
    expect(r.futureSave).toBe(false);
    expect(r.corruptSlots).toEqual(['a', 'b']);
    expect(JSON.parse(storage.getString(CORRUPT_KEY)!)).toEqual({ a: 'bad-a', b: 'bad-b' });
  });

  it('never overwrites an earlier corrupt copy', () => {
    const storage = createMemoryStorage({
      [SLOT_KEYS.a]: 'bad-a',
      [CORRUPT_KEY]: 'first-loss',
    });
    loadGame(storage);
    expect(storage.getString(CORRUPT_KEY)).toBe('first-loss');
  });

  it('keeps a copy of a rejected slot newer than the one that loaded', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    const bad = JSON.stringify({ sequence: 2, saveVersion: 1, state: 'nope' });
    storage.set(SLOT_KEYS.b, bad);
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.corrupted).toBe(false);
    expect(JSON.parse(storage.getString(CORRUPT_KEY)!)).toEqual({ b: bad });
  });

  it('does not keep a copy of an unreadable slot older than the loaded one', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, 'garbage');
    loadGame(storage);
    expect(storage.getString(CORRUPT_KEY)).toBeUndefined();
  });

  describe('future versions', () => {
    const futureRaw = (energy: number, sequence: number) => {
      const s = createMemoryStorage();
      save(s, energy);
      const raw = JSON.parse(s.getString(SLOT_KEYS.a)!);
      return JSON.stringify({ ...raw, saveVersion: 999, sequence });
    };

    it('is not corrupt: starts new, flags futureSave and keeps a copy', () => {
      const raw = futureRaw(1, 5);
      const storage = createMemoryStorage({ [SLOT_KEYS.a]: raw });
      const r = loadGame(storage);
      expect(r.source).toBe('new');
      expect(r.corrupted).toBe(false);
      expect(r.futureSave).toBe(true);
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(storage.getString(CORRUPT_KEY)).toBeUndefined();
    });

    it('keeps the copy of the newest future slot and replaces only with a newer one', () => {
      const old = futureRaw(1, 5);
      const newer = futureRaw(2, 9);
      const storage = createMemoryStorage({ [SLOT_KEYS.a]: newer, [SLOT_KEYS.b]: old });
      loadGame(storage);
      expect(storage.getString(FUTURE_KEY)).toBe(newer);
      const storage2 = createMemoryStorage({ [SLOT_KEYS.a]: old, [FUTURE_KEY]: newer });
      loadGame(storage2);
      expect(storage2.getString(FUTURE_KEY)).toBe(newer);
      const storage3 = createMemoryStorage({ [SLOT_KEYS.a]: newer, [FUTURE_KEY]: old });
      loadGame(storage3);
      expect(storage3.getString(FUTURE_KEY)).toBe(newer);
    });

    it('still loads the valid slot next to a future one', () => {
      const other = createMemoryStorage();
      save(other, 7);
      save(other, 8); // slot b válido
      const storage = createMemoryStorage({
        [SLOT_KEYS.a]: futureRaw(1, 5),
        [SLOT_KEYS.b]: other.getString(SLOT_KEYS.b)!,
      });
      const r = loadGame(storage);
      expect(r.source).toBe('b');
      expect(r.futureSave).toBe(true);
    });

    it('saveGame rotates over a future slot once it is copied to FUTURE_KEY', () => {
      const raw = futureRaw(1, 50);
      const other = createMemoryStorage();
      save(other, 1);
      save(other, 2); // slot b válido con sequence 2
      const storage = createMemoryStorage({
        [SLOT_KEYS.a]: raw,
        [SLOT_KEYS.b]: other.getString(SLOT_KEYS.b)!,
      });
      expect(save(storage, 3)).toBe('a');
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(save(storage, 4)).toBe('b');
      expect(save(storage, 5)).toBe('a');
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(loadGame(storage).state.resources.energy.eq(5)).toBe(true);
    });

    it('saveGame never overwrites a future slot that could not be copied', () => {
      const raw = futureRaw(1, 5);
      const base = createMemoryStorage({ [SLOT_KEYS.a]: raw });
      const noCopy = {
        getString: base.getString,
        set: (k: string, v: string) => {
          if (k === FUTURE_KEY) throw new Error('boom');
          base.set(k, v);
        },
      };
      expect(save(noCopy as never, 2)).toBe('b');
      expect(save(noCopy as never, 3)).toBe('b');
      expect(base.getString(SLOT_KEYS.a)).toBe(raw);
      base.set(SLOT_KEYS.b, futureRaw(1, 6));
      expect(save(noCopy as never, 4)).toBe('future');
    });
  });

  it('reports unexpected exceptions in errors but not plain rejections', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, '{"broken');
    expect(loadGame(storage).errors).toEqual([]);
    const spy = jest.spyOn(serialize, 'decodeSave').mockImplementation(() => {
      throw new Error('engine blew up');
    });
    try {
      const r = loadGame(storage);
      expect(r.corruptSlots).toEqual(['a', 'b']);
      expect(r.errors).toHaveLength(1);
      expect(String(r.errors[0])).toContain('engine blew up');
    } finally {
      spy.mockRestore();
    }
    const badGet = {
      getString: () => {
        throw new Error('io');
      },
      set: () => {},
    };
    expect(loadGame(badGet).errors).toHaveLength(2);
  });

  it('ignores unsafe raw sequences so the next sequence stays a safe integer', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, JSON.stringify({ sequence: Number.MAX_SAFE_INTEGER, state: 'x' }));
    expect(save(storage, 2)).toBe('b');
    expect(Number.isSafeInteger(loadGame(storage).sequence)).toBe(true);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.b)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: Number.MAX_SAFE_INTEGER }));
    expect(loadGame(storage).corruptSlots).toEqual(['a']);
  });

  it('round-trips a whole game through the storage', () => {
    const storage = createMemoryStorage();
    const state = makeState({ resources: { energy: D('1e500') }, generators: { fluctuation: 3 } });
    saveGame(storage, { state, pendingEvents: [] }, 1);
    const loaded = loadGame(storage).state;
    expect(loaded.resources.energy.eq(D('1e500'))).toBe(true);
    expect(loaded.generators.fluctuation.eq(3)).toBe(true);
    expect(loaded.unlocked).toEqual(state.unlocked);
  });
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/persistence/save-slots.test.ts`
Expected: FAIL ("Cannot find module './save-slots'").

- [ ] **Step 3: Implementar**

`src/persistence/save-slots.ts`:

```ts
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
  /** Excepciones inesperadas al leer (storage, engine); no incluye rechazos normales. */
  errors: unknown[];
}

type SlotRead =
  | { kind: 'empty' }
  | { kind: 'corrupt'; raw: string | undefined; rawSeq: number; error?: unknown }
  | { kind: 'future'; raw: string; rawSeq: number }
  | { kind: 'ok'; save: LoadedSave; rawSeq: number };

/** `sequence` crudo si es entero seguro y menor que el máximo (así `+ 1` sigue siendo seguro). */
function rawSequence(parsed: unknown): number {
  const seq = isRecord(parsed) ? parsed.sequence : undefined;
  return typeof seq === 'number' && Number.isSafeInteger(seq) && seq < Number.MAX_SAFE_INTEGER
    ? seq
    : -Infinity;
}

function rawSequenceOfString(raw: string | undefined): number {
  if (raw === undefined) return -Infinity;
  try {
    return rawSequence(JSON.parse(raw));
  } catch {
    return -Infinity;
  }
}

/** Nunca tira. Un rechazo normal es `corrupt` sin `error`; una excepción inesperada lo guarda. */
function readSlot(storage: KeyValueStorage, slot: SlotId): SlotRead {
  let raw: string | undefined;
  try {
    raw = storage.getString(SLOT_KEYS[slot]);
  } catch (error) {
    return { kind: 'corrupt', raw: undefined, rawSeq: -Infinity, error };
  }
  if (raw === undefined) return { kind: 'empty' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'corrupt', raw, rawSeq: -Infinity };
  }
  const rawSeq = rawSequence(parsed);
  const version = isRecord(parsed) ? parsed.saveVersion : undefined;
  if (typeof version === 'number' && Number.isInteger(version) && version > CURRENT_SAVE_VERSION) {
    return { kind: 'future', raw, rawSeq };
  }
  try {
    const save = decodeSave(migrate(parsed));
    return save ? { kind: 'ok', save, rawSeq } : { kind: 'corrupt', raw, rawSeq };
  } catch (error) {
    return { kind: 'corrupt', raw, rawSeq, error };
  }
}

/**
 * Copia el crudo del slot futuro de mayor sequence a FUTURE_KEY. Regla: se escribe si la
 * clave está vacía o si el candidato tiene mayor sequence que la copia guardada; así la
 * copia siempre es el guardado futuro más nuevo visto y nunca se pierde uno por otro viejo.
 * Nunca tira. Devuelve la sequence de la copia que quedó guardada (-Infinity si no hay).
 */
function preserveFuture(
  storage: KeyValueStorage,
  futures: { raw: string; rawSeq: number }[],
): number {
  try {
    if (futures.length > 0) {
      const top = futures.reduce((m, f) => (f.rawSeq > m.rawSeq ? f : m));
      const stored = storage.getString(FUTURE_KEY);
      if (
        stored === undefined ||
        (stored !== top.raw && top.rawSeq > rawSequenceOfString(stored))
      ) {
        storage.set(FUTURE_KEY, top.raw);
      }
    }
    return rawSequenceOfString(storage.getString(FUTURE_KEY));
  } catch {
    return -Infinity; // sin copia confirmada
  }
}

/**
 * Escribe en el slot más viejo (o vacío, o rechazado). Un slot de versión futura solo es
 * pisable si su crudo ya quedó copiado y confirmado en FUTURE_KEY; si no, no se toca.
 * Devuelve el slot escrito, o la causa de que no se escribió:
 * - `'future'`: ambos slots son futuros sin copia confirmada (esperado, no es un bug).
 * - `'invalid'`: el estado no pasa `decodeSave` (bug: no se pisa un guardado bueno con datos
 *   corruptos; el llamador debe reportarlo).
 * La `sequence` nueva sale del máximo crudo + 1, así que es monótona aunque un slot esté rechazado.
 * Si `storage.set` lanza, el error se propaga (el llamador lo captura).
 */
export function saveGame(
  storage: KeyValueStorage,
  data: SaveData,
  now: number,
): SlotId | 'future' | 'invalid' {
  const reads = { a: readSlot(storage, 'a'), b: readSlot(storage, 'b') };
  const futures = [reads.a, reads.b].flatMap((r) => (r.kind === 'future' ? [r] : []));
  const copied = futures.length > 0 ? preserveFuture(storage, futures) : -Infinity;
  const effective = (r: SlotRead) =>
    r.kind === 'ok'
      ? r.save.sequence
      : r.kind === 'future'
        ? copied >= r.rawSeq && r.rawSeq > -Infinity
          ? -Infinity
          : Infinity
        : -Infinity;
  const effA = effective(reads.a);
  const effB = effective(reads.b);
  if (effA === Infinity && effB === Infinity) return 'future';
  const target: SlotId = effA <= effB ? 'a' : 'b';
  const rawSeq = (r: SlotRead) => (r.kind === 'empty' ? -Infinity : r.rawSeq);
  const sequence = Math.max(rawSeq(reads.a), rawSeq(reads.b), 0) + 1;
  const json = JSON.stringify(encodeSave(data, { sequence, savedAt: now }));
  if (decodeSave(JSON.parse(json)) === null) return 'invalid';
  storage.set(SLOT_KEYS[target], json);
  return target;
}

function newGame(
  corrupted: boolean,
  futureSave: boolean,
  corruptSlots: SlotId[],
  errors: unknown[],
): LoadResult {
  return {
    state: createInitialState(),
    pendingEvents: [],
    sequence: 0,
    savedAt: 0,
    source: 'new',
    corrupted,
    futureSave,
    corruptSlots,
    errors,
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
  const errors = reads.flatMap((r) =>
    r.read.kind === 'corrupt' && r.read.error !== undefined ? [r.read.error] : [],
  );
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
  if (best)
    return { ...best.save, source: best.slot, corrupted: false, futureSave, corruptSlots, errors };
  return newGame(corruptSlots.length > 0, futureSave, corruptSlots, errors);
}
```

`src/persistence/index.ts`, agregar:
`export { CORRUPT_KEY, FUTURE_KEY, SLOT_KEYS, loadGame, saveGame, type LoadResult, type SlotId } from './save-slots';`

Nota: `saveGame` devuelve `SlotId | 'future' | 'invalid'` (`'future'`: ambos slots futuros sin copia confirmada, esperado; `'invalid'`: el estado no pasa `decodeSave`, bug a reportar). `LoadResult` suma `futureSave` y `errors` (excepciones inesperadas). `save_corrupt` es un JSON `{"a"?,"b"?}`; un slot futuro solo es pisable si ya está copiado en `save_future`.

- [ ] **Step 4: Correr**

Run: `npx jest src/persistence` y `npm run typecheck` → PASS.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/persistence/save-slots.ts src/persistence/save-slots.test.ts src/persistence/index.ts
git add src/persistence/save-slots.ts src/persistence/save-slots.test.ts src/persistence/index.ts src/persistence/serialize.ts
git commit -m "feat(persistence): rotate two save slots and keep a copy of unrecoverable saves

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Ajustes persistidos y `currentLanguage`

**Files:**
- Create: `src/i18n/languages.ts`, `src/persistence/settings.ts`, `src/persistence/settings.test.ts`
- Modify: `src/i18n/index.ts`, `src/i18n/index.test.ts`, `src/hooks/use-format.ts`, `src/screens/settings/index.tsx`, `src/persistence/index.ts`

- [ ] **Step 1: Tests que fallan**

`src/persistence/settings.test.ts`:

```ts
import { createMemoryStorage } from './storage';
import { SETTINGS_KEY, loadSettings, saveSettings } from './settings';

describe('settings', () => {
  it('is empty when nothing was saved', () => {
    expect(loadSettings(createMemoryStorage())).toEqual({});
  });

  it('round-trips the language', () => {
    const storage = createMemoryStorage();
    saveSettings(storage, { language: 'es' });
    expect(loadSettings(storage)).toEqual({ language: 'es' });
  });

  it.each(['{broken', '[]', '"es"', '{"language":"fr"}', '{"language":3}'])(
    'ignores invalid content %p',
    (raw) => {
      expect(loadSettings(createMemoryStorage({ [SETTINGS_KEY]: raw }))).toEqual({});
    },
  );
});
```

En `src/i18n/index.test.ts`, importar `currentLanguage` y agregar:

```ts
  it('setLanguage applies synchronously and currentLanguage reflects it', () => {
    void setLanguage('es');
    expect(i18n.language).toBe('es');
    expect(currentLanguage()).toBe('es');
    void setLanguage('en');
    expect(currentLanguage()).toBe('en');
  });
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/persistence/settings.test.ts src/i18n/index.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar**

`src/i18n/languages.ts` (sin dependencias, para que la persistencia no arrastre `expo-localization`):

```ts
export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return SUPPORTED_LANGUAGES.includes(value as Language);
}
```

`src/i18n/index.ts`:
- Reemplazar las dos líneas de `SUPPORTED_LANGUAGES`/`Language` por
  `export { SUPPORTED_LANGUAGES, isLanguage, type Language } from './languages';` y un `import type { Language } from './languages';`.
- En `init`, agregar `initAsync: false,` (con recursos en memoria, el init y `changeLanguage` quedan síncronos: el idioma guardado se aplica antes del primer render).
- Cambiar el comentario de `setLanguage` a "Cambia el idioma de toda la app (no lo persiste: ver `persistLanguage` en `@/store/persistence`)."
- Agregar:

```ts
/** Idioma activo, normalizado a uno soportado. */
export function currentLanguage(): Language {
  return i18n.language?.startsWith('es') ? 'es' : 'en';
}
```

`src/persistence/settings.ts`:

```ts
import { isLanguage, type Language } from '@/i18n/languages';
import { isRecord } from './serialize';
import type { KeyValueStorage } from './storage';

export const SETTINGS_KEY = 'settings';

/** Preferencias del jugador, independientes de la partida. */
export interface Settings {
  language?: Language;
}

/** Nunca tira: un contenido roto da ajustes vacíos. */
export function loadSettings(storage: KeyValueStorage): Settings {
  const raw = storage.getString(SETTINGS_KEY);
  if (raw === undefined) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    return isLanguage(parsed.language) ? { language: parsed.language } : {};
  } catch {
    return {};
  }
}

export function saveSettings(storage: KeyValueStorage, settings: Settings): void {
  storage.set(SETTINGS_KEY, JSON.stringify(settings));
}
```

`src/persistence/index.ts`, agregar: `export { SETTINGS_KEY, loadSettings, saveSettings, type Settings } from './settings';`

`src/hooks/use-format.ts`:

```ts
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decimal } from '@/engine';
import { currentLanguage } from '@/i18n';
import { formatNumber, type RoundingMode } from '@/utils/format-number';

/** Devuelve una función que formatea Decimals con el separador del idioma actual. */
export function useFormat(): (value: Decimal, rounding?: RoundingMode) => string {
  // Suscribe el componente a los cambios de idioma.
  useTranslation();
  const separator = currentLanguage() === 'es' ? ',' : '.';
  return useCallback(
    (value: Decimal, rounding?: RoundingMode) => formatNumber(value, separator, rounding),
    [separator],
  );
}
```

`src/screens/settings/index.tsx`: `const { t } = useTranslation();` y `const current = currentLanguage();` (importar `currentLanguage` de `@/i18n`, quitar `type Language` si queda sin uso). La persistencia del idioma se conecta en la Task 11.

- [ ] **Step 4: Correr**

Run: `npm test` y `npm run typecheck` → PASS.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/i18n/languages.ts src/i18n/index.ts src/i18n/index.test.ts src/persistence/settings.ts src/persistence/settings.test.ts src/persistence/index.ts src/hooks/use-format.ts src/screens/settings/index.tsx
git add src/i18n/languages.ts src/i18n/index.ts src/i18n/index.test.ts src/persistence/settings.ts src/persistence/settings.test.ts src/persistence/index.ts src/hooks/use-format.ts src/screens/settings/index.tsx
git commit -m "feat(persistence): store settings apart from the game and centralize currentLanguage

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Avisos offline, `applyOffline` y `bootstrap`

**Files:**
- Create: `src/store/notices.ts`, `src/store/notices.test.ts`, `src/store/bootstrap.ts`, `src/store/bootstrap.test.ts`
- Modify: `src/store/game-store.ts`, `src/store/game-store.test.ts`

- [ ] **Step 1: Tests que fallan**

`src/store/notices.test.ts`:

```ts
import { D, type OfflineSummary } from '@/engine';
import {
  OFFLINE_NOTICE_MIN_SECONDS,
  isModalNotice,
  noticesFromPendingEvents,
  offlineNotices,
  pendingEventsOf,
  type Notice,
} from './notices';

const summary = (patch: Partial<OfflineSummary> = {}): OfflineSummary => ({
  seconds: 3600,
  absentSeconds: 3600,
  efficiency: D(0.5),
  gains: { energy: D(10) },
  eras: ['nucleosynthesis'],
  milestones: ['firstThreeMinutes', 'lastScattering'],
  ...patch,
});

describe('offlineNotices', () => {
  it('nothing when no time was credited', () => {
    expect(offlineNotices(summary({ seconds: 0, eras: [], milestones: [] }))).toEqual([]);
  });

  it('short absences become plain notices', () => {
    const notices = offlineNotices(summary({ seconds: OFFLINE_NOTICE_MIN_SECONDS - 1 }));
    expect(notices).toEqual([
      { kind: 'era', id: 'nucleosynthesis' },
      { kind: 'milestone', id: 'firstThreeMinutes' },
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });

  it('long absences show the summary and then only the event milestones', () => {
    const s = summary();
    expect(offlineNotices(s)).toEqual([
      { kind: 'offline', summary: s },
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });
});

describe('isModalNotice', () => {
  it.each<[Notice, boolean]>([
    [{ kind: 'offline', summary: summary() }, true],
    [{ kind: 'saveCorrupted' }, true],
    [{ kind: 'milestone', id: 'lastScattering' }, true],
    [{ kind: 'milestone', id: 'firstQuark' }, false],
    [{ kind: 'era', id: 'stellar' }, false],
    [{ kind: 'crunch', gain: D(3), crunch: 1 }, false],
  ])('%p → %p', (notice, expected) => {
    expect(isModalNotice(notice)).toBe(expected);
  });
});

describe('pending events', () => {
  it('keeps only milestone notices with an event, in order', () => {
    const notices: Notice[] = [
      { kind: 'milestone', id: 'firstQuark' },
      { kind: 'milestone', id: 'firstWorld' },
      { kind: 'offline', summary: summary() },
      { kind: 'milestone', id: 'lastScattering' },
    ];
    expect(pendingEventsOf(notices)).toEqual(['firstWorld', 'lastScattering']);
  });

  it('restores them as milestone notices', () => {
    expect(noticesFromPendingEvents(['lastScattering'])).toEqual([
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });
});
```

(`firstWorld` es el hito con evento `mvpComplete` y `lastScattering` el de `recombination`; si el contenido cambia, el test los lee de `MILESTONES`.)

`src/store/bootstrap.test.ts`:

```ts
import { OFFLINE_CAP_SECONDS } from '@/engine';
import { makeState } from '@/engine/testing';
import { SLOT_KEYS, createMemoryStorage, saveGame } from '@/persistence';
import { bootstrap } from './bootstrap';

const producing = () => makeState({ generators: { fluctuation: 10 } });

function storageWith(state = producing(), savedAt = 0, pendingEvents: any[] = []) {
  const storage = createMemoryStorage();
  saveGame(storage, { state, pendingEvents }, savedAt);
  return storage;
}

describe('bootstrap', () => {
  it('starts a new game with no notices on first launch', () => {
    const r = bootstrap(createMemoryStorage(), 123);
    expect(r.notices).toEqual([]);
    expect(r.game.resources.energy.eq(0)).toBe(true);
    expect(r.corruptSlots).toEqual([]);
  });

  it('credits the time since the save and shows the summary', () => {
    const r = bootstrap(storageWith(producing(), 0), 3600_000);
    expect(r.game.resources.energy.gt(0)).toBe(true);
    expect(r.notices[0]).toMatchObject({ kind: 'offline', summary: { seconds: 3600 } });
  });

  it('caps the credited time', () => {
    const r = bootstrap(storageWith(producing(), 0), 20 * 3600_000);
    expect(r.notices[0]).toMatchObject({ summary: { seconds: OFFLINE_CAP_SECONDS } });
  });

  it('credits nothing when the clock went backwards', () => {
    const state = producing();
    const r = bootstrap(storageWith(state, 10_000), 5_000);
    expect(r.game.resources.energy.eq(state.resources.energy)).toBe(true);
    expect(r.notices).toEqual([]);
  });

  it('short absences do not show the summary', () => {
    const r = bootstrap(storageWith(producing(), 0), 30_000);
    expect(r.notices.some((n) => n.kind === 'offline')).toBe(false);
  });

  it('orders notices: corrupted, summary, restored events, offline events', () => {
    const storage = createMemoryStorage({ [SLOT_KEYS.a]: 'garbage', [SLOT_KEYS.b]: 'garbage' });
    const r = bootstrap(storage, 1);
    expect(r.notices).toEqual([{ kind: 'saveCorrupted' }]);
    expect(r.corruptSlots).toEqual(['a', 'b']);

    const reached = makeState({ generators: { confinement: 1e9 } });
    const withEvent = { ...reached, milestones: [...reached.milestones, 'lastScattering' as const] };
    const r2 = bootstrap(storageWith(withEvent, 0, ['lastScattering']), 3600_000);
    expect(r2.notices[0].kind).toBe('offline');
    expect(r2.notices[1]).toEqual({ kind: 'milestone', id: 'lastScattering' });
  });
});
```

En `src/store/game-store.test.ts` (importar `simulateOffline` si hace falta):

```ts
describe('applyOffline', () => {
  it('credits offline production and queues the summary', () => {
    resetGameStore(makeState({ generators: { fluctuation: 10 } }));
    useGameStore.getState().applyOffline(3600);
    const { game, notices } = useGameStore.getState();
    expect(game.resources.energy.gt(0)).toBe(true);
    expect(notices[0]).toMatchObject({ kind: 'offline' });
  });

  it('does nothing for a non-positive absence', () => {
    const s = makeState({ generators: { fluctuation: 10 } });
    resetGameStore(s);
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().applyOffline(-10);
    expect(useGameStore.getState().game).toBe(s);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('reports a discarded offline tick', () => {
    resetGameStore(brokenState());
    useGameStore.getState().applyOffline(100);
    expect(reportError).toHaveBeenCalledWith('Discarded offline progress', { seconds: 100 });
  });

  it('follows the newest era when the absence opened one', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ generators: { confinement: 1e9 } }));
    useGameStore.getState().applyOffline(3600);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });
});

it('resetGameStore can restore queued notices', () => {
  resetGameStore(createInitialState(), [{ kind: 'saveCorrupted' }]);
  expect(useGameStore.getState().notices).toEqual([{ kind: 'saveCorrupted' }]);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/store`
Expected: FAIL.

- [ ] **Step 3: Implementar**

`src/store/notices.ts`:

```ts
import {
  MILESTONES,
  type Decimal,
  type EraId,
  type MilestoneId,
  type OfflineSummary,
  type ProgressEvents,
} from '@/engine';

/** Algo nuevo para mostrarle al jugador. */
export type Notice =
  | { kind: 'era'; id: EraId }
  | { kind: 'milestone'; id: MilestoneId }
  /** `crunch` = número de Big Crunch (identifica el aviso). */
  | { kind: 'crunch'; gain: Decimal; crunch: number }
  /** Resumen "Mientras no estabas…". */
  | { kind: 'offline'; summary: OfflineSummary }
  /** No se pudo cargar ningún guardado: se empezó de cero. */
  | { kind: 'saveCorrupted' };

/** Desde esta ausencia se muestra el resumen offline; antes, avisos comunes. */
export const OFFLINE_NOTICE_MIN_SECONDS = 60;

const hasEvent = (id: MilestoneId) => MILESTONES[id].event !== undefined;

export function noticesFromEvents(events: ProgressEvents): Notice[] {
  return [
    ...events.eras.map((id): Notice => ({ kind: 'era', id })),
    ...events.milestones.map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

/**
 * Avisos de una ausencia: si fue larga, el resumen (que ya lista eras e hitos) y después solo
 * los hitos con evento; si fue corta, avisos comunes.
 */
export function offlineNotices(summary: OfflineSummary): Notice[] {
  if (summary.seconds < OFFLINE_NOTICE_MIN_SECONDS) return noticesFromEvents(summary);
  return [
    { kind: 'offline', summary },
    ...summary.milestones.filter(hasEvent).map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

/** Los avisos que se muestran en el modal (el resto son toasts). */
export function isModalNotice(notice: Notice): boolean {
  if (notice.kind === 'offline' || notice.kind === 'saveCorrupted') return true;
  return notice.kind === 'milestone' && hasEvent(notice.id);
}

/** Hitos con evento todavía en cola: lo único de la cola que se guarda. */
export function pendingEventsOf(notices: readonly Notice[]): MilestoneId[] {
  return notices.flatMap((n) => (n.kind === 'milestone' && hasEvent(n.id) ? [n.id] : []));
}

export function noticesFromPendingEvents(ids: readonly MilestoneId[]): Notice[] {
  return ids.map((id): Notice => ({ kind: 'milestone', id }));
}
```

`src/store/game-store.ts`:
- Borrar el tipo `Notice` local y `noticesBetween`; importar
  `import { noticesFromEvents, offlineNotices, type Notice } from './notices';` y re-exportar `export type { Notice } from './notices';`.
- Donde se usaba `noticesBetween(prev, next)`, usar `noticesFromEvents(progressEvents(prev, next))`.
- Importar `simulateOffline` de `@/engine`.
- En `GameStore` agregar:

```ts
  /** Acredita una ausencia de `seconds` (reloj de pared) y encola sus avisos. */
  applyOffline: (seconds: number) => void;
```
- Implementación (dentro del objeto del store):

```ts
    applyOffline: (seconds) => {
      const prev = get().game;
      const result = simulateOffline(prev, seconds);
      if (result.discarded) {
        reportError('Discarded offline progress', { seconds });
        return;
      }
      if (result.state === prev) return;
      set({ game: result.state, notices: [...get().notices, ...offlineNotices(result.summary)] });
      if (result.summary.eras.length > 0) useUiStore.getState().followNewestEra();
    },
```
- `resetGameStore`:

```ts
/** Reemplaza la partida y la cola de avisos (carga de guardado y tests). */
export function resetGameStore(
  game: GameState = createInitialState(),
  notices: readonly Notice[] = [],
): void {
  lastTickDiscarded = false;
  useGameStore.setState({ game, notices });
}
```

`src/store/bootstrap.ts`:

```ts
import { simulateOffline, type GameState } from '@/engine';
import { loadGame, type KeyValueStorage, type SlotId } from '@/persistence';
import { noticesFromPendingEvents, offlineNotices, type Notice } from './notices';

export interface BootResult {
  game: GameState;
  notices: Notice[];
  /** Slots que no cargaron (se reportan). */
  corruptSlots: SlotId[];
  /** Excepciones inesperadas al leer los slots (se reportan). */
  errors: unknown[];
  /** Hay un guardado de versión futura (copiado en save_future; no se reporta). */
  futureSave: boolean;
  /** El tick offline dio números inválidos y se descartó (se reporta). */
  offlineDiscarded: boolean;
}

/**
 * Arranque: carga el guardado, acredita el tiempo desde que se guardó y arma la cola de
 * avisos (guardado corrupto → resumen offline → eventos restaurados → eventos offline).
 * Puro: el caller aplica el resultado y reporta.
 */
export function bootstrap(storage: KeyValueStorage, nowMs: number): BootResult {
  const loaded = loadGame(storage);
  // Reloj atrasado: (now − savedAt) < 0 y simulateOffline lo ignora.
  const away = loaded.source === 'new' ? 0 : (nowMs - loaded.savedAt) / 1000;
  const offline = simulateOffline(loaded.state, away);
  const fromOffline = offlineNotices(offline.summary);
  const notices: Notice[] = [
    ...(loaded.corrupted ? [{ kind: 'saveCorrupted' } as const] : []),
    ...fromOffline.filter((n) => n.kind === 'offline'),
    ...noticesFromPendingEvents(loaded.pendingEvents),
    ...fromOffline.filter((n) => n.kind !== 'offline'),
  ];
  return {
    game: offline.state,
    notices,
    corruptSlots: loaded.corruptSlots,
    errors: loaded.errors,
    futureSave: loaded.futureSave,
    offlineDiscarded: offline.discarded,
  };
}
```

`src/components/notice-host.tsx` importa `type Notice` de `@/store/game-store`: sigue funcionando por el re-export. Como `Notice` ahora tiene dos tipos más, `NoticeHost` no compila hasta la Task 9 si el `switch` es exhaustivo; con el código actual (cadena de `if` que termina en `MILESTONES[notice.id]`) TypeScript va a marcar `notice.id` en los tipos nuevos. Para que esta tarea compile sin adelantar la Task 9, agregar al principio de `NoticeHost`, después del `if (!notice …) return null;`:

```ts
  // Los avisos modales nuevos (offline, guardado corrupto) los muestra la Task 9.
  if (notice.kind === 'offline' || notice.kind === 'saveCorrupted') return null;
```

- [ ] **Step 4: Correr**

Run: `npm test` y `npm run typecheck` → PASS. (`offlineDiscarded` no se testea en `bootstrap`: un save que pasa `isStateValid` al cargar no produce un tick inválido; el descarte offline lo cubre el test de `applyOffline` del store.)

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/store/notices.ts src/store/notices.test.ts src/store/bootstrap.ts src/store/bootstrap.test.ts src/store/game-store.ts src/store/game-store.test.ts src/components/notice-host.tsx
git add src/store/notices.ts src/store/notices.test.ts src/store/bootstrap.ts src/store/bootstrap.test.ts src/store/game-store.ts src/store/game-store.test.ts src/components/notice-host.tsx
git commit -m "feat(store): bootstrap the game from saves and queue offline notices

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Un solo `<Modal>` con el resumen offline

**Files:**
- Create: `src/utils/format-duration.ts`, `src/utils/format-duration.test.ts`
- Modify: `src/components/notice-host.tsx`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Test de duración que falla**

`src/utils/format-duration.test.ts`:

```ts
import { durationParts } from './format-duration';

describe('durationParts', () => {
  it.each([
    [0, { key: 'seconds', hours: 0, minutes: 0, seconds: 0 }],
    [59.9, { key: 'seconds', hours: 0, minutes: 0, seconds: 59 }],
    [60, { key: 'minutes', hours: 0, minutes: 1, seconds: 0 }],
    [3599, { key: 'minutes', hours: 0, minutes: 59, seconds: 59 }],
    [3600, { key: 'hoursMinutes', hours: 1, minutes: 0, seconds: 0 }],
    [8 * 3600 + 125, { key: 'hoursMinutes', hours: 8, minutes: 2, seconds: 5 }],
  ])('%p s', (input, expected) => {
    expect(durationParts(input)).toEqual(expected);
  });
});
```

Run: `npx jest src/utils/format-duration.test.ts` → FAIL.

- [ ] **Step 2: Implementar la duración**

`src/utils/format-duration.ts`:

```ts
export interface DurationParts {
  /** Sufijo de la clave i18n `duration.*` a usar. */
  key: 'hoursMinutes' | 'minutes' | 'seconds';
  hours: number;
  minutes: number;
  seconds: number;
}

/** Descompone segundos (floor) y elige el formato: h + min, min, o s. */
export function durationParts(totalSeconds: number): DurationParts {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const key = hours > 0 ? 'hoursMinutes' : minutes > 0 ? 'minutes' : 'seconds';
  return { key, hours, minutes, seconds };
}
```

Run → PASS.

- [ ] **Step 3: Textos**

Con la herramienta Edit, agregar a `src/i18n/es.json` (después del bloque `notices`):

```json
  "offline": {
    "title": "Mientras no estabas…",
    "away": "Estuviste fuera {{value}}.",
    "capped": "El progreso sin conexión llega hasta {{value}}.",
    "efficiency": "Eficiencia sin conexión: {{value}} %",
    "gain": "+{{value}} {{resource}}",
    "nothing": "Tu universo todavía no producía nada.",
    "action": "Continuar"
  },
  "saveCorrupted": {
    "title": "No se pudo cargar tu partida",
    "body": "El guardado estaba dañado, así que empezó un universo nuevo. Perdón por las molestias.",
    "action": "Entendido"
  },
  "duration": {
    "hoursMinutes": "{{hours}} h {{minutes}} min",
    "minutes": "{{minutes}} min",
    "seconds": "{{seconds}} s"
  },
```

y a `src/i18n/en.json`, en el mismo lugar:

```json
  "offline": {
    "title": "While you were away…",
    "away": "You were away for {{value}}.",
    "capped": "Offline progress is capped at {{value}}.",
    "efficiency": "Offline efficiency: {{value}}%",
    "gain": "+{{value}} {{resource}}",
    "nothing": "Your universe wasn't producing anything yet.",
    "action": "Continue"
  },
  "saveCorrupted": {
    "title": "Your save could not be loaded",
    "body": "The save data was damaged, so a new universe has begun. Sorry about that.",
    "action": "Got it"
  },
  "duration": {
    "hoursMinutes": "{{hours}} h {{minutes}} min",
    "minutes": "{{minutes}} min",
    "seconds": "{{seconds}} s"
  },
```

- [ ] **Step 4: Reescribir `NoticeHost`**

`src/components/notice-host.tsx` completo (los estilos existentes se conservan; se agregan `list`, `line`, `listTitle`, `scroll`):

```tsx
import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/use-format';
import { MILESTONES, OFFLINE_CAP_SECONDS, RESOURCE_IDS, type OfflineSummary } from '@/engine';
import { useGameStore, type Notice } from '@/store/game-store';
import { isModalNotice } from '@/store/notices';
import { colors, radius, spacing } from '@/theme';
import { durationParts } from '@/utils/format-duration';

const TOAST_MS = 3500;
/** Con lector de pantalla, más tiempo para llegar al toast (WCAG 2.2.1). */
const TOAST_SCREEN_READER_MS = 10_000;
/** Alto del header de las tabs (estándar de cada plataforma), para que el toast no lo tape. */
const HEADER_OFFSET = Platform.select({ ios: 44, default: 56 });

/** Clave estable por aviso: al cambiar de aviso se remonta el contenido. */
function noticeKey(notice: Notice): string {
  switch (notice.kind) {
    case 'era':
    case 'milestone':
      return `${notice.kind}:${notice.id}`;
    case 'crunch':
      return `crunch:${notice.crunch}`;
    case 'offline':
      return `offline:${notice.summary.absentSeconds}`;
    case 'saveCorrupted':
      return 'saveCorrupted';
  }
}

export function NoticeHost() {
  // Referencia guardada en la cola: no cambia hasta que se descarta, así que no re-renderiza a 10 Hz.
  const notice = useGameStore((s) => s.notices[0]);
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  // Con Ajustes abierto la cola espera: en iOS ese modal nativo taparía al nuestro.
  const pathname = usePathname();
  const shown = pathname === '/settings' ? undefined : notice;
  const modal = shown && isModalNotice(shown) ? shown : undefined;
  const toast = shown && !isModalNotice(shown) ? shown : undefined;

  // Un solo <Modal> montado que cambia de contenido: dos <Modal> seguidos fallan en iOS.
  return (
    <>
      <Modal
        transparent
        visible={modal !== undefined}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => modal && dismissNotice(modal)}
      >
        {modal && <ModalContent key={noticeKey(modal)} notice={modal} />}
      </Modal>
      {toast && <ToastFor key={noticeKey(toast)} notice={toast} />}
    </>
  );
}

function ToastFor({ notice }: { notice: Notice }) {
  const { t } = useTranslation();
  const format = useFormat();
  if (notice.kind === 'era') {
    return <Toast notice={notice} text={t('notices.era', { value: t(`era.${notice.id}.name`) })} />;
  }
  if (notice.kind === 'crunch') {
    return (
      <Toast
        notice={notice}
        text={t('notices.crunch', { value: format(notice.gain) })}
        a11yText={t('notices.crunchA11y', { value: format(notice.gain) })}
      />
    );
  }
  if (notice.kind === 'milestone') {
    return (
      <Toast
        notice={notice}
        text={t('notices.milestone', { value: t(`journal.${notice.id}.title`) })}
      />
    );
  }
  return null;
}

function ModalContent({ notice }: { notice: Notice }) {
  const { t } = useTranslation();
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const dismiss = () => dismissNotice(notice);
  if (notice.kind === 'offline') {
    return (
      <Dialog title={t('offline.title')} action={t('offline.action')} onAction={dismiss}>
        <OfflineBody summary={notice.summary} />
      </Dialog>
    );
  }
  if (notice.kind === 'saveCorrupted') {
    return (
      <Dialog title={t('saveCorrupted.title')} action={t('saveCorrupted.action')} onAction={dismiss}>
        <Text style={styles.body}>{t('saveCorrupted.body')}</Text>
      </Dialog>
    );
  }
  if (notice.kind === 'milestone') {
    const event = MILESTONES[notice.id].event;
    if (!event) return null;
    return (
      <Dialog title={t(`notices.${event}.title`)} action={t(`notices.${event}.action`)} onAction={dismiss}>
        <Text style={styles.body}>{t(`notices.${event}.body`)}</Text>
      </Dialog>
    );
  }
  return null;
}

function useDuration(): (seconds: number) => string {
  const { t } = useTranslation();
  return (seconds) => {
    const parts = durationParts(seconds);
    return t(`duration.${parts.key}`, {
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
    });
  };
}

function OfflineBody({ summary }: { summary: OfflineSummary }) {
  const { t } = useTranslation();
  const format = useFormat();
  const duration = useDuration();
  const gains = RESOURCE_IDS.flatMap((id) => {
    const gain = summary.gains[id];
    return gain ? [{ id, text: t('offline.gain', { value: format(gain), resource: t(`resource.${id}`) }) }] : [];
  });
  const percent = Math.round(summary.efficiency.toNumber() * 100);
  return (
    <ScrollView style={styles.scroll}>
      <Text style={styles.body}>{t('offline.away', { value: duration(summary.absentSeconds) })}</Text>
      {summary.absentSeconds > summary.seconds && (
        <Text style={styles.body}>{t('offline.capped', { value: duration(OFFLINE_CAP_SECONDS) })}</Text>
      )}
      <Text style={styles.body}>{t('offline.efficiency', { value: percent })}</Text>
      <View style={styles.list}>
        {gains.length === 0 ? (
          <Text style={styles.line}>{t('offline.nothing')}</Text>
        ) : (
          gains.map((g) => (
            <Text key={g.id} style={styles.line}>
              {g.text}
            </Text>
          ))
        )}
      </View>
      {summary.eras.map((id) => (
        <Text key={id} style={styles.line}>
          {t('notices.era', { value: t(`era.${id}.name`) })}
        </Text>
      ))}
      {summary.milestones.map((id) => (
        <Text key={id} style={styles.line}>
          {t('notices.milestone', { value: t(`journal.${id}.title`) })}
        </Text>
      ))}
    </ScrollView>
  );
}

function Dialog({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.backdrop}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{action}</Text>
        </Pressable>
      </View>
    </View>
  );
}
```

Después de `Dialog`, conservar **sin cambios** `useScreenReaderEnabled` y `Toast` del archivo actual, y el `StyleSheet` actual, agregándole:

```ts
  scroll: { maxHeight: 360, marginTop: spacing.md },
  list: { marginTop: spacing.md, marginBottom: spacing.sm },
  line: { color: colors.text, fontSize: 15, lineHeight: 22, textAlign: 'center' },
```
(y borrar el `EventModal` viejo y el parche de la Task 8). `styles.body` ya existe (con `marginTop`); se reusa.

- [ ] **Step 5: Correr**

Run: `npm test` (incluye `i18n.test.ts`: mismas claves y placeholders en es/en) y `npm run typecheck` → PASS.

- [ ] **Step 6: Commit**

```bash
npx prettier --write src/utils/format-duration.ts src/utils/format-duration.test.ts src/components/notice-host.tsx src/i18n/es.json src/i18n/en.json
git add src/utils/format-duration.ts src/utils/format-duration.test.ts src/components/notice-host.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(ui): show the offline summary and save errors in a single modal

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: ⚠️ Development build con librerías nativas

Contexto para el implementador: desde esta tarea la app ya no corre en Expo Go (MMKV y Sentry traen código nativo). Se instala **todo lo nativo de la fase** antes del primer build para que alcance un solo development build. Consultar la skill `expo:expo-dev-client`; para dudas de config plugins, la documentación de cada librería en la versión instalada.

**Files:**
- Create: `app.config.ts`, `eas.json`, `metro.config.js`
- Modify: `app.json`, `package.json`, `package-lock.json`

- [ ] **Step 1: Instalar**

```bash
npx expo install expo-dev-client react-native-mmkv react-native-nitro-modules @sentry/react-native
```
Expected: versiones compatibles con SDK 58 en `package.json` (MMKV 4.x, Sentry 8.x).

- [ ] **Step 2: Variantes por `APP_VARIANT`**

`app.config.ts` (toma `app.json` como base, así `eas init` puede seguir escribiendo en `app.json`):

```ts
import type { ConfigContext, ExpoConfig } from 'expo/config';

/** El development build se instala aparte de la versión de la tienda (otro package). */
const IS_DEV = process.env.APP_VARIANT === 'development';
const ID = IS_DEV ? 'com.jfgames.cosmogenesis.dev' : 'com.jfgames.cosmogenesis';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Cosmogenesis (dev)' : 'Cosmogenesis',
  slug: config.slug ?? 'cosmogenesis',
  ios: { ...config.ios, bundleIdentifier: ID },
  android: { ...config.android, package: ID },
});
```

`app.json`: agregar `"@sentry/react-native/expo"` a `plugins` (sin opciones por ahora; `organization`/`project` se agregan en la Task 12 si el usuario quiere source maps).

`metro.config.js`:

```js
// Sentry: agrega los ids de debug que necesitan los source maps.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
```

`eas.json`:

```json
{
  "cli": { "version": ">= 16.0.1", "appVersionSource": "remote" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "env": { "APP_VARIANT": "development" }
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": { "autoIncrement": true }
  },
  "submit": { "production": {} }
}
```

- [ ] **Step 3: Verificar**

Run: `npx expo config --type public` con y sin `APP_VARIANT=development`:

```bash
APP_VARIANT=development npx expo config --type public | grep -E "package|bundleIdentifier|name:"
npx expo config --type public | grep -E "package|bundleIdentifier|name:"
```
Expected: `.dev` / "Cosmogenesis (dev)" en el primero; `com.jfgames.cosmogenesis` / "Cosmogenesis" en el segundo.

Run: `npx expo-doctor`, `npm test`, `npm run typecheck`
Expected: sin errores (reportar textualmente cualquier advertencia de expo-doctor).

- [ ] **Step 4: Commit**

```bash
npx prettier --write app.config.ts eas.json metro.config.js app.json
git add app.config.ts eas.json metro.config.js app.json package.json package-lock.json
git commit -m "build: add the development build config with MMKV and Sentry

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: ⚠️ ACCIÓN DEL USUARIO (el controlador se lo pide y espera)**

1. (Si no lo hizo) cuenta en https://expo.dev, `npm i -g eas-cli`, `eas login`.
2. En la carpeta del proyecto: `eas init` (crea el proyecto en Expo y escribe `extra.eas.projectId` y `owner` en `app.json`).
3. `eas build --profile development --platform android` — aceptar que EAS genere el keystore de Android. Tarda ~10–20 min en la nube (el plan gratuito puede tener cola).
4. Abrir en el celular el link o QR que da EAS, descargar el APK e instalarlo (Android pide permitir "instalar apps desconocidas" para el navegador).
5. Avisar al controlador. Después, el controlador commitea el cambio de `app.json` de `eas init`:

```bash
git add app.json
git commit -m "build: link the EAS project

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Las Tasks 11 y 12 se pueden implementar mientras el build corre; la prueba en el celular queda para la Task 13.

---

### Task 11: MMKV, arranque y ciclo de vida

**Files:**
- Create: `src/persistence/mmkv-storage.ts`, `src/store/app-storage.ts`, `src/store/persistence.ts`, `src/store/use-persistence.ts`
- Modify: `src/store/use-game-loop.ts`, `src/app/_layout.tsx`, `src/screens/settings/index.tsx`

Esta tarea es de cableado con APIs nativas (`AppState`, MMKV): no tiene tests automáticos nuevos; la lógica testeable ya está en `bootstrap`, `saveGame`, `applyOffline` y `notices`. Se verifica con `npm test`, `npm run typecheck` y la prueba manual de la Task 13.

- [ ] **Step 1: Adaptador MMKV**

`src/persistence/mmkv-storage.ts` (no se exporta desde `src/persistence/index.ts`: así los tests nunca cargan código nativo):

```ts
import { createMMKV } from 'react-native-mmkv';
import type { KeyValueStorage } from './storage';

/** Almacenamiento de la app (MMKV: síncrono, en disco). */
export function createMmkvStorage(): KeyValueStorage {
  const mmkv = createMMKV({ id: 'cosmogenesis' });
  return {
    getString: (key) => mmkv.getString(key),
    set: (key, value) => mmkv.set(key, value),
  };
}
```
Verificar en `node_modules/react-native-mmkv/lib/index.d.ts` que `createMMKV`, `getString` y `set` tengan esas firmas en la versión instalada.

`src/store/app-storage.ts`:

```ts
import type { KeyValueStorage } from '@/persistence';
import { createMmkvStorage } from '@/persistence/mmkv-storage';

let storage: KeyValueStorage | null = null;

/** Instancia única de MMKV, creada al primer uso. */
export function appStorage(): KeyValueStorage {
  storage ??= createMmkvStorage();
  return storage;
}
```

**Riesgo a confirmar (MMKV):** `save_a`, `save_b`, `save_corrupt` y `save_future` no deberían compartir instancia con nada que se pueda perder junto. Según la documentación de MMKV (Tencent, guía avanzada), por defecto MMKV **descarta todos los datos** del archivo ante un CRC inválido o una longitud de archivo incorrecta (p. ej. tras un apagado brusco); la recuperación (`OnErrorRecover`) es opcional, configurable por instancia y "la tasa de reparación no está garantizada". El README de `react-native-mmkv` no menciona corrupción ni respaldos; solo `id` para separar instancias. Decisión de esta tarea: verificar en `react-native-mmkv` 4.x (docs de la versión instalada) si expone la estrategia de recuperación; si no, crear una **segunda instancia** (`id: 'emergency'`) solo para `save_corrupt` / `save_future` y pasarla a `loadGame`/`saveGame` como respaldo, de modo que un CRC fallido en la instancia principal no se lleve también las copias de emergencia. Dejar escrito en el commit qué se eligió.

- [ ] **Step 2: Arranque, guardado e idioma**

`src/store/persistence.ts`:

```ts
import { setLanguage, type Language } from '@/i18n';
import { loadSettings, saveGame, saveSettings } from '@/persistence';
import { appStorage } from './app-storage';
import { bootstrap } from './bootstrap';
import { resetGameStore, useGameStore } from './game-store';
import { pendingEventsOf } from './notices';
import { reportError } from './report';

const reported = new Set<string>();
/** Un solo reporte por sesión y causa: el autoguardado no debe inundar Sentry. */
function reportOnce(key: string, message: string, context?: Record<string, unknown>): void {
  if (reported.has(key)) return;
  reported.add(key);
  reportError(message, context);
}

/** Guarda la partida ya. Nunca tira: un fallo se reporta (una vez por causa y sesión). */
export function saveNow(now = Date.now()): void {
  const { game, notices } = useGameStore.getState();
  try {
    const result = saveGame(appStorage(), { state: game, pendingEvents: pendingEventsOf(notices) }, now);
    // 'future' (ambos slots de una versión más nueva) es esperado: no se reporta.
    if (result === 'invalid') reportOnce('save-invalid', 'Save failed', { cause: 'invalid state' });
  } catch (error) {
    reportOnce('save-throw', 'Save failed', { error: String(error) });
  }
}

/**
 * Arranque síncrono, antes del primer render: idioma guardado, partida, offline y avisos.
 * Guarda enseguida para que un cierre antes del primer autoguardado no acredite dos veces
 * la misma ausencia.
 */
export function startGame(now = Date.now()): void {
  try {
    const storage = appStorage();
    const { language } = loadSettings(storage);
    if (language) void setLanguage(language);
    const boot = bootstrap(storage, now);
    for (const slot of boot.corruptSlots) reportError('Corrupt save slot', { slot });
    for (const error of boot.errors) reportError('Save slot read error', { error: String(error) });
    if (boot.offlineDiscarded) reportError('Discarded offline progress', { phase: 'boot' });
    resetGameStore(boot.game, boot.notices);
    saveNow(now);
  } catch (error) {
    // Nunca crashear al arrancar: se juega sin persistencia y se reporta.
    reportError('Startup failed', { error: String(error) });
  }
}

/** Cambia el idioma y lo guarda. */
export function persistLanguage(language: Language): void {
  void setLanguage(language);
  try {
    const storage = appStorage();
    saveSettings(storage, { ...loadSettings(storage), language });
  } catch (error) {
    reportError('Saving settings failed', { error: String(error) });
  }
}
```

`src/screens/settings/index.tsx`: `onSelect={(lang) => persistLanguage(lang)}` (importar de `@/store/persistence`; quitar el import de `setLanguage` si queda sin uso).

- [ ] **Step 3: Autoguardado y vuelta a foreground**

`src/store/use-persistence.ts`:

```ts
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useGameStore } from './game-store';
import { saveNow } from './persistence';

export const AUTOSAVE_MS = 15_000;

/**
 * Autoguardado cada 15 s (solo con la app activa) y al salir a segundo plano. Android puede
 * matar la app en background sin avisar: por eso el arranque calcula el offline desde el
 * último guardado. Si la app vuelve viva, acredita acá el tiempo afuera (reloj de pared).
 */
export function usePersistence(): void {
  useEffect(() => {
    let leftAt: number | null = null;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') saveNow();
    }, AUTOSAVE_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (leftAt !== null) {
          useGameStore.getState().applyOffline((Date.now() - leftAt) / 1000);
          leftAt = null;
          saveNow();
        }
        return;
      }
      // inactive (iOS) o background: el game loop se pausa, el tiempo lo acredita el offline.
      leftAt ??= Date.now();
      saveNow();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);
}
```

`src/store/use-game-loop.ts` completo:

```ts
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { TICK_MS, computeDt } from './game-loop';
import { useGameStore } from './game-store';
import { useUiStore } from './ui-store';

/** Corre el game loop mientras el componente que lo llama esté montado y la app activa. */
export function useGameLoop(): void {
  useEffect(() => {
    // Reloj monotónico: no se ve afectado por cambios de hora del sistema.
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = computeDt(last, now);
      last = now;
      // Fuera de foreground el tiempo lo acredita usePersistence (offline): no contar dos veces.
      if (AppState.currentState !== 'active') return;
      // Solo en desarrollo: acelera el tiempo de juego para probar las eras rápido.
      const speed = __DEV__ ? useUiStore.getState().devSpeed : 1;
      useGameStore.getState().advance(dt * speed);
    }, TICK_MS);
    // Al volver, el primer dt arranca de cero (los timers pudieron quedar congelados).
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') last = performance.now();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, []);
}
```

`src/app/_layout.tsx`: después de los imports, a nivel de módulo, y `usePersistence()` junto a `useGameLoop()`:

```tsx
import { startGame } from '@/store/persistence';
import { usePersistence } from '@/store/use-persistence';

// Antes del primer render: MMKV es síncrono, así la partida guardada aparece directo.
startGame();
```

```tsx
export default function RootLayout() {
  useGameLoop();
  usePersistence();
  // …
```

- [ ] **Step 4: Verificar**

Run: `npm test`, `npm run typecheck`, `npx expo-doctor` → sin errores. Confirmar con `grep -rn "mmkv-storage" src` que solo lo importa `src/store/app-storage.ts`.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/persistence/mmkv-storage.ts src/store/app-storage.ts src/store/persistence.ts src/store/use-persistence.ts src/store/use-game-loop.ts src/app/_layout.tsx src/screens/settings/index.tsx
git add src/persistence/mmkv-storage.ts src/store/app-storage.ts src/store/persistence.ts src/store/use-persistence.ts src/store/use-game-loop.ts src/app/_layout.tsx src/screens/settings/index.tsx
git commit -m "feat(app): load and autosave the game with MMKV and credit time in the background

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: ⚠️ Sentry

**Files:**
- Create: `src/services/sentry.ts`, `src/components/error-fallback.tsx`
- Modify: `src/store/report.ts`, `src/app/_layout.tsx`, `src/screens/settings/index.tsx`, `src/i18n/es.json`, `src/i18n/en.json`, `app.json` (opcional)

- [ ] **Step 1: ⚠️ ACCIÓN DEL USUARIO (el controlador la pide antes de despachar la tarea)**

1. Crear cuenta en https://sentry.io (plan gratuito "Developer") y un proyecto de plataforma **React Native**.
2. Copiar el **DSN** (Settings → Projects → el proyecto → Client Keys) y pasárselo al controlador.
3. Opcional (recomendado para leer stack traces de producción): un auth token (Settings → Auth Tokens) cargado en EAS con `eas env:create --name SENTRY_AUTH_TOKEN --value <token> --visibility secret --environment production`, y decir el slug de la organización y del proyecto.

El DSN no es secreto (viaja dentro de la app), pero se guarda en `.env.local` (ignorado por git) para no fijarlo en el repo:

```
EXPO_PUBLIC_SENTRY_DSN=<dsn>
```
Para los builds en la nube de producción (Fase 6) habrá que cargarlo también con `eas env:create --name EXPO_PUBLIC_SENTRY_DSN --visibility plaintext`.

- [ ] **Step 2: Init y reporte**

`src/services/sentry.ts`:

```ts
import * as Sentry from '@sentry/react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
let enabled = false;

/** Activa Sentry si hay DSN. En desarrollo también (environment 'development'). */
export function initSentry(): void {
  if (!DSN || enabled) return;
  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
  });
  enabled = true;
}

export function isSentryEnabled(): boolean {
  return enabled;
}

export function sendTestError(): void {
  Sentry.captureException(new Error('Cosmogenesis test error'));
}
```

`src/store/report.ts`:

```ts
import * as Sentry from '@sentry/react-native';

/** Punto único de reporte de errores (Sentry; sin DSN, captureMessage no hace nada). */
export function reportError(message: string, context?: Record<string, unknown>): void {
  if (__DEV__) console.warn(`[cosmogenesis] ${message}`, context ?? {});
  Sentry.captureMessage(message, { level: 'error', extra: context });
}
```

Run: `npm test`. Si algún test falla al importar `@sentry/react-native` (código nativo en Jest), agregar a `package.json` → `jest` la clave `"setupFiles": ["<rootDir>/jest.setup.ts"]` y crear `jest.setup.ts`:

```ts
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureMessage: jest.fn(),
  captureException: jest.fn(),
  wrap: (component: unknown) => component,
  ErrorBoundary: ({ children }: { children: unknown }) => children,
}));
```
(en ese caso sumar `jest.setup.ts` y `package.json` al commit).

- [ ] **Step 3: Error boundary**

Con Edit, agregar a `src/i18n/es.json`:

```json
  "errorBoundary": {
    "title": "Algo salió mal",
    "body": "Tu progreso quedó guardado. Probá de nuevo.",
    "retry": "Reintentar"
  },
```
y a `en.json`:

```json
  "errorBoundary": {
    "title": "Something went wrong",
    "body": "Your progress is saved. Please try again.",
    "retry": "Try again"
  },
```
Y dentro de `settings` (ambos idiomas):
- es: `"sentryTest": "Enviar error de prueba", "sentryTestSent": "Error de prueba enviado.", "sentryDisabled": "Sentry no está configurado (falta EXPO_PUBLIC_SENTRY_DSN)."`
- en: `"sentryTest": "Send test error", "sentryTestSent": "Test error sent.", "sentryDisabled": "Sentry is not configured (EXPO_PUBLIC_SENTRY_DSN is missing)."`

`src/components/error-fallback.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing } from '@/theme';

/** Pantalla del error boundary: el progreso ya está guardado (autoguardado cada 15 s). */
export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        {t('errorBoundary.title')}
      </Text>
      <Text style={styles.body}>{t('errorBoundary.body')}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Text style={styles.actionText}>{t('errorBoundary.retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.textMuted, fontSize: 15, marginTop: spacing.md, textAlign: 'center' },
  action: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  pressed: { opacity: 0.8 },
  actionText: { color: colors.background, fontWeight: '700' },
});
```

`src/app/_layout.tsx`:
- Imports: `import * as Sentry from '@sentry/react-native';`, `import { ErrorFallback } from '@/components/error-fallback';`, `import { initSentry } from '@/services/sentry';`.
- A nivel de módulo, **antes** de `startGame();`: `initSentry();` (así se reportan los errores del arranque).
- `function RootLayout()` deja de ser `export default`; al final del archivo: `export default Sentry.wrap(RootLayout);`
- Envolver el contenido de `<View style={styles.root}>` (el `Stack` y `NoticeHost`):

```tsx
        <Sentry.ErrorBoundary fallback={({ resetError }) => <ErrorFallback onRetry={resetError} />}>
          {/* Stack y NoticeHost como están */}
        </Sentry.ErrorBoundary>
```

- [ ] **Step 4: Botón de prueba (solo desarrollo)**

En `src/screens/settings/index.tsx`, dentro de `DevSpeedSetting` (que solo se muestra con `__DEV__`), después del hint:

```tsx
      <SentryTest />
```
y el componente:

```tsx
function SentryTest() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  if (!isSentryEnabled()) return <Text style={styles.hint}>{t('settings.sentryDisabled')}</Text>;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          sendTestError();
          setSent(true);
        }}
        style={styles.testButton}
      >
        <Text style={styles.testButtonText}>{t('settings.sentryTest')}</Text>
      </Pressable>
      {sent && <Text style={styles.hint}>{t('settings.sentryTestSent')}</Text>}
    </>
  );
}
```
Imports: `useState` de `react`, `Pressable` de `react-native`, `isSentryEnabled` y `sendTestError` de `@/services/sentry`. Estilos nuevos:

```ts
  testButton: {
    marginTop: spacing.lg,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  testButtonText: { color: colors.accent, fontWeight: '600' },
```
(importar `radius` de `@/theme`).

- [ ] **Step 5: Source maps (solo si el usuario dio org/proyecto en el Step 1)**

En `app.json`, reemplazar `"@sentry/react-native/expo"` por:

```json
      ["@sentry/react-native/expo", { "organization": "<org>", "project": "<proyecto>", "url": "https://sentry.io/" }]
```
Esto solo afecta builds nativos nuevos (producción, Fase 6): no requiere rebuild del development build ahora.

- [ ] **Step 6: Verificar y commit**

Run: `npm test`, `npm run typecheck`, `npx expo-doctor` → sin errores. Verificar `git status` sin `.env.local`.

```bash
npx prettier --write src/services/sentry.ts src/store/report.ts src/components/error-fallback.tsx src/app/_layout.tsx src/screens/settings/index.tsx src/i18n/es.json src/i18n/en.json
git add src/services/sentry.ts src/store/report.ts src/components/error-fallback.tsx src/app/_layout.tsx src/screens/settings/index.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(app): report errors to Sentry and add an error boundary

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
(Sumar `app.json`, `jest.setup.ts` y `package.json` si se tocaron.)

---

### Task 13: Cierre de la fase

- [ ] **Step 1: Verificación** (superpowers:verification-before-completion)

Run: `npm test`, `npm run typecheck`, `npx expo-doctor`. Pegar las salidas resumidas.

- [ ] **Step 2: ⚠️ ACCIÓN DEL USUARIO — prueba en el celular**

Con el APK de desarrollo instalado, en la PC `npx expo start`, abrir "Cosmogenesis (dev)" en el celular (misma red Wi-Fi) y probar:
1. Jugar un rato, cerrar la app del todo (deslizarla de recientes), esperar 2+ min y reabrir → aparece "Mientras no estabas…" con ganancias coherentes y el progreso intacto.
2. Pasar a otra app 2+ min y volver (sin cerrar) → mismo modal; el progreso no salta el doble.
3. Volver tras < 1 min → sin modal.
4. Cambiar el idioma, cerrar y reabrir → se mantiene.
5. Atrasar la hora del teléfono una hora, reabrir → sin modal ni crash; volver a la hora automática.
6. Ajustes → "Enviar error de prueba" → el evento aparece en Sentry (environment development).
7. Con el modal de Recombinación en pantalla (×100 en Ajustes ayuda), cerrar la app y reabrir → el modal vuelve a aparecer.

- [ ] **Step 3: Hoja de ruta**

En `docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md`, sección Fase 4: marcar resueltos los pendientes cubiertos y agregar "Pendientes para la Fase 6": cargar `EXPO_PUBLIC_SENTRY_DSN` (y `SENTRY_AUTH_TOKEN` si se usa) como variables de EAS para los builds de producción; mostrar `lifetimeSeconds` cuando haya pantalla de estadísticas. Sumar los hallazgos del code review que queden para después. Commit `docs: …`.

- [ ] **Step 4: Code review de la fase** (superpowers:requesting-code-review sobre `main..fase-4-persistencia`), aplicar lo que corresponda con commits propios.

- [ ] **Step 5: Merge** (superpowers:finishing-a-development-branch) y prompt de traspaso para el chat de la Fase 5.
