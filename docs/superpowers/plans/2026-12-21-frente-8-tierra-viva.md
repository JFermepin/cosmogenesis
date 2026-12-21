# Frente 8 — Ingredientes de la vida y cierre del rebalanceo (plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar tres mejoras nuevas (Zona habitable, Campo magnético, Mareas), la regla "las mejoras con efecto visual son obligatorias para pasar de era" y la transición de acercamiento, y con todo eso retomar y cerrar el rebalanceo del frente 3 (hueco sin novedad ≤ 30 min y todas sus guardas).

**Architecture:** Engine puro: una condición nueva (`furthestEraAtLeast`), una lista de contenido (`ERA_GATE_UPGRADES`) y una función (`missingGateUpgrades`) que usan `canBuyEra`, `canBuyProject`, la UI y el simulador. Visuales: tres capas de identidad en las escenas del deep shader (cuarto lugar `idB.x`) y una secuencia de cámara nueva, `approach`, armada como `ocean`/`dawn`. Al final, el rebalanceo del frente 3 con sus herramientas (`npm run balance`, `npm run balance:tune`).

**Tech Stack:** TypeScript, Expo/React Native, Skia (shaders SkSL), Jest (`jest-expo`), break_eternity.js, i18next, `tsx` para los scripts de balance.

**Spec:** `docs/superpowers/specs/2026-12-20-frente-8-tierra-viva-design.md`. Leer también el spec del frente 3 (`docs/superpowers/specs/2026-12-19-frente-3-ritmo-design.md`, secciones 5 y 7 y la adenda) para las Tareas 8 y 9. Maquetas: `docs/superpowers/specs/prototipos/2026-12-20-frente-8-*.html`.

## Global Constraints

- Rama `fase-6b-3`. Sin push ni merge sin OK del autor.
- `src/engine` es TypeScript puro: no importa React, Expo, `src/visuals` ni APIs nativas. TDD con Jest en el engine.
- Contenido como datos en `src/engine/content`. Números del juego en `Decimal`; se serializan como string.
- Ningún texto visible hardcodeado: todo por i18n, en `src/i18n/es.json` y `en.json` (voseo en español).
- Animaciones fundidas con el shader (nada suelto encima), estilo B del frente 5 (perspectiva real, píxel de 3 dp); toda secuencia nueva suma su botón en Ajustes > Ver animaciones (`src/visuals/dev-previews.ts`).
- Un commit por tarea, con `git add` de rutas explícitas (nunca `git add -A`), con prettier aplicado a lo tocado.
- No se relaja ningún objetivo del frente 3 por cuenta propia; si las palancas permitidas no alcanzan, se para y se informa al autor con la medición.
- **Guardas de simulación durante las Tareas 1–7:** la regla de la Tarea 2 mueve el balance. Las guardas de rango de `src/engine/sim/balance.test.ts` (eras, crunch, final, etc.) pueden salir de rango hasta las Tareas 8–9, que las recalibran: el reporte de cada tarea lista cuáles fallan y con qué valor. `src/engine/playthrough.test.ts`, `src/engine/sim/simulate.test.ts`, `policy.test.ts` y todo lo demás tienen que quedar en verde siempre (un fallo ahí es una traba real).

## Review Focus

- Una partida guardada a mitad de universo, con la era siguiente ahora trabada por mejoras que no se compraron: la fila de la era siguiente tiene que mostrar el candado y la lista de faltantes, nunca un botón que no hace nada (test en la Tarea 2).
- Una mejora obligatoria cuyo propio desbloqueo todavía no se cumple ("10 de tal generador"): igual aparece en la lista de faltantes y es alcanzable sin pasar de era (invariante en la Tarea 2).
- El universo que llega por primera vez a la Tierra viva y hace crunch: en ese mismo universo la Zona habitable no se desbloquea; en el siguiente sí (test en la Tarea 3).
- Movimiento reducido con la transición nueva: disolución corta, sin recorrido de cámara (test en la Tarea 5).
- El simulador con la regla nueva no se traba en ningún perfil: `playthrough.test.ts` y `simulate.test.ts` en verde (Tareas 2 y 3).

---

### Task 1: Condición `furthestEraAtLeast`

**Files:**

- Modify: `src/engine/content/types.ts`, `src/engine/conditions.ts`, `src/screens/upgrades/unlock-hint.ts`, `src/screens/upgrades/locked-upgrade-row.tsx` (`hintText`), `src/i18n/es.json`, `src/i18n/en.json`, y todo `switch` sobre `Condition['type']` que el typecheck marque (`src/engine/content/eras.ts`, `src/screens/constants/permanent-row.tsx`, `src/screens/timeline/timeline-model.ts`, si lo recorren).
- Test: `src/engine/conditions.test.ts`, `src/screens/upgrades/unlock-hint.test.ts`.

**Interfaces:**

- Produces: `Condition` suma `{ type: 'furthestEraAtLeast'; era: EraId }`; `isConditionMet` la cumple si `state.prestige.furthestEra >= ERAS[era].order`. `UnlockHint` suma `{ type: 'furthestEra'; era: EraId }`.

- [ ] **Step 1: Tests que fallan** — en `conditions.test.ts`: `isConditionMet(s, { type: 'furthestEraAtLeast', era: 'livingEarth' })` es `false` con `prestige.furthestEra = 6` y `true` con `7`; con `era: 'planet'` y `furthestEra = 6`, `true`. En `unlock-hint.test.ts`: `unlockHint(s, { type: 'furthestEraAtLeast', era: 'livingEarth' })` devuelve `{ type: 'furthestEra', era: 'livingEarth' }`.
- [ ] **Step 2:** `npx jest src/engine/conditions src/screens/upgrades/unlock-hint` → FAIL (tipo inexistente).
- [ ] **Step 3: Implementar** el caso en `types.ts`, `conditions.ts` (importar `ERAS` de `./content`), `unlock-hint.ts` y `hintText`. Texto nuevo `upgrades.unlock.furthestEra`: es `"Llegá a la {{era}} y empezá un universo nuevo."`, en `"Reach the {{era}} and start a new universe."`, con `era: t(\`era.${hint.era}.name\`)`. Resolver los demás `switch`que marque`npm run typecheck` (en los que no aplica, tratarla como cualquier condición no cumplida).
- [ ] **Step 4:** `npx jest src/engine/conditions src/screens/upgrades src/i18n` y `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** — `feat(engine): add furthestEraAtLeast unlock condition`.

### Task 2: Regla de mejoras obligatorias para pasar de era

**Files:**

- Create: `src/engine/content/era-gate.ts` (lista), `src/engine/era-gate.ts` (función), `src/engine/era-gate.test.ts`.
- Modify: `src/engine/content/index.ts`, `src/engine/content/projects.ts` (exportar `FINAL_PROJECT`), `src/engine/index.ts`, `src/engine/actions.ts`, `src/engine/sim/simulate.ts` (usar `FINAL_PROJECT` del contenido en vez de su constante local), `src/screens/universe/next-era-row.tsx`, `src/screens/universe/project-row.tsx`, `src/i18n/es.json`, `en.json`.
- Test: `src/engine/era-gate.test.ts`, `src/engine/actions.test.ts`, `src/screens/universe/next-era-row.test.tsx`.

**Interfaces:**

- Produces: `ERA_GATE_UPGRADES: readonly UpgradeId[]` (en el orden de `UPGRADE_IDS`); `FINAL_PROJECT: ProjectId = 'firstCell'`; `missingGateUpgrades(state: GameState, era: EraId): UpgradeId[]` (las de `era` en la lista que no están en `state.upgrades`, salvo las que tienen `unlock.type === 'furthestEraAtLeast'` no cumplida). `canBuyEra(s, id)` además exige `missingGateUpgrades(s, eraAnterior(id)).length === 0`; `canBuyProject(s, FINAL_PROJECT)` exige `missingGateUpgrades(s, PROJECTS[FINAL_PROJECT].era).length === 0`.
- `ERA_GATE_UPGRADES` arranca con exactamente estas 49 (las que hoy tienen capa en `SCENE_LAYERS`): strongerFluctuations vacuumResonance quarkCondensation gluonBinding cosmicInflation foamCascade materialization deuteriumBottleneck neutronFreezeOut photonDecoupling cosmicCooling baryonAsymmetry reactionNetwork primordialLithium jeansInstability protostellarAccretion hoyleResonance heliumShellBurning metallicity shockWaves reionization starburst rProcess coldDarkMatter tidalTails starburstMergers kilonova galacticCannibalism spiralArms relativisticJet nebulaCollapse stickyDust frozenGrains runawayGrowth jupiterMigration nearbySupernova splitComet lateAccretion ironCatastrophe graniteRoots outgassing plateTectonics theia lateBombardment waterCycle mineralCatalysis ribozymes lipidMembranes cometWater selfCopy primordialSoup. (La Tarea 3 suma las tres nuevas.)

- [ ] **Step 1: Tests que fallan (`era-gate.test.ts`)**
  - `missingGateUpgrades(stateConTodasLasEstelaresMenos(['starburst']), 'stellar')` es `['starburst']`.
  - Con todas compradas, `canBuyEra(rico, 'galactic')` es `true`; sin `starburst`, `false` aunque sobre el recurso.
  - `canBuyProject(conFirstCellDesbloqueadoYRecursos, 'firstCell')` es `false` si falta `primordialSoup`, `true` con todas.
  - Invariante de contenido: para cada id de `ERA_GATE_UPGRADES`, el `unlock` (generador, recurso o mejora que nombra) y el recurso del costo pertenecen a su era o a una anterior (`ERAS[...].order`), y su `unlock` no es `permanentOwned` ni `projectOwned`.
  - `ERA_GATE_UPGRADES` no tiene repetidos y respeta el orden de `UPGRADE_IDS`.
  - Ajustar los tests existentes de `actions.test.ts` que compran eras con estado armado a mano (darles las mejoras obligatorias, con un helper de `src/engine/testing.ts` si conviene).
- [ ] **Step 2:** `npx jest src/engine/era-gate src/engine/actions` → FAIL.
- [ ] **Step 3: Implementar** la lista, `FINAL_PROJECT`, `missingGateUpgrades` y los dos chequeos en `actions.ts`. La era anterior sale de `ERA_IDS[ERA_IDS.indexOf(id) - 1]`.
- [ ] **Step 4: UI.** `next-era-row.tsx`: si la era no está trabada por permanente pero faltan mejoras, mostrar la misma card de candado que hoy usa el caso `permanentOwned`, con `nextEra.missing`: es `"Te faltan: {{list}}."`, en `"Still missing: {{list}}."` (`list` = nombres `upgrade.<id>.name` unidos con `", "`). `project-row.tsx`: lo mismo para `FINAL_PROJECT` con `projects.missing` (mismos textos). En los selectores de `useGameStore`, devolver la lista ya unida como string (un array nuevo en cada render dispara renders infinitos). Test en `next-era-row.test.tsx`: con un estado que puede pagar la era siguiente pero le falta `starburst`, se ve "Te faltan: <nombre de starburst>." y no el botón de abrir.
- [ ] **Step 5:** `npx jest src/engine src/screens src/i18n` y `npm run typecheck` → PASS salvo las guardas de rango de `src/engine/sim/balance.test.ts` (ver Global Constraints; anotar cuáles fallan y con qué valor). `playthrough.test.ts` y `simulate.test.ts` en verde.
- [ ] **Step 6: Commit** — `feat(engine): require upgrades with a visual effect to open the next era`.

### Task 3: Las tres mejoras nuevas

**Files:**

- Modify: `src/engine/content/ids.ts`, `src/engine/content/upgrades.ts`, `src/engine/content/era-gate.ts`, `src/i18n/es.json`, `en.json`.
- Test: `src/engine/era-gate.test.ts` (o un test de contenido nuevo `src/engine/content/life-ingredients.test.ts`), `src/engine/prestige.test.ts`.

**Interfaces:**

- Produces: `UpgradeId` suma `habitableZone` (después de `splitComet`), `magneticField` (después de `lateBombardment`) y `tides` (después de `primordialSoup`); las tres entran en `ERA_GATE_UPGRADES`.

Definiciones (costos iniciales: copiar el valor **actual** en `upgrades.ts` de la mejora indicada; los ajusta la Tarea 8):

| id              | era           | cost                                      | effect                                                                                    | unlock                                                            |
| --------------- | ------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `habitableZone` | `solar`       | `planetesimal`, igual a `nearbySupernova` | `{ type: 'generatorSynergy', source: 'planetEmbryo', target: 'rainfall', perUnit: 0.02 }` | `{ type: 'furthestEraAtLeast', era: 'livingEarth' }`              |
| `magneticField` | `planet`      | `iron`, igual a `theia`                   | `{ type: 'generatorSynergy', source: 'ironCore', target: 'rnaWorld', perUnit: 0.02 }`     | `{ type: 'furthestEraAtLeast', era: 'livingEarth' }`              |
| `tides`         | `livingEarth` | `rna`, igual a `selfCopy`                 | `{ type: 'generatorMultiplier', generator: 'protocell', factor: 2 }`                      | `{ type: 'generatorAtLeast', generator: 'protocell', count: 10 }` |

Textos (`upgrade.<id>.name` / `.description`, con los mismos placeholders que `cometWater` y `lipidMembranes`):

- es: **Zona habitable**: "Entre el Sol y Júpiter, una franja donde el agua podrá ser líquida: la lluvia produce <hl>+{{value}} %</hl> por cada embrión planetario." · **Campo magnético**: "El núcleo de hierro se vuelve un dínamo y aparta el viento solar: el mundo de ARN produce <hl>+{{value}} %</hl> por cada núcleo de hierro." · **Mareas**: "La Luna levanta y baja el mar; las charcas que se mojan y se secan concentran el ARN: las protocélulas producen <hl>×{{value}}</hl>."
- en: **Habitable Zone**: "Between the Sun and Jupiter, a belt where water can stay liquid: rainfall produces <hl>+{{value}}%</hl> per planetary embryo." · **Magnetic Field**: "The iron core turns into a dynamo and shields the solar wind: the RNA world produces <hl>+{{value}}%</hl> per iron core." · **Tides**: "The Moon raises and lowers the sea; pools that flood and dry concentrate RNA: protocells produce <hl>×{{value}}</hl>."

(Si el nombre de recurso o generador en es/en ya tiene otra forma en el json, usar esa: estos textos siguen el tono de `cometWater`.)

- [ ] **Step 1: Tests que fallan**
  - Las tres están en `UPGRADE_IDS` en esas posiciones y en `ERA_GATE_UPGRADES`.
  - Universo que llega a la Tierra viva: con `furthestEra` 6 y la Solar abierta, `habitableZone` no está en `unlocked.upgrades` y `missingGateUpgrades(s, 'solar')` no la incluye. Tras `bigCrunch` + `igniteBigBang` (que deja `furthestEra = 7`) y abrir la Solar, sí está desbloqueada y sí aparece en `missingGateUpgrades(s, 'solar')` hasta comprarla.
  - Comprar `habitableZone` con 10 `planetEmbryo` sube la producción de `rainfall` en 20 % (igual que el test de `cometWater`, si existe; si no, por `production`).
  - El invariante de la Tarea 2 sigue verde con las nuevas.
- [ ] **Step 2:** correr esos tests → FAIL.
- [ ] **Step 3: Implementar** ids, definiciones (en la sección de identidad de su era), lista y textos.
- [ ] **Step 4:** `npx jest src/engine src/screens src/i18n` y `npm run typecheck` → PASS con la misma salvedad de las guardas de rango (anotarlas). `playthrough.test.ts` verde.
- [ ] **Step 5: Commit** — `feat(content): add habitable zone, magnetic field and tides`.

### Task 4: Las tres capas visuales

**Files:**

- Modify: `src/visuals/scene-layers.ts`, `src/visuals/cosmos/layers/identity.ts`, `src/visuals/cosmos/deep-shader.ts`.
- Test: `src/visuals/cosmos/layers/identity.test.ts`, `src/visuals/cosmos/deep-shader-compile.test.ts` (ya existe: tiene que seguir compilando), y un test nuevo de igualdad de listas (ver Step 1).

**Interfaces:**

- Consumes: `ERA_GATE_UPGRADES` (Tarea 2), los ids de la Tarea 3.
- Produces: `LayerKind` suma `'embryos'` (solar), `'aurora'` (planet), `'tides'` (livingEarth); `SCENE_LAYERS` suma `habitableZone: { kind: 'embryos', era: 'solar', cap: 1 }`, `magneticField: { kind: 'aurora', era: 'planet', cap: 1 }`, `tides: { kind: 'tides', era: 'livingEarth', cap: 1 }`.

Dónde va el valor: en las escenas del deep shader, `idA.xyz` ya están ocupados por las tres capas de identidad de cada era y `idA.w` es el pulso de compra; `idB.x` (`u[at + 4]`) solo lo usa la Cuántica (ola de los poros), que no es una escena del deep shader. Las tres capas nuevas escriben su fade en `u[at + 4]` y `deep-shader.ts` lo pasa (`own ? idB.x : 0.0`) como un parámetro nuevo a `solar`, `planet` y `earth`.

Qué dibuja cada una (maquetas: `prototipos/2026-12-20-frente-8-zona-habitable-y-acercamiento.html` columna izquierda; `prototipos/2026-12-20-frente-8-mejoras.html` filas 2A y 3A):

- `embryos` (solar): tres embriones dentro de la órbita interior de Júpiter (`rj = 21`, que limpia ~6 celdas a cada lado): radios en r ≈ 10–14, por fuera del brillo del Sol, con la velocidad angular del polvo a ese radio. Los de los costados, rocosos y oscuros; el del medio, un poco más grande, con un resplandor tibio de lava (tinte naranja, como el globo de la planetaria). Sin agua. Con `embryos > 0`, el bucle actual de puntitos de `planetEmbryo` (`// planetEmbryo: protoplanetas chicos en los surcos`) se apaga en la misma proporción (`* (1.0 - embryos)`). Si el brillo del Sol los tapa, atenuar el halo solo en ese anillo.
- `aurora` (planet): óvalos de auroras verdes con un borde violeta en los dos polos del globo de lava, cortinas que ondulan con ruido y asoman por el borde del limbo.
- `tides` (earth): la Luna sobre el horizonte (mismo dibujo y tinte que la capa `moon` de la planetaria, con la luz de la escena) y el nivel del mar que respira lento (amplitud chica, período ~7 s), con el borde húmedo de la costa que brilla.

Con movimiento reducido: sin oscilación (mar quieto, cortinas quietas), como las demás capas.

- [ ] **Step 1: Tests que fallan.** Nuevo test (por ejemplo `src/visuals/era-gate-layers.test.ts`): `expect([...LAYERED_UPGRADE_IDS]).toEqual([...ERA_GATE_UPGRADES])`. En `identity.test.ts`: con `habitableZone` en las capas de la escena solar, `u[at + 4]` es el fade (1 tras `LAYER_FADE_SECONDS`) y `u[at + 0..2]` no cambian; lo mismo con `magneticField` en planet y `tides` en livingEarth; con la capa de otra era, `u[at + 4]` queda en 0.
- [ ] **Step 2:** `npx jest src/visuals` → FAIL.
- [ ] **Step 3: Implementar** los tres kinds, el `case` en `identity.ts` y el dibujo en `deep-shader.ts`.
- [ ] **Step 4:** `npx jest src/visuals` y `npm run typecheck` → PASS (incluye `deep-shader-compile.test.ts` y los golden/identity que existan).
- [ ] **Step 5: Commit** — `feat(visuals): draw embryos, auroras and tides layers`.

### Task 5: Transición `approach` (acercamiento a la futura Tierra)

**Files:**

- Create: `src/visuals/cosmos/sequences/approach.ts`, `src/visuals/cosmos/sequences/approach.test.ts`.
- Modify: `src/visuals/visual-events.ts`, `src/visuals/sequence/timeline.ts`, `src/visuals/live-effects.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/deep-shader.ts`, `src/persistence/settings.ts` (`SEEN_ANIMATIONS`), `src/visuals/dev-previews.ts`, y el texto del botón de la vista previa si Ajustes lo lista por i18n.
- Test: `src/visuals/live-effects.test.ts`, `src/visuals/sequence/timeline.test.ts`, el test de `dev-previews` si existe, y los del renderer que cubren `ocean` (`renderer-deep.test.ts`).

**Interfaces:**

- Produces: `SequenceKind` suma `'approach'`; fases en `SEQUENCES.approach`: `{ name: 'follow', ms: 1200 }`, `{ name: 'dive', ms: 2600 }`, `{ name: 'ember', ms: 1300 }` (5100 ms, como `disk`); `approachSpec(era: EraId, reduceMotion: boolean): SequenceSpec` = `cameraSpec('approach', era, 'solar', phaseStart('approach', 'ember'), reduceMotion)`; `eraTransition(era: EraId, state: GameState): SequenceKind | null`, que para `planet` devuelve `'approach'` si `state.upgrades.includes('habitableZone')` y `'disk'` si no (las demás eras, sin cambios). En `live-effects.ts` se llama con el estado `next`.

Cómo se ve (maqueta, columna derecha): `follow`, la escena solar con los tres embriones (la secuencia los fuerza a 1 aunque la capa no esté: así funciona la vista previa) y la cámara se centra en la futura Tierra mientras gira; `dive`, zoom exponencial hasta ×14 siguiéndola; `ember`, un destello fundido con el fondo cambia a la paleta de la planetaria y el embrión es el globo de lava, que se asienta a su tamaño (como `diskEntry` en `disk`). Se arma como `ocean`/`dawn`: replicar cada punto donde `renderer.ts` nombra `'ocean'` (entrada de escena, momento del cambio de escena, disolución) y la cámara la lleva el deep shader con un uniform nuevo o el que use `dawn`. Título y sonido: los de la era planetaria vía `cameraSpec`.

- [ ] **Step 1: Tests que fallan.**
  - `eraTransition('planet', conHabitableZone)` es `'approach'`; `eraTransition('planet', sinHabitableZone)` es `'disk'`; `eraTransition('livingEarth', cualquiera)` sigue `'ocean'`.
  - `totalMs('approach', false) === 5100`; `totalMs('approach', true)` es el `REDUCED_MS` de siempre; `approachSpec('planet', true)` tiene `labels: ['planet']` y un solo cue.
  - Abrir la Planetaria con `habitableZone` comprada produce un paso cuya secuencia es `approach` (test de `live-effects` análogo al de `disk`).
  - `DEV_PREVIEWS` incluye `{ kind: 'approach', era: 'planet' }`; `SEEN_ANIMATIONS` incluye `'approach'`.
  - En `approach.test.ts`: la posición de la futura Tierra que sigue la cámara es la misma función que usa el dibujo de la capa (sin saltos al empezar) y el zoom es 1 al inicio de `follow` y 14 al final de `dive`.
- [ ] **Step 2:** `npx jest src/visuals src/persistence` → FAIL.
- [ ] **Step 3: Implementar** secuencia, registro, renderer y shader.
- [ ] **Step 4:** `npx jest src/visuals src/persistence` y `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** — `feat(visuals): add the approach transition to the planetary era`.

### Task 6: El reporte muestra los tres mayores huecos

**Files:**

- Modify: `src/engine/sim/targets.ts`, `scripts/balance.ts`, `scripts/balance-report.ts`.
- Test: `src/engine/sim/targets.test.ts`, `scripts/balance-report.test.ts`.

**Interfaces:**

- Produces: `longestNoveltyGaps(report: SimReport, n: number): { from: number; seconds: number }[]` (de mayor a menor; con empates, el que empieza antes primero). `longestNoveltyGap` pasa a ser `longestNoveltyGaps(report, 1)[0]`.

- [ ] **Step 1: Test que falla** — con `noveltyAt = [100, 400, 700]` y `finalAt = 1000`, `longestNoveltyGaps(r, 3)` es `[{from:100,seconds:300},{from:400,seconds:300},{from:700,seconds:300}]`; con `[0, 50, 400]` y `finalAt 1000`, el primero es `{from:400, seconds:600}`. En `balance-report.test.ts`: el texto de novedad nombra los tres huecos.
- [ ] **Step 2:** correr → FAIL.
- [ ] **Step 3: Implementar.** Consola: columna o línea "novelty gaps (min)" con los tres (`36 @4.32h · 36 @5.58h · 24 @3.21h`). HTML: el texto de la sección de novedades y la línea de tiempo marcan los tres.
- [ ] **Step 4:** `npx jest src/engine/sim/targets scripts` → PASS.
- [ ] **Step 5: Commit** — `feat(sim): report the three longest novelty gaps`.

### Task 7: Revisión en el celular (punto de control)

- [ ] **Step 1:** `npx jest` completo y `npm run typecheck`. Todo verde salvo las guardas de rango de `balance.test.ts` (listarlas con su valor).
- [ ] **Step 2: ⚠️ Acción del autor en el celular (Expo Go):** en Ajustes > Ver animaciones, mirar el acercamiento; con una partida que haya llegado a la Tierra viva y hecho crunch, ver la Zona habitable y su transición, las auroras y las Mareas. Juntar observaciones antes de seguir.
- [ ] **Step 3:** Aplicar las correcciones visuales que pida el autor (cada una, su commit). Este es el fin del chat de implementación; las Tareas 8 y 9 pueden ir en otro chat.

### Task 8: Retomar el rebalanceo del frente 3, con todo junto

Referencias: spec del frente 3 (objetivos, secciones 5 y 7, adenda con sus decisiones y desvíos aceptados) y la sección 6 del spec de este frente.

**Files:**

- Modify: `src/engine/content/upgrades.ts`, `src/engine/content/projects.ts` (costo de `firstCell`), y los archivos de contenido que toque el afinador (`scripts/tune-knobs.ts` si hace falta una perilla nueva); `src/engine/sim/balance.test.ts`, `src/engine/sim/targets.ts`; `docs/balance/report.json`, `report.html`, `tune.json`.

- [ ] **Step 1: Medición completa.** `npm run balance` en segundo plano (~6 min). Tabla contra **todos** los objetivos del frente 3: duración de cada era (±15 %), final, Tierra, primer crunch real, crunches, los tres mayores huecos, peso del toque, autocompra < 70 %, prestige que acelera, pulsos, jugador atento, perfiles, días reales.
- [ ] **Step 2: Ubicar las mejoras nuevas a mano** (costos de `habitableZone`, `magneticField`, `tides` y el desbloqueo de `tides`) para que: en el último universo, los huecos de la repetición queden en ~15 min cada uno; el final de la Tierra viva quede partido en dos tramos parecidos; ningún hueco pase de 30. Medir con `npm run balance`.
- [ ] **Step 3: Afinar las eras que estén fuera de ±15 %** con `npm run balance:tune` (20–60 min, en segundo plano), pasando a mano los valores que imprime; para la Tierra viva, la palanca es el costo de `firstCell`. Como mucho dos corridas completas del afinador, más arreglos a mano con las palancas que el frente 3 permite (costos de mejoras de la era, precio de la autocompra, costo de un generador o umbral, `cost.base` de los generadores de nucleosíntesis). Cuidar el primer crunch real (margen fino contra 1,0 h).
- [ ] **Step 4: Si algo no cumple después de eso, parar** e informar al autor con la medición (qué objetivo, cuánto, qué se probó). No relajar objetivos.
- [ ] **Step 5: Guardas.** En `balance.test.ts`: `noveltyGapMinutes` pasa de `it.failing` a `it` (con su comentario actualizado); recalibrar las líneas base de las guardas (cada era ±20 %, primer crunch real, Tierra, final, crunches, último universo, jugador atento, peso del toque) sobre la medición final, como en el frente 3. `npx jest` completo y `npm run typecheck` → todo verde.
- [ ] **Step 6: Commit** — `balance: close the front 3 rebalance with the front 8 content` (contenido, guardas y `docs/balance/*`).

### Task 9: Cierre del frente

**Files:** `docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md` (líneas de los frentes 3 y 8), `docs/superpowers/specs/2026-12-19-frente-3-ritmo-design.md` (adenda de cierre con los valores medidos finales), `docs/superpowers/specs/2026-12-20-frente-8-tierra-viva-design.md` (desvíos, si los hubo).

- [ ] **Step 1:** Registrar en el rumbo y en el spec del frente 3 los valores finales (eras, final, Tierra, primer crunch real, crunches, tres mayores huecos, atento) y que el frente 3 queda cerrado por el frente 8.
- [ ] **Step 2:** `superpowers:requesting-code-review` de la rama completa (`fase-6b-2..fase-6b-3`) con `opus`; aplicar lo que corresponda (un commit por arreglo).
- [ ] **Step 3:** `superpowers:verification-before-completion`: `npx jest` y `npm run typecheck` verdes.
- [ ] **Step 4: Commit** de la documentación — `docs: close fronts 3 and 8`.
- [ ] **Step 5: Avisos al autor:** (a) decidir si Nucleosíntesis y Estelar suman una mecánica (pendiente del frente 5); (b) ⚠️ pendiente medir en el celular la autocompra offline de 8 h (Hermes, estimado 0,5–3 s); (c) pedir OK para fusionar `fase-6b-2` y `fase-6b-3` a `main` (sin push hasta que lo diga).
