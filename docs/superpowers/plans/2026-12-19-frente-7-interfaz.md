# Fase 6b, frente 7 (interfaz): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que la interfaz se lea mejor y muestre solo lo que importa:

- título de la era tocable, con línea de tiempo;
- recursos en un recuadro que se encoge a tira;
- Singularidades siempre a la vista;
- tarjetas de mejora con resaltado;
- puntos de aviso;
- Constantes bloqueada;
- Ajustes ordenado;
- solo la era en pantalla;
- arreglos menores de las mecánicas.

**Architecture:** todo es interfaz (`src/components`, `src/screens`, `src/store`, `src/i18n`). `src/engine` no se toca. La lógica que no es de dibujo va en funciones puras con tests propios, junto a su pantalla. El colapso de los recursos y de las Singularidades usa un valor compartido de Reanimated, en el que escribe la lista de cada sección y del que lee la cabecera de la hoja. La línea de tiempo es una capa dentro de `MainScreen`, así el canvas sigue vivo detrás.

**Tech Stack:** Expo / React Native 0.88, Reanimated 4 (`scheduleOnRN` de `react-native-worklets`, no `runOnJS`), Zustand, react-i18next 18 (`Trans`), Jest + `@testing-library/react-native` (asíncrono: `await render`, `await rerender`).

**Spec:** `docs/superpowers/specs/2026-12-19-frente-7-interfaz-design.md`. Leelo entero: este plan argumenta desde él y no repite sus porqués. Las maquetas están en `docs/superpowers/specs/prototipos/2026-12-19-frente-7-*.html`.

## Global Constraints

- `src/engine` no se modifica (ni contenido ni lógica). Los tests importan los valores de contenido desde `@/engine`; nunca se escribe a mano un número de contenido.
- Todo texto visible va por i18n en `src/i18n/es.json` **y** `en.json`, con las mismas claves y los mismos placeholders. `{{count}}` está prohibido (está reservado por i18next).
- Los números del juego son `Decimal` y se formatean con `useFormat`.
- Accesibilidad:
  - áreas táctiles de ≥ 48 dp (`hitSlop` si el elemento es más chico);
  - etiquetas en es/en;
  - con `useReducedMotion()`, sin animaciones de desplazamiento ni rebote.
- Jersey 10 no tiene negrita: nunca `fontWeight`.
- Contorno de texto: la sombra dura `hardShadow` existente más el contorno nuevo del Task 12. No se agregan fuentes.
- Prettier (`.prettierrc`): formatear **solo los archivos tocados**. Si prettier toca `es.json`/`en.json` solo por fines de línea, restaurarlos con `git checkout`. Algunos archivos son CRLF: usar Edit, no reemplazos con `\n`.
- Un commit por tarea, con `git add` de rutas explícitas (nunca `-A`). El mensaje en inglés termina con `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (o el modelo que implemente).
- Verificación de cada tarea: `npx jest <archivos de la tarea>` y `npm run typecheck`. Al cerrar el frente: `npm test`, `npx jest --no-cache` y `npm run typecheck`.

## Review Focus

Estos casos los pide el spec pero no los cubre ningún test de una tarea. Para cada uno, el test que lo fija va en la tarea que lo indica:

1. **Cambiar de era en los chips, o de sección, con la lista desplazada.** El recuadro tiene que rearmarse (el valor compartido vuelve a 0) y la tira no puede quedar corrida. Test en Task 10 (`resets the collapse when the era or section changes`).
2. **Universo nuevo tras un Big Crunch.** Constantes sigue abierta, las eras vistas no vuelven a "? ? ?" y la tarjeta de mecánica de la era vieja no aparece en la Cuántica. Tests en Task 1 (`constantsUnlocked after a crunch`, `eraDiscovered uses furthestEra`).
3. **Última era (Tierra viva).** La ficha de la línea de tiempo no tiene "Para la próxima era", y la línea no termina en un tramo mitad sólido, mitad punteado. Test en Task 1 (`nextEraGoal in the last era is null`) y en Task 13.
4. **Mejoras de eras pasadas pagables.** El punto de Mejoras se enciende aunque la era elegida sea otra. Test en Task 1 (`anyUpgradeAffordable counts every era`).
5. **Abrir la línea de tiempo y que empiece una secuencia (o volver de Ajustes).** La capa se cierra y no deja la hoja ni el cosmos sin toques. Test en Task 13 (`closes when a sequence starts`).

---

## Mapa de archivos

| Archivo | Responsabilidad | Tareas |
| --- | --- | --- |
| `src/screens/timeline/timeline-model.ts` (+test) | qué eras están descubiertas, qué página es cada una y lo que falta para la próxima | 1 |
| `src/components/sheet/sheet-locks.ts` (+test) | `constantsUnlocked` | 1 |
| `src/screens/upgrades/upgrade-badge.ts` (+test) | `anyUpgradeAffordable` | 1 |
| `src/components/offline-gains.ts` (+test) | filtrar las ganancias sin conexión por era | 1 |
| `src/screens/universe/mechanic-model.ts` (+test) | qué mecánicas se ven en una era | 1 |
| `src/components/highlight-text.tsx` (+test) | `<hl>…</hl>` → texto amarillo; `stripHighlight` | 2 |
| `src/screens/upgrades/upgrade-row.tsx`, `locked-upgrade-row.tsx` | tarjetas sin "Ya adquirida", "(ahora …)" en línea, resaltado | 3 |
| `src/i18n/es.json`, `en.json`, `i18n.test.ts` | marcas `<hl>` y claves nuevas | 3, 4 y otras |
| `src/components/sheet/section-bar.tsx`, `bottom-sheet.tsx` | punto de Mejoras y Constantes bloqueada | 5, 6 |
| `src/screens/constants/index.tsx`, `constants-locked.tsx` | vista bloqueada | 6 |
| `src/screens/universe/mechanic-cards.tsx`, `index.tsx`, `next-era-row.tsx` | filtro por era, cascada, arreglos de mecánicas y costo de la era bloqueada | 7, 8 |
| `src/components/notice-host.tsx` | aviso sin conexión filtrado | 8 |
| `src/components/sheet/sheet-scroll.ts` | valor compartido del desplazamiento y su reinicio | 10 |
| `src/components/resource-panel.tsx` (reemplaza a `resource-strip.tsx`) | recuadro ↔ tira | 10 |
| `src/components/use-resource-counter.ts` | opción `anchor` | 10 |
| `src/screens/constants/singularity-bar.tsx` | renglón de Singularidades | 11 |
| `src/components/hud.tsx`, `era-title.tsx`, `era-dots.tsx`, `src/theme.ts` | título nuevo | 12 |
| `src/screens/timeline/timeline-overlay.tsx` y `src/store/ui-store.ts` | capa de línea de tiempo | 13 |
| `src/screens/settings/index.tsx`, `settings-fold.tsx` | Ajustes ordenado | 14 |

Las tareas son secuenciales: casi todas tocan `es.json`/`en.json`, que se tipan y se mergean mal en paralelo. La 9 es de investigación y no escribe código de producto.

---

### Task 1: Modelos puros

**Files:**
- Create: `src/screens/timeline/timeline-model.ts`, `src/screens/timeline/timeline-model.test.ts`
- Create: `src/components/sheet/sheet-locks.ts`, `src/components/sheet/sheet-locks.test.ts`
- Create: `src/screens/upgrades/upgrade-badge.ts`, `src/screens/upgrades/upgrade-badge.test.ts`
- Create: `src/components/offline-gains.ts`, `src/components/offline-gains.test.ts`
- Create: `src/screens/universe/mechanic-model.ts`, `src/screens/universe/mechanic-model.test.ts`

**Interfaces (Produces):**

```ts
// timeline-model.ts
export type TimelineState = 'past' | 'current' | 'future';
export type TimelineKey = 'bigBang' | EraId;
export interface TimelinePage { key: TimelineKey; state: TimelineState; discovered: boolean }
export function eraDiscovered(game: GameState, era: EraId): boolean;
export function timelinePages(game: GameState): TimelinePage[];   // 8: bigBang + ERA_IDS en orden
export interface NextEraGoal { era: EraId; resource: ResourceId; current: Decimal; target: Decimal; lockedBy: PermanentUpgradeId | null }
export function nextEraGoal(game: GameState): NextEraGoal | null;   // null en la última era
// sheet-locks.ts
export function constantsUnlocked(game: GameState): boolean;
// upgrade-badge.ts
export function anyUpgradeAffordable(game: GameState): boolean;
// offline-gains.ts
export function gainsForEra(gains: OfflineSummary['gains'], era: EraId): Array<[ResourceId, Decimal]>;
// mechanic-model.ts
export const MECHANIC_UPGRADES: readonly UpgradeId[];   // movida desde mechanic-cards.tsx
export function mechanicsOfEra(owned: readonly UpgradeId[], era: EraId): UpgradeId[];
```

Reglas, todas sacadas del spec:

- **Eras y estados.** La era actual es `currentEra(game.unlocked.eras)` de `@/components/hud-model`. El Big Bang siempre es `past` y `discovered`. Las eras con menor orden que la actual son `past`, y las de mayor orden, `future`.
- **`eraDiscovered`:** la era está en `game.unlocked.eras`, o `ERAS[era].order <= game.prestige.furthestEra`.
- **`nextEraGoal`:** usa `nextEra`/`isEraLocked` de `@/engine` (los mismos que `next-era-row.tsx`). `current` sale de `game.resources[cost.resource]`. `lockedBy` es la permanente de `ERAS[next].unlock` si la era está bloqueada por una (`unlock.type === 'permanentOwned'`); si no, `null`.
- **`constantsUnlocked`:** `game.unlocked.eras.includes('stellar') || game.prestige.crunches > 0`.
- **`anyUpgradeAffordable`:** existe un `id` de `UPGRADE_IDS` que está en `game.unlocked.upgrades`, no está en `game.upgrades` y cumple `canBuyUpgrade(game, id)`.
- **`gainsForEra`:** devuelve las entradas de `gains` cuyo recurso está en `ERA_RESOURCES[era]`, en el orden de `RESOURCE_IDS`.
- **`mechanicsOfEra`:** de `MECHANIC_UPGRADES`, las que están en `owned` y cumplen `UPGRADES[id].era === era`.

- [ ] **Step 1: Escribir los tests que fallan.** Armar los estados con `createInitialState()` de `@/engine` y modificar campos. Tests:
  - `eraDiscovered is true for unlocked eras and false otherwise`
  - `eraDiscovered uses furthestEra` (universo nuevo, solo la Cuántica desbloqueada, `prestige.furthestEra = ERAS.galactic.order` → `galactic` sí, `solar` no)
  - `timelinePages has bigBang then every era in order`: 8 páginas, `[0].key === 'bigBang'`, `.map(p => p.key).slice(1)` igual a `ERA_IDS`
  - `timelinePages marks past, current and future` (con la Solar como actual)
  - `nextEraGoal returns cost resource, current amount and target` (con `ERAS[next].cost` como valores esperados)
  - `nextEraGoal reports the blocking permanent`: buscar en `ERA_IDS` una era con `unlock?.type === 'permanentOwned'` y armar el estado justo antes de ella
  - `nextEraGoal in the last era is null` → `null` con `livingEarth`
  - `constantsUnlocked before and after the stellar era`
  - `constantsUnlocked after a crunch` (`unlocked.eras = ['quantum']`, `crunches = 1` → `true`)
  - `anyUpgradeAffordable is false with nothing unlocked or nothing affordable`
  - `anyUpgradeAffordable counts every era`: una mejora de la Cuántica desbloqueada y pagable, estando en la Solar → `true`
  - `anyUpgradeAffordable ignores owned upgrades`
  - `gainsForEra keeps only the era resources` (ganancias de energía y polvo con era `solar` → solo polvo)
  - `mechanicsOfEra returns only the selected era mechanic` (con las dos mecánicas compradas, la de la Galáctica y la de la Solar)
- [ ] **Step 2: Correr y ver que fallan.** `npx jest src/screens/timeline src/components/sheet/sheet-locks src/screens/upgrades/upgrade-badge src/components/offline-gains src/screens/universe/mechanic-model`. Esperado: FAIL (módulos inexistentes).
- [ ] **Step 3: Implementar las funciones** con las firmas de arriba. En `mechanic-cards.tsx`, reemplazar la constante local por el import de `MECHANIC_UPGRADES` (mismo valor y orden).
- [ ] **Step 4: Correr de nuevo** el mismo comando, más `npx jest src/screens/universe/mechanic-cards` y `npm run typecheck`. Esperado: PASS.
- [ ] **Step 5: Commit.** `feat(ui): pure models for the timeline, sheet locks, upgrade badge, offline gains and era mechanics`.

---

### Task 2: Texto resaltado

**Files:**
- Create: `src/components/highlight-text.tsx`, `src/components/highlight-text.test.tsx`

**Interfaces (Produces):**

```ts
/** Parte un texto en tramos normales y resaltados (`<hl>…</hl>`). Sin anidar; una etiqueta sin cerrar se toma como texto. */
export function highlightParts(text: string): Array<{ text: string; hl: boolean }>;
/** El texto sin las marcas, para etiquetas de accesibilidad. */
export function stripHighlight(text: string): string;
/** `Text` con los tramos `hl` en `colors.number` (mismo tamaño). `style` es el del texto base. */
export function HighlightText(props: { text: string; style?: StyleProp<TextStyle> }): React.JSX.Element;
```

Es un parser propio y mínimo, no `Trans`, porque el texto ya llega traducido e interpolado desde `t()`.

- [ ] **Step 1: Escribir los tests:**
  - `highlightParts splits normal and highlighted runs`: `'La acreción produce <hl>×2</hl>.'` → `[{text:'La acreción produce ',hl:false},{text:'×2',hl:true},{text:'.',hl:false}]`
  - `highlightParts handles several marks and none`
  - `highlightParts treats an unclosed tag as text`
  - `stripHighlight removes the marks`
  - `HighlightText renders the highlighted run in the number color`: buscar por texto `'×2'` y comprobar `color: colors.number` en el estilo aplanado
- [ ] **Step 2:** `npx jest src/components/highlight-text` → FAIL.
- [ ] **Step 3: Implementar.** `HighlightText` es un `<Text style={style}>` con `<Text style={{ color: colors.number }}>` anidados.
- [ ] **Step 4:** el mismo comando → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): highlighted text runs for descriptions`.

---

### Task 3: Tarjetas de mejora

**Files:**
- Modify: `src/screens/upgrades/upgrade-row.tsx`, `src/screens/upgrades/locked-upgrade-row.tsx`, `src/screens/upgrades/index.test.tsx`
- Modify: `src/i18n/es.json`, `src/i18n/en.json`

**Interfaces:**
- Consumes: `HighlightText` y `stripHighlight` (Task 2).
- Produces: la clave `upgrades.nowInline`:
  - es: `"(ahora {{now}})"`
  - en: `"(now {{now}})"`

  `upgrades.now.*` sigue igual: arma `{{now}}`. Hoy da "ahora ×3,2", y desde acá tiene que dar solo el valor, así que también cambian los textos de `upgrades.now.synergy|trace|surge`:
  - es: `"×{{value}}"`, `"{{caught}}/{{limit}} · +{{value}} %"`, `"×{{value}} · {{seconds}} s"`
  - en: los mismos

  Antes de cambiarlos, mirar en `src/screens/upgrade-now.ts` que ninguna otra pantalla use esas claves (grep `upgrades.now`).

Comportamiento:

- **Comprada.**
  - Se borran el bloque `styles.bought` (ícono `CHECK_ICON`, "Ya adquirida" y el renglón `now`) y la clave `upgrades.bought`, en es y en.
  - La descripción se arma como `` `${description} ${t('upgrades.nowInline', { now })}` `` si `now !== ''`. El valor `now` va envuelto en `<hl>` antes de interpolarlo, así sale en amarillo.
  - Borde y sombra verdes, como hoy.
  - `accessibilityLabel` usa `stripHighlight`. Las claves `boughtA11y`/`boughtNowA11y` se quedan.
- **Disponible y bloqueada:** la descripción se dibuja con `HighlightText` (`type.muted`) y su etiqueta usa `stripHighlight`.

- [ ] **Step 1: Ajustar los tests** de `src/screens/upgrades/index.test.tsx`. Usar como modelo los existentes para la comprada y el `now`.
  - `bought card has no bought tag nor check icon`: `queryByText(es.upgrades.bought)` ya no existe (la clave se borra, así que el test usa el literal `'Ya adquirida'`) y `queryByTestId('check-<id>')` es null.
  - `bought card shows the current value in parentheses after the description`: con una mejora de sinergia comprada, el texto contiene `(ahora ×`.
  - `descriptions are read without highlight marks`: ninguna `accessibilityLabel` contiene `<hl>`.
- [ ] **Step 2:** `npx jest src/screens/upgrades` → FAIL.
- [ ] **Step 3: Implementar** lo de arriba. Borrar `src/components/check-icon.ts` si ya nadie lo importa (grep).
- [ ] **Step 4:** `npx jest src/screens/upgrades src/i18n src/screens/upgrade-now` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): upgrade cards drop the bought tag and show the current value inline`.

---

### Task 4: Marcas `<hl>` en las descripciones de mejora

**Files:**
- Modify: `src/i18n/es.json`, `src/i18n/en.json`, `src/i18n/i18n.test.ts`

Qué se marca en cada `upgrade.<id>.description` (solo las mejoras de era, `UPGRADE_IDS`), en es y en en:

- los multiplicadores y porcentajes con su placeholder, p. ej. `<hl>×{{value}}</hl>`, `<hl>+{{value}} %</hl>`;
- los segundos;
- lo que la mejora desbloquea: el nombre del fenómeno, "autocompra" / "autobuy", la mecánica, la ráfaga.

Al menos una marca por descripción. No cambia ninguna otra palabra (el reajuste de textos es posterior).

- [ ] **Step 1: Escribir los tests** en `i18n.test.ts`:
  - `every upgrade description highlights something` (`/<hl>.+?<\/hl>/` en es y en para cada `upgrade.${id}.description`)
  - `highlight tags are balanced everywhere` (en todas las claves, la cantidad de `<hl>` es igual a la de `</hl>` y no hay `<hl>` anidados)

  El test existente "the descriptions do not repeat the number as a word or digit" tiene que seguir pasando: las marcas no llevan dígitos.
- [ ] **Step 2:** `npx jest src/i18n` → FAIL.
- [ ] **Step 3: Marcar los textos.** Editar con Edit, nunca con sed (una vez duplicó claves).
- [ ] **Step 4:** `npx jest src/i18n src/screens/upgrades` → PASS.
- [ ] **Step 5: Commit.** `feat(i18n): highlight what matters in upgrade descriptions`.

---

### Task 5: Punto de aviso en Mejoras

**Files:**
- Modify: `src/components/sheet/section-bar.tsx`, `src/components/sheet/section-bar.test.tsx`, `src/components/sheet/bottom-sheet.tsx`
- Modify: `src/i18n/es.json`, `en.json`. Clave `tabs.upgradesReadyA11y`:
  - es: `"Mejoras, hay una para comprar"`
  - en: `"Upgrades, one is ready to buy"`

**Interfaces:**
- Consumes: `anyUpgradeAffordable` (Task 1).
- Produces: `SectionBar` cambia la prop `constantsBadge: boolean` por `badges: Partial<Record<SheetSection, boolean>>`. El punto se dibuja con `testID={`badge-${section}`}`; el de Constantes conserva `testID="crunch-dot"`, que usan otros tests.

`bottom-sheet.tsx` arma `badges = { constants: crunchUnlocksPurchase(game), upgrades: anyUpgradeAffordable(game) }`, cada uno con su propio selector booleano.

- [ ] **Step 1: Escribir los tests:**
  - `shows the upgrades dot and its label when badges.upgrades`
  - `no upgrades dot otherwise`
  - el test existente del punto de Constantes, adaptado a `badges`
- [ ] **Step 2:** `npx jest src/components/sheet` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/components/sheet` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): dot on Upgrades when one can be bought`.

---

### Task 6: Constantes bloqueada

**Files:**
- Modify: `src/components/sheet/section-bar.tsx` (+test), `src/components/sheet/bottom-sheet.tsx`
- Create: `src/screens/constants/constants-locked.tsx`
- Modify: `src/screens/constants/index.tsx`
- Modify: `src/i18n/es.json`, `en.json`

**Interfaces:**
- Consumes: `constantsUnlocked` (Task 1) y `LOCK_ICON` (`src/components/lock-icon.ts`).
- Produces:
  - `SectionBar` recibe `locked: Partial<Record<SheetSection, boolean>>`.
  - La sección bloqueada se dibuja con opacidad de texto `colors.tabInactive`, el `LOCK_ICON` sobre el ícono y `accessibilityState={{ selected, disabled: false }}`, con la etiqueta `tabs.constantsLockedA11y`. Sigue siendo tocable.

Textos nuevos:

| Clave | es | en |
| --- | --- | --- |
| `constants.locked` | `"Llegá a la {{era}} para desbloquear las Constantes."` | `"Reach the {{era}} to unlock the Constants."` |
| `tabs.constantsLockedA11y` | `"Constantes, bloqueada"` | `"Constants, locked"` |

`{{era}}` es `t('era.stellar.name')` ("Era estelar" / "Stellar Era"), así el texto no repite "Era". No nombra Singularidades ni Big Crunch.

`ConstantsScreen`: si `!constantsUnlocked(game)`, dibuja solo `<ConstantsLocked />`, una tarjeta con borde punteado, el candado y el texto centrado. El punto de Constantes no se muestra mientras está bloqueada.

- [ ] **Step 1: Escribir los tests:**
  - `section-bar.test.tsx`: `locked constants tab keeps working and announces locked`
  - nuevo `src/screens/constants/index.test.tsx`:
    - `shows only the locked message before the stellar era` (no aparece el texto de `constants.singularities`)
    - `shows the screen once stellar is unlocked`
    - `stays open after a crunch`
  - un test que asegure que el texto bloqueado no contiene "Singular" ni "Crunch", en es y en
- [ ] **Step 2:** `npx jest src/components/sheet src/screens/constants` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** el mismo comando → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): Constants tab locked until the stellar era`.

---

### Task 7: Mecánicas: solo su era, cascada continua y arreglos

**Files:**
- Modify: `src/screens/universe/mechanic-cards.tsx`, `src/screens/universe/index.tsx`, `src/screens/universe/mechanic-cards.test.tsx`, `src/screens/universe/index.test.tsx`
- Modify: `src/i18n/es.json`, `en.json`

**Interfaces:**
- Consumes: `mechanicsOfEra`, `MECHANIC_UPGRADES` (Task 1) y `useSelectedEra`.
- Produces: `MechanicCards({ era, startIndex }: { era: EraId; startIndex: number })`. `UniverseScreen` calcula los índices de una sola serie:
  - mecánicas: `0..m-1`;
  - generadores: `m..`;
  - proyectos;
  - próxima era.

  Hoy los generadores empiezan en 0 y repiten la demora de las mecánicas.

Comportamiento:

1. **Filtro por era.** Se muestran solo `mechanicsOfEra(owned, era)`, con la era elegida en los chips.
2. **Fusionar.** Tras una fusión lograda, el botón ignora toques durante `MERGE_LOCK_MS = 500` (un `useRef` con la hora de la última fusión, comparado en `onPress`). No suena ni cuenta como fallo.
3. **Órbita.** Hoy tocar el lado actual no hace nada y tocar el otro lado durante la espera da error. Pasa a: cualquier toque que no mueve la órbita (el lado actual en cualquier momento, o el otro lado durante la espera) da `feedback.buyFailed()` y `kick(false)`. Antes de cambiarlo, confirmar este diagnóstico leyendo `onMove` y `moveOrbit` del store. Si el comportamiento es otro, reportarlo en vez de adivinar.
4. **Presión llena** (`v.percent === 100`):
   - la tarjeta usa borde `colors.number` y un brillo (`boxShadow` con ese color; sin animación con movimiento reducido);
   - debajo del medidor aparece `mechanic.pressure.full`: es `"Llena · no sube con el juego cerrado"` / en `"Full · it doesn't build up while the game is closed"`;
   - el botón queda listo, como hoy.

- [ ] **Step 1: Escribir los tests:**
  - `shows only the mechanic of the selected era` (con las mecánicas de la Galáctica y la Solar compradas: con la Solar elegida no aparece el nombre de la galáctica; con la Galáctica elegida, sí)
  - `merge ignores a second tap within the lock` (dos `fireEvent.press` seguidos con fusiones posibles → `stats.merges` sube 1)
  - `orbit tap on the current side gives the failed feedback` (mock de `@/audio` `feedback.buyFailed`)
  - `pressure card shows the full note at 100 %`
  - `generators continue the cascade after the mechanic cards`: el primer `GeneratorRow` recibe `index === número de mecánicas`; mockear `GeneratorRow` para leer la prop
- [ ] **Step 2:** `npx jest src/screens/universe` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/screens/universe` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): each era shows only its own mechanic, plus merge, orbit and pressure fixes`.

---

### Task 8: Próxima era bloqueada con costo, y aviso sin conexión de la era actual

**Files:**
- Modify: `src/screens/universe/next-era-row.tsx`, `src/screens/universe/next-era-row.test.tsx`
- Modify: `src/components/notice-host.tsx`, `src/components/notice-host.test.tsx`

**Interfaces:**
- Consumes: `gainsForEra` (Task 1) y `currentEra` de `@/components/hud-model`.

Comportamiento:

- **Fila de la próxima era bloqueada por una permanente:** además de `need`, muestra el costo con el texto existente `nextEra.buy` en un renglón `type.muted`, sin botón. Su etiqueta de accesibilidad suma el costo.
- **`OfflineBody`:** la lista sale de `gainsForEra(summary.gains, currentEra(game.unlocked.eras))`, con el estado del store al dibujar. Si queda vacía, va `offline.nothing`, como hoy. Los renglones de eras nuevas e hitos no cambian.

- [ ] **Step 1: Escribir los tests:**
  - `locked next era row also shows its cost`
  - `offline summary lists only the current era resources` (ganancias en energía y en un recurso de la era actual; la energía no aparece)
  - `offline summary says nothing when only old eras gained`
- [ ] **Step 2:** `npx jest src/screens/universe/next-era-row src/components/notice-host` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** el mismo comando → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): locked next era shows its cost; offline summary only lists the current era`.

---

### Task 9: Investigar la tira corrida a la izquierda (sin código de producto)

**Skill:** `superpowers:systematic-debugging`. **Modelo:** opus.

El autor ve, a veces, la tira de recursos (`src/components/resource-strip.tsx`) corrida hacia la izquierda, fuera de pantalla. No sabe en qué casos.

Hipótesis a confirmar o descartar: el `ScrollView` horizontal conserva su `contentOffset` cuando cambian los `ids` (otra era en los chips, un recurso que aparece) y queda desplazado más allá del contenido nuevo, más corto. Otras sospechas:

- el `Animated.View` con `bumpStyle` (escala 1,3) al recibir producción;
- el `opacity`/`pointerEvents` de `contentStyle` en la hoja;
- `onLayout` de `useResourceCounter`.

- [ ] **Step 1: Leer** el código implicado y reproducir en Jest si se puede: render, desplazar, cambiar la era y medir `contentOffset`/`scrollTo`. Si no se puede, dejar escrito qué probaría el autor en el celular.
- [ ] **Step 2: Escribir la causa** (o las candidatas, con su evidencia) y la regla que tiene que cumplir la tira nueva de la Task 10, en la sección "Hallazgos de la Task 9" al final de este plan. Commit solo del plan: `docs: findings on the shifted resource strip`.

---

### Task 10: Recuadro de recursos que se encoge a tira

**Files:**
- Create: `src/components/sheet/sheet-scroll.ts`
- Create: `src/components/resource-panel.tsx`, `src/components/resource-panel.test.tsx`
- Delete: `src/components/resource-strip.tsx` (reemplazado)
- Modify: `src/components/sheet/bottom-sheet.tsx`, `src/components/sheet/bottom-sheet.test.tsx`
- Modify: `src/components/use-resource-counter.ts`
- Modify: `src/screens/universe/index.tsx`, `src/screens/upgrades/index.tsx`

**Interfaces (Produces):**

```ts
// sheet-scroll.ts
export const sheetScrollY: SharedValue<number>;               // makeMutable(0), como visual-bus.ts
export const COLLAPSE_DISTANCE = 60;                          // dp de desplazamiento para colapsar del todo
/** Progreso 0..1 del colapso (worklet). */
export function collapseProgress(scrollY: number): number;   // clamp(scrollY / COLLAPSE_DISTANCE, 0, 1) con smoothstep
/** Handler para Animated.ScrollView de cada lista de la hoja. */
export function useSheetScrollHandler(): ScrollHandlerProcessed;   // useAnimatedScrollHandler que escribe sheetScrollY
export function resetSheetScroll(): void;                     // sheetScrollY.set(0)
// resource-panel.tsx
export function ResourcePanel({ era }: { era: EraId }): React.JSX.Element | null;
// use-resource-counter.ts: nueva opción
interface Options { tutorial?: boolean; inSheet?: boolean; anchor?: boolean /* default true */ }
```

Comportamiento (spec §3 y la maqueta animada `2026-12-19-frente-7-recursos.html`):

- **Orden en la cabecera de la hoja**, para Generar y Mejoras: chips de era (`EraSelector`) y después `ResourcePanel`. Hoy el orden es el inverso.
- **Recursos.** Los mismos ids que hoy: `stripResources(visibles de la era elegida, héroe)` de `hud-model.ts`.
- **Recuadro** (progreso 0): una columna, un renglón por recurso con el nombre a la izquierda, la cantidad (`colors.number`) y el ritmo (`colors.amount`, texto `resourceBar.rate`). Fondo `colors.scrim`, borde `colors.border` de 2 dp y `radius.md`.
- **Tira** (progreso 1): las fichas de hoy, con nombre, cantidad y ritmo, en un `ScrollView` horizontal. Aplicar la regla de la Task 9.
- **Animación** (hilo de UI, `useAnimatedStyle` sobre `collapseProgress(sheetScrollY.get())`):
  - el alto del contenedor interpola del alto medido del recuadro al alto de la tira;
  - el recuadro va de `opacity` 1→0 y `scaleY` 1→0,4 con origen arriba;
  - la tira va de `opacity` 0→1 desde el 35 % del progreso, con `translateY` 6→0.
  - Con movimiento reducido, salto al cruzar 0,5.
- **Anclas y accesibilidad.** Un `useAnimatedReaction` que cruza 0,5 avisa a JS (`scheduleOnRN`) para poner `collapsed` en un `useState`. Con eso:
  - los renglones del recuadro usan `useResourceCounter(id, { inSheet: true, anchor: !collapsed })`;
  - las fichas, `anchor: collapsed`;
  - la forma oculta lleva `importantForAccessibility="no-hide-descendants"` y `pointerEvents="none"`.

  `anchor: false` en `useResourceCounter` no llama a `setAnchor` (y limpia el suyo si lo tenía).
- **Las listas.** `UniverseScreen` y `UpgradesScreen` pasan a `Animated.ScrollView` con `onScroll={useSheetScrollHandler()}` y `scrollEventThrottle={16}`.
- **Reinicio.** `bottom-sheet.tsx` llama a `resetSheetScroll()` en un efecto cuando cambian `sheet.section` o la era elegida. Las listas se remontan al cambiar de sección, y el `ScrollView` de la era vuelve arriba con `key={era}`.
- **Hoja baja.** La medida de la hoja baja (`topHeight`) sigue sin incluir chips ni panel, igual que hoy.

- [ ] **Step 1: Escribir los tests.** Mockear Reanimated como lo hacen los tests existentes de la hoja; si hace falta, `jest.mock('react-native-worklets', ...)`.
  - `resource-panel.test.tsx`:
    - `lists every strip resource with amount and rate in the box` (con los nombres de `es.resource.*`)
    - `hides the box from accessibility once collapsed` (forzar `sheetScrollY.set(COLLAPSE_DISTANCE)` y disparar la reacción, o probar `collapseProgress` y el `collapsed` por separado)
    - `collapseProgress is 0 at the top, 1 past the distance and monotonic`
  - `bottom-sheet.test.tsx`:
    - `puts the era chips before the resource panel`
    - `resets the collapse when the era or section changes` (`sheetScrollY.set(40)`, cambiar la sección → `sheetScrollY.get() === 0`)
- [ ] **Step 2:** `npx jest src/components` → FAIL.
- [ ] **Step 3: Implementar.** Borrar `resource-strip.tsx` y actualizar sus mocks en los tests (grep `resource-strip`).
- [ ] **Step 4:** `npx jest src/components src/screens` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): resource box in the sheet that folds into the strip while scrolling`.

---

### Task 11: Singularidades a la vista en Constantes

**Files:**
- Create: `src/screens/constants/singularity-bar.tsx`, `src/screens/constants/singularity-bar.test.tsx`
- Modify: `src/screens/constants/index.tsx`, `src/components/sheet/bottom-sheet.tsx`
- Modify: `src/i18n/es.json`, `en.json`

**Interfaces:**
- Consumes: `sheetScrollY`, `collapseProgress`, `useSheetScrollHandler` (Task 10) y `canBigCrunch`/`singularityGain` de `@/engine`.
- Produces:
  - `SingularityBar({ onGoToCrunch }: { onGoToCrunch: () => void })`, en la cabecera de la hoja cuando `sheet.section === 'constants'` y Constantes está desbloqueada.
  - `ConstantsScreen` pasa a `Animated.ScrollView` con el handler. Expone el regreso arriba con un `ref` y `scrollTo({ y: 0 })`, a través de un registro de módulo `setConstantsScrollToTop(fn)` en el mismo `singularity-bar.tsx`.

Textos nuevos:

| Clave | es | en |
| --- | --- | --- |
| `constants.barBalance` | `"✦ {{value}} Singularidades"` | `"✦ {{value}} Singularities"` |
| `constants.barCrunch` | `"Big Crunch: +{{value}} ▸"` | igual |
| `constants.barCrunchA11y` | `"Ir al Big Crunch, ganás {{value}} Singularidades"` | `"Go to the Big Crunch, you gain {{value}} Singularities"` |

Comportamiento: en progreso 0 la barra está oculta (alto 0, opacidad 0), porque la tarjeta del Big Crunch está a la vista; en progreso 1 se ve entera. La parte de la derecha aparece solo si `canBigCrunch`.

- [ ] **Step 1: Escribir los tests:**
  - `shows the balance`
  - `shows the crunch shortcut only when a crunch is available`
  - `pressing the shortcut scrolls the list to the top` (mock de la función registrada)
- [ ] **Step 2:** `npx jest src/screens/constants` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/screens/constants src/components/sheet` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): singularities stay visible while scrolling Constants`.

---

### Task 12: Título de la era

**Files:**
- Create: `src/components/era-title.tsx`, `src/components/era-dots.tsx`, `src/components/era-title.test.tsx`
- Modify: `src/components/hud.tsx`, `src/theme.ts`, `src/store/ui-store.ts`
- Modify: `src/i18n/es.json`, `en.json`

**Interfaces:**
- Consumes: `timelinePages` (Task 1).
- Produces:
  - `theme.ts`: `outline: TextStyle`, el contorno de 1 dp. En Android se logra con `textShadowRadius` 1 y desplazamiento 0, combinado con `hardShadow` en una capa de texto duplicada si hace falta. El builder elige la técnica y la documenta en el archivo. También `type.eraTitle = { ...type.heading, fontSize: 26 }` (heading es 22; el spec pone como techo +4).
  - `EraDots({ pages, size }: { pages: TimelinePage[]; size: 'small' | 'large' })`: puntitos. Pasadas en `textMuted`, actual en `accent` y más grande, futuras en `border`; todos con aro `colors.shadow` de 2 dp. En el título se muestran solo las 7 eras (sin el Big Bang). La línea de tiempo usa las 8 páginas.
  - `ui-store.ts`: `timelineOpen: boolean`, `setTimelineOpen(open: boolean)`. `contemplationBlocked` devuelve `true` si `timelineOpen`. Agregarlo a `resetUiStore`.
  - `EraTitle`: un `Pressable` con barra izquierda `borderLeftWidth: 4`, `borderLeftColor: colors.accent` y `paddingLeft: spacing.sm`. Adentro:
    - el nombre (`type.eraTitle` + `outline`) seguido de `" ▸"` en `colors.accent`;
    - los años (`hud.sinceBigBang`, en blanco con `outline`, tamaño de `type.muted`);
    - `EraDots`.

    Al tocarlo, `setTimelineOpen(true)`. El área es de ≥ 48 dp de alto. `accessibilityRole="button"` y etiqueta `hud.eraA11y`:
    - es: `"{{era}}, {{time}}. Abrir la línea de tiempo"`
    - en: `"{{era}}, {{time}}. Open the timeline"`
- `hud.tsx`: reemplaza `EraTitle` y `UniverseClock` por el componente nuevo. El HUD sigue siendo `box-none`, y fuera del título los toques pasan al cosmos. `Hero` sigue debajo.

- [ ] **Step 1: Escribir los tests:**
  - `era title opens the timeline` (press → `useUiStore.getState().timelineOpen === true`)
  - `era title label names the era and the time`
  - `dots mark past, current and future eras` (con testIDs `era-dot-<id>` y su estado)
  - `contemplation is blocked while the timeline is open` (en `ui-store.test.ts`, si existe; si no, en el test nuevo)
- [ ] **Step 2:** `npx jest src/components/era-title src/store` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/components src/store src/screens/main` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): bigger tappable era title with the timeline dots`.

---

### Task 13: Línea de tiempo

**Files:**
- Create: `src/screens/timeline/timeline-overlay.tsx`, `src/screens/timeline/timeline-overlay.test.tsx`
- Modify: `src/screens/main/index.tsx`, `src/screens/main/index.test.tsx`
- Modify: `src/i18n/es.json`, `en.json`, `src/i18n/i18n.test.ts`

**Interfaces:**
- Consumes: `timelinePages`, `nextEraGoal` (Task 1), `EraDots` (Task 12), `timelineOpen`/`setTimelineOpen` (Task 12) y `useFormat`.
- Produces: `TimelineOverlay()`, que no dibuja nada si `!timelineOpen`.

Textos nuevos (es/en):

- `timeline.back`: `"◂ Atrás"` / `"◂ Back"`.
- `timeline.bigBang.name`: `"Big Bang"`.
- `timeline.bigBang.time`: `"0 s"`.
- `timeline.bigBang.summary` y `timeline.<eraId>.summary` para las 7 eras: una oración clara, que el builder redacta (p. ej. Solar: "Nace el Sol y el polvo se junta en planetas."). Sumar estas claves a `contentKeys` en `i18n.test.ts`.
- `timeline.unknownName`: `"? ? ?"`.
- `timeline.unknownSummary`: `"Todavía no llegaste acá."` / `"You haven't got here yet."`.
- `timeline.next`: `"Para la próxima era: {{target}} de {{resource}} ({{current}}/{{target}})"` / `"For the next era: {{target}} {{resource}} ({{current}}/{{target}})"`.
- `timeline.nextLocked`: reusar el texto de `nextEra.locked`.
- `timeline.pageA11y`: `"{{name}}, {{time}}. {{summary}}"`.
- `timeline.dotA11y`: `"Ir a {{name}}"` / `"Go to {{name}}"`.

Comportamiento (spec §2 y la maqueta `2026-12-19-frente-7-linea-tiempo.html`; **los puntitos van abajo y no hay título**):

- **Ubicación en `MainScreen`:** se renderiza después de la vista con HUD y hoja y antes de `SkipLayer`/`FxLayer`/`CrtOverlay`.
- **Velo.** Una vista a pantalla completa (`StyleSheet.absoluteFill`) con un degradado: `colors.shadow` al 55 % arriba y al 85 % abajo. Puede ser con dos vistas o `experimental_backgroundImage`; el builder elige y no agrega dependencias. Captura todos los toques.
- **Botón "◂ Atrás"** arriba a la izquierda, bajo el inset superior, con ≥ 48 dp.
- **Atrás de Android:** `BackHandler` cierra la capa mientras está abierta. Se registra en un efecto que depende de `timelineOpen`, así gana sobre el de la hoja.
- **Cinta.** `FlatList` horizontal con `pagingEnabled`, una página por `TimelinePage` y `initialScrollIndex` en la página `current` (con `getItemLayout` por el ancho de la ventana).
- **Cada página tiene:**
  - la fecha arriba (`era.<id>.time` o `timeline.bigBang.time`);
  - el tramo de línea: sólido `textMuted` hasta la actual, punteado `border` después. El de la actual va mitad y mitad, salvo en la última era, que es sólido hasta el nodo y no sigue;
  - el nodo, con los estilos del spec, y "?" en las no descubiertas;
  - el nombre (`era.<id>.name` o `timeline.unknownName`);
  - la ficha: el resumen, o el texto de no descubierta.
- **Ficha de la era actual.** Tiene borde `accent` y, debajo del resumen, `nextEraGoal`. Con `lockedBy`, muestra el texto de bloqueo; si no, `timeline.next` y una barra de `current/target` (con `Decimal`, acotada a 0..1). Si `nextEraGoal` es null, nada.
- **Abajo, `EraDots` con las 8 páginas.** Cada puntito es un `Pressable` con `hitSlop` que hace `scrollToIndex`. El visible queda marcado con un aro blanco.
- **Movimiento reducido:** `scrollToIndex({ animated: false })`.
- **Se cierra sola** si empieza una secuencia (`useUiStore` `sequence !== null`) o si `pathname !== '/'`. Con la capa abierta, la hoja y el HUD no reciben toques porque la capa está encima.

- [ ] **Step 1: Escribir los tests.** Usar como base los mocks de `main/index.test.tsx` y de la hoja.
  - `renders nothing while closed`
  - `opens on the current era page`
  - `undiscovered eras show the mystery name but their time`
  - `current era card shows what the next era needs`
  - `last era card has no next goal`
  - `back button closes`
  - `closes when a sequence starts`
- [ ] **Step 2:** `npx jest src/screens/timeline src/screens/main` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/screens src/i18n` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): timeline from the Big Bang, opened from the era title`.

---

### Task 14: Ajustes ordenado

**Files:**
- Create: `src/screens/settings/settings-fold.tsx`
- Modify: `src/screens/settings/index.tsx`, `src/screens/settings/index.test.tsx`
- Modify: `src/i18n/es.json`, `en.json`

**Interfaces (Produces):** `SettingsFold({ title, tag, children }: { title: string; tag: 'dev' | 'perf'; children: ReactNode })`. Es una sección plegable, cerrada al montar, con un botón de ≥ 48 dp (`accessibilityState={{ expanded }}`) y una etiqueta chica: `DEV` en `colors.amount` o `PERF` en `colors.number`.

Estructura (spec §8 y la maqueta `2026-12-19-frente-7-ajustes.html`):

1. **Lo del jugador.**
   - Idioma.
   - "Sonido y vibración": `settings.feedback` pasa a ese texto en es y a "Sound and vibration" en en. Los cuatro interruptores.
   - Calidad gráfica, con su explicación.
2. **`settings.tools`** ("Herramientas" / "Tools"), con una línea separadora arriba. Solo si `PERF_ENABLED || __DEV__`. Las secciones:
   - **`settings.sectionMeasure`** ("Medición" / "Measurement"), `perf`, solo `PERF_ENABLED`: prueba de rendimiento y medir escenas.
   - **`settings.devPreviews`** (texto: "Ver animaciones" / "Watch animations", sin "(solo desarrollo)"), `dev`. Subtítulos:
     - `settings.groupTransitions` / `groupPhenomena` / `groupUpgrades` / `groupIntro`.
     - Transiciones: en el orden del spec. `DEV_PREVIEWS` se ordena por era; si su orden actual no coincide, se reordena el arreglo en `src/visuals/dev-previews.ts`, sin tocar los specs.
     - Fenómenos: `PHENOMENON_ERAS` y "varios".
     - Mejoras: `IDENTITY_UPGRADE_IDS` y la lente.
     - Intro: prólogo y retomar.

     Los botones son chicos, en filas que se acomodan (`flexWrap`), con texto `type.muted` en `colors.accent`, borde de 2 dp y `hitSlop` para llegar a 48 dp.
   - **`settings.sectionGame`** ("Partida" / "Game"), `dev`: velocidad (`settings.devSpeed` pasa a "Velocidad" / "Speed"), reiniciar tutorial, y reiniciar progreso con borde y texto `colors.bad` y la confirmación de hoy.
   - **`settings.sectionDiagnostics`** ("Diagnóstico" / "Diagnostics"), `dev`: Sentry, tal como hoy.
3. **Lo que se borra:** el texto "(solo desarrollo)" de `settings.devReset`. Las claves que quedan sin uso se borran de es y de en.

- [ ] **Step 1: Escribir o ajustar los tests:**
  - `player settings come first`
  - `tools are hidden in a store build` (con `PERF_ENABLED` falso y `__DEV__` falso; mockear `@/visuals/perf/enabled` y poner `global.__DEV__ = false` en el test)
  - `perf build shows only Measurement`
  - `dev build shows previews, game and diagnostics folded`
  - `opening a fold shows its buttons`
  - `reset progress still asks for confirmation`
- [ ] **Step 2:** `npx jest src/screens/settings` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** `npx jest src/screens/settings src/i18n` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit.** `feat(ui): settings ordered, with folding tool sections per build`.

---

### Task 15: Cierre del frente

- [ ] **Step 1: Verificación completa.** `npm test`, `npx jest --no-cache` y `npm run typecheck`, todo en verde. Pegar el resumen de resultados en el reporte.
- [ ] **Step 2: Documentación.**
  - En `docs/superpowers/plans/2026-12-19-observaciones-prueba-frente-5-parte-2.md`, marcar 1b, 4, 5 y 7 como **Hecho** con el hash del commit.
  - En "Pulido final" de `docs/superpowers/plans/2026-12-14-fase-6b-prompts-frentes.md`, marcar como hecha la línea "Frente 5, parte 1, interfaz".
  - Commit `docs: front 7 closed`.
- [ ] **Step 3: Revisión de cierre** con `superpowers:requesting-code-review` (opus), sobre todo el frente.
- [ ] **Step 4: Avisar al autor qué probar en el celular** (Expo Go con `npm run go`, y la build `perf` para Ajustes):
  - el título sobre la Era cuántica;
  - la línea de tiempo con el cosmos detrás, deslizando y con los puntitos;
  - el recuadro que se encoge, en Generar y Mejoras, cambiando de era con la lista desplazada;
  - la tira, que no debería quedar corrida;
  - el renglón de Singularidades;
  - el punto de Mejoras;
  - Constantes bloqueada (reiniciar progreso);
  - la presión llena y Fusionar con doble toque;
  - Ajustes en Expo Go y en `perf`.

---

## Hallazgos de la Task 9

Investigado el 19/12/2026 con `superpowers:systematic-debugging`, sin tocar código de producto.

### Causa raíz (confirmada leyendo el código nativo de RN 0.88)

El `ScrollView` horizontal de Android **no recorta su desplazamiento cuando el contenido se achica**. El vertical sí. La tira conserva el mismo `ScrollView` durante toda la partida, así que si el jugador la había corrido a la derecha y después el contenido queda más angosto, `scrollX` queda más allá del final y la tira se ve corrida a la izquierda, a veces del todo fuera de pantalla.

Evidencia:

- `node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/views/scroll/ReactHorizontalScrollView.kt:1529-1551`: `onLayoutChange` del contenido solo corrige la posición en RTL (`adjustPositionForContentChangeRTL`); en LTR solo emite el evento.
- `ReactScrollView.kt:1193-1215` (el vertical): ante el mismo evento, si `scrollY > maxScrollY` hace `scrollTo(scrollX, maxScrollY)`. Es exactamente el recorte que le falta al horizontal.
- `ReactHorizontalScrollView.kt:490-529`: el único otro recorte (`scrollTo(scrollX, …)`, que en `HorizontalScrollView` se ajusta al ancho del hijo) ocurre en el `onLayout` **del propio ScrollView**, que solo corre si cambia su marco. El marco de la tira (ancho de la hoja, alto fijo) no cambia cuando cambian las fichas.
- `src/components/resource-strip.tsx:27-35`: el `ScrollView` no tiene `key`, ni `ref`, ni `onContentSizeChange`; nadie lo devuelve a 0 ni lo recorta.
- `src/components/sheet/bottom-sheet.tsx:257-266`: la tira está en la misma posición del árbol para Generar y Mejoras, y con la hoja baja solo se desvanece (`contentStyle`), no se desmonta. Sobrevive a cambios de era en los chips, de sección y de altura.
- Reproducción en Jest (descartable, no commiteada): con un `ScrollView` espía, `ResourceStrip` con `era` stellar → nucleosynthesis → quantum registra `render:2 mount render:2 render:1` y ningún `unmount`: una sola instancia cuyo contenido baja de 2 fichas a 1. Jest no tiene el `HorizontalScrollView` nativo, así que el desplazamiento en sí no se puede medir ahí.

Cuándo se achica el contenido (los "a veces" del autor):

1. **Cambiar de era en los chips** a una con menos recursos (p. ej. de Estelar a Cuántica): cambian los `ids`. Es el caso que puede dejarla del todo fuera de pantalla.
2. **Gastar o cambiar de formato un número**: las fichas no tienen ancho fijo (`amountBox` es solo `minWidth: 28`, `resource-strip.tsx:81`; el ritmo, `:62`, no tiene mínimo). Comprar algo que baja "1,23 K" a "45", o un ritmo que vuelve a "0/s", achica la ficha y corre la tira unos dp. Es el caso frecuente y parcial.
3. Un recurso que deja de ser visible, o el reinicio por Big Crunch (la hoja no se desmonta).

En todos, solo se nota si antes la tira estaba desplazada a la derecha (hace falta que no entre en el ancho). Un arrastre horizontal la acomoda, porque `overScrollBy` sí recorta al rango nuevo; por eso el error parece pasajero.

### Hipótesis descartadas

- **(b) `bumpStyle` (escala 1,3 y giro).** Es un `transform`: no cambia el layout ni el ancho del contenido. Como mucho una ficha del borde se recorta durante el resorte; no deja nada corrido.
- **(c) `opacity`/`pointerEvents` de `contentStyle`.** No afectan el layout. Lo único que aportan es que la tira no se desmonta con la hoja baja, que ya está contado arriba.
- **(d) `onLayout` de `useResourceCounter`** (`use-resource-counter.ts:102-105`). Solo mide y guarda el ancla (`setAnchor`) y el ancla del tutorial; no escribe estado que cambie el layout ni llama a `scrollTo`.

### Qué no se pudo reproducir y qué probar en el celular

No se pudo medir el `contentOffset` nativo (Jest no lo tiene). Para confirmarlo en el celular (build actual, antes de la Task 10):

1. Con varias eras desbloqueadas, elegir en los chips la era con más recursos, deslizar la tira hasta el final a la derecha y tocar un chip de una era con menos recursos. Esperado con el error: la tira aparece corrida a la izquierda o vacía. Un arrastre corto la devuelve.
2. Con la tira deslizada al final, comprar algo que achique una cantidad ("1,23 K" → "45"). Esperado: se corre unos dp a la izquierda.
3. Control: sin deslizar la tira antes, ninguno de los dos casos debería mostrar el error.

### Regla para la tira nueva de la Task 10

La tira (el `ScrollView` horizontal de `ResourcePanel`) **nunca puede quedar con un desplazamiento mayor que `max(0, anchoContenido − anchoVisible)`**. Concretamente:

1. Guardar `scrollX` (con `onScroll`, `scrollEventThrottle={16}`) y el ancho visible (con `onLayout`).
2. En `onContentSizeChange(w)`: si `scrollX > max(0, w − anchoVisible)`, llamar a `scrollTo({ x: max(0, w − anchoVisible), animated: false })` con un `ref`. Esto cubre los números que cambian de ancho y cualquier cambio de `ids`.
3. Además, `key={era}` **en el `ScrollView` de la tira** (no solo en la lista), para que al cambiar de era en los chips arranque en 0.
4. La cuenta del recorte va en una función pura (p. ej. `clampStripOffset(scrollX, contentWidth, viewportWidth)`) con su test: 0 si entra, el máximo si quedó pasado y sin cambios si está dentro del rango. Más un test de componente que, tras un `scroll` y un `contentSizeChange` más chico, verifique la llamada a `scrollTo` con el valor recortado.

El recuadro (columna vertical, sin desplazamiento) no tiene este problema.

### ¿El diseño de la Task 10 cubre la causa?

**Task 10 design covers the cause: PARTIAL.**

- Lo que tiene no alcanza: `resetSheetScroll()` reinicia el desplazamiento **vertical** de la lista (`sheetScrollY`), no el horizontal de la tira. Y el `key={era}` del plan es el del `ScrollView` de la lista de Generar, no el de la tira. Tampoco cubre el caso 2 (números que cambian de ancho sin cambiar de era), que no depende de la era ni de la sección.
- Cambios que pide en la Task 10:
  - En "Tira (progreso 1)", aplicar la regla de arriba: puntos 1 a 3.
  - Sumar a los tests de `resource-panel.test.tsx` el test puro de `clampStripOffset` y `clamps the strip offset when its content gets narrower`.
  - En el Review Focus 1, aclarar que "la tira no puede quedar corrida" se fija con ese test, no con el de `sheetScrollY`.
  - En la prueba del autor en el celular, repetir los pasos 1 y 2 de arriba con la tira nueva.
