# Fase 2 — Contenido: diseño

- **Fecha:** 2026-12-03
- **Estado:** aprobado por el usuario en brainstorming
- **Base:** spec general `2026-12-03-cosmogenesis-design.md` y hoja de ruta `../plans/2026-12-03-fases-2-5-hoja-de-ruta.md` (sección "Fase 2"). Este documento fija lo que la hoja de ruta dejaba abierto y registra un cambio respecto de ella.

## Decisiones tomadas con el usuario

| Tema | Decisión |
|---|---|
| Hitos | 11 hitos, cada uno con una entrada del Diario (tabla abajo) |
| Tono del Diario | Divulgativo, 2–3 frases, con un dato real concreto (cifra, fecha o nombre) |
| Fin del MVP | Al comprar el Planeta rocoso: pantalla de logro con su entrada del Diario y botón "Seguir jugando"; el universo sigue corriendo |
| Modo desarrollo | Solo en `__DEV__`: selector de velocidad ×1 / ×10 / ×100 en Ajustes, que multiplica el dt del game loop |
| Pantalla Universo | Chips con las eras desbloqueadas arriba (por defecto la más nueva); se muestran solo los generadores de la era elegida |

## Decisiones técnicas

- **Gating por era:** `updateUnlocks` calcula primero las eras y después desbloquea generadores, mejoras y proyectos solo si su era ya está desbloqueada **y** su `unlock` se cumple.
- **Condiciones nuevas:** `{ type: 'eraUnlocked'; era }` y `{ type: 'projectOwned'; project }`.
- **Efecto nuevo de mejora:** `{ type: 'eraMultiplier'; era; factor }`, que multiplica la producción de todos los generadores de esa era.
- **Proyectos:** `content/projects.ts` (`ProjectDef { id, era, cost: { resource, amount }, unlock }`), `state.projects`, `state.unlocked.projects`, `canBuyProject` y `buyProject`. Son de compra única y tienen costo fijo.
- **Hitos:** `content/milestones.ts` (`MilestoneDef { id, era, condition, event?: 'recombination' | 'mvpComplete' }`), `state.milestones` en orden de alcance. `updateProgress(state)` = `updateMilestones(updateUnlocks(state))`, y lo usan `createInitialState`, `tick` y todas las acciones. Misma referencia si no cambia nada.
- **Cambio respecto de la hoja de ruta:** en lugar de `TickResult.reachedMilestones`, una función pura `progressEvents(prev, next) → { eras, milestones }` con lo nuevo entre dos estados. El store la usa tanto después de un tick como después de una acción, porque una compra también puede alcanzar un hito (por ejemplo, el planeta). `TickResult` no cambia.
- **Tolerancia al comprar** (pendiente de la revisión de Fase 1): `canAfford(balance, cost)` acepta `balance ≥ cost · (1 − 1e-9)`; `spend(balance, cost)` resta y limita a ≥ 0.
- **Recursos por era:** `ERA_RESOURCES[era]` (calculado una vez desde el contenido) lista los recursos que cuestan o producen los generadores y proyectos de la era. La barra de recursos muestra la intersección con `visibleResources`.
- **Navegación:** `src/app/_layout.tsx` pasa a ser un Stack; las tabs (Universo, Mejoras, Diario) viven en `src/app/(tabs)/`; `src/app/settings.tsx` es un modal que se abre desde un ícono del header.
- **Estado de UI fuera del engine:** la era elegida vive en `src/store/ui-store.ts` (`null` = seguir la más nueva; se vuelve a `null` cuando se desbloquea una era). La cola de avisos (`notices`) vive en el game store, junto a `game`. La velocidad de desarrollo vive en el ui-store.
- **Avisos:** cada era o hito nuevo encola un aviso. Los hitos con `event` abren un modal (Recombinación: "el universo se vuelve transparente"; `mvpComplete`: pantalla de logro); el resto se muestra como toast.
- **Mejoras:** `upgrades.empty` cuando no hay mejoras disponibles en la era elegida; `upgrades.allBought` cuando ya se compraron todas las de esa era.
- **Idioma:** `setLanguage(lang)` en `src/i18n/index.ts`; se queda en memoria hasta la Fase 4.

## Contenido (valores provisorios; se ajustan en la Fase 3)

| Era (id) | Desbloqueo | Generadores (cuesta → produce) | Mejoras |
|---|---|---|---|
| Cuántica (`quantum`) | siempre | sin cambios | sin cambios |
| Nucleosíntesis y Recombinación (`nucleosynthesis`) | hadron ≥ 100 | `protonCapture` (hadron → hydrogen), `heliumSynthesis` (hydrogen → helium), `recombination` (helium → atom) | ×2 a cada generador + ×2 global de la era |
| Estelar (`stellar`) | atom ≥ 1e3 | `gasCloud` (atom → gas), `stellarCollapse` (gas → star), `tripleAlpha` (star → carbon), `oxygenFusion` (carbon → oxygen), `supernova` (star → heavyElement) | ×2/×3 a generadores + ×2 global de la era |
| Primer planeta rocoso (`planet`) | heavyElement ≥ 1 | proyecto `rockyPlanet` (heavyElement, compra única) | 2 mejoras para `supernova` |

## Hitos y Diario

| # | id | Condición | Evento | Tema de la entrada |
|---|---|---|---|---|
| 1 | `quantumVacuum` | 1 `fluctuation` | | El vacío cuántico (Heisenberg, semillas de galaxias) |
| 2 | `firstQuark` | quark ≥ 1 | | Plasma de quarks y gluones (~10⁻⁶ s, RHIC/LHC) |
| 3 | `firstHadron` | hadron ≥ 1 | | Confinamiento: nacen protones y neutrones |
| 4 | `firstThreeMinutes` | era `nucleosynthesis` | | Nucleosíntesis primordial (~75 % H, ~25 % He) |
| 5 | `firstHelium` | helium ≥ 1 | | Helio primordial como prueba del Big Bang |
| 6 | `lastScattering` | atom ≥ 1 | `recombination` | 380.000 años, ~3.000 K, fondo de microondas |
| 7 | `darkAges` | era `stellar` | | La edad oscura |
| 8 | `firstLight` | star ≥ 1 | | Estrellas de Población III |
| 9 | `hoyleState` | carbon ≥ 1 | | La resonancia de Hoyle (1953) |
| 10 | `stardust` | heavyElement ≥ 1 | | Elementos pesados: supernovas y estrellas de neutrones |
| 11 | `firstWorld` | proyecto `rockyPlanet` | `mvpComplete` | Formación de la Tierra (~4.540 millones de años) |

## Testing

- TDD en todo el engine: condiciones nuevas, gating, `eraMultiplier`, proyectos, hitos, `progressEvents` y tolerancia de compra.
- Las invariantes aleatorias se extienden a proyectos e hitos: las listas desbloqueadas y los hitos son prefijo de la versión siguiente y no hay duplicados.
- Recorrido completo: una estrategia codiciosa simple llega del estado inicial al planeta sin trabarse (no mide tiempos; eso es la Fase 3).
- Store: un hito alcanzado por tick o por acción encola exactamente un aviso.
- i18n: la cobertura se extiende a eras, proyectos e hitos (`journal.<id>.title/body`).
