# Fase 6b · Frente 1 — De manual a automático: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cada era repita el arco del género: el toque vale un valor fijo, una escalera de 4 mejoras por era lleva del toque al calor, de ahí a los fenómenos y al final a la autocompra, más un selector de compra ×1/×10/×máx, sin mover el ritmo global más de ±20 % de la línea base.

**Architecture:** Engine puro (`src/engine`): contenido nuevo como datos, fenómenos dentro de `tick`, `autobuyStep` y `buyGeneratorMany` como funciones puras, guardado v3 con su migración. Visual: el fenómeno es un bloque de uniformes del shader del cosmos (se funde con el fondo, no es un objeto encima), con su vida y su estallido en el renderer y una vista previa en Ajustes. La UI (store, selector, interruptor, caza del fenómeno) se monta al final, sobre el engine y el shader ya integrados.

**Tech Stack:** TypeScript, Expo / React Native, Zustand, Reanimated 4, Skia (SkSL), break_eternity.js (`Decimal`), i18next con claves tipadas, Jest + RNTL (asíncrono).

**Documentos:**

- Spec: `docs/superpowers/specs/2026-12-14-frente-1-manual-a-automatico-design.md`
- Rumbo y línea base: `docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`
- **Código completo de las tareas largas:** `docs/superpowers/plans/2026-12-14-frente-1-expandido.md` (de acá en adelante "el expandido"). Cada tarea de este plan dice qué secciones del expandido aplicar. Si un texto a reemplazar no aparece tal cual, **parar y reportarlo**; no improvisar.

---

## Números (calibrados con el simulador y aprobados)

Se fijaron en un prototipo con el simulador (`simulate`, dt 5 s, 16 h) y los aprobó el autor el 14/12/2026.

**Toque base por era** (`TAP_BASE_BY_ERA`): cuántica 1 · nucleosíntesis 4 · estelar 4. Se elimina `TAP_RATE_FRACTION`.

**Fenómenos** (`PHENOMENON`): intervalo 90 s · jitter ±30 % · visibles 10 s · recompensa 45 s de producción.

**Escalera** (costo · desbloqueo):

| Era            | 1. Toque (×3)                            | 2. Calor (techo ×3)                                 | Rojo vivo                              | 3. Fenómenos                                              | 4. Autocompra                                                 |
| -------------- | ---------------------------------------- | --------------------------------------------------- | -------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| Cuántica       | `vacuumResonance` 100 energía · siempre  | `glowingVacuum` 600 energía · tras el paso 1        | `redHot` 1500 energía · tras el paso 2 | `quantumFoamBursts` 150 quarks · 8 Campos de quarks       | `selfSustainingVacuum` 1000 hadrones · 600 hadrones           |
| Nucleosíntesis | `deuteriumSpark` 500 hidrógeno · siempre | `primordialFurnace` 2000 hidrógeno · tras el paso 1 | —                                      | `fusionFlashes` 5000 helio · 10 Síntesis de helio         | `fusionChain` 200 000 hidrógeno · 35 Síntesis de helio        |
| Estelar        | `stellarWind` 400 gas · siempre          | `burningCores` 2000 gas · tras el paso 1            | —                                      | `collapsingClouds` 8000 estrellas · 28 Colapsos estelares | `stellarGenerations` 150 000 oxígeno · 40 Fusiones de oxígeno |

**Frecuencia de fenómenos** (mejora por niveles, en ✦): 15 ✦ → ×0,8 · 45 ✦ → ×0,65 · 120 ✦ → ×0,5 (un fenómeno cada ~45 s en el tope).

**Resultados en el prototipo:**

| Métrica                                               | Objetivo                        | Resultado                                          |
| ----------------------------------------------------- | ------------------------------- | -------------------------------------------------- |
| Primera mejora                                        | ≤ 60 s                          | 56 s                                               |
| Compras nuevas por ventana de 3 min (primeros 15 min) | ≥ 1                             | 3 · 2 · 3 · 2 · 1                                  |
| Fracción mínima del toque por era                     | < 15 %                          | cuántica 0 % · nucleosíntesis 0 % · estelar 10,8 % |
| Escalera cuántica (s)                                 | paso 1 < 60 s, paso 2 a 2–3 min | 56 · 156 · 296 · 510 (rojo vivo: 270)              |
| Escalera nucleosíntesis (s desde el inicio)           | —                               | 684 · 832 · 1912 · 3546 (entra a los 660 s)        |
| Escalera estelar (s desde el inicio)                  | —                               | 4463 · 4637 · 7014 · 9713 (entra a los 4443 s)     |
| Era 2                                                 | 10,8 min ± 20 %                 | 10,8 min                                           |
| Primer crunch disponible                              | 1,38 h ± 20 %                   | 1,23 h                                             |
| Planeta                                               | 5,83 h ± 20 %                   | 5,63 h                                             |

Guardas nuevas de `balance.test.ts` (±20 % de la línea base): era 2 entre 8,64 y 12,96 min · crunch entre 1,1 y 1,66 h · planeta entre 4,66 y 7 h.

---

## Orden de ejecución, frentes y worktrees

```
C1 (i18n)  ──►  A (engine, A1→A6)  ∥  B (shader, B1→B4)  ──►  merge  ──►  D1→D6 (UI, en fase-6b)
```

1. **Antes de todo:** commitear este plan y el expandido en `fase-6b` (ya hecho en el chat de diseño).
2. **C1 en `fase-6b`, solo.** Las claves i18n están tipadas (`i18next.d.ts`): si A o B usan una clave que todavía no existe, `tsc` falla. Por eso C1 va primero y no en paralelo.
3. **A ∥ B en worktrees hermanos**, creados desde `fase-6b` después de C1:
   - `../cosmo-f1-engine`, rama `f1-engine`: A1 → A2 → A3 → A4 → A5 → A6 (secuenciales, un implementador).
   - `../cosmo-f1-shader`, rama `f1-shader`: B1 → B2 → B3 → B4 (secuenciales, un implementador).
   - `node_modules` por junction: `New-Item -ItemType Junction -Path ..\cosmo-f1-engine\node_modules -Target .\node_modules` (ídem shader).
   - **No comparten archivos.** Los tests de fenómeno de `scene-input` van en un archivo nuevo (`src/visuals/scene-input-phenomenon.test.ts`) y `SceneInput.phenomenon` es opcional hasta D5, para que B no toque `scene-input.test.ts` ni `layers.test.ts` (que toca A1).
4. **Merge** de `f1-engine` y `f1-shader` en `fase-6b` (`git merge --no-ff`). Después: `npx jest --no-cache` y `npx tsc --noEmit`. Limpieza: `cmd //c rmdir <wt>\node_modules` **antes** de `git worktree remove --force <wt>`, después `git branch -d`.
5. **D1 → D6 en `fase-6b`, secuenciales.** D toca el store y la UI, que dependen de A y de B.

**Modelos por tarea** (implementador siempre `sonnet`):

| Tarea                               | Cumplimiento | Calidad                                           |
| ----------------------------------- | ------------ | ------------------------------------------------- |
| C1                                  | `haiku`      | `sonnet`                                          |
| A1                                  | `haiku`      | `sonnet`                                          |
| A2 (estado, guardado v3, migración) | `haiku`      | **`opus`**                                        |
| A3 (fenómenos en el tick, offline)  | `haiku`      | **`opus`**                                        |
| A4, A5                              | `haiku`      | `sonnet`                                          |
| A6 (simulador)                      | `haiku`      | `sonnet`                                          |
| B1                                  | `haiku`      | `sonnet`                                          |
| B2 (shader)                         | `haiku`      | **`opus`**                                        |
| B3 (renderer)                       | `haiku`      | **`opus`**                                        |
| B4                                  | `haiku`      | `sonnet`                                          |
| D1 (store, bucle de juego)          | `haiku`      | **`opus`**                                        |
| D2, D5                              | `haiku`      | `sonnet`                                          |
| D3, D4                              | `haiku`      | `sonnet`                                          |
| D6 (cierre de fase)                 | —            | **`opus`** (`superpowers:requesting-code-review`) |

---

## Convenciones para cada implementador

- Comentarios en español; nombres de tests en inglés, como el resto del repo.
- Formatear **solo los archivos tocados**: `npx prettier --write <archivos>`. Si prettier deja otros archivos modificados (fines de línea, fixtures, `es.json`/`en.json` solo por EOL), restaurarlos con `git checkout -- <archivo>`.
- Varios archivos usan fines de línea CRLF: para reemplazos, usar la herramienta Edit (no `sed` ni scripts con `\n`). **Nunca** editar JSON con `sed`.
- `git add` con rutas explícitas (las de cada tarea), nunca `git add -A` ni `git add .`.
- Un commit por tarea, con mensaje en inglés estilo conventional commits y, al final:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  ```
- Los tests derivan los números de `@/engine` (contenido), no los repiten a mano.
- RNTL es asíncrono en este repo: `await render(...)`, `await fireEvent.press(...)`, `await renderHook(...)`.
- Con Reanimated 4 no hay `runOnJS`: se usa `scheduleOnRN` de `react-native-worklets`.
- SkSL no se puede compilar en este entorno: bucles con cota constante, sin mezclar `int` y `float` (`1.0`, no `1`), y los tests que parsean `UNIFORM_ORDER`/`UNIFORM_COUNT` tienen que pasar.
- Reporte corto al terminar: qué hizo, resultado de `npx jest <archivos>` y `npx tsc --noEmit`, hash del commit, desvíos del plan (con el porqué) y dudas. Sin pegar diffs.

---

## Mapa de archivos

**Engine (frente A)**

- `src/engine/content/{types,ids,balance,index,upgrades,tiered-upgrades}.ts` — efectos `eraTapMultiplier`, `eraHeatCap`, `phenomena`, `autobuy`, `redHotBurst`; condición `upgradeOwned`; `TAP_BASE_BY_ERA`, `PHENOMENON`; las 12 mejoras; la frecuencia.
- `src/engine/conditions.ts`, `formulas.ts` — toque fijo por era, calor por era, `bulkCost`, `maxAffordable`.
- `src/engine/actions.ts` — `canRedHotBurst` exige `redHot`; `buyGeneratorMany`.
- `src/engine/state.ts`, `testing.ts`, `validate.ts`, `prestige.ts` — `phenomenaCaught`, `autobuyOff`, `stats.phenomenon`, `stats.nextPhenomenonAt`.
- `src/engine/production.ts` (nuevo) — `addProduction`, separado de `tick` para evitar el ciclo `tick ↔ phenomena`.
- `src/engine/phenomena.ts` (nuevo) — ciclo de fenómenos y `catchPhenomenon`.
- `src/engine/tick.ts`, `offline.ts` — los fenómenos avanzan en el tick; el offline los cancela.
- `src/engine/autobuy.ts` (nuevo) — `autobuyStep`, `setAutobuy`, `hasAutobuy`.
- `src/engine/sim/{policy,arc}.ts`, `balance.test.ts`, `scripts/balance.ts` — jugador nuevo, arco y guardas.
- `src/persistence/{serialize,migrations}.ts`, `__fixtures__/save-v3.json` — guardado v3.
- `src/screens/effect-text.ts`, `src/visuals/scene-layers.ts` — los efectos nuevos no tienen número ni capa.

**Shader (frente B)**

- `src/visuals/phenomenon-spot.ts` (nuevo) — eras con fenómeno, tipo visual, radio, lugar determinista en la zona y prueba de toque.
- `src/visuals/cosmos/types.ts`, `src/visuals/scene-input.ts` — `ScenePhenomenon`, `SceneInput.phenomenon` (opcional hasta D5), `withPreviewPhenomenon`.
- `src/visuals/cosmos/scene-shader.ts` — uniformes `phenA`/`phenB` y `phenLight` en SkSL.
- `src/visuals/cosmos/layers/phenomenon.ts` (nuevo), `renderer.ts`, `src/visuals/visual-events.ts` — vida, estallido y evento `phenomenonCaught`.
- `src/visuals/phenomenon-preview.ts` (nuevo), `use-cosmos-host.ts`, `src/store/ui-store.ts`, `src/store/dev-reset.ts`, `src/screens/settings/index.tsx`, `src/screens/main/index.tsx` — vista previa en Ajustes.

**UI (frente D)**

- `src/store/{game-store,live-handler}.ts`, `src/visuals/{live-dispatch,app-live-deps}.ts`, `src/visuals/fx/{celebrate-threshold,purchase-fx}.ts` — acciones nuevas, autocompra en el bucle, umbrales celebrados.
- `src/store/ui-store.ts`, `src/visuals/purchase-plan.ts`, `src/visuals/fx/purchase.ts`, `src/screens/universe/{buy-amount-selector,generator-row,index}.tsx` — selector ×1/×10/×máx.
- `src/screens/universe/autobuy-toggle.tsx` (nuevo) — interruptor de autocompra.
- `src/tutorial/steps.ts`, `src/screens/upgrades/upgrade-row.tsx`, `src/screens/constants/{frequency-row,index}.tsx` — tutorial y mejora de frecuencia.
- `src/visuals/{scene-input,phenomenon-catch,tap}.ts`, `src/screens/universe/cosmos-zone.tsx` — fenómenos en pantalla.

**Textos (C1):** `src/i18n/es.json`, `src/i18n/en.json`.

---

## Task C1: Todos los textos nuevos (es / en)

**Rama:** `fase-6b`. **Files:** Modify `src/i18n/es.json`, `src/i18n/en.json`.

Una sola tarea con todas las claves, para que A, B y D ya las encuentren tipadas. Las mejoras con `factor` llevan `{{value}}` y su texto no repite el número (lo exige `i18n.test.ts`). El tutorial **no** se toca acá: lo cambia D4 junto con sus pasos.

Nota: el nombre de `quantumFoamBursts` es "Burbujas de espuma", no "Espuma cuántica", porque ya existe la mejora permanente `quantumFoam` llamada así.

- [ ] **Step 1: Escribir el script de fusión fuera del repo**

Guardalo en tu scratchpad (no en el repo) como `merge-i18n.mjs`. Hace un merge profundo: agrega las claves nuevas al final de cada objeto y **reemplaza** los valores de las claves que ya existen (solo `tiered.stellarForge.description` y `constants.forge.ceiling`). No usa `sed`.

```js
import { readFileSync, writeFileSync } from 'node:fs';

const [, , esPath, enPath] = process.argv;

const es = {
  upgrade: {
    glowingVacuum: {
      name: 'Vacío incandescente',
      description: 'Con el calor al máximo, el toque de la era cuántica rinde hasta ×{{value}}.',
    },
    redHot: {
      name: 'Al rojo vivo',
      description: 'Tocar hasta el rojo vivo desata una ráfaga de producción.',
    },
    quantumFoamBursts: {
      name: 'Burbujas de espuma',
      description:
        'Empiezan a aflorar burbujas de espuma cuántica: atrapalas para adelantar producción.',
    },
    selfSustainingVacuum: {
      name: 'El vacío se sostiene solo',
      description: 'La era cuántica compra sola sus generadores.',
    },
    deuteriumSpark: {
      name: 'Chispa de deuterio',
      description: 'Cada toque genera ×{{value}} de hidrógeno.',
    },
    primordialFurnace: {
      name: 'Horno primordial',
      description: 'Con el calor al máximo, el toque de la nucleosíntesis rinde hasta ×{{value}}.',
    },
    fusionFlashes: {
      name: 'Destellos de fusión',
      description: 'Aparecen destellos de fusión de deuterio: atrapalos para adelantar producción.',
    },
    fusionChain: {
      name: 'Fusión en cadena',
      description: 'La nucleosíntesis compra sola sus generadores.',
    },
    stellarWind: {
      name: 'Viento estelar',
      description: 'Cada toque genera ×{{value}} de gas.',
    },
    burningCores: {
      name: 'Núcleos encendidos',
      description: 'Con el calor al máximo, el toque de la era estelar rinde hasta ×{{value}}.',
    },
    collapsingClouds: {
      name: 'Nubes que colapsan',
      description: 'Nubes de gas colapsan en estrellas: atrapalas para adelantar producción.',
    },
    stellarGenerations: {
      name: 'Generaciones estelares',
      description: 'La era estelar compra sola sus generadores.',
    },
  },
  tiered: {
    stellarForge: {
      description:
        'Tocar rápido calienta el cosmos y cada toque rinde más. La Forja multiplica el techo del calor de cada era.',
    },
    phenomenonFrequency: {
      name: 'Frecuencia de fenómenos',
      description:
        'Los fenómenos aparecen más seguido: cada nivel acorta la espera entre uno y otro.',
    },
  },
  phenomenon: {
    quantum: 'Burbuja de espuma cuántica',
    nucleosynthesis: 'Destello de fusión',
    stellar: 'Nube que colapsa',
  },
  fx: { phenomenon: '+{{seconds}} s' },
  universe: {
    catchPhenomenon: 'Atrapar fenómeno',
    catchPhenomenonHint: '{{name}}: +{{seconds}} s de producción',
    autobuy: 'Autocompra',
    autobuyA11y: 'Autocompra de {{era}}',
    autobuyHint: 'Compra sola los generadores de esta era',
    buyAmount: {
      label: 'Cantidad a comprar',
      one: '×1',
      ten: '×10',
      max: '×máx',
      oneA11y: 'Comprar de a uno',
      tenA11y: 'Comprar de a diez',
      maxA11y: 'Comprar el máximo que alcance',
    },
  },
  generators: {
    buyMany: 'Comprar ×{{amount}} · {{cost}} {{resource}}',
    buyManyA11y: 'Comprar {{amount}} {{name}} por {{cost}} {{resource}}',
  },
  constants: {
    forge: { ceiling: 'Multiplica el techo del calor de cada era: ×{{value}}' },
    frequency: {
      interval: 'Un fenómeno cada ~{{value}} s',
      nextInterval: 'Próximo nivel: cada ~{{value}} s',
    },
  },
  settings: {
    devPreview: {
      phenomenon: {
        quantum: 'Fenómeno: burbuja de espuma',
        nucleosynthesis: 'Fenómeno: destello de fusión',
        stellar: 'Fenómeno: nube que colapsa',
      },
    },
  },
};

const en = {
  upgrade: {
    glowingVacuum: {
      name: 'Glowing vacuum',
      description: 'At full heat, a quantum-era tap yields up to ×{{value}}.',
    },
    redHot: {
      name: 'Red hot',
      description: 'Tapping until red hot unleashes a burst of production.',
    },
    quantumFoamBursts: {
      name: 'Foam bubbles',
      description:
        'Quantum foam bubbles start to surface: catch them to get production in advance.',
    },
    selfSustainingVacuum: {
      name: 'Self-sustaining vacuum',
      description: 'The quantum era buys its generators on its own.',
    },
    deuteriumSpark: {
      name: 'Deuterium spark',
      description: 'Each tap generates ×{{value}} hydrogen.',
    },
    primordialFurnace: {
      name: 'Primordial furnace',
      description: 'At full heat, a nucleosynthesis tap yields up to ×{{value}}.',
    },
    fusionFlashes: {
      name: 'Fusion flashes',
      description: 'Deuterium fusion flashes appear: catch them to get production in advance.',
    },
    fusionChain: {
      name: 'Chain fusion',
      description: 'Nucleosynthesis buys its generators on its own.',
    },
    stellarWind: {
      name: 'Stellar wind',
      description: 'Each tap generates ×{{value}} gas.',
    },
    burningCores: {
      name: 'Burning cores',
      description: 'At full heat, a stellar-era tap yields up to ×{{value}}.',
    },
    collapsingClouds: {
      name: 'Collapsing clouds',
      description: 'Gas clouds collapse into stars: catch them to get production in advance.',
    },
    stellarGenerations: {
      name: 'Stellar generations',
      description: 'The stellar era buys its generators on its own.',
    },
  },
  tiered: {
    stellarForge: {
      description:
        'Tapping fast heats the cosmos and every tap pays more. The Forge multiplies the heat ceiling of every era.',
    },
    phenomenonFrequency: {
      name: 'Phenomenon frequency',
      description: 'Phenomena show up more often: each level shortens the wait between them.',
    },
  },
  phenomenon: {
    quantum: 'Quantum foam bubble',
    nucleosynthesis: 'Fusion flash',
    stellar: 'Collapsing cloud',
  },
  fx: { phenomenon: '+{{seconds}} s' },
  universe: {
    catchPhenomenon: 'Catch phenomenon',
    catchPhenomenonHint: '{{name}}: +{{seconds}} s of production',
    autobuy: 'Autobuy',
    autobuyA11y: '{{era}} autobuy',
    autobuyHint: "Buys this era's generators on its own",
    buyAmount: {
      label: 'Amount to buy',
      one: '×1',
      ten: '×10',
      max: '×max',
      oneA11y: 'Buy one at a time',
      tenA11y: 'Buy ten at a time',
      maxA11y: 'Buy as many as you can afford',
    },
  },
  generators: {
    buyMany: 'Buy ×{{amount}} · {{cost}} {{resource}}',
    buyManyA11y: 'Buy {{amount}} {{name}} for {{cost}} {{resource}}',
  },
  constants: {
    forge: { ceiling: "Multiplies every era's heat ceiling: ×{{value}}" },
    frequency: {
      interval: 'One phenomenon every ~{{value}} s',
      nextInterval: 'Next level: every ~{{value}} s',
    },
  },
  settings: {
    devPreview: {
      phenomenon: {
        quantum: 'Phenomenon: foam bubble',
        nucleosynthesis: 'Phenomenon: fusion flash',
        stellar: 'Phenomenon: collapsing cloud',
      },
    },
  },
};

function merge(target, add) {
  for (const [key, value] of Object.entries(add)) {
    if (typeof value === 'object' && value !== null) {
      if (typeof target[key] !== 'object' || target[key] === null) target[key] = {};
      merge(target[key], value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

for (const [path, add] of [
  [esPath, es],
  [enPath, en],
]) {
  const json = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify(merge(json, add), null, 2) + '\n', 'utf8');
}
```

- [ ] **Step 2: Correrlo y formatear**

```bash
node <scratchpad>/merge-i18n.mjs src/i18n/es.json src/i18n/en.json
npx prettier --write src/i18n/es.json src/i18n/en.json
git diff --stat
```

Esperado: solo cambian `es.json` y `en.json`, con inserciones (y dos líneas modificadas por idioma: la descripción de la Forja y `constants.forge.ceiling`). Revisá el diff: ninguna clave duplicada, ningún texto viejo borrado salvo esos dos.

- [ ] **Step 3: Verificar**

```bash
npx jest src/i18n src/screens/constants/forge-row.test.tsx
npx tsc --noEmit
```

Esperado: PASS y tsc limpio. (Las claves de las mejoras nuevas todavía no las pide el test de contenido, porque los ids llegan en A1; sí las validan los tests de "mismas claves" y "mismos placeholders").

- [ ] **Step 4: Commit**

```bash
git add src/i18n/es.json src/i18n/en.json
git commit -m "feat(i18n): texts for the era ladder, phenomena, autobuy and bulk buying"
```

---

## Frente A — Engine (worktree `../cosmo-f1-engine`, rama `f1-engine`)

Antes de A1, en el worktree: `npx jest` para tener la línea base (todo verde). Al final de **cada** tarea, además de los tests de la tarea, correr la suite entera (`npx jest`) y `npx tsc --noEmit`. Si falla algo que la tarea no menciona, reportarlo antes de arreglarlo.

### Task A1: Toque fijo por era y escalera de mejoras

**Files:** las de la sección **A1** del expandido:

- Modify: `src/engine/content/{types,ids,balance,index,upgrades}.ts`, `src/engine/{conditions,formulas,actions,index}.ts`, `src/screens/effect-text.ts`, `src/visuals/scene-layers.ts`
- Tests: `src/engine/content/content.test.ts`, `src/engine/{conditions,formulas,actions}.test.ts`, `src/screens/effect-text.test.ts`, `src/visuals/{scene-layers,scene-input}.test.ts`, `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/fx/purchase.test.ts`, `src/persistence/migrations.test.ts`

- [ ] **Step 1: Tests primero.** Aplicá A1.12, A1.13 y A1.14 del expandido (tests de visuales, del engine y la tolerancia en migrations), y los tests de `effect-text.test.ts` de A1.10.
- [ ] **Step 2: Verificar que fallan.** `npx jest src/engine src/screens/effect-text.test.ts src/visuals/scene-layers.test.ts` → FAIL (tipos y mejoras que no existen: `eraTapMultiplier`, `glowingVacuum`, `LAYERED_UPGRADE_IDS`…).
- [ ] **Step 3: Implementar.** Aplicá A1.1 a A1.11 del expandido, en orden.
- [ ] **Step 4: Verificar.** `npx jest` (suite entera) y `npx tsc --noEmit` → todo verde. El test de i18n ahora también exige las claves de las 12 mejoras (están desde C1).
- [ ] **Step 5: Commit.**

```bash
git add src/engine/content/types.ts src/engine/content/ids.ts src/engine/content/balance.ts src/engine/content/index.ts src/engine/content/upgrades.ts src/engine/content/content.test.ts src/engine/conditions.ts src/engine/conditions.test.ts src/engine/formulas.ts src/engine/formulas.test.ts src/engine/actions.ts src/engine/actions.test.ts src/engine/index.ts src/screens/effect-text.ts src/screens/effect-text.test.ts src/visuals/scene-layers.ts src/visuals/scene-layers.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/scene-input.test.ts src/visuals/fx/purchase.test.ts src/persistence/migrations.test.ts
git commit -m "feat(engine): fixed tap per era and a four-step ladder of upgrades in each era"
```

### Task A2: Estado nuevo, mejora de frecuencia y guardado v3

**Files:** sección **A2** del expandido:

- Modify: `src/engine/content/{ids,types,tiered-upgrades}.ts`, `src/engine/{state,testing,validate,prestige,index}.ts`, `src/persistence/{serialize,migrations}.ts`
- Create: `src/persistence/__fixtures__/save-v3.json`
- Tests: `src/engine/content/content.test.ts`, `src/engine/{validate,prestige}.test.ts`, `src/persistence/{serialize,migrations}.test.ts`

- [ ] **Step 1: Tests primero.** Aplicá los tests de A2.1 (contenido de la frecuencia), A2.4 (validate), A2.5 (Big Crunch), el fixture A2.8, A2.9 (migrations, reescritura) y A2.10 (serialize).
- [ ] **Step 2: Verificar que fallan.** `npx jest src/engine/content src/engine/validate.test.ts src/engine/prestige.test.ts src/persistence` → FAIL (`phenomenonFrequency`, `phenomenaCaught`, versión 3 no existen).
- [ ] **Step 3: Implementar.** Aplicá A2.1 (contenido), A2.2 (state), A2.3 (testing), A2.4 (validate), A2.5 (prestige), A2.6 (serialize) y A2.7 (migrations). Los fixtures viejos (`save-v1.json`, `save-v2.json`) **no se tocan**.
- [ ] **Step 4: Verificar.** `npx jest` y `npx tsc --noEmit` → verde. Revisá en particular la ida y vuelta de `save-v3.json` y la migración 2 → 3 (agrega `redHot` solo si pasó el Big Bang).
- [ ] **Step 5: Commit.**

```bash
git add src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/tiered-upgrades.ts src/engine/content/content.test.ts src/engine/state.ts src/engine/testing.ts src/engine/validate.ts src/engine/validate.test.ts src/engine/prestige.ts src/engine/prestige.test.ts src/engine/index.ts src/persistence/serialize.ts src/persistence/serialize.test.ts src/persistence/migrations.ts src/persistence/migrations.test.ts src/persistence/__fixtures__/save-v3.json
git commit -m "feat(engine): phenomenon state, phenomenon frequency tiers and save v3 with migration"
```

Revisión de calidad: **`opus`** (guardado, migración, prestige).

### Task A3: Fenómenos en el engine

**Files:** sección **A3** del expandido:

- Create: `src/engine/production.ts`, `src/engine/phenomena.ts`, `src/engine/phenomena.test.ts`
- Modify: `src/engine/{tick,actions,offline,index}.ts`

- [ ] **Step 1: Test primero.** Creá `src/engine/phenomena.test.ts` (A3.7).
- [ ] **Step 2: Verificar que falla.** `npx jest src/engine/phenomena.test.ts` → FAIL (`Cannot find module './phenomena'`).
- [ ] **Step 3: Implementar.** A3.1 (`production.ts`), A3.2 (`phenomena.ts`), A3.3 (`tick.ts`; antes compará con el actual, como pide el expandido), A3.4 (`actions.ts` importa de `production`), A3.5 (`offline.ts`), A3.6 (exports).
- [ ] **Step 4: Verificar.** `npx jest` y `npx tsc --noEmit` → verde. Los tests de `offline` y `playthrough` existentes tienen que seguir pasando sin cambios.
- [ ] **Step 5: Commit.**

```bash
git add src/engine/production.ts src/engine/phenomena.ts src/engine/phenomena.test.ts src/engine/tick.ts src/engine/actions.ts src/engine/offline.ts src/engine/index.ts
git commit -m "feat(engine): phenomena cycle inside tick, catching and offline cancel"
```

Revisión de calidad: **`opus`** (ciclo dentro del tick, determinismo y offline).

### Task A4: Compra en lote

**Files:** sección **A4** del expandido. Modify: `src/engine/{formulas,actions,index}.ts`. Test: `src/engine/actions.test.ts`.

- [ ] **Step 1:** Agregá los tests de A4.3 a `actions.test.ts`.
- [ ] **Step 2:** `npx jest src/engine/actions.test.ts` → FAIL (`bulkCost`/`buyGeneratorMany` no existen).
- [ ] **Step 3:** Aplicá A4.1 (`bulkCost`, `maxAffordable`) y A4.2 (`canBuyGeneratorMany`, `buyGeneratorMany`, exports).
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/engine/formulas.ts src/engine/actions.ts src/engine/actions.test.ts src/engine/index.ts
git commit -m "feat(engine): bulk generator buying with geometric cost"
```

### Task A5: Autocompra

**Files:** sección **A5** del expandido. Create: `src/engine/autobuy.ts`, `src/engine/autobuy.test.ts`. Modify: `src/engine/index.ts`.

- [ ] **Step 1:** Creá `autobuy.test.ts` (A5.2).
- [ ] **Step 2:** `npx jest src/engine/autobuy.test.ts` → FAIL (módulo no existe).
- [ ] **Step 3:** Creá `autobuy.ts` (A5.1) y el export.
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/engine/autobuy.ts src/engine/autobuy.test.ts src/engine/index.ts
git commit -m "feat(engine): per-era autobuy step with an on/off preference"
```

### Task A6: Simulador — jugador nuevo, arco y guardas

**Files:** sección **A6** del expandido. Modify: `src/engine/sim/policy.ts`, `src/engine/sim/policy.test.ts`, `src/engine/sim/balance.test.ts`, `scripts/balance.ts`. Create: `src/engine/sim/arc.ts`.

- [ ] **Step 1:** Aplicá los tests de A6.1 (policy: reemplaza `keeps tapping with high automatic production`) y A6.3 (guardas ±20 %, costos de la frecuencia y `describe` del arco).
- [ ] **Step 2:** `npx jest src/engine/sim` → FAIL (`tapIsWorthIt`, `simulateArc` no existen).
- [ ] **Step 3:** Aplicá A6.1 (`policy.ts`), A6.2 (`arc.ts`) y A6.4 (`scripts/balance.ts`).
- [ ] **Step 4: Verificar.**

```bash
npx jest src/engine/sim
npx tsc --noEmit
npm run balance
```

Esperado: tests verdes; `npm run balance` imprime las tablas del arco. Los números tienen que coincidir (±1 tick) con la sección "Números" de este plan: primera mejora ~56 s, era 2 ~10,8 min, crunch ~1,23 h, planeta ~5,63 h. Si no coinciden, **reportarlo** con la salida.

- [ ] **Step 5: Commit.**

```bash
git add src/engine/sim/policy.ts src/engine/sim/policy.test.ts src/engine/sim/arc.ts src/engine/sim/balance.test.ts scripts/balance.ts
git commit -m "feat(sim): new-player policy, per-era arc metrics and ±20% balance guards"
```

---

## Frente B — Shader y visuales (worktree `../cosmo-f1-shader`, rama `f1-shader`)

Antes de B1: `npx jest src/visuals` como línea base. Al final de cada tarea: `npx jest src/visuals src/screens src/store` y `npx tsc --noEmit`.

**Importante:** este frente no tiene el engine nuevo (está en `f1-engine`). No uses `state.stats.phenomenon` ni `PHENOMENON` de `@/engine`: eso lo conecta D5. Todo lo de B trabaja con `SceneInput.phenomenon`.

### Task B1: Lugar del fenómeno y `SceneInput.phenomenon`

**Files:**

- Create: `src/visuals/phenomenon-spot.ts`, `src/visuals/phenomenon-spot.test.ts`, `src/visuals/scene-input-phenomenon.test.ts`
- Modify: `src/visuals/cosmos/types.ts`, `src/visuals/scene-input.ts`

- [ ] **Step 1: Escribir los tests**

`src/visuals/phenomenon-spot.test.ts`:

```ts
import {
  PHENOMENON_ERAS,
  PHENOMENON_HIT_DP,
  PHENOMENON_KIND,
  PHENOMENON_RADIUS_DP,
  isOnPhenomenon,
  isPhenomenonEra,
  phenomenonSeed,
  phenomenonSpot,
} from './phenomenon-spot';

describe('phenomenon-spot', () => {
  it('has one visual kind per era with generators, and none for the planet', () => {
    expect(PHENOMENON_ERAS).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(new Set(PHENOMENON_ERAS.map((era) => PHENOMENON_KIND[era])).size).toBe(3);
    expect(isPhenomenonEra('stellar')).toBe(true);
    expect(isPhenomenonEra('planet')).toBe(false);
  });

  it('touches generously: the hit radius is at least 48 dp and wider than the drawn glow', () => {
    expect(PHENOMENON_HIT_DP).toBeGreaterThanOrEqual(48);
    expect(PHENOMENON_HIT_DP).toBeGreaterThan(PHENOMENON_RADIUS_DP);
  });

  it('derives a stable seed from the universe and the moment it appeared', () => {
    expect(phenomenonSeed(0, 33)).toBe(phenomenonSeed(0, 33));
    expect(phenomenonSeed(0, 33)).not.toBe(phenomenonSeed(1, 33));
    expect(phenomenonSeed(0, 33)).not.toBe(phenomenonSeed(0, 34));
    expect(Number.isInteger(phenomenonSeed(5, 1234.5678))).toBe(true);
    expect(phenomenonSeed(5, 1234.5678)).toBeGreaterThanOrEqual(0);
  });

  it('places the phenomenon away from the edges and the HUD, the same way every time', () => {
    for (let seed = 0; seed < 500; seed++) {
      const spot = phenomenonSpot(phenomenonSeed(seed % 7, seed * 13.7));
      expect(spot.x).toBeGreaterThanOrEqual(0.2);
      expect(spot.x).toBeLessThanOrEqual(0.8);
      expect(spot.y).toBeGreaterThanOrEqual(0.25);
      expect(spot.y).toBeLessThanOrEqual(0.75);
    }
    expect(phenomenonSpot(42)).toEqual(phenomenonSpot(42));
    expect(phenomenonSpot(42)).not.toEqual(phenomenonSpot(43));
  });

  it('a tap catches it within the hit radius and not outside', () => {
    const center = { x: 100, y: 200 };
    expect(isOnPhenomenon({ x: 100, y: 200 }, center)).toBe(true);
    expect(isOnPhenomenon({ x: 100 + PHENOMENON_HIT_DP - 1, y: 200 }, center)).toBe(true);
    expect(isOnPhenomenon({ x: 100, y: 200 + PHENOMENON_HIT_DP + 1 }, center)).toBe(false);
  });
});
```

`src/visuals/scene-input-phenomenon.test.ts` (D5 le agrega más tests a este mismo archivo):

```ts
import { makeState } from '@/engine/testing';
import { INITIAL_SCENE_INPUT, type ScenePhenomenon } from './cosmos/types';
import { sameSceneInput, sceneInputFrom, withPreviewPhenomenon } from './scene-input';

const preview: ScenePhenomenon = { era: 'stellar', x: 0.5, y: 0.4, id: 7, seconds: 10 };

describe('SceneInput.phenomenon', () => {
  it('starts without a phenomenon', () => {
    expect(INITIAL_SCENE_INPUT.phenomenon ?? null).toBeNull();
    const flags = { dimmed: false, reduceMotion: false, shake: true };
    expect(sceneInputFrom(makeState(), flags).phenomenon ?? null).toBeNull();
  });

  it('a preview phenomenon shows on top of the scene without changing the rest', () => {
    const shown = withPreviewPhenomenon(INITIAL_SCENE_INPUT, preview);
    expect(shown.phenomenon).toEqual(preview);
    expect({ ...shown, phenomenon: undefined }).toEqual({
      ...INITIAL_SCENE_INPUT,
      phenomenon: undefined,
    });
    expect(withPreviewPhenomenon(INITIAL_SCENE_INPUT, null)).toBe(INITIAL_SCENE_INPUT);
  });

  it('two scenes differ when the phenomenon appears or changes', () => {
    const a = withPreviewPhenomenon(INITIAL_SCENE_INPUT, preview);
    const b = withPreviewPhenomenon(INITIAL_SCENE_INPUT, { ...preview, id: 8 });
    expect(sameSceneInput(a, INITIAL_SCENE_INPUT)).toBe(false);
    expect(sameSceneInput(a, b)).toBe(false);
    expect(sameSceneInput(a, withPreviewPhenomenon(INITIAL_SCENE_INPUT, { ...preview }))).toBe(
      true,
    );
  });
});
```

- [ ] **Step 2: Verificar que fallan**

`npx jest src/visuals/phenomenon-spot.test.ts src/visuals/scene-input-phenomenon.test.ts` → FAIL (módulo `./phenomenon-spot` y `withPreviewPhenomenon` no existen).

- [ ] **Step 3: Implementar**

`src/visuals/phenomenon-spot.ts` (nuevo):

```ts
import type { EraId } from '@/engine';
import type { Point } from './visual-events';

/** Eras con fenómenos: las que tienen generadores. La era planeta no tiene. */
export const PHENOMENON_ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
export type PhenomenonEra = (typeof PHENOMENON_ERAS)[number];

/** Tipo visual de cada fenómeno en el shader (`phenB.y`). Objeto plano: se lee en un worklet. */
export const PHENOMENON_KIND: Readonly<Record<PhenomenonEra, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
};

export function isPhenomenonEra(era: EraId): era is PhenomenonEra {
  'worklet';
  return era === 'quantum' || era === 'nucleosynthesis' || era === 'stellar';
}

/** Radio del brillo en dp: lo que se ve. */
export const PHENOMENON_RADIUS_DP = 30;
/** Radio de toque en dp (≥ 48, generoso): lo que caza. */
export const PHENOMENON_HIT_DP = 56;
/** Cuánto dura la vista previa de Ajustes (no depende del engine). */
export const PHENOMENON_PREVIEW_SECONDS = 10;

/** Márgenes de la zona del cosmos (0..1): lejos de los bordes y del HUD de arriba. */
const MARGIN_X = 0.2;
const MARGIN_Y = 0.25;

/** 0..1 pseudoaleatorio y determinista a partir de un entero (hash de 32 bits). */
function unit(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

/**
 * Id visual del fenómeno: el mismo universo (`crunches`) y el mismo momento de aparición dan
 * siempre el mismo lugar, en la app y en los tests. Entero de 32 bits sin signo.
 */
export function phenomenonSeed(crunches: number, appearedAt: number): number {
  return (Math.imul(crunches + 1, 100003) + Math.round(appearedAt * 1000)) >>> 0;
}

/** Lugar del fenómeno en la zona del cosmos (0..1), dentro de los márgenes. */
export function phenomenonSpot(seed: number): Point {
  return {
    x: MARGIN_X + unit(seed) * (1 - 2 * MARGIN_X),
    y: MARGIN_Y + unit(seed ^ 0x9e3779b9) * (1 - 2 * MARGIN_Y),
  };
}

/** Si un toque en `at` (dp del canvas) caza el fenómeno centrado en `center`. */
export function isOnPhenomenon(at: Point, center: Point): boolean {
  const dx = at.x - center.x;
  const dy = at.y - center.y;
  return dx * dx + dy * dy <= PHENOMENON_HIT_DP * PHENOMENON_HIT_DP;
}
```

`src/visuals/cosmos/types.ts`:

1. Reemplazá `import type { EraId, UpgradeId } from '@/engine';` por:

```ts
import type { EraId, UpgradeId } from '@/engine';
import type { PhenomenonEra } from '../phenomenon-spot';
```

2. Antes de `/** Lo que el canvas necesita de la partida y de la app.`, agregá:

```ts
/** El fenómeno visible, como lo dibuja la escena. */
export interface ScenePhenomenon {
  era: PhenomenonEra;
  /** Lugar en la zona del cosmos, 0..1. */
  x: number;
  y: number;
  /** Cambia con cada fenómeno nuevo: el renderer reinicia su vida. */
  id: number;
  /** Cuánto queda visible desde que aparece. */
  seconds: number;
}
```

3. En `SceneInput`, después de `  layers: readonly UpgradeId[];`, agregá:

```ts
  /**
   * El fenómeno visible, o null. Opcional hasta que la escena lo lea de la partida (frente D):
   * sin el campo, no hay fenómeno.
   */
  phenomenon?: ScenePhenomenon | null;
```

`INITIAL_SCENE_INPUT` no cambia.

`src/visuals/scene-input.ts`:

1. Reemplazá `import type { SceneInput } from './cosmos/types';` por `import type { SceneInput, ScenePhenomenon } from './cosmos/types';`.
2. En `sameSceneInput`, reemplazá `    a.shake === b.shake` por:

```ts
a.shake === b.shake && (a.phenomenon?.id ?? null) === (b.phenomenon?.id ?? null);
```

3. Después de la función `sameSceneInput`, agregá:

```ts
/** La vista previa de Ajustes pone su fenómeno sobre la escena sin tocar la partida. */
export function withPreviewPhenomenon(
  input: SceneInput,
  phenomenon: ScenePhenomenon | null,
): SceneInput {
  return phenomenon === null ? input : { ...input, phenomenon };
}
```

`sceneInputFrom` **no** cambia en esta tarea (D5 le suma `phenomenon`).

- [ ] **Step 4: Verificar**

```bash
npx jest src/visuals
npx tsc --noEmit
```

Esperado: verde. Ningún test existente cambia.

- [ ] **Step 5: Commit**

```bash
git add src/visuals/phenomenon-spot.ts src/visuals/phenomenon-spot.test.ts src/visuals/scene-input-phenomenon.test.ts src/visuals/cosmos/types.ts src/visuals/scene-input.ts
git commit -m "feat(visuals): deterministic phenomenon spot and an optional phenomenon in the scene input"
```

### Task B2: Shader — el fenómeno fundido con el fondo

**Files:** sección **B2** del expandido. Modify: `src/visuals/cosmos/scene-shader.ts`, `src/visuals/cosmos/scene-shader.test.ts`.

- [ ] **Step 1:** Aplicá los tests de B2.2.
- [ ] **Step 2:** `npx jest src/visuals/cosmos/scene-shader.test.ts` → FAIL (`PHEN_UNIFORM_AT`, `phenA` no existen).
- [ ] **Step 3:** Aplicá B2.1: `PHEN_UNIFORM_FLOATS` (8), `PHEN_UNIFORM_AT`, los uniformes `phenA`/`phenB` después de `pulseB` en `UNIFORM_ORDER`, la función SkSL `phenLight` y su llamada dentro de `sceneValue`. Cuidá las reglas de SkSL (convenciones).
- [ ] **Step 4:** `npx jest src/visuals` y `npx tsc --noEmit` → verde (los tests que parsean `UNIFORM_ORDER`/`UNIFORM_COUNT` incluidos).
- [ ] **Step 5: Commit.**

```bash
git add src/visuals/cosmos/scene-shader.ts src/visuals/cosmos/scene-shader.test.ts
git commit -m "feat(shader): phenomenon glow blended into the cosmos background"
```

Revisión de calidad: **`opus`**.

### Task B3: Renderer — vida y estallido del fenómeno

**Files:** sección **B3** del expandido. Create: `src/visuals/cosmos/layers/phenomenon.ts`, `src/visuals/cosmos/layers/phenomenon.test.ts`. Modify: `src/visuals/visual-events.ts`, `src/visuals/visual-events.test.ts`, `src/visuals/cosmos/renderer.ts`.

- [ ] **Step 1:** Creá `phenomenon.test.ts` (B3.2) y agregá el test del evento nuevo en `visual-events.test.ts` (B3.3).
- [ ] **Step 2:** `npx jest src/visuals/cosmos/layers/phenomenon.test.ts src/visuals/visual-events.test.ts` → FAIL.
- [ ] **Step 3:** Aplicá B3.1 (`phenomenon.ts`, lee `scene.phenomenon ?? null`), B3.3 (evento `phenomenonCaught`) y B3.4 (renderer: campo `phen`, `case` en `applyEvent`, `fillPhenomenonUniforms` después de `fillLayerUniforms`).
- [ ] **Step 4:** `npx jest src/visuals` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/visuals/cosmos/layers/phenomenon.ts src/visuals/cosmos/layers/phenomenon.test.ts src/visuals/visual-events.ts src/visuals/visual-events.test.ts src/visuals/cosmos/renderer.ts
git commit -m "feat(visuals): phenomenon life and burst in the cosmos renderer"
```

Revisión de calidad: **`opus`**.

### Task B4: Vista previa del fenómeno en Ajustes

**Files:** sección **B4** del expandido. Create: `src/visuals/phenomenon-preview.ts`, `src/visuals/phenomenon-preview.test.ts`. Modify: `src/store/ui-store.ts`, `src/store/dev-reset.ts`, `src/visuals/use-cosmos-host.ts`, `src/screens/settings/index.tsx`, `src/screens/main/index.tsx`.

- [ ] **Step 1:** Creá `phenomenon-preview.test.ts` (B4.2). B4.1 no trae tests propios: lo cubren el test de B4.2 y `tsc`.
- [ ] **Step 2:** `npx jest src/visuals/phenomenon-preview.test.ts` → FAIL.
- [ ] **Step 3:** Aplicá B4.1 a B4.5.
- [ ] **Step 4:** `npx jest src/visuals src/store src/screens` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/visuals/phenomenon-preview.ts src/visuals/phenomenon-preview.test.ts src/store/ui-store.ts src/store/dev-reset.ts src/visuals/use-cosmos-host.ts src/screens/settings/index.tsx src/screens/main/index.tsx
git commit -m "feat(dev): phenomenon previews in Settings > Watch animations"
```

⚠️ **Prueba en el celular (el autor)** al terminar B4, antes del merge: Ajustes > Ver animaciones > los 3 botones de fenómeno, en Expo Go desde `../cosmo-f1-shader` (`npx expo start`). Si el cosmos queda en blanco, el shader no compiló: avisar.

---

## Merge de A y B

- [ ] En `fase-6b`: `git merge --no-ff f1-engine`, después `git merge --no-ff f1-shader`.
- [ ] `npx jest --no-cache` y `npx tsc --noEmit` → verde. Si algo falla, `superpowers:systematic-debugging` con `opus` antes de tocar nada.
- [ ] Limpiar worktrees: `cmd //c rmdir ..\cosmo-f1-engine\node_modules`, `git worktree remove --force ../cosmo-f1-engine`, `git branch -d f1-engine` (ídem shader).

---

## Frente D — UI (en `fase-6b`, secuencial)

### Task D1: Store — acciones nuevas, autocompra en el bucle y umbrales automáticos

**Files:** sección **D1** del expandido. Modify: `src/store/live-handler.ts`, `src/store/game-store.ts`, `src/store/game-store.test.ts`, `src/visuals/live-dispatch.ts`, `src/visuals/live-dispatch.test.ts`, `src/visuals/app-live-deps.ts`, `src/visuals/app-live-deps.test.ts`, `src/visuals/fx/purchase-fx.ts`. Create: `src/visuals/fx/celebrate-threshold.ts`.

- [ ] **Step 1:** Aplicá los tests de D1.3 (game-store) y los de live-dispatch y app-live-deps de D1.5–D1.6.
- [ ] **Step 2:** `npx jest src/store/game-store.test.ts src/visuals/live-dispatch.test.ts src/visuals/app-live-deps.test.ts` → FAIL.
- [ ] **Step 3:** Aplicá D1.1 a D1.6.
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/store/live-handler.ts src/store/game-store.ts src/store/game-store.test.ts src/visuals/live-dispatch.ts src/visuals/live-dispatch.test.ts src/visuals/app-live-deps.ts src/visuals/app-live-deps.test.ts src/visuals/fx/purchase-fx.ts src/visuals/fx/celebrate-threshold.ts
git commit -m "feat(store): bulk buy, phenomenon catch and autobuy in the game loop"
```

Revisión de calidad: **`opus`** (bucle de juego y ciclo de vida).

### Task D2: Selector ×1 / ×10 / ×máx

**Files:** sección **D2** del expandido. Modify: `src/store/ui-store.ts`, `src/visuals/purchase-plan.ts`, `src/visuals/purchase-plan.test.ts`, `src/visuals/fx/purchase.ts`, `src/visuals/fx/purchase.test.ts`, `src/screens/universe/generator-row.tsx`, `src/screens/universe/index.tsx`. Create: `src/screens/universe/buy-amount-selector.tsx`, `src/screens/universe/buy-amount-selector.test.tsx`.

- [ ] **Step 1:** Aplicá los tests de D2: `purchase-plan.test.ts` (D2.2), `fx/purchase.test.ts` (D2.3) y `buy-amount-selector.test.tsx` (D2.7; `next-era-row.test.tsx` solo se mira como modelo, no se toca).
- [ ] **Step 2:** `npx jest src/visuals/purchase-plan.test.ts src/visuals/fx/purchase.test.ts src/screens/universe` → FAIL.
- [ ] **Step 3:** Aplicá D2.1 a D2.6.
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/store/ui-store.ts src/visuals/purchase-plan.ts src/visuals/purchase-plan.test.ts src/visuals/fx/purchase.ts src/visuals/fx/purchase.test.ts src/screens/universe/generator-row.tsx src/screens/universe/index.tsx src/screens/universe/buy-amount-selector.tsx src/screens/universe/buy-amount-selector.test.tsx
git commit -m "feat(ui): x1 / x10 / max buy selector for generators"
```

### Task D3: Interruptor de autocompra

**Files:**

- Create: `src/screens/universe/autobuy-toggle.tsx`, `src/screens/universe/autobuy-toggle.test.tsx`
- Modify: `src/screens/universe/index.tsx`

- [ ] **Step 1: Escribir el test**

`src/screens/universe/autobuy-toggle.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { AutobuyToggle } from './autobuy-toggle';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));
beforeEach(() => resetUiStore());

const label = es.universe.autobuyA11y.replace('{{era}}', es.era.quantum.name);

describe('AutobuyToggle', () => {
  it('is hidden until the era has its autobuy upgrade', async () => {
    resetGameStore(makeState({ era: 'quantum' }));
    await render(<AutobuyToggle />);
    expect(screen.queryByLabelText(label)).toBeNull();
  });

  it('starts on and turns the era autobuy off and on again', async () => {
    resetGameStore(makeState({ era: 'quantum', upgrades: ['selfSustainingVacuum'] }));
    await render(<AutobuyToggle />);
    const toggle = screen.getByLabelText(label);
    expect(toggle.props.value).toBe(true);
    await fireEvent(toggle, 'valueChange', false);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual(['quantum']);
    await fireEvent(screen.getByLabelText(label), 'valueChange', true);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual([]);
  });
});
```

- [ ] **Step 2: Verificar que falla.** `npx jest src/screens/universe/autobuy-toggle.test.tsx` → FAIL (`Cannot find module './autobuy-toggle'`).

- [ ] **Step 3: Implementar**

`src/screens/universe/autobuy-toggle.tsx`:

```tsx
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { hasAutobuy } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

/** Interruptor de la autocompra de la era que se mira. Solo aparece si la era ya la compró. */
export function AutobuyToggle() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  const owned = useGameStore((s) => hasAutobuy(s.game, era));
  const on = useGameStore((s) => !s.game.prestige.autobuyOff.includes(era));
  if (!owned) return null;
  return (
    <View style={styles.row}>
      <Text style={[type.body, styles.label]}>{t('universe.autobuy')}</Text>
      <Switch
        accessibilityLabel={t('universe.autobuyA11y', { era: t(`era.${era}.name`) })}
        accessibilityHint={t('universe.autobuyHint')}
        value={on}
        onValueChange={(next) => useGameStore.getState().setAutobuy(era, next)}
        trackColor={{ false: colors.accentDisabled, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  label: { flexShrink: 1 },
});
```

`src/screens/universe/index.tsx` (CRLF: usá Edit): sumá `import { AutobuyToggle } from './autobuy-toggle';` y, justo después de `<BuyAmountSelector />` (lo agregó D2), `<AutobuyToggle />`.

- [ ] **Step 4: Verificar.** `npx jest src/screens/universe` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/screens/universe/autobuy-toggle.tsx src/screens/universe/autobuy-toggle.test.tsx src/screens/universe/index.tsx
git commit -m "feat(ui): per-era autobuy switch in the universe sheet"
```

### Task D4: Tutorial con el toque nuevo y fila de la frecuencia

El primer paso de la escalera (`vacuumResonance`, 100 de energía, siempre disponible) pasa a ser la mejora que enseña el tutorial: con el toque fijo, "potenciar tus toques" es lo que el jugador necesita primero. El "+N" del toque (`universe.tapHint`) ya muestra el valor real de `tapValue`, así que no cambia.

**Files:**

- Modify: `src/tutorial/steps.ts`, `src/tutorial/steps.test.ts`, `src/tutorial/placement.test.ts`, `src/tutorial/progress.test.ts`, `src/tutorial/use-tutorial.test.tsx`, `src/screens/upgrades/upgrade-row.tsx`, `src/i18n/es.json`, `src/i18n/en.json`, `src/screens/constants/index.tsx`
- Create: `src/screens/constants/frequency-row.tsx`, `src/screens/constants/frequency-row.test.tsx`

Todos estos `.ts`/`.tsx` pueden tener CRLF: usá Edit. Los JSON, con Edit (nunca `sed`).

- [ ] **Step 1: Tests del tutorial**

`src/tutorial/steps.test.ts`:

1. Reemplazá el test `openUpgrades: the arrow shows only when the upgrade is affordable` entero por:

```ts
it('openUpgrades: the arrow shows only when the upgrade is affordable', () => {
  const arrow = step('openUpgrades').showArrow;
  const cost = UPGRADES.vacuumResonance.cost.amount;
  expect(arrow).toBeDefined();
  expect(arrow?.(ctx())).toBe(false);
  expect(arrow?.(ctx({ game: withFluctuations(1, D(cost).sub(1).toNumber()) }))).toBe(false);
  expect(arrow?.(ctx({ game: withFluctuations(1, D(cost).toNumber()) }))).toBe(true);
});
```

2. Reemplazá el test `openUpgrades: the text carries the unlock count and the cost from the content` entero por:

```ts
it('openUpgrades: the text carries the cost from the content', () => {
  expect(step('openUpgrades').textParams).toEqual({ cost: UPGRADES.vacuumResonance.cost.amount });
  expect(es.tutorial.openUpgrades).toContain('{{cost}}');
  expect(en.tutorial.openUpgrades).toContain('{{cost}}');
  expect(es.tutorial.openUpgrades).not.toContain('{{owned}}');
});
```

3. En `buyUpgrade: completes once the upgrade is bought`, reemplazá las dos apariciones de `'strongerFluctuations'` por `'vacuumResonance'`.
4. Sumá `D` y `UPGRADES` al import de `@/engine` (`import { D, UPGRADES, buyGenerator, buyUpgrade, type GameState } from '@/engine';`).

`src/tutorial/placement.test.ts`: reemplazá `      'buy:strongerFluctuations',` por `      'buy:vacuumResonance',`.

`src/tutorial/progress.test.ts`: reemplazá las dos apariciones de `upgrades: ['strongerFluctuations']` por `upgrades: ['vacuumResonance']`.

`src/tutorial/use-tutorial.test.tsx`: reemplazá las cuatro apariciones de `'strongerFluctuations'` por `'vacuumResonance'` (dos en `shows the done message…`, una en `does not skip itself after restartTutorial…`, y la del `toContain`).

- [ ] **Step 2: Test de la fila de la frecuencia**

`src/screens/constants/frequency-row.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { D, PHENOMENON, TIERED_UPGRADES, buyTier } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { FrequencyRow } from './frequency-row';

jest.mock('@/audio', () => ({
  feedback: { buy: jest.fn(), buyFailed: jest.fn() },
}));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const tiers = TIERED_UPGRADES.phenomenonFrequency.tiers;
const seconds = (value: number) => String(Math.round(value * PHENOMENON.intervalSeconds));
const cost = (value: number) => formatNumber(D(value), ',', 'ceil');

/** Frecuencia en `level` comprada con la acción real; `left` Singularidades de sobra. */
function tuned(level: number, left: number) {
  const total = tiers.reduce((sum, tier) => sum.add(tier.cost), D(left));
  let state = makeState({ prestige: { singularities: total } });
  for (let i = 0; i < level; i++) state = buyTier(state, 'phenomenonFrequency');
  return state;
}

describe('FrequencyRow', () => {
  it('at level 0 shows the base interval and the first tier', async () => {
    resetGameStore(tuned(0, 0));
    await render(<FrequencyRow />);
    expect(
      screen.getByText(
        es.constants.forge.level
          .replace('{{value}}', '0')
          .replace('{{total}}', String(tiers.length)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.frequency.interval.replace('{{value}}', seconds(1))),
    ).toBeTruthy();
    expect(
      screen.getByText(
        es.constants.frequency.nextInterval.replace('{{value}}', seconds(tiers[0].value)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(es.constants.forge.buy.replace('{{value}}', cost(tiers[0].cost))),
    ).toBeTruthy();
  });

  it('buys the next level when affordable', async () => {
    resetGameStore(tuned(0, 0));
    await render(<FrequencyRow />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.phenomenonFrequency).toBe(1);
    expect(
      screen.getByText(
        es.constants.frequency.interval.replace('{{value}}', seconds(tiers[0].value)),
      ),
    ).toBeTruthy();
  });

  it('does not buy without enough Singularities', async () => {
    resetGameStore(makeState());
    await render(<FrequencyRow />);
    await fireEvent.press(screen.getByRole('button'));
    expect(useGameStore.getState().game.prestige.tieredLevels.phenomenonFrequency).toBe(0);
  });

  it('at the maximum level there is no button', async () => {
    resetGameStore(tuned(tiers.length, 0));
    await render(<FrequencyRow />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(es.constants.forge.max)).toBeTruthy();
  });
});
```

- [ ] **Step 3: Verificar que fallan.** `npx jest src/tutorial src/screens/constants/frequency-row.test.tsx` → FAIL (anclas y textos viejos; `./frequency-row` no existe).

- [ ] **Step 4: Implementar el tutorial**

`src/tutorial/steps.ts`:

1. Reemplazá `  | 'buy:strongerFluctuations';` por `  | 'buy:vacuumResonance';`.
2. Reemplazá:

```ts
/** Números del texto ({{count}}, {{cost}}): salen del contenido del juego, no se repiten a mano. */
const FIRST_UPGRADE = UPGRADES.strongerFluctuations;
const FIRST_UPGRADE_PARAMS: Readonly<Record<string, DecimalSource>> = {
  owned: FIRST_UPGRADE.unlock.type === 'generatorAtLeast' ? FIRST_UPGRADE.unlock.count : 0,
  cost: FIRST_UPGRADE.cost.amount,
};
```

por:

```ts
/**
 * La primera mejora que enseña el tutorial: el paso 1 de la escalera cuántica (potencia el toque).
 * El número del texto ({{cost}}) sale del contenido del juego, no se repite a mano.
 */
const FIRST_UPGRADE = UPGRADES.vacuumResonance;
const FIRST_UPGRADE_PARAMS: Readonly<Record<string, DecimalSource>> = {
  cost: FIRST_UPGRADE.cost.amount,
};
```

3. Reemplazá `    showArrow: ({ game }) => canBuyUpgrade(game, 'strongerFluctuations'),` por `    showArrow: ({ game }) => canBuyUpgrade(game, 'vacuumResonance'),`.
4. Reemplazá:

```ts
    anchor: 'buy:strongerFluctuations',
    isComplete: ({ game }) => game.upgrades.includes('strongerFluctuations'),
```

por:

```ts
    anchor: 'buy:vacuumResonance',
    isComplete: ({ game }) => game.upgrades.includes('vacuumResonance'),
```

`src/screens/upgrades/upgrade-row.tsx`: reemplazá `    id === 'strongerFluctuations' ? 'buy:strongerFluctuations' : null,` por `    id === 'vacuumResonance' ? 'buy:vacuumResonance' : null,`.

`src/i18n/es.json`, en `tutorial` (Edit, solo estas dos claves):

- `"openUpgrades": "Con {{cost}} de energía, abrí Mejoras para potenciar tus toques"`
- `"buyUpgrade": "Comprá Resonancia del vacío en Mejoras"`

`src/i18n/en.json`, en `tutorial`:

- `"openUpgrades": "With {{cost}} energy, open Upgrades to boost your taps"`
- `"buyUpgrade": "Buy Vacuum resonance in Upgrades"`

- [ ] **Step 5: Implementar la fila de la frecuencia**

`src/screens/constants/frequency-row.tsx`:

```tsx
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PHENOMENON, TIERED_UPGRADES, canBuyTier, phenomenonInterval } from '@/engine';
import { feedback } from '@/audio';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

const FREQUENCY = TIERED_UPGRADES.phenomenonFrequency;

/** Frecuencia de fenómenos: mejora por niveles que acorta la espera entre un fenómeno y otro. */
export function FrequencyRow({ index = 0 }: { index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const level = useGameStore((s) => s.game.prestige.tieredLevels.phenomenonFrequency);
  const interval = useGameStore((s) => Math.round(phenomenonInterval(s.game)));
  const affordable = useGameStore((s) => canBuyTier(s.game, 'phenomenonFrequency'));
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const name = t('tiered.phenomenonFrequency.name');
  const next = FREQUENCY.tiers[level];

  const onBuy = () => {
    // Se mira el estado actual: la fila puede tener un valor viejo.
    const bought = canBuyTier(useGameStore.getState().game, 'phenomenonFrequency');
    if (bought) {
      useGameStore.getState().buyTier('phenomenonFrequency');
      feedback.buy();
    } else {
      feedback.buyFailed();
    }
    setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
  };

  return (
    <Card index={index} squash={kicks.ok}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t('tiered.phenomenonFrequency.description')}</Text>
      <Text style={[type.amount, styles.level]}>
        {t('constants.forge.level', { value: level, total: FREQUENCY.tiers.length })}
      </Text>
      <Text style={type.body}>{t('constants.frequency.interval', { value: interval })}</Text>
      {next === undefined ? (
        <Text style={[type.body, styles.max]}>{t('constants.forge.max')}</Text>
      ) : (
        <>
          <Text style={type.muted}>
            {t('constants.frequency.nextInterval', {
              value: Math.round(D(next.value).mul(PHENOMENON.intervalSeconds).toNumber()),
            })}
          </Text>
          <PixelButton
            ready={affordable}
            onPress={onBuy}
            flash={kicks.ok}
            nope={kicks.nope}
            label={t('constants.forge.buy', { value: format(D(next.cost), 'ceil') })}
            accessibilityLabel={t('constants.forge.buyA11y', {
              name,
              value: format(D(next.cost), 'ceil'),
            })}
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  level: { marginTop: spacing.sm },
  max: { color: colors.accent, marginTop: spacing.md, textAlign: 'center' },
});
```

`src/screens/constants/index.tsx`:

1. Sumá `import { FrequencyRow } from './frequency-row';` después de `import { ForgeRow } from './forge-row';`.
2. Reemplazá:

```tsx
<ForgeRow index={CONSTANT_IDS.length + 2} />
```

por:

```tsx
      <ForgeRow index={CONSTANT_IDS.length + 2} />
      <FrequencyRow index={CONSTANT_IDS.length + 3} />
```

3. Reemplazá `index={CONSTANT_IDS.length + 3 + i}` por `index={CONSTANT_IDS.length + 4 + i}`.

- [ ] **Step 6: Verificar.** `npx jest src/tutorial src/screens src/i18n` y `npx tsc --noEmit` → verde.
- [ ] **Step 7: Commit.**

```bash
git add src/tutorial/steps.ts src/tutorial/steps.test.ts src/tutorial/placement.test.ts src/tutorial/progress.test.ts src/tutorial/use-tutorial.test.tsx src/screens/upgrades/upgrade-row.tsx src/i18n/es.json src/i18n/en.json src/screens/constants/frequency-row.tsx src/screens/constants/frequency-row.test.tsx src/screens/constants/index.tsx
git commit -m "feat(ui): tutorial teaches the tap upgrade; phenomenon frequency row in Constants"
```

### Task D5: Fenómenos en la pantalla — verlos, cazarlos y el botón accesible

**Files:** sección **D5** del expandido. Modify: `src/visuals/scene-input.ts`, `src/visuals/cosmos/types.ts`, `src/visuals/scene-input.test.ts`, `src/visuals/scene-input-phenomenon.test.ts`, `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/tap.ts`, `src/screens/universe/cosmos-zone.tsx`, `src/screens/universe/cosmos-zone.test.tsx`. Create: `src/visuals/phenomenon-catch.ts`, `src/visuals/phenomenon-catch.test.ts`.

- [ ] **Step 1:** Aplicá los tests: D5.1 paso 4 (`scene-input-phenomenon.test.ts`), D5.2 (`phenomenon-catch.test.ts`) y D5.5 (`cosmos-zone.test.tsx`).
- [ ] **Step 2:** `npx jest src/visuals/scene-input-phenomenon.test.ts src/visuals/phenomenon-catch.test.ts src/screens/universe/cosmos-zone.test.tsx` → FAIL.
- [ ] **Step 3:** Aplicá D5.1 pasos 1–3 (incluye volver obligatorio `SceneInput.phenomenon` y sumar `phenomenon: null` a los dos literales de test), D5.2, D5.3 y D5.4.
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` → verde.
- [ ] **Step 5: Commit.**

```bash
git add src/visuals/scene-input.ts src/visuals/cosmos/types.ts src/visuals/scene-input.test.ts src/visuals/scene-input-phenomenon.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/phenomenon-catch.ts src/visuals/phenomenon-catch.test.ts src/visuals/tap.ts src/screens/universe/cosmos-zone.tsx src/screens/universe/cosmos-zone.test.tsx
git commit -m "feat(ui): phenomena appear in the cosmos and can be caught by tap or accessibility button"
```

⚠️ **Prueba en el celular (el autor)** al terminar D5: partida nueva (Ajustes > Reiniciar progreso) y velocidad de desarrollo ×10. Revisar: el toque paga 1 al empezar; la primera mejora (Resonancia del vacío) aparece enseguida; el tutorial la señala; el selector ×1/×10/×máx; los fenómenos aparecen tras comprar Burbujas de espuma, se cazan tocándolos y dan "+45 s"; el interruptor de autocompra. Si el cosmos queda en blanco, avisar.

### Task D6: Cierre del frente

- [ ] **Step 1: Verificación completa**

```bash
npx jest --no-cache
npx tsc --noEmit
npm run balance
npx expo-doctor
```

Esperado: todo verde; `npm run balance` con los números de la sección "Números" (±1 tick); expo-doctor sin errores.

- [ ] **Step 2: Cobertura del spec.** Recorrer las secciones 1–10 del spec y anotar, para cada punto, la tarea que lo cubre. Cualquier hueco se reporta al autor antes de cerrar.
- [ ] **Step 3: Revisión de cierre** con `superpowers:requesting-code-review`, revisor **`opus`**, sobre el rango `<commit anterior a C1>..HEAD` de `fase-6b`. Pedirle también opinión de diseño (no solo de código): ritmo del arco, sensación de los fenómenos, riesgos del guardado v3.
- [ ] **Step 4:** Aplicar los arreglos de la revisión (un commit por arreglo, con rutas explícitas) y volver a correr el Step 1.
- [ ] **Step 5:** ⚠️ Prueba final en el celular por el autor, con su aprobación.

---

## Cobertura del spec

| Spec                             | Tareas                                                                 |
| -------------------------------- | ---------------------------------------------------------------------- |
| 1. Toque fijo por era            | A1 (`TAP_BASE_BY_ERA`, `tapValue`, `tapGains`)                         |
| 2. Escalera y `redHot`           | A1 (contenido, efectos, `canRedHotBurst`), C1 (textos)                 |
| 3. Fenómenos: reglas y estado    | A2 (estado), A3 (ciclo, caza, offline)                                 |
| 3. Frecuencia (prestige)         | A2 (contenido), A6 (costos en `balance.test`), D4 (fila en Constantes) |
| 3. Visual, toque y accesibilidad | B1–B4 (shader, renderer, vista previa), D5 (escena, caza, botón)       |
| 4. Calor y Forja por era         | A1 (`heatCap`, `heatTapMultiplier`), C1 (texto de la Forja)            |
| 5. Autocompra                    | A5 (engine), D1 (bucle, umbrales sin proyectil), D3 (interruptor)      |
| 6. Compra ×1/×10/×máx            | A4 (engine), D2 (selector y botón)                                     |
| 7. Guardado v3                   | A2 (serialize, migración 2 → 3, fixture v3)                            |
| 8. Simulador                     | A6 (policy, arco, guardas, reporte)                                    |
| 9. Textos, efecto, tutorial      | C1, A1 (`effect-text`), D4 (tutorial)                                  |
| 10. Pruebas y cierre             | cada tarea (TDD) y D6                                                  |
