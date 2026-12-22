# "Mi universo": Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una pantalla propia, "Mi universo", con una escena animada por era, datos reales del cosmos y el historial de universos del jugador.

**Architecture:** Dos rutas de expo-router (`/my-universe` y `/my-universe/all`) reemplazan la capa de la línea de tiempo. Un canvas propio dibuja una sola escena por cuadro con un programa SkSL por escena, ya portado y probado. El historial se graba en `prestige.history` dentro de `bigCrunch` y el guardado sube a la versión 5.

**Tech Stack:** TypeScript, React Native, expo-router, Skia SkSL, Reanimated 4 / worklets, gesture-handler 3, Zustand, i18next, Jest con CanvasKit.

**Spec:** `docs/superpowers/specs/2026-12-22-mi-universo-design.md`. Maqueta: `docs/superpowers/specs/prototipos/2026-12-22-mi-universo.html`.

## Global Constraints

- `src/engine` es TypeScript puro, con TDD. Números del juego en `Decimal`, guardados como texto.
- Ningún texto fijo en el código: todo en `es.json` y `en.json`. `{{count}}` está reservado por i18next: usar otro nombre.
- Una partida guardada nunca se pierde ni se rechaza por culpa del historial.
- De una era no descubierta solo se muestra la fecha.
- Toques de 48 dp como mínimo. Nada se corta ni se superpone en 360 × 640 dp.
- Datos reales en `colors.number` (amarillo); datos del jugador en `colors.amount` (turquesa).
- Toda función que corre en el hilo de UI empieza con `'worklet'`. Los módulos puros no importan archivos que traen Skia.
- En SkSL: sin `sin()` para el ruido, sin `smoothstep` con bordes invertidos, sin `pow` con base que pueda ser negativa.
- `npx jest` y `npx tsc --noEmit` completos antes de cada commit; un commit por tarea; `git add` con rutas explícitas. `.claude/settings.json` no se commitea. Prettier solo sobre los archivos tocados, nunca sobre los JSON de i18n. Hay archivos con CRLF: usar Edit.
- RNTL es asíncrono (`await render(...)`). Los tests toman los valores de `@/engine`, no números copiados.

## Review Focus

- Partida vieja con crunches y sin historial: carga completa, dice "De los primeros {{n}} no quedó registro." y deja abrir la lista (Tasks 1, 5 y 6).
- Doble toque en el título de la era: se abre una sola pantalla y un solo Atrás vuelve al juego (Task 8).
- Deslizar rápido, soltar a mitad de camino o tirar más allá de los extremos: siempre termina en una página entera, y texto y escena coinciden (Tasks 4 y 6).
- La app va a segundo plano y vuelve, o queda abierta mucho rato: el reloj de la escena no salta y el dibujo se detiene y sigue (Task 4).
- El programa de una escena no compila en ese teléfono: fondo liso con todo el contenido, un solo reporte, y las otras escenas siguen (Task 4).

## Orden y paralelismo

Tasks 3 → 4 (`src/visuals/universe`) no comparten archivos con 1 → 2 → 5: pueden ir en paralelo, cada grupo en su worktree. Las Tasks 6 a 9 van después, en orden y con todo junto en `fase-6b-7`.

## Archivos

| Archivo                                                                | Qué hace                                     |
| ---------------------------------------------------------------------- | -------------------------------------------- |
| `src/engine/content/history.ts`                                        | tope del historial                           |
| `src/visuals/universe/scenes.ts`                                       | los nueve programas SkSL                     |
| `src/visuals/universe/travel.ts`                                       | cuentas del viaje (puro, sin Skia)           |
| `src/visuals/universe/scene-renderer.ts`, `universe-canvas.tsx`        | dibujo y ciclo de vida                       |
| `src/screens/my-universe/model.ts`                                     | datos de "Tu historia"                       |
| `src/screens/my-universe/source.tsx`                                   | de qué partida se lee (la real o la muestra) |
| `src/screens/my-universe/{index,switch,facts-panel,history-panel}.tsx` | la pantalla y sus partes                     |
| `src/screens/my-universe/all-universes.tsx`, `universe-row.tsx`        | la lista completa y su renglón               |
| `src/screens/my-universe/sample-game.ts`                               | partida de muestra                           |
| `src/app/my-universe/{index,all}.tsx`                                  | rutas                                        |

---

### Task 1: Historial en el engine y en el guardado (implementador `sonnet`, revisión `sonnet`, calidad `opus`)

Van juntos porque `decodePrestige` no compila sin el campo nuevo.

**Files:** Create `src/engine/content/history.ts`, `src/persistence/history-field.test.ts`, `src/persistence/__fixtures__/save-v5.json`. Modify `src/engine/{state,prestige,validate,index}.ts`, `src/engine/content/index.ts`, `src/persistence/{migrations,serialize}.ts`. Test: `src/engine/{prestige,validate}.test.ts`, `src/persistence/migrations.test.ts`.

**Produces** (exportado desde `@/engine`):

```ts
export const UNIVERSE_HISTORY_LIMIT = 200;
export interface UniverseRecord {
  number: number; // 1 para el primero
  archetype: ArchetypeId | null;
  era: EraId; // la más lejana abierta en ese universo
  seconds: number;
  singularities: Decimal;
}
// PrestigeState: history: readonly UniverseRecord[]  (del más viejo al más nuevo; inicial [])
```

- [ ] **Step 1: Tests del engine que fallan.**
  - Tras `bigCrunch(s)` con `crunches: 2`, `activeArchetype: X`, constantes `pending` que forman otro arquetipo y `playTimeSeconds: 1234`: la última entrada es `{ number: 3, archetype: X, era, seconds: 1234, singularities: singularityGain(s) }`.
  - `era` sale de `unlocked.eras`: con `prestige.furthestEra` en la última era y solo hasta la estelar abierta, queda `'stellar'`.
  - Dos crunches seguidos dejan dos entradas en orden; sin arquetipo guarda `null`.
  - Con 200 entradas previas quedan 200, y se va la más vieja.
  - Un crunch que no se puede hacer devuelve el mismo estado.
  - `isStateValid` acepta el resultado y rechaza: más de 200, `number` menor que 1, no entero, repetido, desordenado o mayor que `crunches`, era o arquetipo desconocidos, `seconds` negativo o no finito, `singularities` negativas.
- [ ] **Step 2: Tests del guardado que fallan.**
  - `CURRENT_SAVE_VERSION` es 5. Los fixtures v1 a v4 cargan con `history: []` y todo lo demás igual (sacar el campo después de comprobarlo, como `stripIdentityFields`; no tocar los fixtures viejos).
  - `save-v5.json` (copia del v4 con versión 5 y dos entradas, una con arquetipo `null`) vuelve a codificarse igual.
  - `history` ausente, `null`, número o texto: carga con `[]`, y `decodeSave` no devuelve `null`.
  - De una lista con entradas buenas y dañadas (no objeto, era desconocida, arquetipo desconocido, `singularities: "abc"`, `seconds: -1`, número repetido o mayor que `crunches`) quedan solo las buenas; el resto de la partida no cambia.
  - Con 250 entradas válidas quedan las últimas 200.
- [ ] **Step 3:** `npx jest src/engine src/persistence` → FAIL.
- [ ] **Step 4: Implementar.** Se arma con el estado **de antes** de reiniciar. La migración 4 → 5 agrega `history: []`. `decodeHistory(raw: unknown, crunches: number): UniverseRecord[]` nunca lanza: `decimalOr` tira `Corrupt`, así que por entrada hay que atajarlo y descartarla.
- [ ] **Step 5:** `npx jest`, `npx tsc --noEmit`, `npm run balance` (mismos números que antes; si cambia algún archivo de `docs/balance`, no commitearlo y avisar).
- [ ] **Step 6: Commit.** `feat(engine): keep a history of closed universes`.

### Task 2: Textos (implementador `sonnet`, revisión `haiku`)

**Files:** Modify `src/i18n/{es,en}.json`, `src/i18n/i18n.test.ts`.

**Produces** (bloque `myUniverse`; los textos en español son los exactos):

| Clave                                      | Español                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`, `didYouKnow`                      | Mi universo · ¿Sabías que…?                                                                                                                      |
| `tab.facts`, `tab.history`                 | Cómo era · Tu historia                                                                                                                           |
| `facts.<página>.{a,b,c}.{value,label}`     | la tabla de la sección 5 del spec; `bigBang` no tiene `c`                                                                                        |
| `facts.<página>.trivia`                    | ídem, última columna                                                                                                                             |
| `thisUniverse`, `allUniverses`             | En este universo · En todos tus universos                                                                                                        |
| `notReached`                               | Todavía no llegaste.                                                                                                                             |
| `generators`, `upgrades`, `journal`        | Generadores · Mejoras · Entradas del diario                                                                                                      |
| `ofTotal`                                  | {{got}} de {{total}}                                                                                                                             |
| `caught.<era>`                             | Burbujas atrapadas · Destellos atrapados · Nubes atrapadas · Cuásares atrapados · Cometas atrapados · Meteoritos atrapados · Tormentas atrapadas |
| `finalGoal`                                | Para la primera célula: {{target}} de {{resource}} ({{current}}/{{target}})                                                                      |
| `yourUniverses`, `firstUniverse`           | Tus universos · Este es tu primer universo.                                                                                                      |
| `universeNumber`, `noArchetype`, `ongoing` | Universo {{number}} · Sin arquetipo · En curso                                                                                                   |
| `reached`, `seeAll`                        | Llegó a: {{era}} · Ver todos ▸                                                                                                                   |
| `unrecorded`                               | De los primeros {{n}} no quedó registro.                                                                                                         |
| `singularitiesA11y`                        | {{amount}} Singularidades                                                                                                                        |
| `devOpen`                                  | Mi universo (partida de muestra)                                                                                                                 |

- [ ] **Step 1: Test que falla.** Sumar a `contentKeys` las claves por página y por era. `es` y `en` siguen con las mismas claves.
- [ ] **Step 2:** `npx jest src/i18n` → FAIL. Cargar los textos; en inglés, traducción natural con los mismos números (13.8 billion, 380,000, 4.57 billion; "trillions of °C" por "billones de °C"; "1 billion °C" por "1.000 millones de °C"). No borrar nada de `timeline.*` todavía (Task 8).
- [ ] **Step 3:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(i18n): texts for Mi universo`.

### Task 3: Escenas (implementador `sonnet`, revisión `haiku`)

**Files:** Create `src/visuals/universe/scenes.ts` (copiar **tal cual** `docs/superpowers/specs/prototipos/2026-12-22-mi-universo-scenes.ts.txt`), `src/visuals/universe/scenes.test.ts`.

**Produces:** `type UniverseSceneId = 'bigBang' | EraId | 'unknown'`; `UNIVERSE_UNIFORM_COUNT = 6`; `universeSksl(id: UniverseSceneId): string`. Uniformes, en orden: `center.x, center.y, unit, t, fade, par` (qué es cada uno está documentado en el archivo).

- [ ] **Step 1: Tests**, con el patrón CanvasKit de `finale-shader.test.ts` (`@jest-environment node`, superficie 120 × 160, `center` 60,75 y `unit` 1). Para las nueve escenas:
  - compila sin errores y `getUniformFloatCount()` es `UNIVERSE_UNIFORM_COUNT`;
  - con `fade` 1 cambia más del 3 % de los píxeles respecto de `fade` 0;
  - con `fade` 0 la imagen es idéntica en las nueve (`t` 20, `par` 3.5): por eso el cambio a mitad de viaje no se nota;
  - entre `t` 20 y 21 cambian píxeles, y a `t` 14400 (cuatro horas) sigue difiriendo del cielo solo en más del 3 %;
  - el programa no contiene `smoothstep` ni `fract(sin`.
- [ ] **Step 2:** `npx jest src/visuals/universe` → PASS. Si una no compila, parar y avisar: ya se probó en CanvasKit.
- [ ] **Step 3: Commit.** `feat(visuals): scenes for Mi universo`.

### Task 4: Canvas y viaje (implementador `sonnet`, revisión `sonnet`, calidad `opus`)

**Files:** Create `src/visuals/universe/{travel,scene-renderer}.ts`, `src/visuals/universe/universe-canvas.tsx` y sus `.test`.

**Produces:**

```ts
// travel.ts (puro, worklets). pos = página con decimales, 0 = Big Bang
travelFrame(pos: number): { index: number; offset: number; fade: number };
settlePage(start: number, pos: number, velocity: number, count: number): number;
dragTo(start: number, dx: number, width: number, count: number): number;
// scene-renderer.ts
createSceneRenderer(): SceneRenderer;
renderScene(r: SceneRenderer, now: number, view: SceneView): SkPicture | null; // null: no toca dibujar
takeSceneFailure(r: SceneRenderer): UniverseSceneId | null; // una vez por escena
disposeSceneRenderer(r: SceneRenderer): void;
// universe-canvas.tsx
UniverseCanvas(props: {
  scenes: readonly UniverseSceneId[]; // una por página
  pos: SharedValue<number>;
  area: SharedValue<{ x: number; y: number; width: number; height: number }>; // dónde va la escena, en dp
  still: boolean; // movimiento reducido
}): JSX.Element;
```

- [ ] **Step 1: Tests de `travel.ts` que fallan.**
  - `travelFrame(3)` da `{ index: 3, offset: 0, fade: 1 }`. En 3.5 el `fade` es 0 (cambio de escena); 3.49 da índice 3 y 3.51 da 4. `offset` es `index - pos`. `fade` baja de forma continua.
  - `settlePage` (velocidad en páginas por segundo, positiva hacia adelante): sin velocidad va a la más cercana; con 1 o más, a la siguiente en ese sentido; nunca se aleja más de una página de `start`; siempre entero entre 0 y `count - 1`.
  - `dragTo`: arrastrar a la izquierda avanza; pasado un extremo se mueve un tercio y nunca más de 0,3 páginas.
- [ ] **Step 2: Tests de `scene-renderer.ts` que fallan** (doble de Skia como en `renderer-finale.test.ts`).
  - Abrir compila una sola escena. Con el viaje quieto 300 ms prepara las vecinas, una por cuadro. No recompila las ya hechas.
  - Un cuadro dibuja una sola escena, con los seis uniformes en orden; `unit` es `deepPixelDp / (3 * escala)`.
  - `escala` es `min(1, width / 342, height / 348)`, con mínimo 0,5: la escena más grande mide 116 unidades de 3 dp.
  - Quieta respeta `bgFps` (con `isDue`); con `pos` cambiando dibuja en todos los cuadros, como las transiciones del juego.
  - El reloj suma como mucho 100 ms por cuadro: tras un hueco de 10 minutos, `t` avanza 0,1 s.
  - Con `still`: `t` fijo en 20, y solo redibuja si cambian `pos`, el área, el nivel de calidad o la escena.
  - Si `Make` devuelve `null` para una escena: dibuja el color de fondo, `takeSceneFailure` la da una vez, no reintenta, y las demás se dibujan.
  - Al cambiar el nivel de calidad o el tamaño se rehace la superficie y se libera la anterior; `disposeSceneRenderer` libera programas, imágenes y superficie, y se puede llamar dos veces.
- [ ] **Step 3:** `npx jest src/visuals/universe` → FAIL.
- [ ] **Step 4: Implementar.** Mismo camino que la capa profunda de `renderer.ts` (`paintDeep`, `drawBackdrop`, `commitPicture`): superficie chica fuera de pantalla, ampliada sin suavizar, y se libera el cuadro anterior recién después de mostrar el nuevo. El componente sigue a `cosmos-canvas.tsx`: `useFrameCallback`, pausa con `AppState`, captura y `reportError` una vez, liberación en el hilo de UI al desmontar. Lee `renderConfig` del `visual-bus` (lo mantiene el canvas principal, que sigue montado) y **no** toca la medición automática, `sceneInput` ni la cola visual.
- [ ] **Step 5:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(visuals): canvas and travel for Mi universo`.

### Task 5: Modelo de "Tu historia" (implementador `sonnet`, revisión `haiku`)

**Files:** Create `src/screens/my-universe/model.ts`, `model.test.ts`, `source.tsx`. `src/screens/timeline/timeline-model.ts` no cambia.

**Produces:**

```ts
export type UniverseGoal =
  | { kind: 'cost'; to: 'era' | 'final'; resource: ResourceId; current: Decimal; target: Decimal }
  | { kind: 'locked'; upgrade: PermanentUpgradeId }
  | { kind: 'missing'; upgrades: UpgradeId[] };
export interface EraHistory {
  opened: boolean; // en este universo
  generators: Decimal;
  upgrades: { got: number; total: number };
  goal: UniverseGoal | null; // solo en la era actual
  caught: number;
  journal: { got: number; total: number };
}
export function eraHistory(game: GameState, era: EraId): EraHistory;
export interface UniverseList {
  current: { number: number; archetype: ArchetypeId | null; era: EraId; seconds: number };
  closed: UniverseRecord[]; // del más nuevo al más viejo
  unrecorded: number;
}
export function universeList(game: GameState): UniverseList;
// source.tsx
export const UniverseSource: React.Context<GameState | null>; // null = la partida real
export function useUniverse<T>(select: (game: GameState) => T): T;
```

- [ ] **Step 1: Tests que fallan.**
  - `generators` suma solo los de esa era; mejoras y diario cuentan solo los suyos (totales desde `UPGRADES_BY_ERA` y `MILESTONES`).
  - Meta: `locked` gana a `missing`, y `missing` a `cost`, como hoy en `NextGoal`. En una era que no es la actual, `null`.
  - En la última era: `cost` con `to: 'final'` y el costo de `PROJECTS[FINAL_PROJECT]`; comprada, `null`.
  - Recién después de `bigCrunch`: la era estelar tiene `opened: false`, y conserva `caught` y `journal`.
  - `universeList`: `current.number` es `crunches + 1`; con `crunches: 8` y dos registros, `unrecorded` es 6 y nunca es negativo.
- [ ] **Step 2:** FAIL → implementar (`useUniverse` es `useGameStore((s) => select(sample ?? s.game))`) → PASS.
- [ ] **Step 3:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(ui): history model for Mi universo`.

### Task 6: La pantalla (implementador `sonnet`, revisión `sonnet`, calidad `opus`)

**Files:** Create `src/screens/my-universe/{index,switch,facts-panel,history-panel,universe-row}.tsx` y sus `.test`, `src/app/my-universe/index.tsx`. Modify `src/components/notice-host.tsx` y su test.

**Produces:** `MyUniverseScreen()`; `UniverseSwitch(props: { value: 'facts' | 'history'; onChange(v): void })`; `UniverseRow(props: { item: UniverseRecord } | { current: UniverseList['current'] })`.

- [ ] **Step 1: Tests que fallan** (doble de `UniverseCanvas` que guarda sus props).
  - Abre en la era actual y en "Cómo era", con sus tres datos (dos en el Big Bang) y "¿Sabías que…?".
  - Tocar un puntito cambia fecha, nombre y contenido. "Tu historia" se mantiene al cambiar de era; al desmontar y volver a montar abre en "Cómo era".
  - Era no descubierta: fecha, "? ? ?" y "Todavía no llegaste acá."; no hay interruptor ni tarjetas, **no aparece su nombre en ningún texto ni etiqueta**, y a esa página le llega la escena `unknown`.
  - Interruptor: dos `tab` con `accessibilityState.selected`, de 48 dp de alto o más.
  - "Tu historia" de una era: los valores de `eraHistory`, la meta con `testID="my-universe-progress"` solo si es `cost`, y "Todavía no llegaste." si no está abierta (con "En todos tus universos" igual a la vista).
  - Big Bang, tres casos: `crunches` 0 → "Este es tu primer universo." sin "Ver todos"; con cuatro registros → los tres últimos, del más nuevo al más viejo, y "Ver todos ▸"; `crunches` 5 sin registros → "De los primeros 5 no quedó registro." y "Ver todos ▸".
  - "Ver todos ▸" llama a `router.push('/my-universe/all')` una vez aunque se toque dos veces seguidas; "◂ Atrás" llama a `router.back()`.
  - Movimiento reducido: `still` en `true` y cambio de página sin animación.
  - Un tick del juego que no cambia lo que se muestra no vuelve a renderizar la pantalla ni las tarjetas de "Cómo era".
  - `NoticeHost` retiene la cola en `/my-universe` y en `/my-universe/all`.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.** De arriba hacia abajo, y centrado: Atrás y título; zona de la escena (`flex`, mide su área con `onLayout`); fecha y nombre; interruptor; tarjetas en un `ScrollView` vertical; `EraDots` `large`. El canvas va detrás de todo, a pantalla completa.
  - Alto de la zona de la escena: lo que sobra, entre 150 y 348 dp; por debajo de 700 dp de alto útil se achica ella antes que las tarjetas.
  - Gesto: `usePanGesture` sobre toda la pantalla, horizontal (`activeOffsetX` ±12, `failOffsetY` ±12, así las tarjetas se desplazan). Al soltar, `settlePage` y `withTiming` de 320 ms. Un arrastre nuevo a mitad de la animación sigue desde donde está.
  - La página del texto sale de `travelFrame(pos).index` con `useAnimatedReaction` y `scheduleOnRN`: cambia al mismo tiempo que la escena. El bloque de texto usa `fade` como opacidad.
  - Puntito lejano: ir directo a la página, sin recorrer las del medio (`pos` salta a una página de distancia del destino y anima esa).
  - Interruptor, variante A de la maqueta: cápsula oscura con borde, pieza `accent` con sombra `accentShadow` que se desliza en 220 ms, iconos de planeta y reloj de arena 11 × 11 (están en la maqueta) con `PixelIcon`. El contenido entra 24 dp desde el lado elegido, también en 220 ms.
  - Suscripciones finas: `useUniverse` con claves que cambian poco, como `usePages` de `timeline-overlay.tsx`. Copiar de ahí `usePages`, `pageTexts` y el texto de la meta.
  - Ruta: `<Stack.Screen options={{ headerShown: false, animation: 'fade' }} />`. `NoticeHost`: `pathname.startsWith('/my-universe')`.
- [ ] **Step 4:** `npx jest`, `npx tsc --noEmit`. Las rutas son tipadas: si `tsc` no conoce `/my-universe`, regenerar los tipos con `npx expo customize tsconfig.json` y no commitear cambios en `tsconfig.json`.
- [ ] **Step 5: Commit.** `feat(ui): Mi universo screen`.

### Task 7: Lista completa (implementador `sonnet`, revisión `haiku`)

**Files:** Create `src/screens/my-universe/all-universes.tsx`, su `.test`, `src/app/my-universe/all.tsx`.

**Produces:** `AllUniversesScreen()`.

- [ ] **Step 1: Tests que fallan.** Primero el universo en curso ("En curso", arquetipo o "Sin arquetipo", era y duración, sin Singularidades); después los cerrados, del más nuevo al más viejo, con Singularidades. Con faltantes termina en "De los primeros {{n}} no quedó registro."; sin faltantes, no. Atrás llama a `router.back()`. Cada renglón es un solo elemento accesible que dice todo, con `singularitiesA11y` en vez del símbolo ✦.
- [ ] **Step 2:** FAIL → implementar con `FlatList` y `UniverseRow`, fondo `colors.background` liso, sin canvas → PASS.
- [ ] **Step 3:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(ui): full list of universes`.

### Task 8: Conectar y borrar la capa vieja (implementador `sonnet`, revisión `sonnet`)

**Files:** Delete `src/screens/timeline/timeline-overlay.tsx` y su test. Modify `src/components/era-title.tsx`, `src/screens/main/index.tsx`, `src/store/ui-store.ts`, `src/i18n/{es,en}.json`, `src/i18n/i18n.test.ts` y los tests de cada uno.

- [ ] **Step 1: Tests que fallan.**
  - Tocar el título llama a `router.push('/my-universe')`. Dos toques seguidos, una sola vez. Con `pathname` distinto de `/` o una secuencia en curso, ninguna. Después de volver se puede abrir otra vez.
  - Pantalla principal: con `pathname` `/my-universe`, `useCosmosHost` recibe `false` (como hoy con Ajustes).
- [ ] **Step 2:** FAIL → implementar. Bloqueo del doble toque: ignorar los toques durante 800 ms desde el último aceptado. Quitar `timelineOpen`, `setTimelineOpen` y sus usos (también de `contemplationBlocked`, el tutorial y los comentarios).
- [ ] **Step 3:** Borrar de i18n lo que quedó sin uso: `timeline.pageA11y`, `timeline.bigBang.summary` y los `timeline.<era>.summary`. `grep -rn "timelineOpen\|TimelineOverlay\|timeline-overlay" src` no da nada.
- [ ] **Step 4:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(ui): open Mi universo from the era title and drop the old layer`.

### Task 9: Partida de muestra (implementador `sonnet`, revisión `haiku`)

**Files:** Create `src/screens/my-universe/sample-game.ts` y su `.test`. Modify `src/screens/my-universe/{index,all-universes}.tsx`, `src/screens/settings/index.tsx` y sus tests.

**Produces:** `sampleGame(): GameState`.

- [ ] **Step 1: Tests que fallan.**
  - `isStateValid(sampleGame())`; todas las eras abiertas, ocho registros (con y sin arquetipo, de eras distintas), y generadores, mejoras, fenómenos y diario distintos de cero en cada era. La Primera célula, sin comprar.
  - El botón `myUniverse.devOpen` está en Ajustes > Herramientas y abre `/my-universe?sample=1`. "Ver todos ▸" conserva `sample=1`.
  - Con la muestra abierta, `useGameStore.getState().game` es el mismo objeto antes y después.
  - Sin `__DEV__` ni `PERF_ENABLED`, el parámetro se ignora y el botón no está.
- [ ] **Step 2:** FAIL → implementar con `UniverseSource`. Se habilita con `__DEV__ || PERF_ENABLED`: el rendimiento se mide en el APK `perf`, que no es `__DEV__`. En ese APK el botón va en la sección de medición (`MeasureFold`). `sample-game.ts` no importa de `@/engine/testing`.
- [ ] **Step 3:** `npx jest`, `npx tsc --noEmit`. **Commit.** `feat(settings): open Mi universo with a sample game`.

### Cierre

- [ ] `npx jest --no-cache`, `npx tsc --noEmit`, `npm run balance` (mismos números) y `superpowers:requesting-code-review` con `opus` sobre toda la rama.

### Prueba en el celular (autor)

- [ ] Ajustes > Herramientas > "Mi universo (partida de muestra)": las ocho escenas se ven como la maqueta.
- [ ] Deslizar lento, rápido y soltar a mitad; tocar un puntito lejano. No se ve corte al cambiar de escena.
- [ ] El interruptor, y desplazar las tarjetas sin cambiar de era sin querer.
- [ ] Tocar el título de la era con la partida real: las eras no descubiertas salen con niebla. Atrás de Android vuelve al juego, y el cosmos sigue normal.
- [ ] "Ver todos ▸" y volver. Con la partida real, hacer un Big Crunch y ver el universo nuevo en la lista.
- [ ] Mandar la app a segundo plano un minuto y volver.
- [ ] Letra del sistema grande: nada cortado.
- [ ] Fluidez en el APK `perf`, no en Expo Go.
- [ ] Si una escena queda en fondo liso, avisar cuál: es el shader en esa GPU.
