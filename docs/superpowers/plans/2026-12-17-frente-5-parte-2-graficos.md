# Fase 6b · Frente 5, parte 2 — Gráficos de las eras nuevas: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Darles a las cuatro eras nuevas (Galáctica, Solar, Planetaria y Tierra viva) sus escenas, mejoras visibles, fenómenos, transiciones y vistas previas definitivas, con el estilo B: perspectiva real, píxel de 3 dp y ajuste de calidad.

**Architecture:** Dos programas SkSL. El clásico (escenas -1 a 2, 4 dp) queda igual; uno nuevo dibuja las escenas 3 a 6 con el píxel de la calidad elegida. Los dos comparten uniformes y piezas, más un bloque nuevo al final con los rasgos de los generadores y las mecánicas de la era actual y de la anterior. Las disoluciones que cruzan de programa dibujan abajo la escena vieja con el suyo y arriba la nueva con el otro.

**Tech Stack:** TypeScript, Expo / React Native, Skia (RuntimeEffect SkSL, superficies fuera de pantalla), Reanimated 4 (worklets), Zustand, i18next, Jest + RNTL, canvaskit-wasm (compila el SkSL real en los tests).

**Spec:** `docs/superpowers/specs/2026-12-16-frente-5-eras-nuevas-design.md`, secciones 4, 5, 9 y 10. Maquetas en `docs/superpowers/specs/prototipos/2026-12-16-frente-5-*.html`. Referencia de estilo: `prototipos/2026-12-17-estilo-galactica.html` (su shader `deep()`: cámara, disco por capas, oclusión y satélites en 3D).

**Código completo:** `docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches/`, dos parches por tarea (`NN-nombre.tests.patch` y `NN-nombre.codigo.patch`).

## Qué entra y qué no

Es la parte 2 de 2 (spec, sección 10). Reemplaza todo lo provisorio de la parte 1:

- `SCENE_IDS`;
- las paletas de las eras nuevas;
- los fenómenos dibujados como la nube estelar;
- la disolución hacia Galáctica, Solar y Tierra viva;
- el planeta viejo.

**No entran** los sonidos de las eras nuevas (van en la etapa de sonido de la fase 6b), ni el repaso gráfico de las tres eras viejas (pulido final).

El orden es el del spec: primero la arquitectura, la calidad y la Galáctica completa; después **una parada para medir en el celular**; después las otras tres eras.

## Global Constraints

- `src/engine` no se toca: todo el trabajo está en `src/visuals`, `src/screens`, `src/store`, `src/persistence` y `src/i18n`.
- Ningún texto visible hardcodeado: todo en `src/i18n/{es,en}.json`.
- Comentarios en español y nombres de tests en inglés.
- **Toda función que el renderer llama en el hilo de UI lleva `'worklet'`** y está definida antes de usarse. Jest no lo detecta: en el teléfono el cosmos deja de dibujarse. La tarea 3 suma un test que lo revisa en `layers/` y `sequences/`.
- **SkSL:**
  - `out` es palabra reservada.
  - No usar comillas invertidas en los comentarios: rompen el template de TS.
  - La sección de fenómenos de `SKSL_COMMON` no tiene bucles ni literales enteros (hay un test).
  - Reloj periódico de 1.200 s.
  - El `hash` es el del shader actual, no el de las maquetas.
- **Las tres primeras escenas no cambian ni un píxel**: lo cuida la prueba dorada de la tarea 2.
- Todo en `fase-6b`; `main` no se toca.
- `.claude/settings.json` tiene un cambio ajeno a este plan: no commitearlo.
- `git add` solo con rutas explícitas, nunca `-A` ni `.`.
- No editar JSON con `sed`.

## Review Focus

Cinco casos que el spec da por supuestos y que más le dolerían a un jugador. Cada uno tiene su prueba en la tarea indicada.

1. **Un teléfono que no sostiene la calidad.** La automática baja de a un nivel cuando el p95 pasa de 18,2 ms (no en 18,2) y nunca sube sola. Una pausa en segundo plano no cuenta como cuadro lento. Tarea 1:
   - `lowers one level when the p95 goes over 18.2 ms, and not at 18.2`
   - `never raises the level by itself`
   - `skips a pause (app in the background) instead of counting it as a slow frame`
2. **Una función del renderer sin `'worklet'`.** El cosmos deja de dibujarse en el teléfono, en cualquier era, y Jest no lo ve. Tarea 3: `marks every exported function of the layers and the sequences as a worklet`.
3. **Big Crunch o vista previa desde una era nueva.** La escena que se va conserva sus propios rasgos durante la disolución. Tarea 10: `dissolves from a new era back to an old one with the features of the era that leaves`.
4. **Tocar un cometa que ya se movió.** El recorrido no pasa de 90 dp y queda dentro del radio de toque, sin un agujero oscuro donde nació. Tarea 7:
   - `the comet falls towards the centre along at most 90 dp, centred on its spot, inside the touch radius`
   - `a comet that already moved leaves no dark hole where it started`
5. **Abrir una partida con meteoritos cazados.** Hay un cráter por meteorito, cada uno en su lugar fijo, y las grietas no estallan al cargar. Tarea 8:
   - `the craters after loading: as many as the meteorites caught, each in its own fixed place`
   - `a loaded game, a new era or reduced motion do not burst the cracks`

---

## Cómo se ejecuta: parches, no transcripción

El código se escribió y se probó entero en un worktree descartable. Las escenas se compararon con las maquetas en imágenes renderizadas con el SkSL real. Cada tarea aplica dos parches de git: primero los tests (se ven fallar) y después el código (se ven pasar).

Los 20 parches se aplicaron en orden sobre el commit `82452af` (168 suites, 3188 tests). Después de **cada** tarea se corrieron la suite completa y `npx tsc --noEmit`, sin fallas, y el árbol quedó idéntico al del prototipo. Los resultados esperados de abajo son los de esa corrida.

1. **Aplicar todos los parches antes de tocar nada a mano.** Cada uno supone el estado exacto que deja el anterior.
2. Si `git apply` falla, **parar y reportarlo**. No editar el parche ni forzarlo con `--reject`.
3. **No correr prettier** sobre los archivos de los parches: ya vienen formateados. En Windows, `prettier --check` los marca igual por los fines de línea.
4. `git apply --index` deja en el índice solo los archivos del parche: no hace falta `git add`.
5. Los arreglos que pidan las revisiones van **después de la tarea 10**, un commit por arreglo. Hay una excepción: un error que invalide lo que sigue. En ese caso, parar y avisar al autor.

Los comandos son para Git Bash, desde la raíz del repo. La suite completa tarda unos 3 minutos: correrla con `timeout` de 600000 ms. Los tests que compilan el SkSL (`deep-shader-compile`) tardan entre 10 y 30 s.

## Orden, agentes y modelos

En secuencia y **sin worktrees**:

```
1 calidad → 2 dos programas → 3 escena galáctica → 4 identidad galáctica → 5 gran galaxia → 6 medidor
  → ⛔ PARADA: el autor mide en el celular
  → 7 solar → 8 planetaria → 9 Tierra viva → 10 disolución de vuelta → 11 cierre
```

- **Implementador:** un solo `sonnet`, reanudado con SendMessage. Un commit por tarea. Su reporte: tests, tipos, hash y dudas, sin diffs.
- **Cumplimiento:** lo comprueba el controlador, sin agente. Los parches de la tarea recién commiteada tienen que poder revertirse:
  ```bash
  P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --check -R $P/NN-nombre.codigo.patch && git apply --check -R $P/NN-nombre.tests.patch && git show --stat HEAD
  ```
- **Calidad:** revisores de solo lectura, que pueden correr mientras el implementador sigue. Pedirles **errores del plan**: el código se aplica literal, así que un desvío es improbable y un error de diseño no.

| Revisión | Tareas  | Modelo     | Qué mirar                                                                                                                                                                                                                                              |
| -------- | ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1       | 1, 2    | **`opus`** | Ajustes guardados con valores viejos, inválidos o ausentes. La automática con la app en segundo plano. Disoluciones que cruzan de programa en los dos sentidos. Compilar el programa nuevo nunca en el primer cuadro de una transición.                |
| R2       | 3, 4, 5 | `sonnet`   | Funciones llamadas desde worklets. Que los brazos espirales no parezcan la nube en espiral de la estelar. Destellos sin parpadeo (como mucho un cambio por segundo). El foso de los fenómenos aplicado al final. Movimiento reducido en la transición. |
| R3       | 6       | `sonnet`   | Que el medidor solo exista en la build `perf`. Que no deje la calidad ni la escena cambiadas al cerrarse. Accesibilidad del selector.                                                                                                                  |
| R4       | 7, 8    | `sonnet`   | Júpiter en la órbita real y el viaje de ~2 s. El cometa nunca nace sobre el Sol. Cráteres que conservan su lugar. Las grietas siguen la presión y estallan una sola vez.                                                                               |
| R5       | 9, 10   | `sonnet`   | Lugares de la tormenta siempre sobre el planeta. Paleta de la transición `ocean`. El intercambio A/B del bloque deep se deshace siempre.                                                                                                               |

---

### Task 1: Ajuste de calidad gráfica

"Calidad gráfica" en Ajustes (Automática, Alta, Media, Baja), guardada con los ajustes y no con la partida. `PERF_BUDGET` pasa a ser el punto de partida: el nivel elige el píxel de las eras nuevas y los fps del fondo. En automática, el juego mide los primeros 10 s de escena de cada sesión y baja un nivel si el p95 supera 18,2 ms; nunca sube solo y recuerda el último nivel bueno del dispositivo.

**Files:**

- Tests: `src/persistence/settings.test.ts`, `src/screens/settings/index.test.tsx`, `src/store/persistence.test.ts`, `src/visuals/auto-quality.test.ts` (nuevo), `src/visuals/quality.test.ts` (nuevo)
- Código: `src/i18n/en.json`, `src/i18n/es.json`, `src/persistence/settings.ts`, `src/screens/settings/index.tsx`, `src/store/persistence.ts`, `src/store/settings-store.ts`, `src/visuals/auto-quality.ts` (nuevo), `src/visuals/cosmos-canvas.tsx`, `src/visuals/perf-budget.ts`, `src/visuals/perf/perf-renderer.ts`, `src/visuals/quality.ts` (nuevo), `src/visuals/use-render-quality.ts` (nuevo), `src/visuals/visual-bus.ts`

**Interfaces:**

- Consume: nada nuevo.
- Produce: `QualityLevel = 'high' | 'medium' | 'low'`, `QualitySetting = 'auto' | QualityLevel`, `QUALITY` (alta 3 dp/60 fps, media 3 dp/30 fps, baja 4 dp/30 fps), `effectiveLevel`, `sceneConfigFor`, `autoVerdict`, `lowerLevel`; `createAutoMeasure` y `stepAutoMeasure` (worklets); `SettingsState.quality` y `.autoQuality`; `persistQuality` y `persistAutoQuality`; `useRenderQuality()`; `SceneConfig.deepPixelDp`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/01-calidad.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/persistence/settings.test.ts src/screens/settings/index.test.tsx src/store/persistence.test.ts src/visuals/auto-quality.test.ts src/visuals/quality.test.ts
```

Esperado: FALLA. Suites: 5 failed, 5 total; tests: 11 failed, 52 passed, 63 total. Fallan `auto-quality.test.ts`, `quality.test.ts`, `settings.test.ts`, `persistence.test.ts`, `index.test.tsx`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/01-calidad.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 170 passed, 170 total; tests: 3219 passed, 3219 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): graphics quality setting with an automatic level" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Dos programas SkSL, cada uno con su píxel

`COSMOS_SKSL` queda con las escenas -1 a 2 y su píxel de 4 dp: la prueba dorada confirma que no cambia ni un píxel. Las escenas 3 a 6 pasan a `DEEP_SKSL`, que comparte con el primero `SKSL_UNIFORMS` y `SKSL_COMMON`, suma el bloque deep al final y se dibuja con el píxel de la calidad. Se compila por adelantado en un cuadro tranquilo de la era estelar. Una disolución entre programas dibuja abajo la escena vieja entera, con su programa, y arriba la nueva, con las celdas viejas transparentes (`CLEAR_OLD_SCENE`).

**Files:**

- Tests: `src/visuals/cosmos/deep-shader-compile.test.ts` (nuevo), `src/visuals/cosmos/renderer-deep.test.ts` (nuevo), `src/visuals/cosmos/scene-shader-golden.test.ts` (nuevo), `src/visuals/cosmos/scene-shader.test.ts`
- Código: `src/visuals/cosmos-canvas.tsx`, `src/visuals/cosmos/deep-shader.ts` (nuevo), `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-common.ts` (nuevo), `src/visuals/cosmos/scene-shader.ts`, `src/visuals/cosmos/scene-uniforms.ts` (nuevo)

**Interfaces:**

- Consume: `SceneConfig.deepPixelDp` (tarea 1).
- Produce: `SCENE_IDS` definitivos (galactic 3, solar 4, planet 5, livingEarth 6), `isDeepScene(id)`, `DEEP_SCENE_MIN = 3`, `CLEAR_OLD_SCENE = -9`, `DEEP_UNIFORM_ORDER` y los índices `DEEP_A_AT`, `DEEP_B_AT`, `FEAT_A_AT`, `BOOST_A_AT`, `BOOST_P_AT`, `MECH_A_AT`, `FEAT_B_AT`, `BOOST_B_AT`, `MECH_B_AT`; `DEEP_SKSL`, `drewDeep(r)`; `scene-common.ts` con las piezas compartidas.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/02-dos-programas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/scene-shader-golden.test.ts src/visuals/cosmos/scene-shader.test.ts
```

Esperado: FALLA. Suites: 3 failed, 1 passed, 4 total; tests: 5 failed, 25 passed, 30 total. Fallan `deep-shader-compile.test.ts`, `renderer-deep.test.ts`, `scene-shader.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/02-dos-programas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 173 passed, 173 total; tests: 3263 passed, 3263 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): second background program for the new eras, with its own pixel" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Escena galáctica, rasgos de los generadores y ×2

La gran galaxia vista por una cámara: disco de tres capas con su franja de polvo, un núcleo que tapa y queda tapado, y estrellas a dos profundidades. Cada generador hace crecer un rasgo (10 → 40 %, 25 → 60 %, 50 → 80 %, 100 → 100 %), la compra vuela hasta él y cada ×2 lo refuerza con un pulso. El polvo de oro pasa al disco, y las eras nuevas no tienen actores sueltos. Incluye el arreglo de la revisión: `createDeepTrack` es worklet, y un test que lee el código exige `'worklet'` en toda función exportada de `layers/` y `sequences/`.

**Files:**

- Tests: `src/visuals/actors.test.ts`, `src/visuals/cosmos/deep-shader-compile.test.ts`, `src/visuals/cosmos/layers/deep.test.ts` (nuevo), `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/worklet-directives.test.ts` (nuevo), `src/visuals/deep-features.test.ts` (nuevo), `src/visuals/palettes.test.ts`, `src/visuals/purchase-plan.test.ts`, `src/visuals/scene-input.test.ts`, `src/visuals/scene-layers.test.ts`
- Código: `src/visuals/actors.ts`, `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/layers/deep.ts` (nuevo), `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/types.ts`, `src/visuals/deep-features.ts` (nuevo), `src/visuals/palettes.ts`, `src/visuals/purchase-plan.ts`, `src/visuals/scene-input.ts`, `src/visuals/scene-layers.ts`

**Interfaces:**

- Consume: el bloque deep (tarea 2).
- Produce: `layers/deep.ts`: `DeepTrack`, `createDeepTrack()`, `fillDeepUniforms(d, r, scene, pixelScale, rm, keep)`, `FEATURE_EASE_SECONDS = 1.5`, `FEATURE_PULSE_SECONDS = 0.8`, `DEEP_SLOTS = 4`; `deep-features.ts`: `isDeepEra`, `featureLevel(count)`, `featureId`, `FEATURE_SPOTS`, `featureSpot`; paleta definitiva de la galáctica (petróleo y dorado).

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/03-escena-galactica.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/actors.test.ts src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/layers/deep.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/worklet-directives.test.ts src/visuals/deep-features.test.ts src/visuals/palettes.test.ts src/visuals/purchase-plan.test.ts src/visuals/scene-input.test.ts src/visuals/scene-layers.test.ts
```

Esperado: FALLA. Suites: 9 failed, 2 passed, 11 total; tests: 18 failed, 86 passed, 104 total. Fallan `deep-features.test.ts`, `palettes.test.ts`, `purchase-plan.test.ts`, `actors.test.ts`, `deep.test.ts`, `scene-layers.test.ts`, `scene-input.test.ts`, `renderer-deep.test.ts`, `deep-shader-compile.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/03-escena-galactica.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 176 passed, 176 total; tests: 3309 passed, 3309 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): the galactic scene in perspective, with generator features and ×2" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Identidad galáctica, fusiones, lente y cuásar

El canibalismo dibuja tres satélites en 3D con estela; fusionar hace caer uno, enciende el núcleo y manda una onda por el disco. Los brazos espirales tienen cunas rosas, y el chorro sale por el eje del disco y crece durante el ×2. El primer `darkHalo` del universo curva la luz durante 3 s. El cuásar es el fenómeno de tipo 3, con su agujero, su disco y su arco. La entrada de escena lleva las cuatro mecánicas de las eras nuevas.

**Files:**

- Tests: `src/visuals/cosmos/deep-shader-compile.test.ts`, `src/visuals/cosmos/layers/deep.test.ts`, `src/visuals/cosmos/layers/identity.test.ts`, `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/scene-shader-compile.test.ts`, `src/visuals/fx/purchase.test.ts`, `src/visuals/identity-preview.test.ts`, `src/visuals/phenomenon-spot.test.ts`, `src/visuals/scene-input.test.ts`, `src/visuals/scene-layers.test.ts`
- Código: `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/layers/deep.ts`, `src/visuals/cosmos/layers/identity.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-common.ts`, `src/visuals/cosmos/types.ts`, `src/visuals/deep-features.ts`, `src/visuals/fx/purchase.ts`, `src/visuals/identity-preview.ts`, `src/visuals/phenomenon-spot.ts`, `src/visuals/scene-input.ts`, `src/visuals/scene-layers.ts`, `src/visuals/visual-events.ts`

**Interfaces:**

- Consume: `DeepTrack` y `featureLevel` (tarea 3).
- Produce: `SceneInput.mechanics` (fusiones, órbita, presión, autocopia), `MERGE_SECONDS = 9`, `SATELLITES = 3`, `LENS_GENERATOR = 'darkHalo'`, `LENS_SECONDS = 3.2`; eventos `lens` y `merge`; ranuras de identidad `idA.xyz` por era (galáctica: satellites, spiralArms, jet); `phenomenonSpot(seed, slot, sceneEra?)`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/04-identidad-galactica.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/layers/deep.test.ts src/visuals/cosmos/layers/identity.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/scene-shader-compile.test.ts src/visuals/fx/purchase.test.ts src/visuals/identity-preview.test.ts src/visuals/phenomenon-spot.test.ts src/visuals/scene-input.test.ts src/visuals/scene-layers.test.ts
```

Esperado: FALLA. Suites: 9 failed, 2 passed, 11 total; tests: 20 failed, 201 passed, 221 total. Fallan `scene-layers.test.ts`, `scene-input.test.ts`, `deep.test.ts`, `purchase.test.ts`, `identity-preview.test.ts`, `identity.test.ts`, `renderer-deep.test.ts`, `phenomenon-spot.test.ts`, `deep-shader-compile.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/04-identidad-galactica.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 176 passed, 176 total; tests: 3337 passed, 3337 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): galactic identity, merges, the lens and the quasar" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: La gran galaxia: transición y vistas previas

El cielo estelar se encoge en un punto de luz, sin giro ni rojo; el punto resulta ser el núcleo mientras el disco se despliega y la cámara se aleja. Con movimiento reducido es la disolución corta. En Ajustes > Ver animaciones se suman la transición, la lente gravitatoria y una fusión en la vista previa del canibalismo.

**Files:**

- Tests: `src/persistence/settings.test.ts`, `src/screens/settings/index.test.tsx`, `src/screens/universe/surge-badge.test.tsx`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/sequences/galaxy.test.ts` (nuevo), `src/visuals/dev-previews.test.ts`, `src/visuals/identity-preview.test.ts`, `src/visuals/live-effects.test.ts`, `src/visuals/sequence/timeline.test.ts`, `src/visuals/tap.test.ts`, `src/visuals/use-cosmos-host.test.tsx`
- Código: `src/i18n/en.json`, `src/i18n/es.json`, `src/persistence/settings.ts`, `src/screens/settings/index.tsx`, `src/store/ui-store.ts`, `src/visuals/cosmos/layers/deep.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/sequences/galaxy.ts` (nuevo), `src/visuals/deep-features.ts`, `src/visuals/dev-previews.ts`, `src/visuals/identity-preview-store.ts`, `src/visuals/identity-preview.ts`, `src/visuals/live-effects.ts`, `src/visuals/sequence/timeline.ts`, `src/visuals/use-identity-preview.ts`, `src/visuals/visual-events.ts`

**Interfaces:**

- Consume: `lens` y `merge` (tarea 4).
- Produce: `sequences/galaxy.ts`: `galaxyPhaseAt`, `galaxyEntry`, `galaxyBackdrop`, `GALAXY_ENTRY_FROM = 0.55`; secuencia `galaxy` en la línea de tiempo y en `DEV_PREVIEWS`; `galaxySpec`; clave `settings.devPreview.galaxy`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/05-gran-galaxia.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/persistence/settings.test.ts src/screens/settings/index.test.tsx src/screens/universe/surge-badge.test.tsx src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/sequences/galaxy.test.ts src/visuals/dev-previews.test.ts src/visuals/identity-preview.test.ts src/visuals/live-effects.test.ts src/visuals/sequence/timeline.test.ts src/visuals/tap.test.ts src/visuals/use-cosmos-host.test.tsx
```

Esperado: FALLA. Suites: 8 failed, 3 passed, 11 total; tests: 14 failed, 116 passed, 130 total. Fallan `timeline.test.ts`, `galaxy.test.ts`, `dev-previews.test.ts`, `settings.test.ts`, `live-effects.test.ts`, `identity-preview.test.ts`, `renderer-deep.test.ts`, `index.test.tsx`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/05-gran-galaxia.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 177 passed, 177 total; tests: 3361 passed, 3361 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): the great galaxy transition, and lens and merge previews" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Medidor de escenas con selector de calidad

En la build `perf`, Ajustes > "Medir escenas" abre un medidor sobre el cosmos. Mide la era estelar completa o una era nueva con todo activo, en la calidad elegida, y muestra el p95, el porcentaje de cuadros lentos y la cantidad de cuadros. Mientras corre, la calidad automática no mide.

**Files:**

- Tests: `src/screens/settings/scene-meter.test.tsx` (nuevo), `src/visuals/perf/scene-meter-hud.test.tsx` (nuevo), `src/visuals/perf/scene-meter-store.test.ts` (nuevo), `src/visuals/perf/scene-meter.test.ts` (nuevo)
- Código: `src/i18n/en.json`, `src/i18n/es.json`, `src/screens/main/index.tsx`, `src/screens/settings/index.tsx`, `src/visuals/cosmos-canvas.tsx`, `src/visuals/perf/scene-meter-hud.tsx` (nuevo), `src/visuals/perf/scene-meter-store.ts` (nuevo), `src/visuals/perf/scene-meter.ts` (nuevo), `src/visuals/use-render-quality.ts`

**Interfaces:**

- Consume: `QualityLevel` (tarea 1) y las escenas de las tareas 3 y 4.
- Produce: `METER_ERAS`, `meterScene(era)`, `createMeter`, `stepMeter`, `MeterReport`; store `useSceneMeter` con `startSceneMeter`, `stopSceneMeter`, `chooseMeterEra`, `chooseMeterQuality`; `SceneMeterHud`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/06-medidor.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/screens/settings/scene-meter.test.tsx src/visuals/perf/scene-meter-hud.test.tsx src/visuals/perf/scene-meter-store.test.ts src/visuals/perf/scene-meter.test.ts
```

Esperado: FALLA. Suites: 4 failed, 4 total; tests: 0 total. Fallan `scene-meter.test.ts`, `scene-meter-store.test.ts`, `scene-meter.test.tsx`, `scene-meter-hud.test.tsx`. No llegan a correr: los módulos que prueban todavía no existen.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/06-medidor.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 181 passed, 181 total; tests: 3386 passed, 3386 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(perf): scene meter with a quality picker" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## ⛔ PARADA: el autor mide la Galáctica en el celular

**No seguir con la tarea 7 sin el OK del autor.** El spec pide medir la arquitectura y la Galáctica en los tres niveles antes de hacer las otras tres eras.

- [ ] **Step 1: Pasar la revisión R1 y la R2.** Si alguna encuentra un error que invalide la medición, parar y avisar.

- [ ] **Step 2: ⚠️ Avisarle al autor que tiene que armar la build de medición.** Desde la PC, con su cuenta de Expo:

```bash
eas build --profile perf --platform android
```

Al terminar, EAS da un enlace al APK para instalar en el Galaxy A55.

- [ ] **Step 3: ⚠️ La medición, la hace el autor.** En la app:
  1. Abrir Ajustes > "Medir escenas".
  2. Para **Alta, Media y Baja**, medir la **Estelar** y la **Galáctica**, unos 20 s cada una.
  3. Anotar p95 y % de cuadros lentos.

  El criterio, en **Media**: la Galáctica no rinde peor que la Estelar completa. Alta queda para los teléfonos que la sostengan.

  De paso, que mire en Ajustes > Ver animaciones:
  - la gran galaxia;
  - la lente gravitatoria;
  - la fusión;
  - el cuásar;
  - los satélites, los brazos y el chorro.

- [ ] **Step 4: Según lo que mida:**
  - **Si Media cumple:** seguir con la tarea 7.
  - **Si no:** anotarlo y seguir igual. Los recortes del spec (primero las octavas de ruido y las capas del disco, después los segmentos de la estela) van **después de la tarea 10**, midiendo las cuatro escenas juntas. Los parches 07 a 10 suponen el código de la tarea 6 sin cambios.
  - **Si el autor pide un cambio de diseño:** parar. Se vuelve a un chat de Opus para ajustar el plan y regenerar los parches.

---

### Task 7: Era solar, cometa, órbita de Júpiter y el amanecer

Disco de polvo en perspectiva, con anillos, surcos, escarcha y protoplanetas. Júpiter viaja en ~2 s entre sus órbitas y brilla más el lado potenciado. Granos radiactivos violetas y un cinturón de hielo. El cometa celeste cae despacio hacia el Sol, a lo sumo 90 dp, sin nacer encima de él. La transición `dawn` se zambulle en la galaxia, enciende el Sol y sube hasta verlo de frente.

**Files:**

- Tests: `src/visuals/cosmos/deep-shader-compile.test.ts`, `src/visuals/cosmos/layers/deep.test.ts`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/scene-shader.test.ts`, `src/visuals/cosmos/sequences/dawn.test.ts` (nuevo), `src/visuals/dev-previews.test.ts`, `src/visuals/identity-preview.test.ts`, `src/visuals/live-effects.test.ts`, `src/visuals/palettes.test.ts`, `src/visuals/phenomenon-spot.test.ts`, `src/visuals/scene-layers.test.ts`, `src/visuals/sequence/timeline.test.ts`
- Código: `src/i18n/en.json`, `src/i18n/es.json`, `src/persistence/settings.ts`, `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/layers/deep.ts`, `src/visuals/cosmos/layers/identity.ts`, `src/visuals/cosmos/layers/phenomenon.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-common.ts`, `src/visuals/cosmos/sequences/dawn.ts` (nuevo), `src/visuals/deep-features.ts`, `src/visuals/dev-previews.ts`, `src/visuals/identity-preview.ts`, `src/visuals/live-effects.ts`, `src/visuals/palettes.ts`, `src/visuals/phenomenon-spot.ts`, `src/visuals/scene-layers.ts`, `src/visuals/sequence/timeline.ts`, `src/visuals/visual-events.ts`

**Interfaces:**

- Consume: `phenomenonSpot` con era y `SceneInput.mechanics` (tarea 4); `galaxySpec` y la línea de tiempo (tarea 5).
- Produce: `sequences/dawn.ts`: `dawnPhaseAt`, `dawnEntry`, `dawnBackdrop`, `DAWN_DISSOLVE_SECONDS = 0.3`; `ORBIT_TRAVEL_SECONDS = 2`; fenómeno de tipo 4 (cometa) con `phenomenonDrift` y `phenomenonMoves`; paleta definitiva de la solar; clave `settings.devPreview.dawn`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/07-era-solar.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/layers/deep.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/scene-shader.test.ts src/visuals/cosmos/sequences/dawn.test.ts src/visuals/dev-previews.test.ts src/visuals/identity-preview.test.ts src/visuals/live-effects.test.ts src/visuals/palettes.test.ts src/visuals/phenomenon-spot.test.ts src/visuals/scene-layers.test.ts src/visuals/sequence/timeline.test.ts
```

Esperado: FALLA. Suites: 12 failed, 12 total; tests: 25 failed, 186 passed, 211 total. Fallan `timeline.test.ts`, `palettes.test.ts`, `dev-previews.test.ts`, `scene-layers.test.ts`, `dawn.test.ts`, `scene-shader.test.ts`, `live-effects.test.ts`, `identity-preview.test.ts`, `deep.test.ts`, `renderer-deep.test.ts`, `phenomenon-spot.test.ts`, `deep-shader-compile.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/07-era-solar.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 182 passed, 182 total; tests: 3416 passed, 3416 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): solar era scene, comet, Jupiter orbit and the dawn transition" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Era planetaria: globo de lava, grietas, Luna, cráteres y meteoritos

Globo de lava que gira con perspectiva real. La tectónica brilla con la presión y estalla al liberarla (3 s); la Luna de Theia pasa por delante y por detrás; cada meteorito cazado deja un cráter donde cayó, y después los cráteres giran con el planeta. Los lugares de los fenómenos rodean el globo. La transición `disk` termina en una brasa que crece hasta ser el globo. Se borran el planeta viejo y su cielo.

**Files:**

- Tests: `src/visuals/cosmos/deep-shader-compile.test.ts`, `src/visuals/cosmos/layers/deep.test.ts`, `src/visuals/cosmos/layers/identity.test.ts`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/scene-shader.test.ts`, `src/visuals/cosmos/sequences/disk.test.ts`, `src/visuals/deep-features.test.ts`, `src/visuals/identity-preview.test.ts`, `src/visuals/palettes.test.ts`, `src/visuals/phenomenon-spot.test.ts`, `src/visuals/scene-layers.test.ts`
- Código: `src/screens/universe/cosmos-zone.tsx`, `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/layers/deep.ts`, `src/visuals/cosmos/layers/identity.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-clock.ts`, `src/visuals/cosmos/scene-common.ts`, `src/visuals/cosmos/sequences/disk.ts`, `src/visuals/deep-features.ts`, `src/visuals/identity-preview.ts`, `src/visuals/palettes.ts`, `src/visuals/perf/scene-meter.ts`, `src/visuals/phenomenon-catch.ts`, `src/visuals/phenomenon-preview.ts`, `src/visuals/phenomenon-spot.ts`, `src/visuals/scene-input.ts`, `src/visuals/scene-layers.ts`

**Interfaces:**

- Consume: las tareas 4 y 7.
- Produce: fenómeno de tipo 5 (meteorito); `PRESSURE_EASE_SECONDS = 1`, `RELEASE_SECONDS = 3`; cráteres en las luces de identidad (`idLights`); `diskEntry(ms)`; `drawDisk(r, ms)` con dos argumentos; paleta definitiva de la planetaria. Ya no existen `drawPlanet`, `PLANET_GROW_SECONDS` ni `captureSky`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/08-era-planetaria.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/layers/deep.test.ts src/visuals/cosmos/layers/identity.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/scene-shader.test.ts src/visuals/cosmos/sequences/disk.test.ts src/visuals/deep-features.test.ts src/visuals/identity-preview.test.ts src/visuals/palettes.test.ts src/visuals/phenomenon-spot.test.ts src/visuals/scene-layers.test.ts
```

Esperado: FALLA. Suites: 11 failed, 11 total; tests: 32 failed, 201 passed, 233 total. Fallan `deep-features.test.ts`, `palettes.test.ts`, `scene-layers.test.ts`, `scene-shader.test.ts`, `identity-preview.test.ts`, `deep.test.ts`, `identity.test.ts`, `renderer-deep.test.ts`, `disk.test.ts`, `phenomenon-spot.test.ts`, `deep-shader-compile.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/08-era-planetaria.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 182 passed, 182 total; tests: 3448 passed, 3448 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): planet era scene: lava globe, cracks, Moon, craters and meteorites" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: Tierra viva, tormenta y los primeros mares

Planeta oceánico desde una órbita baja: horizonte curvo, mares, continentes marrones, nubes y atmósfera fina. El agua de cometas agranda los mares, la autocopia hace crecer remolinos esmeralda que la siguen y el caldo enciende charcas tibias rosas. La tormenta es una nube violeta que se enciende por dentro, sin rayos ni parpadeo, y sus lugares caen siempre sobre el planeta. La transición `ocean` apaga la lava, saca vapor, sube los mares y acerca la cámara; mientras dura, conserva la paleta de la planetaria.

**Files:**

- Tests: `src/visuals/cosmos/deep-shader-compile.test.ts`, `src/visuals/cosmos/layers/deep.test.ts`, `src/visuals/cosmos/layers/identity.test.ts`, `src/visuals/cosmos/renderer-deep.test.ts`, `src/visuals/cosmos/sequences/ocean.test.ts` (nuevo), `src/visuals/deep-features.test.ts`, `src/visuals/dev-previews.test.ts`, `src/visuals/identity-preview.test.ts`, `src/visuals/live-effects.test.ts`, `src/visuals/palettes.test.ts`, `src/visuals/phenomenon-spot.test.ts`, `src/visuals/scene-layers.test.ts`, `src/visuals/sequence/timeline.test.ts`
- Código: `src/i18n/en.json`, `src/i18n/es.json`, `src/persistence/settings.ts`, `src/visuals/cosmos-stage.ts`, `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/layers/deep.ts`, `src/visuals/cosmos/layers/identity.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-common.ts`, `src/visuals/cosmos/sequences/ocean.ts` (nuevo), `src/visuals/deep-features.ts`, `src/visuals/dev-previews.ts`, `src/visuals/identity-preview.ts`, `src/visuals/live-effects.ts`, `src/visuals/palettes.ts`, `src/visuals/phenomenon-spot.ts`, `src/visuals/scene-layers.ts`, `src/visuals/sequence/timeline.ts`, `src/visuals/visual-events.ts`

**Interfaces:**

- Consume: las tareas 4, 7 y 8.
- Produce: fenómeno de tipo 6 (tormenta), desenrollado: la sección común no tiene bucles; `vnoise` pasa a `SKSL_COMMON`; `sequences/ocean.ts`: `oceanPhaseAt`, `oceanEntry`, `OCEAN_SWAP_AT = 60`, `OCEAN_DISSOLVE_SECONDS = 0.4`; `oceanSpec`; paleta definitiva de Tierra viva; clave `settings.devPreview.ocean`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/09-tierra-viva.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/deep-shader-compile.test.ts src/visuals/cosmos/layers/deep.test.ts src/visuals/cosmos/layers/identity.test.ts src/visuals/cosmos/renderer-deep.test.ts src/visuals/cosmos/sequences/ocean.test.ts src/visuals/deep-features.test.ts src/visuals/dev-previews.test.ts src/visuals/identity-preview.test.ts src/visuals/live-effects.test.ts src/visuals/palettes.test.ts src/visuals/phenomenon-spot.test.ts src/visuals/scene-layers.test.ts src/visuals/sequence/timeline.test.ts
```

Esperado: FALLA. Suites: 13 failed, 13 total; tests: 23 failed, 240 passed, 263 total. Fallan `ocean.test.ts`, `timeline.test.ts`, `palettes.test.ts`, `deep-features.test.ts`, `dev-previews.test.ts`, `scene-layers.test.ts`, `live-effects.test.ts`, `identity-preview.test.ts`, `identity.test.ts`, `deep.test.ts`, `renderer-deep.test.ts`, `phenomenon-spot.test.ts`, `deep-shader-compile.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/09-tierra-viva.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 183 passed, 183 total; tests: 3473 passed, 3473 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): living Earth scene, storm and the first seas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Disolución de vuelta a una era vieja

Arreglo de la revisión de cierre del prototipo. En una disolución de una era nueva hacia una vieja (el Big Crunch o una vista previa), la escena que se iba se dibujaba con los rasgos de la que llegaba. Ahora el renderer intercambia los bloques A y B del bloque deep mientras pinta esa escena, y los devuelve después.

**Files:**

- Tests: `src/visuals/cosmos/renderer-deep.test.ts`
- Código: `src/visuals/cosmos/renderer.ts`

**Interfaces:**

- Consume: el bloque deep (tareas 2 y 3).
- Produce: `swapDeepEras(d, keep, back)` en `renderer.ts` y el campo `CosmosRenderer.deepKeep`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/10-disolucion-de-vuelta.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/renderer-deep.test.ts
```

Esperado: FALLA. Suites: 1 failed, 1 total; tests: 1 failed, 17 passed, 18 total. Fallan `renderer-deep.test.ts`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-2-parches; git apply --index $P/10-disolucion-de-vuelta.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 183 passed, 183 total; tests: 3474 passed, 3474 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "fix(visuals): the new era that leaves keeps its own features in a dissolve back" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: Cierre de la parte 2

- [ ] **Step 1: El resultado es el del prototipo** (antes de cualquier arreglo)

```bash
git rev-parse HEAD:src
```

Esperado: `28701919edd6207ca92aa5bc494f57a0e15c7b26`. Si da otra cosa, algún parche no quedó como debía o hubo otro cambio: revisarlo antes de seguir.

- [ ] **Step 2: Arreglos de R1–R5, y los recortes de la parada si hicieron falta.** Un commit por arreglo, con rutas explícitas.

- [ ] **Step 3: Verificación completa**

```bash
npx jest --no-cache
npx tsc --noEmit
npm run balance
```

Esperado:

- Todo verde.
- `npm run balance` da los mismos números que la parte 1, porque el engine no cambió. Si `docs/balance/report.{json,html}` no cambia, no hay commit.

- [ ] **Step 4: Revisión de cierre** con `superpowers:requesting-code-review`, revisor **`opus`**, sobre toda la parte 2 (`git diff 82452af..HEAD`). Pedirle también opinión visual contra las maquetas de la sección 5 del spec.

- [ ] **Step 5: ⚠️ Prueba en el celular, la hace el autor.** Avisarle cuando esté lista. Qué mirar:
  - **Su partida actual:** abre en su era, con la escena nueva y los rasgos de lo que ya compró.
  - **Ajustes > Ver animaciones:**
    - las cuatro transiciones (gran galaxia, amanecer, disco y primeros mares);
    - los cuatro fenómenos (cuásar, cometa, meteorito y tormenta);
    - las 12 mejoras con identidad;
    - la lente.
  - **Las mecánicas con datos reales:**
    - Júpiter cambia de órbita;
    - las grietas siguen la presión y estallan al liberarla;
    - los remolinos crecen con la autocopia;
    - fusionar hace caer un satélite.
  - **Cazar un cometa y un meteorito en movimiento:** el meteorito deja su cráter donde cayó.
  - **Movimiento reducido:** transiciones cortas y fenómenos quietos.
  - **Calidad gráfica:** en Automática, Alta, Media y Baja; la escena se ve igual de compuesta en 3 y en 4 dp.
  - **Un Big Crunch desde una era nueva:** la escena que se va no cambia de rasgos durante la disolución.

- [ ] **Step 6: Cerrar el frente 5.** Recordarle al autor las dos cosas de "Pulido final" (`docs/superpowers/plans/2026-12-14-fase-6b-prompts-frentes.md`):
  1. **Nucleosíntesis y Estelar no tienen mecánica propia.** Decidir si suman una, en un frente aparte.
  2. **El repaso gráfico de las tres eras viejas ya está decidido y sigue pendiente.** Pasan al estilo B: 3 dp, perspectiva, escenas en unidades del mundo y el ajuste de calidad, como en la maqueta `prototipos/2026-12-17-estilo-galactica.html`.

---

## Decisiones tomadas al planificar

- **Píxel por programa.** Las eras viejas siguen en 4 dp en cualquier nivel de calidad hasta su repaso gráfico. Solo el programa nuevo usa el píxel de la calidad.
- **El medidor vive solo en la build `perf`.** Mientras mide, fuerza la escena y la calidad elegidas, y la automática no mide.
- **Lugares de los fenómenos:**
  - **Planetaria:** cuatro puntos en el borde del globo, alrededor de las diagonales, para que el meteorito termine su caída sobre él.
  - **Tierra viva:** dos franjas sobre el planeta, nunca en el cielo.
- **La tormenta está desenrollada** (sin bucles), porque la sección común de fenómenos no admite bucles en ninguno de los dos programas.
- **Los primeros mares conservan la paleta de la planetaria** mientras dura la transición: el globo de lava es el de la era anterior.
- **La transición `disk` pasa a la Planetaria** y termina en una brasa que crece hasta ser el globo. El planeta viejo, su cielo y `captureSky` se borran.
- **Arreglos de la revisión del prototipo:** el `'worklet'` que faltaba quedó dentro de la tarea 3, para que la medición de la parada ya lo tenga. La disolución de vuelta es la tarea 10.
- **Se acepta:** al cambiar la calidad, el fondo se ve estirado un solo cuadro (1/30 s), hasta el siguiente repintado.

## Cobertura del spec

| Spec                                                                                | Tareas                                                     |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 4. Fenómenos: cuásar, cometa, meteorito, tormenta y lugar por era                   | 4, 7, 8, 9                                                 |
| 4. Los que se mueven: ≤ 90 dp, quietos con movimiento reducido                      | 7, 8                                                       |
| 5. Estilo, reglas y ajuste de calidad                                               | 1, 2, 3                                                    |
| 5. Escenas de referencia (tabla de maquetas)                                        | 3, 7, 8, 9                                                 |
| 5. La escena responde al juego (mecánicas, rasgos, ×2, lente, cráteres, La Tierra)  | 3, 4, 7, 8, 9                                              |
| 5. Transiciones de era                                                              | 5 (Galáctica), 7 (Solar), 8 (Planetaria), 9 (Tierra viva)  |
| 5. Técnica: dos programas, disoluciones en los dos sentidos, compilación anticipada | 2, 10                                                      |
| 5. Fluidez y medidor con selector de calidad                                        | 6, parada, 11                                              |
| 5. Ajustes > Ver animaciones                                                        | 5, 7, 9 (transiciones); 4, 7, 8, 9 (identidad y fenómenos) |
| 5. Sonido                                                                           | fuera de esta parte (etapa de sonido)                      |
| 9. Pruebas visuales                                                                 | todas                                                      |
| 10. Orden de trabajo, con la parada                                                 | orden de este plan                                         |
| Al cerrar el frente                                                                 | 11, step 6                                                 |
