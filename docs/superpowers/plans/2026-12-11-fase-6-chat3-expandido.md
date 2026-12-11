# Fase 6, chat 3 — Visuales del cosmos: tareas ampliadas

> **Para agentes:** usar superpowers:subagent-driven-development. Una tarea por subagente, **en secuencia** (todas tocan `src/visuals/cosmos/**`), en la rama `fase-6` (sin worktrees: no hay frentes paralelos). Leé primero `CLAUDE.md`, la sección 4 y 5 del spec (`../specs/2026-12-11-fase-6-ajustes-design.md`) y este archivo. Reemplaza la sección "Chat 3" del plan madre (`2026-12-11-fase-6-ajustes.md`), que queda como resumen.

**Goal:** prólogo interactivo del Big Bang, tres transiciones de era con animación propia y una capa visual por cada mejora.

**Architecture:** el tiempo y la coordinación de cada secuencia (qué pasa cuándo, saltear, bajar la hoja, título, HUD) viven en JS, en módulos puros con Jest. El dibujo vive en Skia, en worklets nuevos que se enchufan al renderer existente. El renderer sigue dibujando a partir de eventos de la cola (`visual-events`) y de `SceneInput`; nada de lo visual se guarda en `GameState`.

**Tech Stack:** Skia (SkSL + `drawPoints` por lotes), Reanimated (`useFrameCallback`, hilo de UI), Zustand, expo-haptics vía `@/audio`, Jest.

---

## Lo que el código real obliga (hechos verificados)

1. `renderer.ts` (862 líneas) dibuja en **celdas** (píxeles gordos) con `addPoint` por **lotes de color** (lotes 0–8 de 1 celda, 9–17 de 2×2). No hay alfa por punto: el "fundido" se hace con **tramado** (mostrar una fracción de los puntos, o el patrón Bayer del shader). Respetar eso es respetar la estética.
2. Un worklet solo puede llamar a funciones **definidas más arriba o importadas como worklets** (`'worklet'` en cada función). Por eso hay que sacar `addPoint`/`addCross`/lotes a un módulo antes de crear módulos de dibujo (tarea 3.0).
3. El fondo es un shader con 48 uniforms (`UNIFORM_COUNT`). La disolución entre eras ya existe: `startDissolve` + `dissolve` 0→1 en `DISSOLVE_SECONDS = 0.9`, con celdas viejas/nuevas por umbral Bayer. **Se puede reusar estirándola a la duración de la transición**: el cambio de paleta blanco→naranja sale gratis.
4. `frozen` (renderer) congela `lastInput` + `lastActors` hasta `until`. La supernova y el crunch lo usan. Las transiciones lo reusan: la compra de la era llega con el estado **ya nuevo**, así que hay que congelar el universo viejo (era anterior) mientras corre la animación.
5. El live handler (`live-dispatch.ts` + `live-effects.ts`) corre **antes** de `set({game: next})` (así el canvas recibe los eventos antes que el estado). `liveEffects` hoy arma, para cada era nueva, `dissolve + bursts + título 'fx.newEra' + sonido` con `holdMs`. Los títulos se escalonan con `TITLE_MS` (`staggerTitles`).
6. `isLive` = pathname `/` + app activa + sin modal. Si no está viva, **no se anima** y el aviso de era sale como siempre (`handled = NONE`). Las transiciones respetan eso: sin animación, sin bloqueo de UI.
7. `ui-store` ya tiene `contemplateBlocked`, `sheet`, `setSheet`; `lower(sheet)` baja la hoja. `markInteraction()` existe.
8. `bigBangDone` ya está en el engine y en el guardado. El Big Crunch lo vuelve `false` (el store hoy lo reenciende con `igniteBigBang`: son las marcas `TEMPORAL`, 4 lugares en `game-store.ts`). Con `bigBangDone = false`, `tap` y `tick` no hacen nada: el prólogo no puede dar recursos.
9. `FxLayer` ya tiene títulos (`TitleFx`, `TITLE_MS`), destello (`flashScreen`), estelas. Los títulos son solo `text`: **no tienen subtítulo** (el rótulo de tiempo `era.<id>.time` existe en i18n pero no se muestra en ningún lado todavía).
10. `SfxId` (sound-policy.ts) es una unión cerrada y `ALL_SOUND_IDS` alimenta `scripts/generate-sounds.ts` (`npm run sounds` regenera `assets/sounds/*.wav` y `sound-assets.ts`). Recetas de síntesis en `scripts/sound-synth.ts`.
11. `UpgradeDef.era` existe: cada mejora sabe su era. Hay exactamente 15 mejoras = las 15 capas de la tabla del spec.
12. Bugs conocidos que tocan este chat: `simulateOffline` pre-Big Bang devuelve `absentSeconds > 0` con `seconds = 0` (infla el aviso "estuviste fuera"); `redHotBurst` fija `lastBurstAt` aunque la producción sea 0.

## Decisiones tomadas (con su razón)

- **D1 — El tiempo lo maneja un "director" en JS.** `src/visuals/sequence/` (puro, scheduler inyectado): arranca una secuencia, programa sus hitos (título, flash, `igniteBigBang`, fin), y `skip()` los adelanta todos. El renderer dibuja con su propio reloj a partir de un evento `sequence` con `{kind, durationMs}`; si el director termina antes (salteo), manda `sequenceEnd` y el renderer salta al final. Razón: salteo, HUD, hoja y título son coordinación de JS y se testean sin Skia.
- **D2 — Se agrega una tarea 3.0 (infraestructura)** antes de 3.1: extraer `points.ts` del renderer (sin cambiar comportamiento), módulo `sequence/`, subtítulo de título + rótulo rodante, evento `sequence`, bloqueo de UI (HUD, hoja, contemplar) y capa de salteo. Sin eso, 3.1–3.4 se pisan.
- **D3 — El dibujo de cada secuencia y de cada capa va en su propio archivo** (`cosmos/sequences/*.ts`, `cosmos/layers/*.ts`), con una función worklet `drawX(r: DrawTarget, progress, …)`. `renderer.ts` solo las despacha: no puede crecer 1000 líneas más.
- **D4 — Las transiciones congelan el universo viejo y estiran la disolución.** Al llegar el evento `sequence` de tipo transición, el renderer congela `lastInput`/`lastActors` (era vieja) y arranca `startDissolve` con duración = la de la secuencia; el dibujo propio de la secuencia va encima. Al terminar suelta el congelado y el estado nuevo ya está dibujado.
- **D5 — El título "¡Big Bang!" pasa a la detonación.** Hoy sale 1,4 s después del crunch (`liveEffects`, `fx.bigBang`); con el prólogo sale al detonar (primer universo y siguientes). El paso del crunch sin título queda solo con `crunch` + sonido.
- **D6 — Sonidos nuevos:** `prologue-tap`, `big-bang` (3.1) e `ignite` (3.3, una estrella que se enciende). Las fanfarrias de era (`era-<era>`) y el `crunch` existentes se reusan.
- **D7 — Las capas se identifican por `UpgradeId`.** `SceneInput.layers: readonly UpgradeId[]` (las mejoras compradas de la era de la escena, ordenadas), derivadas de `state.upgrades`. El evento `layerBorn {upgrade, x, y}` solo anima la aparición; sin él (carga, crunch, movimiento reducido) la capa está completa de entrada.
- **D8 — Arreglos de engine chicos dentro de 3.1** (TDD): offline pre-Big Bang con `absentSeconds = 0`; `redHotBurst` devuelve el mismo estado si la producción es 0.

## Dirección visual (identidad "Vacío CRT")

Reglas para las cuatro animaciones y las capas, para que parezcan un solo juego:

- **Una sola cosa memorable por animación**, el resto discreto. Prólogo: el punto de luz que late. Enfriamiento: el chispazo en que tres quarks se vuelven un protón. Edad oscura: la telaraña de filamentos. Disco: la brasa roja que se enfría. Si algo no sirve a ese momento, se saca.
- **Solo la paleta de la era** (índices 0–7 de `PALETTES`) y blanco (índice 8). Nada de colores nuevos: el "naranja" de la nucleosíntesis es su paleta, que llega por la disolución.
- **Nada de alfa ni de movimiento suave sub-píxel:** todo se redondea a la grilla (`addPoint` ya lo hace), los fundidos son tramados, los destellos son cruces y anillos de puntos.
- **Ritmo:** cada secuencia tiene fases con silencio (el negro del prólogo, la oscuridad de la edad oscura): la pausa hace que el estallido se sienta. Curvas de aceleración marcadas (`u*u` al caer, `1-(1-u)^3` al frenar), no lineales.
- **Presupuesto:** las secuencias reusan el pool de partículas (`config.particles = 300`); topes por secuencia y por capa como constantes con nombre; un test puro verifica que ninguna curva pide más del tope.
- **Movimiento reducido:** sin espiral, sin onda, sin sacudida: fundido de ~0,5 s y el título. Lo decide el director (duración 500 ms) y el renderer lo respeta (`input.reduceMotion`).
- **Háptica y sonido en los hitos**, nunca en bucle: toque suave en cada toque del prólogo, fuerte en la detonación y al aparecer cada título de era.

---

## Task 3.0 — Infraestructura de secuencias

**Modelo:** implementador `sonnet`, cumplimiento `sonnet`, calidad `sonnet`.

**Files:**
- Create: `src/visuals/cosmos/points.ts` (extraído de `renderer.ts`: `addPoint`, `addCross`, `flushBatches`, `discardBatches`, `createBatches`, `type Batch`, `type DrawTarget`)
- Modify: `src/visuals/cosmos/renderer.ts` (importa de `points.ts`; sin cambio de comportamiento)
- Create: `src/visuals/sequence/timeline.ts` + `timeline.test.ts` (fases y curvas puras)
- Create: `src/visuals/sequence/director.ts` + `director.test.ts`
- Modify: `src/visuals/visual-events.ts` (+ eventos `sequence`, `sequenceEnd`, `prologueTap`, `layerBorn`) y su test
- Modify: `src/store/ui-store.ts` (+ `sequence: SequenceKind | null`, `setSequence`) y su test
- Modify: `src/visuals/fx/fx-store.ts`, `fx-layer.tsx`, `app-live-deps.ts` (título con `subtitle` opcional; rótulo rodante)
- Create: `src/visuals/fx/time-label.tsx` (rótulo que rueda de un texto al siguiente)
- Create: `src/visuals/fx/skip-layer.tsx` (toque a pantalla completa que saltea)
- Modify: `src/screens/main/index.tsx` (HUD y hoja se desvanecen/ocultan con `sequence !== null`; monta `SkipLayer`)
- Modify: `src/i18n/es.json`, `en.json` (`sequence.skip` para accesibilidad)

**Interfaces (fijas; las tareas 3.1–3.4 las usan tal cual):**

```ts
// src/visuals/visual-events.ts — agregar a la unión VisualEvent
  /** Empieza una secuencia a pantalla completa. `durationMs` ya incluye reducir movimiento. */
  | { type: 'sequence'; kind: SequenceKind; durationMs: number }
  /** El director terminó (o el jugador salteó): el renderer salta al final de la secuencia. */
  | { type: 'sequenceEnd' }
  /** Un toque del prólogo; `progress` 0..1 = toques / meta. */
  | { type: 'prologueTap'; x: number; y: number; progress: number }
  /** La capa de una mejora recién comprada nace en (x, y) dp del canvas. */
  | { type: 'layerBorn'; upgrade: UpgradeId; x: number; y: number };

export type SequenceKind =
  | 'detonation'   // prólogo → Big Bang (3.1)
  | 'cooling'      // cuántica → nucleosíntesis (3.2)
  | 'darkAges'     // nucleosíntesis → estelar (3.3)
  | 'disk';        // estelar → planeta (3.4)
```

```ts
// src/visuals/sequence/timeline.ts
/** Una fase de una secuencia: nombre, duración (ms) y qué hace en JS al empezar. */
export interface Phase { name: string; ms: number }
export const SEQUENCES: Readonly<Record<SequenceKind, readonly Phase[]>>;
export function totalMs(kind: SequenceKind, reduceMotion: boolean): number; // reduceMotion → 500
/** 0..1 dentro de la fase `name` para un tiempo `tMs` desde el inicio; 0 antes, 1 después. */
export function phaseProgress(kind: SequenceKind, name: string, tMs: number): number;
export const ease: { out3(u: number): number; in2(u: number): number; inOut(u: number): number };
```

```ts
// src/visuals/sequence/director.ts
export interface DirectorDeps {
  schedule: (run: () => void, ms: number) => void;   // createScheduler(...).schedule
  clear: () => void;                                  // cancela lo pendiente
  emit: (event: VisualEvent) => void;
  setSequence: (kind: SequenceKind | null) => void;   // ui-store: HUD, hoja y contemplar
  lowerSheet: () => void;
  reduceMotion: () => boolean;
}
export interface Cue { atMs: number; run: () => void }  // hitos de JS: título, flash, sonido, ignite
export function createDirector(deps: DirectorDeps): {
  /** Arranca. `cues` se programan a su hora; `onEnd` corre al final (también si se saltea). */
  start(kind: SequenceKind, cues: readonly Cue[], onEnd: () => void): void;
  /** Adelanta: ejecuta ya los cues que faltan en orden, emite `sequenceEnd` y termina. */
  skip(): void;
  active(): SequenceKind | null;
};
```

**Comportamiento del director (lo que los tests fijan):**
- `start` emite `{type:'sequence', kind, durationMs: totalMs(kind, rm)}`, llama `setSequence(kind)` y `lowerSheet()`, programa cada cue a `atMs` (con movimiento reducido todos los cues van a `min(atMs, 500)`), y programa el fin a `durationMs`.
- `skip()` es idempotente: ejecuta en orden los cues no corridos, emite `sequenceEnd`, corre `onEnd` una sola vez, cancela timers (`clear`) y deja `active() === null` y `setSequence(null)`.
- Un `start` con otra secuencia activa la termina antes (como `skip`).
- Un cue que lanza no corta el resto (el `createScheduler` ya reporta); `onEnd` corre igual.
- El **fin natural** (timer) ejecuta lo mismo que `skip` (una sola ruta de cierre).

**Cableado:**
- `main/index.tsx` crea el director con `deps` reales y lo expone con un módulo `src/visuals/sequence/instance.ts` (`getDirector()`; `null` hasta montar, como `setLiveHandler`). El `live handler` y el prólogo lo usan desde ahí.
- `ui-store.sequence !== null` ⇒ `contemplateBlocked` efectivo (el modo contemplar mira `sequence` además de `contemplateBlocked`; test en `contemplate.test.ts` o en el efecto), HUD con `opacity: 0` y `pointerEvents: none` (fade 250 ms, sin fade con movimiento reducido), hoja oculta (ya está en altura baja; se oculta además para que no tape la animación), `SkipLayer` montado encima de todo salvo `FxLayer`.
- `SkipLayer`: `Pressable` a pantalla completa, `accessibilityLabel={t('sequence.skip')}`, `onPress={() => getDirector()?.skip()}`. No se monta durante el prólogo previo a la detonación (ahí el toque es el juego).
- Título con subtítulo: `{ kind:'title', text, subtitle?, tone, size }`. `TitleFx` muestra el subtítulo (tamaño ~45 % del título) debajo, y el rótulo **rueda** (`TimeLabel`): el rótulo viejo sube y sale, el nuevo entra desde abajo, en pasos de 180 ms; con movimiento reducido, corte. `TimeLabel` recibe `labels: string[]` y `stepMs`, así el caso de 3 rótulos de 3.3 no necesita código nuevo.

**Pasos (TDD donde hay lógica):**
- [ ] Tests de `timeline.ts` y `director.ts` (fallan): totales, `phaseProgress` en los bordes (0 antes, 1 después, monotónico), `skip` idempotente y en orden, reducir movimiento (500 ms, cues colapsados), `start` encima de otra, un cue que lanza no corta.
- [ ] Extraer `points.ts` del renderer **sin cambiar nada más**; `npm test` y typecheck verdes antes de seguir (es una refactorización pura: si falla algo, es la extracción).
- [ ] Implementar `timeline.ts`, `director.ts`, `instance.ts`; los eventos nuevos en `visual-events.ts` (+ test de `pushEvent`/`eventsAfter` con ellos); `ui-store`.
- [ ] Renderer: `case 'sequence'` y `case 'sequenceEnd'` en `applyEvent` guardan `r.seq = { kind, t: 0, durationMs, done: false }` (sin dibujar nada todavía: lo dibujan 3.1–3.4). `renderCosmos` avanza `r.seq.t` con `dt` y llama `drawSequence(r, scene)`, un `switch` que por ahora no hace nada.
- [ ] `fx-store`/`fx-layer`/`time-label`/`skip-layer`/`main/index.tsx`.
- [ ] i18n (`sequence.skip`) en es y en.
- [ ] Correr `npm test`, `npm run typecheck`, prettier solo en los archivos tocados.
- [ ] Commit: `feat(visuals): sequence director, skip layer and time labels`.

⚠️ **Nada que probar en el celular todavía:** 3.0 no cambia lo que se ve (salvo que el HUD/hoja no deben haberse roto). El autor puede abrir Expo Go para confirmar que el juego sigue igual.

---

## Task 3.1 — Prólogo y Big Bang

**Modelo:** implementador `sonnet`; cumplimiento `sonnet` (hay decisiones abiertas de dibujo); calidad **`opus`** (toca el ciclo de vida: guardado/carga, crunch y reinicio de universo).

**Files:**
- Modify: `src/engine/offline.ts`, `src/engine/actions.ts` (+ tests): D8
- Modify: `src/store/game-store.ts` (+ `game-store.test.ts` y los tests que dependían del encendido): quitar `TEMPORAL`; agregar `igniteBigBang: () => void` al store
- Modify: `src/engine/content/balance.ts`: sin cambios (ya tiene `PROLOGUE_TAPS`)
- Create: `src/screens/prologue/prologue-screen.tsx`, `prologue-model.ts` + `prologue-model.test.ts`
- Create: `src/visuals/cosmos/sequences/prologue.ts` (dibujo del prólogo y de la detonación)
- Modify: `src/visuals/cosmos/types.ts` (`SceneInput.prologue: boolean`), `src/visuals/scene-input.ts` (+ `sameSceneInput`) y sus tests, `src/visuals/cosmos-stage.ts` (no cambia: el flag sale de `!game.bigBangDone` en `sceneInputFrom`)
- Modify: `src/visuals/cosmos/renderer.ts`: modo prólogo, fin del crunch → prólogo
- Modify: `src/visuals/live-effects.ts` (+ test): el paso del crunch ya no trae título ni flash `bigBang`
- Modify: `src/screens/main/index.tsx`: con `!bigBangDone` muestra `PrologueScreen` en vez de `Hud` + `BottomSheet` + `CosmosZone`; deja el botón de Ajustes chico
- Modify: `src/audio/sound-policy.ts` (`SfxId` + `SoundEvent` `prologueTap`/`bigBang`, `HAPTICS`, `ALL_SOUND_IDS`), `src/audio/feedback.ts` (+ métodos `prologueTap()`, `bigBang()`), `scripts/sound-synth.ts` (recetas), regenerar con `npm run sounds` (`sound-assets.ts` y los `.wav`), tests de `sound-policy`/`feedback`/`sound-synth`
- Modify: `src/i18n/es.json`, `en.json`: `prologue.tap`, `prologue.dot` (etiqueta TalkBack), `prologue.dotHint`

**Engine (D8, TDD primero):**
- `offline.test.ts`: `simulateOffline(createInitialState(), 3600)` → `summary.absentSeconds === 0` y `state` es la misma referencia. Cambio: en el `if (absent === 0 || !state.bigBangDone)` usar `emptySummary(state, state.bigBangDone ? absent : 0)`.
- `actions.test.ts`: `redHotBurst` con producción 0 (`makeState()` sin generadores) devuelve el mismo estado y no fija `lastBurstAt`. Cambio: comprobar antes que `addProduction` produzca algo (o que alguna tasa sea > 0) y devolver `state` si no.
- Revisar que `notices` offline no quede con "estuviste fuera" para el prólogo (test en `notices.test.ts` si hace falta).

**Store:** sacar las 4 marcas `TEMPORAL`: `game: createInitialState()`; `bigCrunch` usa `next = bigCrunch(prev)`; `resetGameStore(game = createInitialState(), notices = [])` y `setState({ game, notices })`. Agregar `igniteBigBang: () => apply(igniteBigBang)` (sin importar al engine con el mismo nombre: `import { igniteBigBang as igniteBigBangState }`). **Los tests que usaban el default encendido se arreglan** con `resetGameStore(makeState())` (derivando todo de `@/engine`, nunca valores copiados). Los tests de carga (`bootstrap`, `persistence`) con un guardado con `bigBangDone: false` deben conservar `false`.

**Modelo del prólogo (`prologue-model.ts`, puro, con tests):**
```ts
export interface PrologueState { taps: number; goal: number; detonating: boolean }
export const createPrologue = (goal: number): PrologueState => ({ taps: 0, goal, detonating: false });
export function pressDot(s: PrologueState): PrologueState; // suma 1; al llegar a goal → detonating = true; ignora toques si detonating
export const progress = (s: PrologueState): number;        // taps / goal, 0..1
```
`goal` = `prologueTaps(game)` del engine (15 / 5). El conteo vive en el estado local de `PrologueScreen` (se pierde al desmontar: es lo que quiere el spec).

**Pantalla (`prologue-screen.tsx`):**
- Toque en cualquier parte (`Pressable` a pantalla completa, `onPressIn` para respuesta inmediata): `markInteraction()`, `emitVisual({type:'prologueTap', x, y, progress})`, `feedback.prologueTap()` (háptica suave + sonido). Ignora toques si `detonating`.
- Texto "Tocá" (`prologue.tap`) centrado abajo del punto, titila; desaparece al primer toque. Con TalkBack: el `Pressable` es **el punto** (botón con `accessibilityLabel` `prologue.dot`, `accessibilityHint` `prologue.dotHint`, acción `activate` = un toque en el centro).
- Al completar: `getDirector().start('detonation', cues, onEnd)` con los cues de abajo.

**Secuencia `detonation` (`SEQUENCES.detonation`, datos en `timeline.ts`):**

| Fase | ms | Dibujo (renderer) | JS (cue) |
|---|---|---|---|
| `hold` | 600 | el punto deja de crecer y tiembla 1 celda; las partículas dejan de caer | — |
| `collapse` | 450 | el punto se contrae a 1 celda (`ease.in2`), todo se apaga menos esa celda | — |
| `flash` | 150 | cruz blanca enorme que cubre la pantalla (tramada) | `t=0`: `fx.flashScreen('bigBang')`, `feedback.bigBang()` (sonido + háptica fuerte), `store.igniteBigBang()` |
| `shock` | 1400 | onda expansiva (anillos de puntos, 3 anillos desfasados) + 220 partículas; abre a `plasma` por disolución corta | `t=+0`: título `fx.bigBang` con subtítulo `era.quantum.time` ("una millonésima de segundo") |
| `settle` | 400 | — | `onEnd`: `setSequence(null)`, `setSheet(lower(...))` (hoja a la altura baja) |

Total 3000 ms. `igniteBigBang()` ocurre al inicio de `flash` (la pantalla está blanca) y desde ese momento `sceneInput.prologue === false` y la era es `quantum`: el renderer dibuja la escena real debajo de la onda. Movimiento reducido: 500 ms, solo fundido y destello suave (el director lo colapsa; el renderer, con `rm`, no dibuja onda ni espiral).

**Dibujo del prólogo (`cosmos/sequences/prologue.ts`):** worklets `drawPrologue(r, input, t, progress)` y `drawDetonation(r, u, phase)`.
- Fondo: `SceneInput.prologue` hace que el renderer pase `u[6] = -1` al shader (escena "vacío": negro con un velo de dos niveles de la paleta cuántica casi apagado) **o** que se salte la capa del shader y pinte `colors.quantum[0]`. Decisión del implementador, la más simple que se vea bien; si usa el shader, agregar la rama `id < -0.5` y un test del orden de uniforms.
- 18 estrellas fijas que titilan (reusar `r.stars`, `alpha ≈ 0.5`).
- Punto central: radio `1 + progress * 7` celdas (disco relleno con `addPoint`, color 7 con borde 5), latido `Math.sin(t*4) * 0.4` que se acelera con `progress`; en 100 % sigue pulsando hasta que el jugador… ya no hay más toques: dispara la detonación.
- Por cada `prologueTap`: `burst`-espiral: 10 + 2·progress partículas que **no** salen del punto sino del toque y caen en espiral al centro. Se implementa en `particles.ts` como `spiralBurst(pool, x, y, cx, cy, count, colors, life)`: cada partícula recibe velocidad tangencial + radial negativa; con test puro (`particles.test.ts`: todas terminan más cerca del centro; no crea objetos nuevos).
- Tras el crunch: el fin de la caída (`crunchDone`) hoy llama a `bigBang(r, input)`; ahora, si `input.prologue`, llama a `enterPrologue(r)` (reinicia el pool y el punto en cruz mínima) y **no** hace el estallido. Si no hay prólogo (caso defensivo), se mantiene `bigBang`.
- `reduceMotion`: sin espiral (los toques solo hacen crecer el punto y un destello de 1 celda), sin latido.

**Pasos:**
- [ ] Tests del engine (offline y `redHotBurst`) → arreglos.
- [ ] Tests de `prologue-model`, `scene-input` (`prologue`), `live-effects` (crunch sin título), `timeline` (`detonation` suma 3000, `phaseProgress`), `spiralBurst`, sonido (`prologueTap`, `bigBang` en `soundFor`/`hapticFor`/`ALL_SOUND_IDS`).
- [ ] Store sin `TEMPORAL` + arreglar los tests que dependían del encendido.
- [ ] Sonido: policy, feedback, recetas, `npm run sounds`; revisar que `sound-assets.ts` regenerado solo agrega las 2 líneas nuevas.
- [ ] `PrologueScreen` + `main/index.tsx` + i18n.
- [ ] Renderer: modo prólogo, detonación, fin del crunch → prólogo.
- [ ] `npm test`, typecheck, prettier de los archivos tocados.
- [ ] Commit (puede ser 1 o 2 si el implementador prefiere separar engine+store de visuales; **no más**): `feat(visuals): interactive prologue and Big Bang`.

⚠️ **Prueba del autor en Expo Go (3.1):** (1) borrar la app/datos o usar una partida nueva: pantalla negra, "Tocá", 15 toques, detonación, título y hoja baja; (2) partida existente (v1 migrada): **no** debe aparecer el prólogo; (3) Big Crunch desde Constantes: caída al centro → prólogo corto (5 toques) → detonación; (4) cerrar la app a mitad del prólogo y volver: empieza de nuevo; (5) movimiento reducido y TalkBack si se puede.

---

## Task 3.2 — Cuántica → Nucleosíntesis: "El universo se enfría" (secuencia `cooling`)

**Modelo:** implementador `sonnet`, cumplimiento `sonnet`, calidad `sonnet`.

**Files:**
- Create: `src/visuals/cosmos/sequences/cooling.ts`
- Modify: `src/visuals/sequence/timeline.ts` (+ test: fases de `cooling`)
- Modify: `src/visuals/live-effects.ts` (+ `live-effects.test.ts`), `src/visuals/live-dispatch.ts` si hace falta, `src/visuals/app-live-deps.ts`
- Modify: `src/visuals/cosmos/renderer.ts` (despacho en `drawSequence`; congelar y estirar la disolución)
- Modify: `src/audio/feedback.ts`: nada nuevo (reusa `newEra`)

**Disparo (`liveEffects`):** para `era === 'nucleosynthesis'` el paso de era deja de ser `dissolve + bursts` y pasa a ser `{ type: 'sequence', kind: 'cooling', durationMs }` + título al final. Un helper `eraTransition(era): SequenceKind | null` en `live-effects.ts` (`nucleosynthesis → cooling`, `stellar → darkAges`, `planet → disk`; `quantum → null`: se abre con el Big Bang). Las eras sin secuencia (`quantum`) mantienen el camino viejo.

**Cómo se conecta con el director:** el `live handler` llama a `getDirector().start(kind, cues, onEnd)`; **el paso de título de `liveEffects` no se programa con `delayMs`** sino como cue del director (así el salteo lo adelanta). Para eso `LiveStep` gana un campo opcional `sequence?: { kind: SequenceKind; cues: ... }` y `createLiveHandler` lo traduce al director. Mantener `staggerTitles` para el resto de pasos (hitos). Casos borde que los tests fijan:
- sin director (`null`) o con `reduceMotion`: 500 ms, mismo flujo.
- `stardust` y era a la vez (`holdMs`): la supernova va primero y la secuencia arranca después de `holdMs` (el director arranca desde un `schedule` con `delayMs: holdMs`).
- Era comprada con la app no viva (`isLive` falso): no hay secuencia; el aviso sale como siempre (ya cubierto por `handled`).
- Comprar otra era mientras corre una secuencia: el director cierra la anterior (`skip`) y arranca la nueva.

**Fases (`SEQUENCES.cooling`, total 4400 ms):**

| Fase | ms | Dibujo |
|---|---|---|
| `slow` | 1000 | el plasma frena (`phase` del fondo ×0.2), los chispazos de la era cuántica se apagan; las partículas decaen |
| `trios` | 1200 | ~14 tríos de puntos (rosa/blanco/cian: colores 6, 7, 5) salen de los bordes y **convergen** a puntos de la zona (`ease.out3`); al llegar, un chispazo (cruz blanca de 1 celda, 2 frames) y queda **un** punto de 2×2 celdas (`big`): protón/neutrón |
| `fuse` | 1300 | los 2×2 se atraen de a pares; al chocar: destello en cadena (anillo + cruz) y un núcleo mayor (4×4 celdas, color 6/7); 3 destellos encadenados con 150 ms de desfase |
| `warm` | 900 | la disolución llega al final (paleta blanco → naranja); los núcleos quedan flotando y se funden en los actores de la era |

**Dibujo:** `drawCooling(r, u, phase)` con `u` 0..1 por fase (`phaseProgress`). Cantidades como constantes (`COOLING_TRIOS = 14`, `COOLING_FLASHES = 3`); posiciones derivadas de un `hash` determinista por índice (no `Math.random` dentro del frame: el dibujo tiene que poder repetirse igual al saltear/volver).
**Renderer:** al evento `sequence` de transición: `r.frozen = { input: r.lastInput, actors: r.lastActors, until: Infinity }` (era vieja) y `startDissolve` con `r.clock.dissolveSeconds = durationMs / 1000` (campo nuevo en `SceneClock`, default `DISSOLVE_SECONDS`; con `rm` sigue `REDUCED_DISSOLVE_SECONDS`). La disolución arranca recién en la fase `warm`: `r.clock.dissolve` se fija en 1 hasta entonces con un `dissolveDelay` (otro campo) o, más simple, se llama `startDissolve` al entrar a `warm`. `sequenceEnd` suelta `frozen` y fuerza `dissolve = 1`.
**Título:** cue a `atMs = total - 900` (cuando entra `warm`): `fx.newEra` con subtítulo `era.nucleosynthesis.time`; rótulo rodante `['era.quantum.time', 'era.nucleosynthesis.time']` durante la secuencia (`TimeLabel`, se muestra arriba del cosmos). Cue de `feedback.newEra(era)` (fanfarria + háptica fuerte) al mismo tiempo.

**Pasos:**
- [ ] Tests: `timeline` (`cooling` suma 4400), `liveEffects` (era nucleosíntesis → evento `sequence` y título como cue, no como `delayMs`; con `stardust` + era hay `holdMs`; `reduceMotion` → 500), `live-dispatch` (director invocado, `skip` adelanta el título).
- [ ] `cooling.ts`, renderer, `liveEffects`/`live-dispatch`/`app-live-deps`.
- [ ] Revisar que **ningún** camino deje `frozen` colgado (test del renderer no es posible; revisar a mano `sequenceEnd`, salteo, cambio de app a segundo plano, nuevo crunch). El cumplimiento lo verifica con `grep` de `frozen =`.
- [ ] `npm test`, typecheck, prettier.
- [ ] Commit: `feat(visuals): cooling transition into nucleosynthesis`.

⚠️ **Prueba del autor (3.2):** con `npm run go` y la velocidad de desarrollo (×10/×100 del modo dev) llegar a 2500 hadrones y comprar la Era 2: se ve el enfriamiento completo, el título con "3 minutos", la hoja vuelve; **tocar para saltear** en la mitad; con movimiento reducido. Avisame si algo se ve cortado, lento o feo: se ajusta antes de seguir.

---

## Task 3.3 — Nucleosíntesis → Estelar: "Edad oscura y primera luz" (secuencia `darkAges`)

**Modelo:** igual que 3.2. Más un sonido nuevo.

**Files:** `cosmos/sequences/dark-ages.ts`; `timeline.ts` (+ test); `live-effects.ts` (+ test: `stellar → darkAges`); `renderer.ts` (despacho, uniform `dim`); `scene-shader.ts` (+ uniform `dim`: multiplica `v` antes del tramado; actualizar `UNIFORM_COUNT` y el comentario del orden de uniforms; test del orden en un `scene-shader.test.ts` nuevo que parsea los `uniform` del string y los compara con la lista); `sound-policy.ts` (`SfxId` + `'ignite'`, `HAPTICS`/`SoundEvent` `ignite`), `feedback.ts` (`ignite()`), `sound-synth.ts`, `npm run sounds`; `i18n` (`transition.recombinationTime`: "380.000 años" / "380,000 years").

**Fases (total 5000 ms):**

| Fase | ms | Dibujo |
|---|---|---|
| `fade` | 1000 | `dim` 1 → 0.05: el gas se apaga y queda casi negro; el rótulo rueda `era.nucleosynthesis.time` → `transition.recombinationTime` |
| `web` | 1700 | la telaraña cósmica: segmentos de puntos (trazo de 1 celda, color 1/2 de la paleta estelar) que **crecen** desde ~9 nudos hasta unirse; 2 densidades, la gravedad "tira": los filamentos se curvan hacia los nudos |
| `ignite` | 1500 | en cada nudo, **una por una** (cada 150 ms, orden por distancia al centro), se enciende una estrella: cruz blanca que se achica a punto amarillo (como el actor `star` naciendo); `feedback.ignite()` en cada una (tope de 1 sonido/60 ms: ya lo da `tapAllowed`-style del player; si no, saltear sonido en las >6) |
| `light` | 800 | `dim` 0.05 → 1 y la disolución completa al fondo estelar; rótulo → `era.stellar.time` |

**Dibujo:** filamentos = red de ~9 nudos con aristas a los 2 vecinos más cercanos (grafo calculado una vez con hash determinista y guardado en un array chico en el renderer, **no** por frame). Cada arista se dibuja como puntos con un leve arco (`sin` perpendicular). Tope: `DARK_AGES_NODES = 9`, `DARK_AGES_POINTS = 260`. Las estrellas que se encienden no son actores reales (esos salen del estado): al terminar la secuencia las reemplazan los actores `star` ya dibujados por el renderer con la escena vieja descongelada.
**Renderer:** igual que 3.2 (`frozen` con la escena nucleosintética mientras `fade`, `startDissolve` al entrar a `light`). `u[48] = dim` (uniform nuevo, 1 por defecto).
**Título:** cue al entrar a `light`.

**Pasos:** tests (timeline total 5000, `liveEffects`, orden de uniforms del shader, `ignite` en la política de sonido y en `ALL_SOUND_IDS`); implementar; sonidos regenerados; i18n; commit `feat(visuals): dark ages and first light transition into the stellar era`.

⚠️ **Prueba del autor (3.3):** comprar la Era 3 (250.000 átomos): se ve el apagón, la telaraña y las estrellas encendiéndose con su sonido; saltear; reducido.

---

## Task 3.4 — Estelar → Planeta: "El disco" (secuencia `disk`)

**Modelo:** igual que 3.2.

**Files:** `cosmos/sequences/disk.ts`; `timeline.ts` (+ test); `live-effects.ts` (+ test: `planet → disk`; **el hito `stardust` sigue aparte**, ocurre antes, no se toca su lógica); `renderer.ts`.

**Fases (total 5000 ms):**

| Fase | ms | Dibujo |
|---|---|---|
| `zoom` | 1100 | "la cámara se acerca a una estrella joven": las estrellas del fondo se desplazan radialmente (`r.stars` con factor `1 + u*6` desde el centro) y una estrella (la del centro) crece de cruz de 1 a disco de 3 celdas |
| `debris` | 1100 | restos de la supernova (80 puntos color 5/6/7) entran desde los bordes y empiezan a girar alrededor de la estrella en elipses aplastadas (0.3), formando el disco (reusar la geometría de `dust`) |
| `clump` | 1500 | el polvo se agrupa en ~6 grumos de 2×2 celdas que **chocan y se fusionan** (cada choque: anillo corto + destello) hasta 1 solo cuerpo |
| `ember` | 1300 | el cuerpo es una brasa roja (colores 4/5 de la paleta planeta) y se **enfría**: de rojo vivo a la forma del planeta rocoso de `drawPlanet` (mismo `PLANET_GROW_SECONDS`, `planetBorn` fijado al inicio de `ember`); la disolución completa al fondo de la era planeta |

**Detalle:** la brasa final **es** el planeta: al entrar a `ember` se emite internamente el efecto del evento `planet` (`r.clock.planetBorn = r.clock.time`) sin esperar al estado; **ojo**: `planetFormed` del estado es `projects.includes('rockyPlanet')`, o sea que el planeta real puede no existir todavía tras comprar la era (se compra el proyecto después). La brasa entonces se enfría hasta un **cuerpo oscuro en órbita** (3 celdas, color 3) y se disuelve en el disco de polvo de la era; el planeta de verdad sigue naciendo con el evento `planet` de siempre. (Eso respeta el spec "se enfría en un planeta rocoso" con la mecánica real de compras.) Si el implementador ve una forma más simple de que se lea como planeta sin contradecir el proyecto, que la proponga en el reporte.
**Título:** cue al entrar a `ember`; subtítulo `era.planet.time`.

**Pasos:** tests; implementar; commit `feat(visuals): protoplanetary disk transition into the planet era`.

⚠️ **Prueba del autor (3.4):** comprar la Era 4 (requiere 1 elemento pesado: supernova primero, después la compra); ver `disk`; que luego el proyecto "planeta rocoso" siga animando su propio nacimiento.

---

## Task 3.5 — Capas visuales por mejora

**Modelo:** implementador `sonnet`; cumplimiento `sonnet`; calidad `sonnet` (revisar topes de rendimiento).

**Files:**
- Create: `src/visuals/scene-layers.ts` + `scene-layers.test.ts`
- Create: `src/visuals/cosmos/layers/quantum.ts`, `nucleosynthesis.ts`, `stellar.ts`, `planet.ts` (cada uno exporta un worklet por capa y un `drawLayers(r, layers, ageOf, t)` de su era)
- Modify: `src/visuals/cosmos/types.ts` (`SceneInput.layers: readonly UpgradeId[]`), `scene-input.ts` (+ `sameSceneInput` compara el array; test), `renderer.ts` (despacho y `layerBorn`)
- Modify: `src/visuals/fx/purchase.ts` (+ `purchase.test.ts`): `buyUpgrade` emite `layerBorn` al **aterrizar** (en `fly(..., onLand)`), con `x, y = core`
- Modify: `src/visuals/palettes.ts` solo si hace falta un `tint` por capa (preferir no)

**`scene-layers.ts` (puro):**
```ts
export type LayerKind = 'foam' | 'echoRings' | 'quarkTrios' | 'gluonThreads'          // cuántica
  | 'orbitPairs' | 'greyDrift' | 'lightRays' | 'coolPalette'                          // nucleosíntesis
  | 'gasClouds' | 'protostarDisks' | 'starColors' | 'redGiants' | 'galaxyBand'        // estelar
  | 'goldDust' | 'kilonovaFlashes';                                                   // planeta
export interface SceneLayerDef { kind: LayerKind; era: EraId; cap: number }
export const SCENE_LAYERS: Readonly<Record<UpgradeId, SceneLayerDef>>;  // exhaustivo: no compila si falta una
export function sceneLayers(state: GameState, era: EraId): UpgradeId[]; // compradas, de esa era, en orden de UPGRADE_IDS
```
La tabla es la del spec §5 (mejora → capa), con `cap` = tope de elementos por capa (constante con nombre en el mismo archivo).

**Tests (puros):**
- exhaustividad: `UPGRADE_IDS.every(id => SCENE_LAYERS[id])` y `SCENE_LAYERS[id].era === UPGRADES[id].era` (la capa vive en la era de su mejora);
- `sceneLayers(makeState({ upgrades: [...] }), 'quantum')` devuelve solo las de esa era y en orden estable;
- round-trip: `sceneLayers(decodeSave(encodeSave(state)).state, era)` es igual al de `state` (capas derivadas, sin guardar nada);
- tras un Big Crunch las mejoras se resetean ⇒ `sceneLayers` queda vacío (mismo criterio que los actores);
- `cap` positivo y ≤ `MAX_LAYER_ELEMENTS` (25), y la suma de topes de la era con más capas ≤ 120 (presupuesto: queda margen bajo las 300 partículas de `PERF_BUDGET`).

**Dibujo (una función por `LayerKind`, todas deterministas por hash + `t`; sin `Math.random` por frame):**

| Kind | Dibujo | Tope |
|---|---|---|
| `foam` | burbujas de espuma: anillos chicos (radio 1–3) que nacen y estallan; sube la tasa de `drawPairs` | 20 |
| `echoRings` | cada toque deja un anillo que "resuena": reusa `addRing` con 2 ecos desfasados | 3 ecos/toque |
| `quarkTrios` | tríos (rosa, cian, blanco) flotando en triángulo girando | 8 |
| `gluonThreads` | líneas de puntos entre pares de chispas (actores `spark`) a menos de N celdas | 10 líneas |
| `orbitPairs` | pares de puntos que orbitan entre sí | 10 |
| `greyDrift` | 1 de cada 4 actores `atom` se dibuja en color 1/2 y se mueve a 1/3 de velocidad | — |
| `lightRays` | rayos rectos de puntos que cruzan la escena cada ~3 s | 3 |
| `coolPalette` | `u[…]` del shader: mezcla 25 % de la paleta hacia tonos fríos y aclara la niebla (uniform `cool`) | — |
| `gasClouds` | manchas tenues (tramado 1 de cada 3 celdas) de color 1/2 que derivan lentas | 4 |
| `protostarDisks` | puntos naranja con un disco chico (elipse de 6 puntos) que brilla | 6 |
| `starColors` | los actores `star` alternan colores 5/6/7 según su hash | — |
| `redGiants` | 1 de cada 6 estrellas se infla (disco de 2→4 celdas, color 4/5) y late | 4 |
| `galaxyBand` | banda diagonal de 60 puntos muy tenues al fondo | 60 |
| `goldDust` | polvo del disco en color 7 (dorado) sumado a `dust` | 24 |
| `kilonovaFlashes` | destello lejano (cruz + anillo) cada ~5 s en un punto fijo del hash | 2 |

**Aparición:** `layerBorn {upgrade, x, y}` guarda `r.layerBorn[upgrade] = r.clock.time` y hace un `burst` chico en (x, y). Toda capa dibuja con `age = clock.time - born` (Infinity si no hay): el número de elementos visibles sube de 0 a `cap` en 1,2 s (los elementos con índice > `cap * min(1, age/1.2)` no se dibujan: fundido tramado). Sin movimiento reducido no hay burst; con él, `age = Infinity` siempre.
**Escena congelada:** las capas usan `scene.layers` (del `frozen.input` si hay), igual que los actores, para que durante una transición se vea la escena vieja con sus capas.
**Pasos:** tests de `scene-layers`, `scene-input` (layers), `purchase` (emite `layerBorn` al aterrizar, no en movimiento reducido); implementar las capas por era (un commit puede cubrir las 15; si el agente prefiere 4 commits internos, que no pase de ahí); commit `feat(visuals): scene layers for every upgrade`.

⚠️ **Prueba del autor (3.5):** comprar cada mejora y mirar su capa nacer desde el punto de compra; recargar la app (las capas deben seguir ahí) y hacer un Big Crunch (deben irse). Avisame si alguna capa es ilegible o recarga la escena.

---

## Cierre del chat

- [ ] `npm test`, `npm run typecheck` y `npx jest --no-cache` verdes en `fase-6`.
- [ ] `git grep TEMPORAL src` sin resultados.
- [ ] Guardar lecciones en memoria (`subagent-lessons-cosmogenesis`) y dejar el prompt de traspaso al chat 4.

## Convenciones para los prompts de los subagentes (de las memorias)

- `git add` con rutas explícitas; prettier **solo** sobre los archivos tocados; JSON de i18n con Edit (nunca `sed`); `es.json`/`en.json` que prettier toque solo por fin de línea se restauran con `git checkout`.
- Los tests derivan todo de `@/engine` (costos de era, ids, tiempos): nunca valores copiados.
- Reporte corto: qué hizo, `npm test` y `npm run typecheck`, hash del commit, desvíos del plan y dudas. Sin diffs.
- Reanudar al mismo implementador (SendMessage) para los arreglos de revisión; revisores de solo lectura en paralelo.
- Buscar **errores del plan**, no solo desvíos: este plan no pudo probar nada en el celular.
- Commit con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
