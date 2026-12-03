# Fase 1 — Fundaciones: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`) para seguimiento. Para todo lo que esté en `src/engine` es obligatorio superpowers:test-driven-development.

**Objetivo:** proyecto Expo funcionando, engine puro con la Era Cuántica (energía, quarks, hadrones), UI mínima de dos tabs, jugable en un Android real vía Expo Go.

**Arquitectura:** `src/engine` es TypeScript puro (sin React/Expo, solo imports relativos y `break_eternity.js`), con contenido como datos en `src/engine/content`. Un store de Zustand envuelve el engine y corre el game loop a ~10 ticks/s; la UI (expo-router, tabs) lee del store con selectores finos que devuelven strings ya formateados. Todo texto visible pasa por i18next.

**Tech stack:** Expo (SDK actual vía `create-expo-app@latest`), TypeScript estricto, expo-router, Zustand, break_eternity.js, i18next + react-i18next + expo-localization, Jest con `jest-expo`.

**Spec:** `docs/superpowers/specs/2026-12-03-cosmogenesis-design.md` (secciones 3.1, 3.2 Era 1, 4, 5, 7).

---

## Convenciones para todas las tareas

- Shell: Git Bash en Windows 11. Directorio del repo: `d:/jerof/Documents/Repos y proyectos/cosmogenesis` (tiene espacios: siempre entre comillas).
- Instalar paquetes con `npx expo install <pkg>`, nunca `npm install <pkg>` directo (mantiene versiones compatibles con el SDK). Excepción: dependencias de desarrollo puras con `npm install -D`.
- Tests colocados junto al archivo: `foo.ts` + `foo.test.ts`.
- `src/engine/**` usa **solo imports relativos** y `break_eternity.js`. Nada de `@/`. (Un test lo verifica, Task 3.)
- Fuera del engine, importar con alias `@/` (`@/engine`, `@/store/game-store`, etc.).
- Commits: uno por tarea, mensaje en inglés estilo conventional commits, terminado en la línea:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- Verificación global (se usa al final de varias tareas):
  - `npm test` → todos los tests en verde.
  - `npm run typecheck` → sin errores.

## Mapa de archivos

```
package.json, app.json, tsconfig.json         ← Task 1-2 (config)
src/app/_layout.tsx                           ← Task 12 (tabs + game loop + i18n)
src/app/index.tsx                             ← Task 13 (ruta Universo)
src/app/upgrades.tsx                          ← Task 14 (ruta Mejoras)
src/engine/
  decimal.ts            (+ .test.ts)          ← Task 2  wrapper de Decimal + validez
  content/ids.ts                              ← Task 3  ids como `as const` → tipos
  content/types.ts                            ← Task 3  definiciones de contenido
  content/eras.ts, resources.ts,
  content/generators.ts, upgrades.ts,
  content/balance.ts, content/index.ts        ← Task 3  datos de la Era Cuántica
  content/content.test.ts                     ← Task 3  integridad del contenido
  purity.test.ts                              ← Task 3  el engine no importa React/Expo
  state.ts                                    ← Task 4  GameState + createInitialState
  conditions.ts         (+ .test.ts)          ← Task 4  condiciones, desbloqueos, visibilidad
  testing.ts                                  ← Task 4  helper makeState() para tests
  formulas.ts           (+ .test.ts)          ← Task 5  costos, multiplicadores, producción
  validate.ts           (+ .test.ts)          ← Task 6  invariantes (sin NaN, ≥ 0)
  tick.ts               (+ .test.ts)          ← Task 6  tick(state, dt)
  actions.ts            (+ .test.ts)          ← Task 7  tap, comprar generador/mejora
  invariants.test.ts                          ← Task 8  secuencias aleatorias
  index.ts                                    ← Task 8  API pública del engine
src/i18n/index.ts, es.json, en.json (+ i18n.test.ts)   ← Task 9
src/utils/format-number.ts (+ .test.ts)                ← Task 10
src/store/game-store.ts (+ .test.ts), report.ts,
src/store/use-game-loop.ts, game-loop.ts (+ .test.ts)  ← Task 11
src/theme.ts, src/hooks/use-format.ts,
src/components/resource-bar.tsx                        ← Task 12
src/screens/universe/{index,tap-button,generator-row}.tsx  ← Task 13
src/screens/upgrades/{index,upgrade-row}.tsx               ← Task 14
```

Nota sobre la estructura: el spec dice `src/ui/`. Expo Router exige que las rutas vivan en `src/app/` (cada archivo ahí es una ruta), así que la UI se reparte en `src/app` (rutas finas), `src/screens` (cuerpo de cada pantalla) y `src/components` (componentes reutilizables), que es la convención oficial de Expo. El resto (`engine`, `store`, `i18n`, más adelante `persistence` y `visuals`) queda como en el spec.

---

### Task 1: Scaffold del proyecto Expo

**Archivos:** crea `package.json`, `app.json`, `tsconfig.json`, `src/app/*`, `assets/*`, `.gitignore` (los genera la plantilla). No toca `CLAUDE.md` ni `docs/`.

Contexto mobile: `create-expo-app` genera un proyecto con Expo Router. Para probar en el celular en esta fase se usa **Expo Go** (app de Play Store que corre el JS del proyecto sin compilar nada nativo). Más adelante (Fase 4, por MMKV) pasaremos a un *development build*.

- [ ] **Step 1: Generar la plantilla en una carpeta hermana** (el repo no está vacío, así que no se puede generar adentro)

```bash
cd "d:/jerof/Documents/Repos y proyectos"
npx create-expo-app@latest cosmogenesis-scaffold --no-install
```

Si falla por versión de Node (el equipo tiene Node 25, que no es LTS): **avisar al usuario** que instale Node 24 LTS y reintentar.

- [ ] **Step 2: Copiar la plantilla al repo sin pisar nada existente**

```bash
cd "d:/jerof/Documents/Repos y proyectos"
rm -rf cosmogenesis-scaffold/.git
cp -rn cosmogenesis-scaffold/. cosmogenesis/
rm -rf cosmogenesis-scaffold
cd cosmogenesis && ls -la && git status --short
```

Esperado: aparecen `package.json`, `app.json`, `tsconfig.json`, `assets/`, la carpeta de rutas (`app/` o `src/app/`), `scripts/`. `CLAUDE.md` intacto. Si la plantilla trajo su propio `AGENTS.md`/`CLAUDE.md` con otro contenido, `cp -n` no pisó el nuestro; borrar el `AGENTS.md` de la plantilla si existe (las instrucciones del proyecto viven en nuestro `CLAUDE.md`).

- [ ] **Step 3: Instalar dependencias y limpiar el ejemplo**

```bash
cd "d:/jerof/Documents/Repos y proyectos/cosmogenesis"
npm install
echo n | npm run reset-project
```

`reset-project` borra las pantallas de ejemplo y deja un `_layout.tsx` + `index.tsx` mínimos (el `n` responde "no mover a app-example, borrar").

- [ ] **Step 4: Asegurar que las rutas vivan en `src/app` y quitar el script de reset**

```bash
cd "d:/jerof/Documents/Repos y proyectos/cosmogenesis"
if [ -d app ] && [ ! -d src/app ]; then mkdir -p src && mv app src/app; fi
rm -rf app-example scripts/reset-project.js
ls src/app
```

Editar `package.json`: borrar la entrada `"reset-project"` de `scripts`. Verificar en `tsconfig.json` que exista el alias `"@/*": ["./src/*"]`; si apunta a `./*`, cambiarlo a `./src/*`. Agregar `"strict": true` en `compilerOptions` si no está.

- [ ] **Step 5: Configurar `app.json`**

Dentro de `"expo"` dejar (sin tocar el resto de campos que generó la plantilla):

```json
"name": "Cosmogenesis",
"slug": "cosmogenesis",
"scheme": "cosmogenesis",
"orientation": "portrait",
"userInterfaceStyle": "dark"
```

`android.package` **no** se define todavía: es permanente una vez publicado y se decide en Fase 4.

- [ ] **Step 6: Agregar script de typecheck y verificar**

En `package.json` → `scripts`, agregar `"typecheck": "tsc --noEmit"`.

```bash
npm run typecheck
npx expo-doctor
```

Esperado: typecheck sin errores; expo-doctor sin fallas (warnings menores aceptables, reportarlos).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold Expo project with expo-router under src/app

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Jest + break_eternity.js + wrapper `decimal.ts`

**Archivos:**
- Modificar: `package.json` (scripts, config jest)
- Crear: `src/engine/decimal.ts`, `src/engine/decimal.test.ts`

- [ ] **Step 1: Instalar dependencias**

```bash
cd "d:/jerof/Documents/Repos y proyectos/cosmogenesis"
npx expo install jest-expo jest @types/jest -- --save-dev
npx expo install break_eternity.js
```

- [ ] **Step 2: Configurar Jest en `package.json`**

Agregar en `scripts`: `"test": "jest"`. Agregar a nivel raíz:

```json
"jest": {
  "preset": "jest-expo",
  "moduleNameMapper": {
    "^@/(.*)$": "<rootDir>/src/$1"
  }
}
```

- [ ] **Step 3: Escribir el test que falla**

`src/engine/decimal.test.ts`:

```ts
import { D, Decimal, isValidDecimal } from './decimal';

describe('decimal', () => {
  it('builds Decimals from numbers and strings', () => {
    expect(D(2).pow(10).toNumber()).toBe(1024);
    expect(D('1e500').gt(D('1e400'))).toBe(true);
    expect(D(5)).toBeInstanceOf(Decimal);
  });

  it('round-trips through string', () => {
    const value = D('1.5e1234');
    expect(D(value.toString()).eq(value)).toBe(true);
  });

  it('flags NaN and Infinity as invalid', () => {
    expect(isValidDecimal(D(NaN))).toBe(false);
    expect(isValidDecimal(D(Infinity))).toBe(false);
    expect(isValidDecimal(D(0))).toBe(true);
    expect(isValidDecimal(D('1e9999'))).toBe(true);
  });
});
```

- [ ] **Step 4: Correr y verificar que falla**

Run: `npx jest src/engine/decimal.test.ts`
Esperado: FAIL, `Cannot find module './decimal'`.

- [ ] **Step 5: Implementación mínima**

`src/engine/decimal.ts`:

```ts
import Decimal from 'break_eternity.js';

export { Decimal };

/** Cualquier valor aceptado para construir un Decimal. */
export type DecimalSource = Decimal | number | string;

export const D = (value: DecimalSource): Decimal => new Decimal(value);

/** false si el Decimal es NaN o infinito. */
export function isValidDecimal(value: Decimal): boolean {
  return (
    Number.isFinite(value.sign) &&
    Number.isFinite(value.layer) &&
    Number.isFinite(value.mag)
  );
}
```

- [ ] **Step 6: Correr y verificar que pasa**

Run: `npx jest src/engine/decimal.test.ts`
Esperado: PASS (3 tests).

Si falla con `SyntaxError: Cannot use import statement outside a module` dentro de `break_eternity.js`, agregar a la config de jest:
`"transformIgnorePatterns": ["node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|break_eternity\\.js))"]` y reintentar.

- [ ] **Step 7: Verificación global y commit**

```bash
npm test && npm run typecheck
git add -A
git commit -m "chore: set up Jest and break_eternity Decimal wrapper

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Contenido de la Era Cuántica + test de pureza del engine

**Archivos:**
- Crear: `src/engine/content/{ids,types,eras,resources,generators,upgrades,balance,index}.ts`
- Test: `src/engine/content/content.test.ts`, `src/engine/purity.test.ts`

Diseño: los ids se declaran una sola vez como tuplas `as const`; de ahí salen los tipos (`ResourceId`, etc.). Cada colección es un `Record<Id, Def>`, así TypeScript obliga a que todo id tenga definición. El orden de las tuplas es el orden de visualización. Los números del contenido se escriben como `DecimalSource` (number o string tipo `'1e400'`) y las fórmulas los convierten a `Decimal`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/engine/content/content.test.ts`:

```ts
import { D } from '../decimal';
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  RESOURCES,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
} from './index';

describe('content integrity', () => {
  it('every definition is keyed by its own id', () => {
    for (const id of ERA_IDS) expect(ERAS[id].id).toBe(id);
    for (const id of RESOURCE_IDS) expect(RESOURCES[id].id).toBe(id);
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of UPGRADE_IDS) expect(UPGRADES[id].id).toBe(id);
  });

  it('generators have positive cost, growth > 1 and positive production', () => {
    for (const id of GENERATOR_IDS) {
      const def = GENERATORS[id];
      expect(D(def.cost.base).gt(0)).toBe(true);
      expect(D(def.cost.growth).gt(1)).toBe(true);
      expect(D(def.produces.perSecond).gt(0)).toBe(true);
    }
  });

  it('upgrades have positive cost and multiplier factors > 1', () => {
    for (const id of UPGRADE_IDS) {
      const def = UPGRADES[id];
      expect(D(def.cost.amount).gt(0)).toBe(true);
      expect(D(def.effect.factor).gt(1)).toBe(true);
    }
  });

  it('era order values are unique', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    expect(new Set(orders).size).toBe(orders.length);
  });
});
```

`src/engine/purity.test.ts`:

```ts
import fs from 'node:fs';
import path from 'node:path';

const ENGINE_DIR = __dirname;
const ALLOWED_PACKAGES = ['break_eternity.js'];

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    const isSource = /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name);
    return isSource ? [full] : [];
  });
}

describe('engine purity', () => {
  const files = listSourceFiles(ENGINE_DIR);

  it('finds engine source files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((f) => [path.relative(ENGINE_DIR, f), f]))(
    '%s only imports relative modules or allowed packages',
    (_name, file) => {
      const source = fs.readFileSync(file, 'utf8');
      const specifiers = [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map(
        (m) => m[1],
      );
      for (const spec of specifiers) {
        const ok = spec.startsWith('.') || ALLOWED_PACKAGES.includes(spec);
        expect({ file: path.relative(ENGINE_DIR, file), spec, ok }).toEqual({
          file: path.relative(ENGINE_DIR, file),
          spec,
          ok: true,
        });
      }
    },
  );
});
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx jest src/engine/content src/engine/purity.test.ts`
Esperado: `content.test.ts` FAIL con `Cannot find module './index'`. (`purity.test.ts` puede pasar ya, solo existe `decimal.ts`; está bien.)

- [ ] **Step 3: Implementar el contenido**

`src/engine/content/ids.ts`:

```ts
export const ERA_IDS = ['quantum'] as const;
export type EraId = (typeof ERA_IDS)[number];

export const RESOURCE_IDS = ['energy', 'quark', 'hadron'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const GENERATOR_IDS = ['fluctuation', 'quarkField', 'confinement'] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

export const UPGRADE_IDS = [
  'strongerFluctuations',
  'vacuumResonance',
  'quarkCondensation',
  'gluonBinding',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
```

`src/engine/content/types.ts`:

```ts
import type { DecimalSource } from '../decimal';
import type { EraId, GeneratorId, ResourceId, UpgradeId } from './ids';

export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource };

export interface EraDef {
  id: EraId;
  order: number;
  unlock: Condition;
}

export interface ResourceDef {
  id: ResourceId;
  era: EraId;
}

export interface GeneratorDef {
  id: GeneratorId;
  era: EraId;
  /** costo(n) = base * growth^n, con n = cantidad ya comprada */
  cost: { resource: ResourceId; base: DecimalSource; growth: DecimalSource };
  produces: { resource: ResourceId; perSecond: DecimalSource };
  unlock: Condition;
}

export type UpgradeEffect =
  | { type: 'generatorMultiplier'; generator: GeneratorId; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource };

export interface UpgradeDef {
  id: UpgradeId;
  era: EraId;
  cost: { resource: ResourceId; amount: DecimalSource };
  effect: UpgradeEffect;
  unlock: Condition;
}
```

`src/engine/content/eras.ts`:

```ts
import type { EraId } from './ids';
import type { EraDef } from './types';

export const ERAS: Record<EraId, EraDef> = {
  quantum: { id: 'quantum', order: 1, unlock: { type: 'always' } },
};
```

`src/engine/content/resources.ts`:

```ts
import type { ResourceId } from './ids';
import type { ResourceDef } from './types';

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  energy: { id: 'energy', era: 'quantum' },
  quark: { id: 'quark', era: 'quantum' },
  hadron: { id: 'hadron', era: 'quantum' },
};
```

`src/engine/content/generators.ts`:

```ts
import type { GeneratorId } from './ids';
import type { GeneratorDef } from './types';

export const GENERATORS: Record<GeneratorId, GeneratorDef> = {
  fluctuation: {
    id: 'fluctuation',
    era: 'quantum',
    cost: { resource: 'energy', base: 10, growth: 1.15 },
    produces: { resource: 'energy', perSecond: 1 },
    unlock: { type: 'always' },
  },
  quarkField: {
    id: 'quarkField',
    era: 'quantum',
    cost: { resource: 'energy', base: 100, growth: 1.17 },
    produces: { resource: 'quark', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 50 },
  },
  confinement: {
    id: 'confinement',
    era: 'quantum',
    cost: { resource: 'quark', base: 25, growth: 1.2 },
    produces: { resource: 'hadron', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'quark', amount: 10 },
  },
};
```

`src/engine/content/upgrades.ts`:

```ts
import type { UpgradeId } from './ids';
import type { UpgradeDef } from './types';

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  strongerFluctuations: {
    id: 'strongerFluctuations',
    era: 'quantum',
    cost: { resource: 'energy', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'fluctuation', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'fluctuation', count: 5 },
  },
  vacuumResonance: {
    id: 'vacuumResonance',
    era: 'quantum',
    cost: { resource: 'energy', amount: 250 },
    effect: { type: 'tapMultiplier', factor: 3 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 150 },
  },
  quarkCondensation: {
    id: 'quarkCondensation',
    era: 'quantum',
    cost: { resource: 'quark', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'quarkField', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'quarkField', count: 5 },
  },
  gluonBinding: {
    id: 'gluonBinding',
    era: 'quantum',
    cost: { resource: 'hadron', amount: 50 },
    effect: { type: 'generatorMultiplier', generator: 'confinement', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'confinement', count: 5 },
  },
};
```

`src/engine/content/balance.ts`:

```ts
import type { ResourceId } from './ids';

/** Energía que da un toque sin mejoras. */
export const TAP_BASE = 1;
/** Recurso que produce el toque. */
export const TAP_RESOURCE: ResourceId = 'energy';
```

`src/engine/content/index.ts`:

```ts
export * from './ids';
export * from './types';
export { ERAS } from './eras';
export { RESOURCES } from './resources';
export { GENERATORS } from './generators';
export { UPGRADES } from './upgrades';
export { TAP_BASE, TAP_RESOURCE } from './balance';
```

- [ ] **Step 4: Correr y verificar que pasan**

Run: `npx jest src/engine/content src/engine/purity.test.ts`
Esperado: PASS (content: 4 tests; purity: 1 + un test por archivo del engine).

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "feat(engine): add Quantum Era content and engine purity guard

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: GameState, condiciones y desbloqueos

**Archivos:**
- Crear: `src/engine/state.ts`, `src/engine/conditions.ts`, `src/engine/testing.ts`
- Test: `src/engine/conditions.test.ts`

Diseño: los desbloqueos son **permanentes dentro de una partida** (si el jugador baja de 50 de energía, el Campo de quarks sigue visible). `updateUnlocks` devuelve **la misma referencia** si nada cambió (importante para no re-renderizar de más). Un recurso es visible si algún generador desbloqueado lo produce o si su cantidad es > 0.

Excepción documentada a "todo número es Decimal": `stats.playTimeSeconds` es un `number` porque es metadato de tiempo, no un valor del juego.

- [ ] **Step 1: Escribir el test que falla**

`src/engine/conditions.test.ts`:

```ts
import { D } from './decimal';
import { isConditionMet, updateUnlocks, visibleResources } from './conditions';
import { createInitialState } from './state';
import { makeState } from './testing';

describe('createInitialState', () => {
  it('starts with zero resources and generators', () => {
    const s = createInitialState();
    expect(s.resources.energy.eq(0)).toBe(true);
    expect(s.resources.hadron.eq(0)).toBe(true);
    expect(s.generators.fluctuation.eq(0)).toBe(true);
    expect(s.upgrades).toEqual([]);
    expect(s.stats.playTimeSeconds).toBe(0);
  });

  it('unlocks the quantum era and the always-available generator', () => {
    const s = createInitialState();
    expect(s.unlocked.eras).toEqual(['quantum']);
    expect(s.unlocked.generators).toEqual(['fluctuation']);
    expect(s.unlocked.upgrades).toEqual([]);
  });
});

describe('isConditionMet', () => {
  const s = makeState({ resources: { energy: 60 }, generators: { fluctuation: 5 } });

  it('always', () => {
    expect(isConditionMet(s, { type: 'always' })).toBe(true);
  });

  it('resourceAtLeast', () => {
    expect(isConditionMet(s, { type: 'resourceAtLeast', resource: 'energy', amount: 60 })).toBe(true);
    expect(isConditionMet(s, { type: 'resourceAtLeast', resource: 'energy', amount: 61 })).toBe(false);
  });

  it('generatorAtLeast', () => {
    expect(isConditionMet(s, { type: 'generatorAtLeast', generator: 'fluctuation', count: 5 })).toBe(true);
    expect(isConditionMet(s, { type: 'generatorAtLeast', generator: 'fluctuation', count: 6 })).toBe(false);
  });
});

describe('updateUnlocks', () => {
  it('unlocks quarkField at 50 energy', () => {
    const base = createInitialState();
    const s = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(50) } });
    expect(s.unlocked.generators).toContain('quarkField');
  });

  it('keeps unlocks after the condition stops holding', () => {
    const base = createInitialState();
    const unlocked = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(50) } });
    const poorer = { ...unlocked, resources: { ...unlocked.resources, energy: D(0) } };
    expect(updateUnlocks(poorer).unlocked.generators).toContain('quarkField');
  });

  it('returns the same reference when nothing changes', () => {
    const s = createInitialState();
    expect(updateUnlocks(s)).toBe(s);
  });

  it('unlocks upgrades by generator count', () => {
    const s = makeState({ generators: { fluctuation: 5 } });
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('visibleResources', () => {
  it('shows only energy at the start', () => {
    expect(visibleResources(createInitialState())).toEqual(['energy']);
  });

  it('shows quarks once quarkField is unlocked', () => {
    expect(visibleResources(makeState({ resources: { energy: 50 } }))).toEqual(['energy', 'quark']);
  });

  it('shows a resource with a positive amount even if no generator produces it yet', () => {
    const base = createInitialState();
    const s = { ...base, resources: { ...base.resources, hadron: D(1) } };
    expect(visibleResources(s)).toEqual(['energy', 'hadron']);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx jest src/engine/conditions.test.ts`
Esperado: FAIL, `Cannot find module './conditions'`.

- [ ] **Step 3: Implementación**

`src/engine/state.ts`:

```ts
import { D, type Decimal } from './decimal';
import {
  GENERATOR_IDS,
  RESOURCE_IDS,
  type EraId,
  type GeneratorId,
  type ResourceId,
  type UpgradeId,
} from './content';
import { updateUnlocks } from './conditions';

export interface GameState {
  resources: Record<ResourceId, Decimal>;
  /** Cantidad comprada de cada generador. */
  generators: Record<GeneratorId, Decimal>;
  /** Mejoras compradas (de una sola compra). */
  upgrades: UpgradeId[];
  /** Ids ya revelados al jugador; nunca se quitan dentro de una partida. */
  unlocked: { eras: EraId[]; generators: GeneratorId[]; upgrades: UpgradeId[] };
  /** Metadatos: number a propósito, no son valores del juego. */
  stats: { playTimeSeconds: number };
}

function zeroRecord<K extends string>(ids: readonly K[]): Record<K, Decimal> {
  return Object.fromEntries(ids.map((id) => [id, D(0)])) as Record<K, Decimal>;
}

export function createInitialState(): GameState {
  return updateUnlocks({
    resources: zeroRecord(RESOURCE_IDS),
    generators: zeroRecord(GENERATOR_IDS),
    upgrades: [],
    unlocked: { eras: [], generators: [], upgrades: [] },
    stats: { playTimeSeconds: 0 },
  });
}
```

`src/engine/conditions.ts`:

```ts
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
  type Condition,
  type ResourceId,
} from './content';
import type { GameState } from './state';

export function isConditionMet(state: GameState, condition: Condition): boolean {
  switch (condition.type) {
    case 'always':
      return true;
    case 'resourceAtLeast':
      return state.resources[condition.resource].gte(condition.amount);
    case 'generatorAtLeast':
      return state.generators[condition.generator].gte(condition.count);
  }
}

function addMet<T extends string>(
  current: T[],
  all: readonly T[],
  met: (id: T) => boolean,
): T[] {
  const added = all.filter((id) => !current.includes(id) && met(id));
  return added.length === 0 ? current : [...current, ...added];
}

/** Agrega los ids cuyas condiciones se cumplen. Misma referencia si no cambia nada. */
export function updateUnlocks(state: GameState): GameState {
  const { unlocked } = state;
  const eras = addMet(unlocked.eras, ERA_IDS, (id) => isConditionMet(state, ERAS[id].unlock));
  const generators = addMet(unlocked.generators, GENERATOR_IDS, (id) =>
    isConditionMet(state, GENERATORS[id].unlock),
  );
  const upgrades = addMet(unlocked.upgrades, UPGRADE_IDS, (id) =>
    isConditionMet(state, UPGRADES[id].unlock),
  );
  if (
    eras === unlocked.eras &&
    generators === unlocked.generators &&
    upgrades === unlocked.upgrades
  ) {
    return state;
  }
  return { ...state, unlocked: { eras, generators, upgrades } };
}

/** Recursos que la UI debe mostrar, en orden de contenido. */
export function visibleResources(state: GameState): ResourceId[] {
  return RESOURCE_IDS.filter(
    (id) =>
      state.resources[id].gt(0) ||
      state.unlocked.generators.some((g) => GENERATORS[g].produces.resource === id),
  );
}
```

`src/engine/testing.ts` (helper solo para tests; vive en el engine porque lo usan todos los tests del engine):

```ts
import { D, type DecimalSource } from './decimal';
import type { GeneratorId, ResourceId, UpgradeId } from './content';
import { updateUnlocks } from './conditions';
import { createInitialState, type GameState } from './state';

export interface StateOverrides {
  resources?: Partial<Record<ResourceId, DecimalSource>>;
  generators?: Partial<Record<GeneratorId, DecimalSource>>;
  upgrades?: UpgradeId[];
}

/** Estado inicial con overrides, y desbloqueos recalculados. */
export function makeState(overrides: StateOverrides = {}): GameState {
  const base = createInitialState();
  const resources = { ...base.resources };
  for (const [id, value] of Object.entries(overrides.resources ?? {})) {
    if (value !== undefined) resources[id as ResourceId] = D(value);
  }
  const generators = { ...base.generators };
  for (const [id, value] of Object.entries(overrides.generators ?? {})) {
    if (value !== undefined) generators[id as GeneratorId] = D(value);
  }
  return updateUnlocks({
    ...base,
    resources,
    generators,
    upgrades: overrides.upgrades ?? [],
  });
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx jest src/engine/conditions.test.ts`
Esperado: PASS (12 tests).

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "feat(engine): add GameState, unlock conditions and visible resources

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Fórmulas (costos, multiplicadores, producción, toque)

**Archivos:**
- Crear: `src/engine/formulas.ts`
- Test: `src/engine/formulas.test.ts`

Este archivo es el punto único donde la Fase 3 agregará los efectos de constantes y mejoras permanentes: toda la UI y el tick leen producción y costos **solo** a través de estas funciones.

- [ ] **Step 1: Escribir el test que falla**

`src/engine/formulas.test.ts`:

```ts
import {
  generatorCost,
  generatorMultiplier,
  productionPerSecond,
  resourceRatePerSecond,
  tapValue,
} from './formulas';
import { makeState } from './testing';

describe('generatorCost', () => {
  it('is base * growth^owned', () => {
    expect(generatorCost(makeState(), 'fluctuation').toNumber()).toBeCloseTo(10);
    expect(
      generatorCost(makeState({ generators: { fluctuation: 2 } }), 'fluctuation').toNumber(),
    ).toBeCloseTo(13.225);
    expect(generatorCost(makeState(), 'quarkField').toNumber()).toBeCloseTo(100);
  });
});

describe('generatorMultiplier', () => {
  it('is 1 without upgrades', () => {
    expect(generatorMultiplier(makeState(), 'fluctuation').toNumber()).toBe(1);
  });

  it('applies only the upgrades that target the generator', () => {
    const s = makeState({ upgrades: ['strongerFluctuations'] });
    expect(generatorMultiplier(s, 'fluctuation').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'quarkField').toNumber()).toBe(1);
  });
});

describe('productionPerSecond', () => {
  it('is owned * perSecond * multiplier', () => {
    expect(
      productionPerSecond(makeState({ generators: { fluctuation: 3 } }), 'fluctuation').toNumber(),
    ).toBeCloseTo(3);
    expect(
      productionPerSecond(
        makeState({ generators: { fluctuation: 3 }, upgrades: ['strongerFluctuations'] }),
        'fluctuation',
      ).toNumber(),
    ).toBeCloseTo(6);
    expect(
      productionPerSecond(makeState({ generators: { quarkField: 4 } }), 'quarkField').toNumber(),
    ).toBeCloseTo(2);
  });
});

describe('resourceRatePerSecond', () => {
  it('sums every generator producing the resource', () => {
    const s = makeState({ generators: { fluctuation: 2, confinement: 5 } });
    expect(resourceRatePerSecond(s, 'energy').toNumber()).toBeCloseTo(2);
    expect(resourceRatePerSecond(s, 'hadron').toNumber()).toBeCloseTo(1);
    expect(resourceRatePerSecond(s, 'quark').toNumber()).toBe(0);
  });
});

describe('tapValue', () => {
  it('is TAP_BASE times tap multipliers', () => {
    expect(tapValue(makeState()).toNumber()).toBe(1);
    expect(tapValue(makeState({ upgrades: ['vacuumResonance'] })).toNumber()).toBe(3);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx jest src/engine/formulas.test.ts`
Esperado: FAIL, `Cannot find module './formulas'`.

- [ ] **Step 3: Implementación**

`src/engine/formulas.ts`:

```ts
import { D, type Decimal } from './decimal';
import {
  GENERATORS,
  GENERATOR_IDS,
  TAP_BASE,
  UPGRADES,
  type GeneratorId,
  type ResourceId,
} from './content';
import type { GameState } from './state';

export function generatorCost(state: GameState, id: GeneratorId): Decimal {
  const { base, growth } = GENERATORS[id].cost;
  return D(base).mul(D(growth).pow(state.generators[id]));
}

export function generatorMultiplier(state: GameState, id: GeneratorId): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    return effect.type === 'generatorMultiplier' && effect.generator === id
      ? acc.mul(effect.factor)
      : acc;
  }, D(1));
}

export function productionPerSecond(state: GameState, id: GeneratorId): Decimal {
  return state.generators[id]
    .mul(GENERATORS[id].produces.perSecond)
    .mul(generatorMultiplier(state, id));
}

export function resourceRatePerSecond(state: GameState, resource: ResourceId): Decimal {
  return GENERATOR_IDS.filter((id) => GENERATORS[id].produces.resource === resource).reduce(
    (acc, id) => acc.add(productionPerSecond(state, id)),
    D(0),
  );
}

export function tapValue(state: GameState): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    return effect.type === 'tapMultiplier' ? acc.mul(effect.factor) : acc;
  }, D(TAP_BASE));
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx jest src/engine/formulas.test.ts`
Esperado: PASS (7 tests).

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "feat(engine): add cost, multiplier, production and tap formulas

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Validación de estado y `tick`

**Archivos:**
- Crear: `src/engine/validate.ts`, `src/engine/tick.ts`
- Test: `src/engine/validate.test.ts`, `src/engine/tick.test.ts`

Diseño: `tick` devuelve `{ state, discarded }`. Si el resultado tiene NaN/Infinity o negativos, se descarta el tick (se devuelve el estado anterior, misma referencia) y `discarded: true`, para que el store lo reporte (spec §6). `dt` inválido (≤ 0, NaN, infinito) es un no-op sin reporte.

- [ ] **Step 1: Escribir los tests que fallan**

`src/engine/validate.test.ts`:

```ts
import { D } from './decimal';
import { createInitialState } from './state';
import { isStateValid } from './validate';

describe('isStateValid', () => {
  it('accepts the initial state', () => {
    expect(isStateValid(createInitialState())).toBe(true);
  });

  it('rejects NaN, Infinity and negative resources', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(NaN) } })).toBe(false);
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(Infinity) } })).toBe(false);
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(-1) } })).toBe(false);
  });

  it('rejects invalid generator counts', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(NaN) } })).toBe(false);
  });
});
```

`src/engine/tick.test.ts`:

```ts
import { D } from './decimal';
import { createInitialState } from './state';
import { makeState } from './testing';
import { tick } from './tick';

describe('tick', () => {
  it('adds production * dt to each produced resource', () => {
    const { state, discarded } = tick(makeState({ generators: { fluctuation: 2 } }), 1);
    expect(discarded).toBe(false);
    expect(state.resources.energy.toNumber()).toBeCloseTo(2);
  });

  it('scales with fractional dt', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 10 } }), 0.1);
    expect(state.resources.energy.toNumber()).toBeCloseTo(1);
  });

  it('produces several resources at once', () => {
    const { state } = tick(makeState({ generators: { quarkField: 2, confinement: 5 } }), 2);
    expect(state.resources.quark.toNumber()).toBeCloseTo(2);
    expect(state.resources.hadron.toNumber()).toBeCloseTo(2);
  });

  it('applies unlocks reached during the tick', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 50 } }), 1);
    expect(state.unlocked.generators).toContain('quarkField');
  });

  it('accumulates play time', () => {
    const { state } = tick(createInitialState(), 0.5);
    expect(state.stats.playTimeSeconds).toBeCloseTo(0.5);
  });

  it('does not mutate the input state', () => {
    const input = makeState({ generators: { fluctuation: 2 } });
    tick(input, 1);
    expect(input.resources.energy.eq(0)).toBe(true);
  });

  it.each([0, -1, NaN, Infinity])('ignores invalid dt %p', (dt) => {
    const input = createInitialState();
    const result = tick(input, dt);
    expect(result.state).toBe(input);
    expect(result.discarded).toBe(false);
  });

  it('discards a tick that produces invalid numbers', () => {
    const base = makeState({ generators: { fluctuation: 1 } });
    const broken = { ...base, resources: { ...base.resources, energy: D(NaN) } };
    const result = tick(broken, 1);
    expect(result.discarded).toBe(true);
    expect(result.state).toBe(broken);
  });
});
```

- [ ] **Step 2: Correr y verificar que fallan**

Run: `npx jest src/engine/validate.test.ts src/engine/tick.test.ts`
Esperado: FAIL, `Cannot find module './validate'` / `'./tick'`.

- [ ] **Step 3: Implementación**

`src/engine/validate.ts`:

```ts
import { isValidDecimal, type Decimal } from './decimal';
import type { GameState } from './state';

function allValidAndNonNegative(values: Decimal[]): boolean {
  return values.every((v) => isValidDecimal(v) && v.gte(0));
}

/** Invariantes: ningún recurso ni generador es NaN, infinito o negativo. */
export function isStateValid(state: GameState): boolean {
  return (
    allValidAndNonNegative(Object.values(state.resources)) &&
    allValidAndNonNegative(Object.values(state.generators))
  );
}
```

`src/engine/tick.ts`:

```ts
import { GENERATORS, GENERATOR_IDS } from './content';
import { updateUnlocks } from './conditions';
import { productionPerSecond } from './formulas';
import type { GameState } from './state';
import { isStateValid } from './validate';

export interface TickResult {
  state: GameState;
  /** true si el tick produjo números inválidos y se descartó. */
  discarded: boolean;
}

export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }

  const resources = { ...state.resources };
  for (const id of GENERATOR_IDS) {
    const target = GENERATORS[id].produces.resource;
    resources[target] = resources[target].add(productionPerSecond(state, id).mul(dtSeconds));
  }

  const next = updateUnlocks({
    ...state,
    resources,
    stats: { ...state.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
  });

  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
```

- [ ] **Step 4: Correr y verificar que pasan**

Run: `npx jest src/engine/validate.test.ts src/engine/tick.test.ts`
Esperado: PASS.

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "feat(engine): add state validation and tick with invalid-tick discard

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Acciones del jugador

**Archivos:**
- Crear: `src/engine/actions.ts`
- Test: `src/engine/actions.test.ts`

Diseño (spec §5): una acción inválida (no desbloqueado, no alcanza, ya comprado) devuelve **la misma referencia** del estado. `canBuyGenerator`/`canBuyUpgrade` se exportan para que la UI deshabilite botones con la misma lógica.

- [ ] **Step 1: Escribir el test que falla**

`src/engine/actions.test.ts`:

```ts
import { D } from './decimal';
import { buyGenerator, buyUpgrade, canBuyGenerator, canBuyUpgrade, tap } from './actions';
import { createInitialState } from './state';
import { makeState } from './testing';

describe('tap', () => {
  it('adds tapValue energy', () => {
    expect(tap(createInitialState()).resources.energy.toNumber()).toBe(1);
    expect(tap(makeState({ upgrades: ['vacuumResonance'] })).resources.energy.toNumber()).toBe(3);
  });

  it('can unlock things', () => {
    const s = tap(makeState({ resources: { energy: 49 } }));
    expect(s.unlocked.generators).toContain('quarkField');
  });
});

describe('buyGenerator', () => {
  it('spends the cost and adds one generator', () => {
    const s = buyGenerator(makeState({ resources: { energy: 10 } }), 'fluctuation');
    expect(s.generators.fluctuation.toNumber()).toBe(1);
    expect(s.resources.energy.toNumber()).toBeCloseTo(0);
  });

  it('returns the same state when unaffordable', () => {
    const s = makeState({ resources: { energy: 9 } });
    expect(buyGenerator(s, 'fluctuation')).toBe(s);
    expect(canBuyGenerator(s, 'fluctuation')).toBe(false);
  });

  it('returns the same state when the generator is locked', () => {
    const base = createInitialState();
    const rich = { ...base, resources: { ...base.resources, energy: D(1000) } };
    expect(rich.unlocked.generators).not.toContain('quarkField');
    expect(buyGenerator(rich, 'quarkField')).toBe(rich);
    expect(canBuyGenerator(rich, 'quarkField')).toBe(false);
  });

  it('raises the next cost', () => {
    const s = buyGenerator(makeState({ resources: { energy: 100 } }), 'fluctuation');
    expect(s.resources.energy.toNumber()).toBeCloseTo(90);
    const s2 = buyGenerator(s, 'fluctuation');
    expect(s2.resources.energy.toNumber()).toBeCloseTo(78.5);
  });

  it('applies unlocks after buying', () => {
    const s = buyGenerator(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: 4 } }),
      'fluctuation',
    );
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('buyUpgrade', () => {
  const ready = makeState({ resources: { energy: 100 }, generators: { fluctuation: 5 } });

  it('spends the cost and records the upgrade', () => {
    expect(canBuyUpgrade(ready, 'strongerFluctuations')).toBe(true);
    const s = buyUpgrade(ready, 'strongerFluctuations');
    expect(s.upgrades).toEqual(['strongerFluctuations']);
    expect(s.resources.energy.toNumber()).toBeCloseTo(0);
  });

  it('cannot be bought twice', () => {
    const once = buyUpgrade(
      makeState({ resources: { energy: 500 }, generators: { fluctuation: 5 } }),
      'strongerFluctuations',
    );
    expect(canBuyUpgrade(once, 'strongerFluctuations')).toBe(false);
    expect(buyUpgrade(once, 'strongerFluctuations')).toBe(once);
  });

  it('returns the same state when locked or unaffordable', () => {
    const locked = makeState({ resources: { energy: 1000 } });
    expect(buyUpgrade(locked, 'strongerFluctuations')).toBe(locked);
    const poor = makeState({ resources: { energy: 99 }, generators: { fluctuation: 5 } });
    expect(buyUpgrade(poor, 'strongerFluctuations')).toBe(poor);
  });
});
```

Nota: en `locked`, `energy: 1000` desbloquea `vacuumResonance` y `quarkField`, pero no `strongerFluctuations` (requiere 5 fluctuaciones).

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx jest src/engine/actions.test.ts`
Esperado: FAIL, `Cannot find module './actions'`.

- [ ] **Step 3: Implementación**

`src/engine/actions.ts`:

```ts
import { GENERATORS, TAP_RESOURCE, UPGRADES, type GeneratorId, type UpgradeId } from './content';
import { updateUnlocks } from './conditions';
import { generatorCost, tapValue } from './formulas';
import type { GameState } from './state';

export function tap(state: GameState): GameState {
  return updateUnlocks({
    ...state,
    resources: {
      ...state.resources,
      [TAP_RESOURCE]: state.resources[TAP_RESOURCE].add(tapValue(state)),
    },
  });
}

export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  if (!state.unlocked.generators.includes(id)) return false;
  return state.resources[GENERATORS[id].cost.resource].gte(generatorCost(state, id));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  if (!canBuyGenerator(state, id)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateUnlocks({
    ...state,
    resources: {
      ...state.resources,
      [costResource]: state.resources[costResource].sub(generatorCost(state, id)),
    },
    generators: { ...state.generators, [id]: state.generators[id].add(1) },
  });
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (!state.unlocked.upgrades.includes(id)) return false;
  if (state.upgrades.includes(id)) return false;
  const { resource, amount } = UPGRADES[id].cost;
  return state.resources[resource].gte(amount);
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  if (!canBuyUpgrade(state, id)) return state;
  const { resource, amount } = UPGRADES[id].cost;
  return updateUnlocks({
    ...state,
    resources: { ...state.resources, [resource]: state.resources[resource].sub(amount) },
    upgrades: [...state.upgrades, id],
  });
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx jest src/engine/actions.test.ts`
Esperado: PASS (10 tests).

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "feat(engine): add tap and purchase actions

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Test de invariantes y API pública del engine

**Archivos:**
- Crear: `src/engine/index.ts`
- Test: `src/engine/invariants.test.ts`

- [ ] **Step 1: Escribir el test que falla**

`src/engine/invariants.test.ts` (importa desde `./index` a propósito, para validar la API pública):

```ts
import {
  GENERATOR_IDS,
  UPGRADE_IDS,
  buyGenerator,
  buyUpgrade,
  createInitialState,
  isStateValid,
  tap,
  tick,
  type GameState,
} from './index';

/** PRNG determinístico (mulberry32) para que los fallos sean reproducibles. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomStep(state: GameState, random: () => number): GameState {
  const roll = random();
  if (roll < 0.3) return tap(state);
  if (roll < 0.6) {
    return buyGenerator(state, GENERATOR_IDS[Math.floor(random() * GENERATOR_IDS.length)]);
  }
  if (roll < 0.7) {
    return buyUpgrade(state, UPGRADE_IDS[Math.floor(random() * UPGRADE_IDS.length)]);
  }
  return tick(state, random() * 5).state;
}

describe('engine invariants', () => {
  it.each([1, 2, 3, 42, 1337])('random play with seed %i keeps the state valid', (seed) => {
    const random = rng(seed);
    let state = createInitialState();
    for (let i = 0; i < 3000; i++) {
      state = randomStep(state, random);
      if (!isStateValid(state)) {
        throw new Error(`Invalid state at step ${i} (seed ${seed})`);
      }
    }
    expect(state.stats.playTimeSeconds).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx jest src/engine/invariants.test.ts`
Esperado: FAIL, `Cannot find module './index'`.

- [ ] **Step 3: Crear la API pública**

`src/engine/index.ts`:

```ts
export * from './content';
export { D, Decimal, isValidDecimal, type DecimalSource } from './decimal';
export { createInitialState, type GameState } from './state';
export { isConditionMet, updateUnlocks, visibleResources } from './conditions';
export {
  generatorCost,
  generatorMultiplier,
  productionPerSecond,
  resourceRatePerSecond,
  tapValue,
} from './formulas';
export { isStateValid } from './validate';
export { tick, type TickResult } from './tick';
export { buyGenerator, buyUpgrade, canBuyGenerator, canBuyUpgrade, tap } from './actions';
```

(`testing.ts` **no** se exporta: es solo para tests del engine. El store lo importa por ruta directa en sus tests.)

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx jest src/engine/invariants.test.ts`
Esperado: PASS (5 tests).

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/engine
git commit -m "test(engine): add random-play invariants and public engine API

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: i18n (ES/EN) con cobertura del contenido

**Archivos:**
- Crear: `src/i18n/index.ts`, `src/i18n/es.json`, `src/i18n/en.json`
- Test: `src/i18n/i18n.test.ts`

Contexto mobile: `expo-localization` lee el idioma del sistema del teléfono. Idioma por defecto: español si el teléfono está en español, inglés en cualquier otro caso. El selector de idioma en ajustes llega en Fase 2.

- [ ] **Step 1: Instalar**

```bash
npx expo install i18next react-i18next expo-localization
```

Verificar que `tsconfig.json` permita importar JSON: si `npm run typecheck` en el Step 5 se queja de los `.json`, agregar `"resolveJsonModule": true` en `compilerOptions`.

- [ ] **Step 2: Escribir el test que falla**

`src/i18n/i18n.test.ts`:

```ts
import { GENERATOR_IDS, RESOURCE_IDS, UPGRADE_IDS } from '../engine';
import en from './en.json';
import es from './es.json';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') acc[path] = value;
    else Object.assign(acc, flatten(value, path));
    return acc;
  }, {});
}

const flatEs = flatten(es);
const flatEn = flatten(en);

const contentKeys = [
  ...RESOURCE_IDS.map((id) => `resource.${id}`),
  ...GENERATOR_IDS.flatMap((id) => [`generator.${id}.name`, `generator.${id}.description`]),
  ...UPGRADE_IDS.flatMap((id) => [`upgrade.${id}.name`, `upgrade.${id}.description`]),
];

describe('translations', () => {
  it('es and en have exactly the same keys', () => {
    expect(Object.keys(flatEs).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it('no translation is empty', () => {
    for (const [key, value] of [...Object.entries(flatEs), ...Object.entries(flatEn)]) {
      expect({ key, empty: value.trim() === '' }).toEqual({ key, empty: false });
    }
  });

  it.each(contentKeys)('content key %s exists in both languages', (key) => {
    expect(flatEs[key]).toBeDefined();
    expect(flatEn[key]).toBeDefined();
  });
});
```

- [ ] **Step 3: Correr y verificar que falla**

Run: `npx jest src/i18n`
Esperado: FAIL, `Cannot find module './en.json'`.

- [ ] **Step 4: Crear traducciones e inicialización**

`src/i18n/es.json`:

```json
{
  "tabs": {
    "universe": "Universo",
    "upgrades": "Mejoras"
  },
  "resource": {
    "energy": "Energía",
    "quark": "Quarks",
    "hadron": "Hadrones"
  },
  "generator": {
    "fluctuation": {
      "name": "Fluctuación cuántica",
      "description": "El vacío nunca está del todo vacío: pares de partículas surgen y se aniquilan, liberando energía."
    },
    "quarkField": {
      "name": "Campo de quarks",
      "description": "La energía del universo temprano se condensa en quarks libres."
    },
    "confinement": {
      "name": "Confinamiento",
      "description": "La fuerza fuerte une quarks de a tres: nacen protones y neutrones."
    }
  },
  "upgrade": {
    "strongerFluctuations": {
      "name": "Fluctuaciones amplificadas",
      "description": "Las fluctuaciones cuánticas producen el doble."
    },
    "vacuumResonance": {
      "name": "Resonancia del vacío",
      "description": "Cada toque genera el triple de energía."
    },
    "quarkCondensation": {
      "name": "Condensación de quarks",
      "description": "Los campos de quarks producen el doble."
    },
    "gluonBinding": {
      "name": "Ligadura de gluones",
      "description": "El confinamiento produce el doble."
    }
  },
  "universe": {
    "tap": "Perturbar el vacío",
    "tapHint": "+{{value}} de energía"
  },
  "generators": {
    "owned": "x{{count}}",
    "rate": "+{{value}} {{resource}}/s",
    "buy": "Comprar · {{cost}} {{resource}}"
  },
  "upgrades": {
    "empty": "Todavía no hay mejoras disponibles.",
    "buy": "Comprar · {{cost}} {{resource}}"
  },
  "resourceBar": {
    "rate": "+{{value}}/s"
  }
}
```

`src/i18n/en.json`:

```json
{
  "tabs": {
    "universe": "Universe",
    "upgrades": "Upgrades"
  },
  "resource": {
    "energy": "Energy",
    "quark": "Quarks",
    "hadron": "Hadrons"
  },
  "generator": {
    "fluctuation": {
      "name": "Quantum fluctuation",
      "description": "The vacuum is never truly empty: particle pairs pop in and out of existence, releasing energy."
    },
    "quarkField": {
      "name": "Quark field",
      "description": "The energy of the early universe condenses into free quarks."
    },
    "confinement": {
      "name": "Confinement",
      "description": "The strong force binds quarks in threes: protons and neutrons are born."
    }
  },
  "upgrade": {
    "strongerFluctuations": {
      "name": "Amplified fluctuations",
      "description": "Quantum fluctuations produce twice as much."
    },
    "vacuumResonance": {
      "name": "Vacuum resonance",
      "description": "Each tap generates three times as much energy."
    },
    "quarkCondensation": {
      "name": "Quark condensation",
      "description": "Quark fields produce twice as much."
    },
    "gluonBinding": {
      "name": "Gluon binding",
      "description": "Confinement produces twice as much."
    }
  },
  "universe": {
    "tap": "Disturb the vacuum",
    "tapHint": "+{{value}} energy"
  },
  "generators": {
    "owned": "x{{count}}",
    "rate": "+{{value}} {{resource}}/s",
    "buy": "Buy · {{cost}} {{resource}}"
  },
  "upgrades": {
    "empty": "No upgrades available yet.",
    "buy": "Buy · {{cost}} {{resource}}"
  },
  "resourceBar": {
    "rate": "+{{value}}/s"
  }
}
```

`src/i18n/index.ts`:

```ts
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import es from './es.json';

export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export function detectLanguage(): Language {
  return getLocales()[0]?.languageCode === 'es' ? 'es' : 'en';
}

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: detectLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
```

- [ ] **Step 5: Correr y verificar que pasa**

Run: `npx jest src/i18n`
Esperado: PASS.

- [ ] **Step 6: Verificación global y commit**

```bash
npm test && npm run typecheck
git add -A
git commit -m "feat(i18n): add i18next setup with es/en and content coverage test

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Formateo de números

**Archivos:**
- Crear: `src/utils/format-number.ts`
- Test: `src/utils/format-number.test.ts`

Reglas: siempre se **redondea hacia abajo** (para no mostrar que alcanza cuando no alcanza). `< 100`: hasta 2 decimales; `100–999`: entero; `≥ 1000`: sufijos K, M, B, T, Qa, Qi, Sx, Sp, Oc, No, Dc con hasta 2 decimales; más allá de `Dc` (≥ 1e36): notación científica `1.5e100`. Separador decimal configurable (`,` para español).

- [ ] **Step 1: Escribir el test que falla**

`src/utils/format-number.test.ts`:

```ts
import { D } from '@/engine';
import { formatNumber } from './format-number';

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [0.5, '0.5'],
    [0.29, '0.29'],
    [13.225, '13.22'],
    [99.999, '99.99'],
    [100.7, '100'],
    [999.9, '999'],
    [1000, '1K'],
    [1234, '1.23K'],
    [999999, '999.99K'],
    [1e6, '1M'],
    [2.5e9, '2.5B'],
    [1e12, '1T'],
    [5e34, '50Dc'],
  ])('formats %p as %p', (input, expected) => {
    expect(formatNumber(D(input))).toBe(expected);
  });

  it('uses scientific notation beyond the last suffix', () => {
    expect(formatNumber(D('1e36'))).toBe('1e36');
    expect(formatNumber(D('1.5e100'))).toBe('1.5e100');
    expect(formatNumber(D('2.345e5000'))).toBe('2.34e5000');
  });

  it('uses the given decimal separator', () => {
    expect(formatNumber(D(1234), ',')).toBe('1,23K');
    expect(formatNumber(D(0.5), ',')).toBe('0,5');
    expect(formatNumber(D('1.5e100'), ',')).toBe('1,5e100');
  });

  it('shows a dash for invalid numbers', () => {
    expect(formatNumber(D(NaN))).toBe('—');
  });
});
```

Nota: `5e34` → `50Dc` porque `Dc` = 1e33.

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx jest src/utils`
Esperado: FAIL, `Cannot find module './format-number'`.

- [ ] **Step 3: Implementación**

`src/utils/format-number.ts`:

```ts
import { Decimal, isValidDecimal } from '@/engine';

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
/** Tolerancia para errores de coma flotante (p. ej. 0.29 * 100 = 28.999999999999996). */
const EPSILON = 1e-6;

/** Trunca a 2 decimales (con tolerancia a error de coma flotante) y quita ceros sobrantes. */
function floor2(n: number): string {
  return String(Math.floor(n * 100 + EPSILON) / 100);
}

export function formatNumber(value: Decimal, decimalSeparator: '.' | ',' = '.'): string {
  if (!isValidDecimal(value)) return '—';

  let text: string;
  if (value.lt(100)) {
    text = floor2(value.toNumber());
  } else if (value.lt(1000)) {
    text = String(Math.floor(value.toNumber() + EPSILON));
  } else if (value.lt(Decimal.pow(10, SUFFIXES.length * 3))) {
    const n = value.toNumber();
    let tier = Math.floor(Math.log10(n) / 3);
    if (n / 10 ** (tier * 3) >= 1000) tier += 1;
    if (n / 10 ** (tier * 3) < 1) tier -= 1;
    text = floor2(n / 10 ** (tier * 3)) + SUFFIXES[tier];
  } else {
    const exponent = value.log10().floor();
    const mantissa = value.div(Decimal.pow(10, exponent)).toNumber();
    text = `${floor2(mantissa)}e${exponent.toString()}`;
  }

  return decimalSeparator === ',' ? text.replace('.', ',') : text;
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx jest src/utils`
Esperado: PASS. Si `2.345e5000` da `2.35e5000` o un exponente con decimales (`5000.000…`), cambiar el cálculo a `const exponent = Math.floor(value.log10().toNumber())` y `value.div(Decimal.pow(10, exponent))` y reintentar; reportar el cambio.

- [ ] **Step 5: Verificación global y commit**

```bash
npm test && npm run typecheck
git add src/utils
git commit -m "feat(ui): add locale-aware big number formatting

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Store de Zustand y game loop

**Archivos:**
- Crear: `src/store/game-store.ts`, `src/store/report.ts`, `src/store/game-loop.ts`, `src/store/use-game-loop.ts`
- Test: `src/store/game-store.test.ts`, `src/store/game-loop.test.ts`

Diseño: el store guarda `game: GameState` y expone acciones que delegan en el engine. Si el engine devuelve la misma referencia (acción inválida), el store no notifica a nadie. El loop corre cada 100 ms y calcula `dt` real con el reloj; `dt` se limita a 1 s por tick (si el sistema pausa el JS en background, al volver no se aplica un salto enorme: el progreso offline de verdad llega en Fase 4).

- [ ] **Step 1: Instalar**

```bash
npx expo install zustand
```

- [ ] **Step 2: Escribir los tests que fallan**

`src/store/game-loop.test.ts`:

```ts
import { MAX_TICK_SECONDS, computeDt } from './game-loop';

describe('computeDt', () => {
  it('converts elapsed ms to seconds', () => {
    expect(computeDt(1000, 1100)).toBeCloseTo(0.1);
  });

  it('caps long gaps', () => {
    expect(computeDt(0, 60_000)).toBe(MAX_TICK_SECONDS);
  });

  it('returns 0 when the clock goes backwards', () => {
    expect(computeDt(5000, 4000)).toBe(0);
  });
});
```

`src/store/game-store.test.ts`:

```ts
import { D, createInitialState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from './game-store';
import { reportError } from './report';

jest.mock('./report', () => ({ reportError: jest.fn() }));

beforeEach(() => {
  resetGameStore();
  jest.mocked(reportError).mockClear();
});

describe('game store', () => {
  it('tap adds energy', () => {
    useGameStore.getState().tap();
    expect(useGameStore.getState().game.resources.energy.toNumber()).toBe(1);
  });

  it('buyGenerator delegates to the engine', () => {
    resetGameStore(makeState({ resources: { energy: 10 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(1);
  });

  it('invalid actions do not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().buyGenerator('fluctuation');
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('advance runs the tick', () => {
    resetGameStore(makeState({ generators: { fluctuation: 2 } }));
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().game.resources.energy.toNumber()).toBeCloseTo(2);
  });

  it('advance reports and keeps the state when the tick is discarded', () => {
    const base = makeState({ generators: { fluctuation: 1 } });
    const broken = { ...base, resources: { ...base.resources, energy: D(NaN) } };
    resetGameStore(broken);
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().game).toBe(broken);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('resetGameStore defaults to a fresh state', () => {
    useGameStore.getState().tap();
    resetGameStore();
    expect(useGameStore.getState().game.resources.energy.eq(createInitialState().resources.energy)).toBe(true);
  });
});
```

- [ ] **Step 3: Correr y verificar que fallan**

Run: `npx jest src/store`
Esperado: FAIL, `Cannot find module './game-loop'` / `'./game-store'`.

- [ ] **Step 4: Implementación**

`src/store/report.ts`:

```ts
/** Punto único de reporte de errores. En Fase 4 se conecta a Sentry. */
export function reportError(message: string, context?: Record<string, unknown>): void {
  console.warn(`[cosmogenesis] ${message}`, context ?? {});
}
```

`src/store/game-loop.ts`:

```ts
export const TICK_MS = 100;
export const MAX_TICK_SECONDS = 1;

/** Segundos transcurridos entre dos lecturas de reloj, acotados a [0, MAX_TICK_SECONDS]. */
export function computeDt(lastMs: number, nowMs: number): number {
  const seconds = (nowMs - lastMs) / 1000;
  if (!(seconds > 0)) return 0;
  return Math.min(seconds, MAX_TICK_SECONDS);
}
```

`src/store/game-store.ts`:

```ts
import { create } from 'zustand';
import {
  buyGenerator,
  buyUpgrade,
  createInitialState,
  tap,
  tick,
  type GameState,
  type GeneratorId,
  type UpgradeId,
} from '@/engine';
import { reportError } from './report';

interface GameStore {
  game: GameState;
  tap: () => void;
  buyGenerator: (id: GeneratorId) => void;
  buyUpgrade: (id: UpgradeId) => void;
  advance: (dtSeconds: number) => void;
}

export const useGameStore = create<GameStore>()((set) => {
  /** Aplica una transición del engine; si devuelve la misma referencia, no notifica. */
  const apply = (fn: (game: GameState) => GameState) =>
    set((store) => {
      const next = fn(store.game);
      return next === store.game ? store : { game: next };
    });

  return {
    game: createInitialState(),
    tap: () => apply(tap),
    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),
    buyUpgrade: (id) => apply((game) => buyUpgrade(game, id)),
    advance: (dtSeconds) =>
      apply((game) => {
        const result = tick(game, dtSeconds);
        if (result.discarded) reportError('Discarded invalid tick', { dtSeconds });
        return result.state;
      }),
  };
});

/** Reemplaza la partida actual (tests; en Fase 4, carga de guardado). */
export function resetGameStore(game: GameState = createInitialState()): void {
  useGameStore.setState({ game });
}
```

`src/store/use-game-loop.ts`:

```ts
import { useEffect } from 'react';
import { TICK_MS, computeDt } from './game-loop';
import { useGameStore } from './game-store';

/** Corre el game loop mientras el componente que lo llama esté montado. */
export function useGameLoop(): void {
  const advance = useGameStore((s) => s.advance);
  useEffect(() => {
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = computeDt(last, now);
      last = now;
      advance(dt);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [advance]);
}
```

- [ ] **Step 5: Correr y verificar que pasan**

Run: `npx jest src/store`
Esperado: PASS (9 tests).

- [ ] **Step 6: Verificación global y commit**

```bash
npm test && npm run typecheck
git add -A
git commit -m "feat(store): add Zustand game store and 10 Hz game loop

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Tema, layout con tabs y barra de recursos

**Archivos:**
- Crear: `src/theme.ts`, `src/hooks/use-format.ts`, `src/components/resource-bar.tsx`
- Modificar (reemplazar entero): `src/app/_layout.tsx`
- Crear temporal: `src/app/upgrades.tsx` (placeholder que en Task 14 se reemplaza)

Contexto mobile: en Expo Router, `src/app/_layout.tsx` es el componente raíz; `<Tabs>` crea la barra inferior y cada `Tabs.Screen name="x"` corresponde al archivo `src/app/x.tsx`. Patrón de rendimiento: **cada selector devuelve un string ya formateado o un booleano**, así un componente solo se re-renderiza cuando cambia lo que muestra, aunque el estado cambie 10 veces por segundo. Selectores que devuelven arrays usan `useShallow` (Zustand v5 exige referencias estables).

La UI de esta fase es funcional y sobria: el estilo definitivo se hace en Fase 5.

- [ ] **Step 1: Tema**

`src/theme.ts`:

```ts
export const colors = {
  background: '#05060f',
  surface: '#11142a',
  surfaceAlt: '#1a1f3d',
  text: '#e8ecff',
  textMuted: '#8a93c2',
  accent: '#7c9cff',
  accentDisabled: '#2c3358',
  energy: '#ffd36e',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { md: 12, lg: 20 } as const;
```

- [ ] **Step 2: Hook de formato según idioma**

`src/hooks/use-format.ts`:

```ts
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decimal } from '@/engine';
import { formatNumber } from '@/utils/format-number';

/** Devuelve una función que formatea Decimals con el separador del idioma actual. */
export function useFormat(): (value: Decimal) => string {
  const { i18n } = useTranslation();
  const separator = i18n.language.startsWith('es') ? ',' : '.';
  return useCallback((value: Decimal) => formatNumber(value, separator), [separator]);
}
```

- [ ] **Step 3: Barra de recursos**

`src/components/resource-bar.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { resourceRatePerSecond, visibleResources, type ResourceId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function ResourceBar() {
  const ids = useGameStore(useShallow((s) => visibleResources(s.game)));
  return (
    <View style={styles.bar}>
      {ids.map((id) => (
        <ResourceItem key={id} id={id} />
      ))}
    </View>
  );
}

function ResourceItem({ id }: { id: ResourceId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const amount = useGameStore((s) => format(s.game.resources[id]));
  const rate = useGameStore((s) => format(resourceRatePerSecond(s.game, id)));
  return (
    <View style={styles.item}>
      <Text style={styles.label}>{t(`resource.${id}`)}</Text>
      <Text style={styles.amount}>{amount}</Text>
      <Text style={styles.rate}>{t('resourceBar.rate', { value: rate })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  item: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  label: { color: colors.textMuted, fontSize: 12 },
  amount: { color: colors.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  rate: { color: colors.textMuted, fontSize: 11, fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 4: Layout raíz con tabs**

Reemplazar `src/app/_layout.tsx` completo:

```tsx
import '@/i18n';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useGameLoop } from '@/store/use-game-loop';
import { colors } from '@/theme';

export default function RootLayout() {
  useGameLoop();
  const { t } = useTranslation();

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.surfaceAlt },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.universe') }} />
        <Tabs.Screen name="upgrades" options={{ title: t('tabs.upgrades') }} />
      </Tabs>
    </>
  );
}
```

Si `expo-status-bar` no está en `package.json`, instalarlo con `npx expo install expo-status-bar`. Si `sceneStyle` da error de tipos (versión de React Navigation distinta), consultar la skill `expo:expo-router` para la opción equivalente y reportar el cambio.

- [ ] **Step 5: Rutas provisorias**

Reemplazar `src/app/index.tsx`:

```tsx
import { ResourceBar } from '@/components/resource-bar';

export default function UniverseRoute() {
  return <ResourceBar />;
}
```

Crear `src/app/upgrades.tsx`:

```tsx
import { ResourceBar } from '@/components/resource-bar';

export default function UpgradesRoute() {
  return <ResourceBar />;
}
```

- [ ] **Step 6: Verificación y commit**

```bash
npm test && npm run typecheck && npx expo-doctor
git add -A
git commit -m "feat(ui): add theme, tab layout, game loop wiring and resource bar

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Pantalla Universo (toque + generadores)

**Archivos:**
- Crear: `src/screens/universe/index.tsx`, `src/screens/universe/tap-button.tsx`, `src/screens/universe/generator-row.tsx`
- Modificar (reemplazar entero): `src/app/index.tsx`

- [ ] **Step 1: Botón de toque**

`src/screens/universe/tap-button.tsx`:

```tsx
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tapValue } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function TapButton() {
  const { t } = useTranslation();
  const format = useFormat();
  const tap = useGameStore((s) => s.tap);
  const value = useGameStore((s) => format(tapValue(s.game)));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={tap}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{t('universe.tap')}</Text>
      <Text style={styles.hint}>{t('universe.tapHint', { value })}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.energy,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  hint: { color: colors.energy, marginTop: spacing.xs, fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 2: Fila de generador**

`src/screens/universe/generator-row.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  GENERATORS,
  canBuyGenerator,
  generatorCost,
  productionPerSecond,
  type GeneratorId,
} from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function GeneratorRow({ id }: { id: GeneratorId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = GENERATORS[id];
  const owned = useGameStore((s) => format(s.game.generators[id]));
  const rate = useGameStore((s) => format(productionPerSecond(s.game, id)));
  const cost = useGameStore((s) => format(generatorCost(s.game, id)));
  const affordable = useGameStore((s) => canBuyGenerator(s.game, id));
  const buy = useGameStore((s) => s.buyGenerator);

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.name}>{t(`generator.${id}.name`)}</Text>
        <Text style={styles.owned}>{t('generators.owned', { count: owned })}</Text>
      </View>
      <Text style={styles.description}>{t(`generator.${id}.description`)}</Text>
      <Text style={styles.rate}>
        {t('generators.rate', { value: rate, resource: t(`resource.${def.produces.resource}`) })}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !affordable }}
        disabled={!affordable}
        onPress={() => buy(id)}
        style={({ pressed }) => [
          styles.buy,
          !affordable && styles.buyDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.buyText}>
          {t('generators.buy', { cost, resource: t(`resource.${def.cost.resource}`) })}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  owned: { color: colors.accent, fontWeight: '700', fontVariant: ['tabular-nums'] },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  rate: { color: colors.text, fontSize: 13, marginTop: spacing.sm, fontVariant: ['tabular-nums'] },
  buy: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 3: Pantalla y ruta**

`src/screens/universe/index.tsx`:

```tsx
import { ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { GENERATOR_IDS } from '@/engine';
import { ResourceBar } from '@/components/resource-bar';
import { useGameStore } from '@/store/game-store';
import { spacing } from '@/theme';
import { GeneratorRow } from './generator-row';
import { TapButton } from './tap-button';

export function UniverseScreen() {
  const ids = useGameStore(
    useShallow((s) => GENERATOR_IDS.filter((id) => s.game.unlocked.generators.includes(id))),
  );

  return (
    <View style={styles.container}>
      <ResourceBar />
      <ScrollView contentContainerStyle={styles.content}>
        <TapButton />
        {ids.map((id) => (
          <GeneratorRow key={id} id={id} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
});
```

Reemplazar `src/app/index.tsx`:

```tsx
import { UniverseScreen } from '@/screens/universe';

export default function UniverseRoute() {
  return <UniverseScreen />;
}
```

- [ ] **Step 4: Verificación y commit**

```bash
npm test && npm run typecheck
git add -A
git commit -m "feat(ui): add Universe screen with tap button and generator list

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Pantalla Mejoras

**Archivos:**
- Crear: `src/screens/upgrades/index.tsx`, `src/screens/upgrades/upgrade-row.tsx`
- Modificar (reemplazar entero): `src/app/upgrades.tsx`

Muestra mejoras desbloqueadas y no compradas, en orden de contenido.

- [ ] **Step 1: Fila de mejora**

`src/screens/upgrades/upgrade-row.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, UPGRADES, canBuyUpgrade, type UpgradeId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function UpgradeRow({ id }: { id: UpgradeId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  const affordable = useGameStore((s) => canBuyUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyUpgrade);
  const cost = format(D(def.cost.amount));

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{t(`upgrade.${id}.name`)}</Text>
      <Text style={styles.description}>{t(`upgrade.${id}.description`)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !affordable }}
        disabled={!affordable}
        onPress={() => buy(id)}
        style={({ pressed }) => [
          styles.buy,
          !affordable && styles.buyDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.buyText}>
          {t('upgrades.buy', { cost, resource: t(`resource.${def.cost.resource}`) })}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  buy: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
```

- [ ] **Step 2: Pantalla y ruta**

`src/screens/upgrades/index.tsx`:

```tsx
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { UPGRADE_IDS } from '@/engine';
import { ResourceBar } from '@/components/resource-bar';
import { useGameStore } from '@/store/game-store';
import { colors, spacing } from '@/theme';
import { UpgradeRow } from './upgrade-row';

export function UpgradesScreen() {
  const { t } = useTranslation();
  const ids = useGameStore(
    useShallow((s) =>
      UPGRADE_IDS.filter(
        (id) => s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );

  return (
    <View style={styles.container}>
      <ResourceBar />
      <ScrollView contentContainerStyle={styles.content}>
        {ids.length === 0 ? (
          <Text style={styles.empty}>{t('upgrades.empty')}</Text>
        ) : (
          ids.map((id) => <UpgradeRow key={id} id={id} />)
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
```

Reemplazar `src/app/upgrades.tsx`:

```tsx
import { UpgradesScreen } from '@/screens/upgrades';

export default function UpgradesRoute() {
  return <UpgradesScreen />;
}
```

- [ ] **Step 3: Verificación y commit**

```bash
npm test && npm run typecheck
git add -A
git commit -m "feat(ui): add Upgrades screen

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Prueba en el celular y cierre de fase

**Archivos:** ninguno, salvo fixes que surjan (cada fix: `superpowers:systematic-debugging` primero, commit propio).

- [ ] **Step 1: Verificación automática completa** (`superpowers:verification-before-completion`)

```bash
npm test && npm run typecheck && npx expo-doctor
```

Esperado: todo verde. Pegar la salida en el reporte.

- [ ] **Step 2: ⚠️ ACCIÓN DEL USUARIO — instalar Expo Go y conectar**

Pedirle al usuario:
1. Instalar **Expo Go** desde Google Play en su Android.
2. En la PC: `npx expo start` dentro del repo.
3. Con el celular en la **misma red Wi-Fi**, abrir Expo Go y escanear el QR de la terminal.
4. Si no conecta (firewall de Windows o red aislada): `npx expo start --tunnel` y volver a escanear.

- [ ] **Step 3: ⚠️ ACCIÓN DEL USUARIO — checklist de prueba manual**

- [ ] La app abre con tabs "Universo" y "Mejoras" (o en inglés si el teléfono está en inglés).
- [ ] Tocar "Perturbar el vacío" suma 1 de energía por toque.
- [ ] Con 10 de energía se compra una Fluctuación cuántica; la energía sube sola (~1/s).
- [ ] Al llegar a 50 de energía aparece "Campo de quarks" y en la barra aparecen los Quarks.
- [ ] Con 10 quarks aparece "Confinamiento"; luego aparecen los Hadrones.
- [ ] Con 5 fluctuaciones aparece "Fluctuaciones amplificadas" en Mejoras; al comprarla la tasa de energía se duplica.
- [ ] Los botones sin plata alcanzable se ven deshabilitados y no hacen nada.
- [ ] Números ≥ 1000 se ven como `1,23K` (español) / `1.23K` (inglés).
- [ ] La app se siente fluida (sin trabas visibles al tocar rápido).

Si algo falla: `superpowers:systematic-debugging`, fix con test si es del engine, commit.

- [ ] **Step 4: Revisión de código de la fase**

Usar `superpowers:requesting-code-review` sobre el rango de commits de la Fase 1 (desde `0368a6e`). Aplicar feedback con `superpowers:receiving-code-review`.

- [ ] **Step 5: Cierre**

Reportar al usuario: qué quedó hecho, salida de tests/typecheck, resultado de la prueba manual, feedback de la revisión y qué se aplicó.
