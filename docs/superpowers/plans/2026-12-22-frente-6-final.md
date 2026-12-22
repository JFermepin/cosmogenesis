# Frente 6, final animado: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Comprar la primera célula reproduce, una sola vez, un final de 32 s y termina en una pantalla de cierre.

**Architecture:** Una secuencia más del director (`finale`), dibujada por un programa SkSL propio (`FINALE_SKSL`) encima de la escena real, con disoluciones de entrada y salida. El shader ya está portado y probado en CanvasKit: se copia. La pantalla de cierre reemplaza el contenido del aviso `gameComplete`.

**Tech Stack:** React Native, Skia SkSL, Reanimated 4 / worklets, Zustand, Jest con CanvasKit.

**Spec:** `docs/superpowers/specs/2026-12-22-frente-6-final-design.md`

## Global Constraints

- Requiere `2026-12-22-frentes-4-y-6-textos-comunes.md` ya commiteado. **No tocar** `es.json`, `en.json`, `src/engine/content/milestones.ts`, `src/engine/index.ts` ni `src/screens/journal`: son del frente 4 o comunes.
- Duración total: 32200 ms. Fases: `dive` 2600, `cells` 7200, `shore` 7600, `away` 11800, `home` 3000.
- La Luna no aparece en el sistema solar ni en la galaxia.
- Toda función exportada de `sequences/` empieza con `'worklet'` (lo verifica `worklet-directives.test.ts`).
- Los módulos puros (`timeline.ts`, `live-effects.ts`, `sequences/*`) no importan de archivos que traen Skia.
- En SkSL: nada de `pow` con base que pueda ser negativa, ni `smoothstep` con los bordes invertidos; interpolaciones entre paréntesis.
- `npx jest` completo antes de cada commit; `git add` con rutas explícitas; prettier solo sobre los archivos tocados. Hay archivos con CRLF: usar Edit.

## Review Focus

- La app pasa a segundo plano o se cierra a mitad del final: al volver no queda trabada y sale la pantalla de cierre (Tasks 6 y 7).
- Toque doble en "Empezar un universo nuevo": un solo Big Crunch (Task 7).
- "Ver el final" con la partida en otra era: vuelve a la era del jugador sin tocar nada, y no sale la pantalla de cierre (Task 8).
- Saltear la repetición: no aparecen "Hoy" ni "Estás acá" encima del universo (Task 3).
- Movimiento reducido: sin viaje de cámara, y la pantalla de cierre sale igual (Tasks 3 y 6).

---

### Task 1: Reloj cósmico (implementador `sonnet`, revisión `haiku`)

**Files:** Modify `src/engine/content/cosmic-time.ts`, `src/engine/cosmic-time.ts`. Test `src/engine/cosmic-time.test.ts`.

**Produces:** `export const FIRST_LIFE_SECONDS = 9.8e9 * YEAR;` (desde `content/cosmic-time.ts`; exportarla en `content/index.ts` junto a `COSMIC_NOW_SECONDS`).

- [ ] **Step 1: Tests que fallan**

```ts
it('waits for the first life in the living Earth, whatever is bought', () => {
  const t = cosmicTimeSeconds(makeState({ era: 'livingEarth', generators: { rainfall: 1e9, hydrothermalVent: 1e9 } }));
  expect(t).toBeGreaterThan(ERA_COSMIC_START_SECONDS.livingEarth);
  expect(t).toBeLessThan(FIRST_LIFE_SECONDS);
});
it('is exactly today once the first cell is bought', () => {
  expect(cosmicTimeSeconds(makeState({ era: 'livingEarth', projects: ['firstCell'] }))).toBe(COSMIC_NOW_SECONDS);
});
```

- [ ] **Step 2:** `npx jest src/engine/cosmic-time.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Con `FINAL_PROJECT` en `state.projects` devuelve `COSMIC_NOW_SECONDS`; sin él, el fin del último tramo es `FIRST_LIFE_SECONDS`.
- [ ] **Step 4:** test en verde, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(engine): hold the cosmic clock at the first life until the ending`.

### Task 2: La secuencia y sus funciones puras (implementador `sonnet`, revisión `sonnet`)

**Files:**
- Create: `src/visuals/cosmos/sequences/finale.ts`, `src/visuals/cosmos/sequences/finale.test.ts`
- Modify: `src/visuals/visual-events.ts` (`SequenceKind`), `src/visuals/sequence/timeline.ts` (`SEQUENCES`), `src/persistence/settings.ts` (`SEEN_ANIMATIONS`), `src/visuals/sequence/timeline.test.ts` (lista de secuencias y `['finale', 32200]`)

**Produces** (todas worklets):

```ts
export const FINALE_EDGE_MS = 500;
/** El reloj del final corre entre estos ms. */
export const FINALE_CLOCK_FROM_MS = 9900;
export const FINALE_CLOCK_TO_MS = 15400;
/** Cuánto tapa el final a la escena, 0..1. `cutMs`: ms desde que se cortó, o -1. */
export function finaleCover(ms: number, cutMs: number): number;
/** Años del reloj: 9,8e9 hasta FROM, 13,8e9 desde TO, suavizado (`ease.inOut`) en el medio. */
export function finaleYears(ms: number): number;
/** Cuánto verde muestra la Tierra: ver Step 1. */
export function lifeShown(shown: number, target: number, dtSeconds: number, finaleMs: number): number;
```

- [ ] **Step 1: Tests que fallan**

```ts
const TOTAL = totalMs('finale', false);
it('fades in and out in half a second and covers everything in between', () => {
  expect(finaleCover(0, -1)).toBe(0);
  expect(finaleCover(250, -1)).toBeCloseTo(0.5);
  expect(finaleCover(500, -1)).toBe(1);
  expect(finaleCover(TOTAL - 500, -1)).toBe(1);
  expect(finaleCover(TOTAL - 250, -1)).toBeCloseTo(0.5);
  expect(finaleCover(TOTAL, -1)).toBe(0);
});
it('a cut fades from whatever was covered', () => {
  expect(finaleCover(12000, 0)).toBe(1);
  expect(finaleCover(12000, 250)).toBeCloseTo(0.5);
  expect(finaleCover(12000, 500)).toBe(0);
  expect(finaleCover(250, 250)).toBeCloseTo(0.25);
});
it('runs the clock from the first life to today without going back', () => {
  expect(finaleYears(0)).toBe(9.8e9);
  expect(finaleYears(FINALE_CLOCK_FROM_MS)).toBe(9.8e9);
  expect(finaleYears(FINALE_CLOCK_TO_MS)).toBe(13.8e9);
  expect(finaleYears(TOTAL)).toBe(13.8e9);
  let last = 0;
  for (let ms = 0; ms <= TOTAL; ms += 50) { const y = finaleYears(ms); expect(y).toBeGreaterThanOrEqual(last); last = y; }
});
it('the green Earth waits under the ending, appears while it is covered and leaves at once', () => {
  expect(lifeShown(0, 1, 0.1, 300)).toBe(0);      // todavía se ve la Tierra de antes
  expect(lifeShown(0, 1, 0.1, 1000)).toBe(1);     // tapada: ya puede cambiar
  expect(lifeShown(0, 1, 0.1, -1)).toBeCloseTo(0.2); // sin final (movimiento reducido): medio segundo
  expect(lifeShown(0.95, 1, 0.1, -1)).toBe(1);
  expect(lifeShown(1, 0, 0.016, -1)).toBe(0);     // universo nuevo
});
```

- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.** `lifeShown` usa 1000 ms como límite de espera. Agregar `'finale'` a los tres lugares, con un comentario de una línea como las demás.
- [ ] **Step 4:** `npx jest src/visuals src/persistence`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(visuals): add the finale sequence and its timing`.

### Task 3: Disparo, títulos, sonidos y reloj en pantalla (implementador `sonnet`, calidad `opus`)

**Files:**
- Create: `src/utils/cosmic-time-text.ts` (+ test), `src/visuals/fx/cosmic-clock.tsx` (+ test)
- Modify: `src/visuals/live-effects.ts`, `src/visuals/live-dispatch.ts`, `src/visuals/app-live-deps.ts`, `src/visuals/fx/fx-store.ts`, `src/visuals/fx/fx-layer.tsx`, `src/components/era-title.tsx`
- Test: `live-effects.test.ts`, `live-dispatch.test.ts`, `app-live-deps.test.ts`, `fx-store.test.ts`

**Consumes:** `finaleYears`, `FINALE_CLOCK_FROM_MS` (Task 2); textos `fx.today`, `fx.youAreHere`.

**Produces:**

```ts
// live-effects.ts
export type TitleCue = { subtitleEra?: EraId } & ( /* los de hoy */ | { key: 'fx.today' } | { key: 'fx.youAreHere' });
export interface SequenceCue { /* lo de hoy */ clock?: 'start' | 'stop' }
export function finaleSpec(reduceMotion: boolean): SequenceSpec; // kind 'finale', sin `era`, labels []
// live-dispatch.ts: LiveDeps.timeLabels suma  clock?: (on: boolean) => void
// fx-store.ts:  cosmicClock: boolean;  setCosmicClock: (on: boolean) => void;
//               hideTimeLabels() también apaga cosmicClock (lo llama onFinish del director)
// utils/cosmic-time-text.ts
export function cosmicTimeText(t: TFunction, language: string, seconds: number): string;
```

**Cues de `finaleSpec(false)`, todos `skippable: true`** (en la repetición, al saltear, un título sobre el universo real no tiene sentido):

| ms | cue |
| --- | --- |
| 5750 | sonido `ignite` (primera división) |
| 7500 | sonido `ignite` (segunda división) |
| 9900 | `clock: 'start'` |
| 15400 | título `fx.today` + sonido `{ kind: 'newEra', era: 'livingEarth' }` |
| 26000 | título `fx.youAreHere` + sonido `{ kind: 'milestone', id: 'firstLife' }` |
| 29200 | `clock: 'stop'` |

Con movimiento reducido: un solo cue en 0 ms, título `fx.today` con el sonido de la era, sin reloj.

- [ ] **Step 1: Tests que fallan.** En `live-effects.test.ts`:
  - Hito `firstLife` en `events.milestones`: un solo paso, con `sequence.kind === 'finale'`, sin `bursts` ni título propio; `handled.milestones` no contiene `firstLife` (la pantalla de cierre se encola).
  - `prev.projects` sin `firstCell` y `next.projects` con ella, **sin** el hito en `events`: un paso con `bursts`, título `{ key: 'fx.milestone', id: 'firstLife' }` y su sonido, sin `sequence`.
  - Cargar o seguir con `firstCell` ya comprada en los dos estados: ningún paso.
  - `finaleSpec(false).cues` coincide con la tabla; `finaleSpec(true).cues` tiene un cue en 0.
  - Hito `firstLife` junto con otro hito: el título del otro no cae sobre "Hoy" ni "Estás acá" (lo resuelve `staggerTitles`).

  En `live-dispatch.test.ts`: los cues `clock` llaman a `timeLabels.clock(true)` y `(false)`; al saltear a los 3000 ms no se llama a `title`. En `fx-store.test.ts`: `hideTimeLabels` apaga `cosmicClock`. En `cosmic-clock.test.tsx` (timers falsos): al montar muestra 9,8; a los 5500 ms muestra 13,8 y no cambia más; en inglés usa punto. En `cosmic-time-text.test.ts`: `9.2e9` años da "9,2 mil millones de años" en español.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.**
  - `liveEffects`: el paso del hito `firstLife` es `step({ sequence: finaleSpec(reduceMotion) })`. El festejo corto reutiliza `milestoneStep('firstLife', 0)`; usar `FINAL_PROJECT`, no el id a mano.
  - `titleMs` y el tono de los títulos nuevos: `'era'`. Pasar los ternarios de `key` a un `switch` en los dos archivos.
  - `CosmicClock`: `setInterval` de 100 ms desde el montaje, `ms = FINALE_CLOCK_FROM_MS + transcurrido`, texto `cosmicTimeText(t, language, finaleYears(ms) * 31557600)`; se detiene al llegar al final. Mismo lugar y estilo que `TimeLabel` (`cosmosZoneTop() + 8`; exportar su estilo). Entra y sale con un fundido de 300 ms (sin movimiento reducido). Oculto para el lector de pantalla: "Hoy" ya se anuncia.
  - `era-title.tsx` usa `cosmicTimeText`.
- [ ] **Step 4:** `npx jest src/visuals src/components src/utils`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(visuals): play the ending on the first cell, with its clock and titles`.

### Task 4: El shader (implementador `sonnet`, revisión `haiku` + `opus` en la Task 6)

**Files:** Create `src/visuals/cosmos/finale-shader.ts`, `src/visuals/cosmos/finale-shader.test.ts`.

**Produces:** `FINALE_SKSL: string`, `FINALE_UNIFORM_COUNT = 7`. Uniformes en orden: `width`, `center` (2), `finA` (4) = (celdas de mundo por píxel, segundos, cuánto cubre, 0).

- [ ] **Step 1: Tests que fallan.** Mismo armado de CanvasKit que `deep-shader-compile.test.ts` (`@jest-environment node`). Dibujar 120×200 px con uniformes `[90, 45, 75, 0.75, u, cover, 0]`:
  - Compila sin errores y `getUniformFloatCount()` es 7.
  - **Luna** = píxeles a menos de 3 de (184, 189, 209). Más de 20 en `u` = 0.6, 15.5, 19.5 y 32. Cero en `u` = 23.5, 24.6, 27 y 29.2. (Medido: 39, 101, 121, 38 y 0, 0, 0, 0.)
  - Ningún cuadro plano: en `u` = 0.6, 4, 8, 11, 15.5, 19.5, 23.5, 27, 32 hay al menos 7 colores distintos y el brillo medio está entre 15 y 130. (Medido: 9 a 15 colores, 28 a 99.)
  - `cover` 0 da todo transparente; 0.5, entre 40 % y 60 % de píxeles transparentes; 1, ninguno.
  - Sin cortes por `pow` negativo: `FINALE_SKSL` no contiene `pow((`.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Copiar** `docs/superpowers/specs/prototipos/2026-12-22-frente-6-finale-shader.ts.txt` a `src/visuals/cosmos/finale-shader.ts` **sin cambios**. Si prettier cambia algo, solo puede ser fuera del texto del shader.
- [ ] **Step 4:** test en verde, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(visuals): add the shader of the ending`.

### Task 5: La Tierra verde que queda (implementador `sonnet`, revisión `sonnet`)

**Files:** Modify `src/visuals/cosmos/types.ts`, `src/visuals/scene-input.ts`, `src/visuals/identity-preview-store.ts`, `src/visuals/preview-scene.ts`, `src/visuals/cosmos/scene-uniforms.ts`, `src/visuals/cosmos/deep-shader.ts`, `src/visuals/cosmos/renderer.ts`. Test `scene-input.test.ts`, `deep-shader-compile.test.ts`, `renderer-deep.test.ts`.

**Produces:**
- `SceneInput.life: number` (0 o 1: `FINAL_PROJECT` comprado) y `SceneInput.finaleReady: boolean` (`FINAL_PROJECT` en `unlocked.projects` y `firstLife` todavía no conseguido). Iniciales 0 y `false`. Los dos entran en `sameSceneInput` y en `PreviewScene` (`previewSceneFor` los da en 0 y `false`).
- `EARTH_A_AT`: índice de `earthA`, un `float4` al final de `DEEP_UNIFORM_ORDER`; `earthA.x` = verde 0..1.
- `CosmosRenderer.life: number`, lo que se muestra.

- [ ] **Step 1: Tests que fallan.**
  - `sceneInputFrom`: `life` 1 con `firstCell`; `finaleReady` verdadero solo con el proyecto desbloqueado y sin el hito. `sameSceneInput` distingue los dos campos.
  - CanvasKit, escena `livingEarth`: con `earthA.x` = 1 hay más de 200 píxeles verdes (g mayor que r y que b en 20 o más) y menos de 20 marrones (r mayor que b en 60 o más); con 0, menos de 20 verdes.
  - Renderer: `earthA.x` llega a 1 en unos 0,5 s cuando `life` pasa a 1 sin final, y vuelve a 0 en el acto en un universo nuevo.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.** En `earth()`, reemplazar la línea `addTint(land * (0.35 + 0.65 * lit) * step(0.001, wet), float3(0.78, 0.52, 0.3));` por (probado en CanvasKit):

```glsl
    // Primera vida: los continentes reverdecen y hay luces de ciudad en el costado menos iluminado.
    float grown = step(0.001, earthA.x) * step(0.5, earthA.x * 1.25 - 0.55 * n3(P * 2.2 + 9.0));
    addTint(land * (0.35 + 0.65 * lit) * step(0.001, wet),
      mix(float3(0.78, 0.52, 0.3), float3(0.36, 0.8, 0.4), grown));
    float spark = hash21(floor(px) + 3.0);
    float city = earthA.x * step(0.5, land) * (1.0 - smoothstep(0.7, 0.95, lit))
      * smoothstep(0.54, 0.62, n3(P * 3.2 + 50.0)) * step(0.7, spark);
    if (city > 0.1) {
      v = max(v, 0.45 + 0.5 * city * spark);
      tint = 1.0;
      tcol = float3(1.0, 0.74, 0.32);
    }
```

  En el renderer, solo cuando `scene.era === 'livingEarth'`: `r.life = lifeShown(r.life, scene.life, dt, r.finaleMs)` (hasta la Task 6, `-1`); en el primer cuadro del renderer vale `scene.life`. Se escribe después de `fillDeepUniforms`.
- [ ] **Step 4:** `npx jest src/visuals`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(visuals): keep the living Earth green after the first cell`.

### Task 6: El final en el renderer (implementador `sonnet`, calidad `opus`)

**Files:** Modify `src/visuals/cosmos/renderer.ts`. Create `src/visuals/cosmos/renderer-finale.test.ts` (mismo doble de Skia y `harness` que `renderer-deep.test.ts`, con `finaleEffect` espiado).

**Consumes:** Tasks 2, 4 y 5.

**Produces:** campos `finaleEffect: SkRuntimeEffect | null`, `finaleImage: SkImage | null`, `finaleUniforms: number[]`, `finaleMs: number` (-1: no se dibuja), `finaleCutMs: number` (-1: no se cortó); constante `BG_FINALE`.

- [ ] **Step 1: Tests que fallan.**
  - No compila `FINALE_SKSL` en ninguna era sin `finaleReady`; con él, lo compila en un cuadro de Tierra viva sin secuencia ni disolución.
  - Durante el final: uniformes = `[wCells, cx, cy, deepCell / cell, segundos, cover, 0]`, y los segundos avanzan con cada cuadro.
  - Con `cover` 1 el programa deep no se dibuja; en los primeros y los últimos 500 ms se dibujan los dos, el final arriba.
  - En el primer cuadro, `earthA.x` sigue en 0; al terminar vale 1.
  - Salteo a los 12 s (`sequenceEnd` con `skipped`): `cover` baja de 1 a 0 en 0,5 s y después se dibuja solo la escena real.
  - Fin natural avisado por el director con el reloj del renderer atrasado (28 s): también se va en 0,5 s, sin corte.
  - Un `crunch` a mitad del final lo corta en ese cuadro y se dibuja el Big Crunch.
  - Movimiento reducido: `makeShader` del final no se llama nunca.
  - `disposeRenderer` libera `finaleEffect` y `finaleImage`.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.**
  - Cada cuadro, después de avanzar `r.seq.t`: si corre `finale` sin `done` y sin movimiento reducido, `finaleMs = seq.t * 1000`, `finaleCutMs = -1`. Si no, y `finaleMs >= 0`, `finaleCutMs` avanza con `dt` desde 0; al llegar a `FINALE_EDGE_MS`, o si empieza otra secuencia o un crunch, `finaleMs = -1`.
  - `cover = finaleCover(finaleMs, finaleCutMs)`. Al final de `renderBackground`: con `cover < 1` se pinta como siempre; con `cover > 0` se dibuja `FINALE_SKSL` en la superficie deep (`ensureDeepSurface`, limpiando antes) y su captura va a `finaleImage`. `bgUnder` pasa a ser lo que era `bgTop` (o `BG_NONE` con `cover` 1) y `bgTop = BG_FINALE`. `drawBackdrop` lo estira con las medidas deep.
  - El fondo se redibuja en cada cuadro mientras `finaleMs >= 0`.
  - `actorKeep` devuelve `1 - cover`; con `cover` 1 se descartan los puntos (`discardBatches`) y no nacen pares.
  - `finale` **no** entra en `beginTransition`: no congela la escena ni busca semillas.
- [ ] **Step 4:** `npx jest src/visuals/cosmos`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(visuals): draw the ending over the living Earth`.

### Task 7: Pantalla de cierre (implementador `sonnet`, calidad `opus`)

**Files:** Create `src/components/finale-closing.tsx`, `src/components/finale-closing.test.tsx`. Modify `src/components/notice-host.tsx`, `src/components/notice-host.test.tsx`; exportar `useDuration` desde `src/hooks/use-duration.ts` (hoy está dentro de `notice-host.tsx`).

**Produces:** `export function FinaleClosing(props: { onStay: () => void }): JSX.Element`. `ModalContent` la usa cuando `MILESTONES[notice.id].event === 'gameComplete'`.

- [ ] **Step 1: Tests que fallan.**
  - Con `sequence: 'finale'` en `ui-store`, `NoticeHost` no muestra nada y conserva la cola; al pasar a `null` aparece la pantalla de cierre. Con otra secuencia, los avisos salen como hoy.
  - Muestra título, cuerpo y la línea de datos: con `lifetimeSeconds` 23160, 8 crunches y 25 hitos dice "6 h 26 min · 9 universos · 25 de N entradas" (`N = MILESTONE_IDS.length`); con 0 crunches dice "1 universo".
  - "Quedarme" y el botón Atrás quitan el aviso y no cambian la partida.
  - "Empezar un universo nuevo" quita el aviso, navega a `/` y llama a `bigCrunch` una sola vez, también con doble toque; `prestige.crunches` sube 1 y los hitos se conservan.
  - Sin Big Crunch disponible (`canBigCrunch` falso): no están ni ese botón ni la línea de lo que se conserva.
  - Aviso restaurado (`noticesFromPendingEvents(['firstLife'])`) sin secuencia: sale la pantalla de cierre.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.** El orden del botón nuevo es el de `crunch-confirm.tsx`: primero cerrar el aviso, después `router.navigate('/')` y después `bigCrunch()`. La línea de datos usa `duration.*`, `notices.gameComplete.oneUniverse|universes` y `journalScreen.progress`; la de lo que se conserva, `crunch.confirmKeeps`. "Quedarme" es el botón principal; el otro, `secondary`. El texto va en un `ScrollView` como el resumen offline, con los botones siempre a la vista.
- [ ] **Step 4:** `npx jest src/components src/store`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(ui): close the game with a thank-you screen`.

### Task 8: Volver a verlo (implementador `sonnet`, revisión `sonnet`)

**Files:** Modify `src/visuals/dev-previews.ts`, `src/visuals/transition-preview.ts`, `src/visuals/preview-scene.ts`, `src/screens/main/index.tsx`, `src/screens/settings/index.tsx`, `src/store/ui-store.ts` (solo el comentario de `devPreview`). Test: los `.test` de cada uno.

**Produces:** `finaleSceneFor(life: 0 | 1): PreviewScene` en `preview-scene.ts`: la de `livingEarth` sin fenómenos, trazas ni brote, con `finaleReady: true`.

- [ ] **Step 1: Tests que fallan.**
  - `DEV_PREVIEWS` incluye `finale` (era `livingEarth`), y `previewSpec('finale', false)` da `kind: 'finale'`.
  - `TRANSITION_ROUTES.finale` es `{ from: 'livingEarth', to: 'livingEarth' }`; el test "every route goes to the next era" la exceptúa.
  - Vista previa de `finale`: origen con `life` 0, destino con `life` 1, ninguno con fenómenos; al terminar la secuencia la escena se suelta en el acto (sin los 4 s de `TRANSITION_HOLD_MS`).
  - Ajustes con `__DEV__` en falso: "Ver el final" aparece con el hito `firstLife` y `bigBangDone`; no aparece sin el hito ni en el prólogo. Al tocarlo pide `finale` y vuelve atrás.
  - Pantalla principal con `__DEV__` en falso: reproduce `finale` y sigue ignorando cualquier otra vista previa.
  - Reproducirla con la partida en `quantum` no cambia `game` ni `notices`, y se puede saltear.
- [ ] **Step 2:** correrlos → FAIL.
- [ ] **Step 3: Implementar.** Sección "Tu historia" después de la calidad gráfica y antes de Herramientas, con un `PixelButton`. En `main/index.tsx` la guarda pasa a `if (!__DEV__ && devPreview !== 'finale') return;`.
- [ ] **Step 4:** `npx jest src/visuals src/screens`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(settings): let the player watch the ending again`.

### Prueba en el celular (autor)

- [ ] Ajustes > Ver animaciones > "El final": fluidez en toda la secuencia, sobre todo la colonia de células y la orilla.
- [ ] Las disoluciones de entrada y salida, y la vuelta por el punto azul.
- [ ] Saltearlo a mitad: vuelve sin corte y sin títulos sueltos.
- [ ] Comprar la primera célula de verdad: no se puede saltear, y al terminar sale la pantalla de cierre.
- [ ] Los dos botones. Si se elige "Quedarme", la Tierra queda verde con luces.
- [ ] Si el cosmos queda en blanco en algún momento, avisar: es el shader en esa GPU.
