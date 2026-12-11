# Fase 6 — Ajustes y mecánicas: diseño

**Estado:** 2026-12-11. Aprobado por el autor en brainstorming (con la skill `mobile-design` para el layout).

**Documentos que mandan, en este orden:**
1. El spec del MVP (`2026-12-03-cosmogenesis-design.md`) y sus reglas de arquitectura (engine puro, contenido como datos, `Decimal`, i18n).
2. La identidad visual (`2026-12-07-identidad-visual-design.md`): estética "Vacío CRT", paletas, golosina, accesibilidad.
3. Este documento: lo que cambia en la Fase 6.

**Restricción de toda la fase:** todo tiene que funcionar en **Expo Go**. No se agregan dependencias nativas; alcanzan Reanimated, gesture-handler y Skia, que ya están.

## 1. Alcance

| # | Punto | Resumen |
|---|---|---|
| 1 | Intro | Logo "JFG Labs" (placeholder) y tutorial hasta la primera mejora |
| 2 | Prólogo | Big Bang interactivo antes de la Era Cuántica, y versión corta tras cada Big Crunch |
| 3 | Layout | Cosmos a pantalla completa con una hoja inferior translúcida de 3 alturas (D) y modo contemplar (G) |
| 4 | Bug | La tipografía de los recursos crece y empuja las cards |
| 5 | Eras | Se compran con recursos; cada paso tiene su animación propia; cada mejora suma una capa visual a la escena |
| 6 | Umbrales | ×2 de producción al llegar a 10, 25, 50 y 100 unidades de un generador |
| 7 | Arquetipos | Combinaciones de constantes que forman universos con nombre y bono |
| 8 | Calor | Multiplicador de toque con techo mejorable con Singularidades, y ráfaga al rojo vivo |

**Fuera de la fase:** contenido jugable en el prólogo (se evalúa después), el logo definitivo de JFG Labs, interfaz diegética (comprar tocando objetos del cosmos), rendimiento medido (Fase 7).

## 2. Layout: la hoja (punto 3)

### Estructura
- El cosmos ocupa **toda la pantalla** y se puede tocar en cualquier parte libre.
- Arriba flota un **HUD** con los recursos de la era (solo lectura) y el botón de Ajustes.
- **Desaparece la barra de pestañas** de expo-router. Universo, Mejoras, Constantes y Diario pasan a ser **4 secciones de una hoja inferior**: Generar, Mejoras, Constantes, Diario. Cada sección tiene ícono pixel y texto, con 48 dp de alto.
- Los chips de era van en la cabecera de la hoja, debajo de las secciones, con un área táctil de 48 dp.
- Ajustes sigue siendo una pantalla aparte, a pantalla completa.

### Alturas
| Altura | Qué muestra | Uso |
|---|---|---|
| Baja | Solo el asa y los íconos de las 4 secciones, **ninguna card** | Mirar el universo y tocarlo en la zona del pulgar |
| Media (~50 %) | Cabecera y cards | Uso normal: comprar |
| Alta | Cabecera y cards a casi toda la pantalla | Constantes y Diario abren acá |

### Interacción
- Solo la **cabecera** (asa, secciones, chips) arrastra la hoja. Las cards solo scrollean. El cosmos solo recibe toques. Un arrastre nunca compra ni genera energía.
- Todo gesto tiene una alternativa por toque. Tocar el asa alterna entre la altura baja y la media. Tocar una sección la abre: Generar y Mejoras en la altura media (o en la actual si ya es mayor), Constantes y Diario en la alta.
- **Botón atrás de Android:** de la altura alta a la media, de la media a la baja; con la hoja baja, el atrás hace lo normal del sistema.
- Háptica suave al encajar en cada altura. Nada al scrollear.
- El aviso de "Big Crunch disponible" pasa a ser un punto sobre la sección Constantes.

### Aspecto
- La hoja es **translúcida**: su fondo tiene entre 85 y 90 % de opacidad y deja ver el universo muy leve. **Sin desenfoque**: el blur en Android es caro.
- Las cards siguen **sólidas**, para que el texto se lea sobre un fondo animado.

### Modo contemplar (G)
- Tras **~20 s sin tocar nada**, la hoja baja sola a la altura baja. El HUD sigue visible.
- No corre durante el tutorial, el prólogo ni las transiciones.

### Técnica
- La hoja se anima con `translateY` en el hilo de UI (Reanimated) y nunca con `height`. El gesto se arma con gesture-handler.
- Las listas son cortas: alcanza con `ScrollView`.
- La lógica de alturas (estado, transiciones, atrás, temporizador de contemplar) se separa en funciones puras con tests. El componente solo las conecta.
- Las anclas del `layout-registry` (contadores, cosmos) se siguen registrando desde su nueva posición.

## 3. Bug de la tipografía (punto 4)

En la era Estelar, mientras los números crecen, la tipografía también crece y empuja las cards. Se investiga con `superpowers:systematic-debugging` antes de proponer un arreglo.

Hipótesis a confirmar: en `src/components/resource-bar.tsx`, la línea de la tasa no tiene `numberOfLines` y puede pasar a dos líneas cuando se alarga el texto, y además el número usa `adjustsFontSizeToFit`. Las dos cosas cambian el alto de la barra.

**Criterio de aceptación:** el alto de la barra (o del HUD, después del layout) no cambia con el largo de los números. Se cubre con un test.

## 4. Prólogo y Big Bang (punto 2)

### Experiencia
- **Primera partida:** pantalla negra con pocas partículas que titilan y un texto "Tocá" (i18n). Cada toque suma partículas que caen en espiral hacia el centro, con háptica suave y sonido. Un punto de luz en el centro crece y late: es el indicador de progreso, no hay barra.
- Al completar los toques: pausa breve, el punto colapsa, destello blanco, onda expansiva, háptica fuerte y sonido de detonación. La escena se abre a la etapa `plasma` de la Era Cuántica. Entran el HUD y la hoja (en la altura baja) y empieza el tutorial (si corresponde).
- **Tras cada Big Crunch:** la animación actual del crunch termina en la singularidad y se muestra la misma pantalla con menos toques.
- Durante el prólogo no hay HUD ni hoja. Queda el botón de Ajustes, chico.
- Toques: **15 la primera vez, 5 después de un crunch**. Son datos de `engine/content`.
- Accesibilidad: con TalkBack, el punto es un botón con su acción estándar. Con movimiento reducido, sin espiral ni onda: fundido y destello suave.

### Engine y guardado
- `GameState` suma `bigBangDone: boolean`. Mientras sea `false`, `tick` no produce y `simulateOffline` no acredita tiempo.
- Acción pura `igniteBigBang(state)`: pone `bigBangDone = true`. El Big Crunch lo vuelve a `false`.
- El conteo de toques vive en la UI y no se guarda: si se cierra la app a mitad del prólogo, al volver empieza de nuevo.
- El prólogo no da recursos.
- Migración: los guardados existentes quedan con `bigBangDone = true`.

### Sonido
Dos sonidos nuevos generados con `scripts/generate-sounds.ts`: el toque del prólogo y la detonación.

## 5. Eras comprables y transiciones (punto 5)

### Compra
- Las eras dejan de desbloquearse solas al llegar a un umbral: **se compran con recursos**. Así la transición la dispara el jugador y nunca se la pierde (tampoco por el progreso offline).
- Al final de la lista de generadores de la era más nueva aparece una **card "Era siguiente"**, distinta de las demás, con el nombre de la era, su rótulo de tiempo y el costo. Se puede comprar al alcanzar el costo.
- Costos iniciales: los umbrales de hoy (400 hadrones, 15.000 átomos, 1 elemento pesado). Se recalibran en el balance (sección 9).
- En el engine, el desbloqueo de cada era pasa a ser una compra validada por una acción pura (`buyEra`), con el costo definido como datos en `eras.ts`. Puede reusar el patrón de los proyectos.
- Migración: las eras ya desbloqueadas se conservan.
- El caso de `stardust` y la era Planeta, que hoy se cumplen a la vez, se separa solo: primero el hito (la supernova) y después la compra.

### Transiciones
Al comprar una era, la hoja baja sola a la altura baja, el HUD se desvanece y se juega una **animación propia de esa era**, a pantalla completa. Al final entra el título de la era con su rótulo de tiempo cósmico, con fanfarria y háptica fuerte, y vuelven el HUD y la hoja.

| Paso | Animación | Rótulo de tiempo |
|---|---|---|
| Prólogo → Cuántica | El Big Bang (sección 4) | "una millonésima de segundo" |
| Cuántica → Nucleosíntesis | **"El universo se enfría":** el plasma de quarks frena; tríos de quarks de colores se juntan con un chispazo en protones y neutrones; esos pares chocan y se funden en núcleos de helio, con destellos en cadena. La paleta pasa del blanco incandescente al naranja | "3 minutos" |
| Nucleosíntesis → Estelar | **"Edad oscura y primera luz":** el gas se apaga y todo queda casi negro; la gravedad lo arma en filamentos (una telaraña cósmica en trama de píxeles); en los nudos se encienden las primeras estrellas, una por una, cada una con su sonido | "100 millones de años" |
| Estelar → Planeta | **"El disco":** la cámara se acerca a una estrella joven; los restos de la supernova giran y forman un disco; el polvo se agrupa en grumos que chocan y se fusionan en una brasa roja, que se enfría en un planeta rocoso | "9.000 millones de años" |

- Durante el viaje, el rótulo de tiempo cósmico sube rodando desde el de la era anterior.
- Cada animación dura entre **3,5 y 5 s**. **Se puede saltear con un toque.** Con movimiento reducido: fundido de ~0,5 s más el título.
- Reemplazan a la disolución genérica de ~0,9 s. Las animaciones propias de los hitos (`firstHadron`, `lastScattering`, `stardust`, `firstWorld`) se mantienen.
- Los rótulos de tiempo son datos de `content` con su texto en i18n.
- Se arman con lo que ya existe en Skia (shader de escena, partículas, actores).

### Capas visuales por mejora
Cada mejora comprada suma una **capa propia** a la escena de su era, que queda durante todo el universo. Así se nota que se avanza: la era Estelar, por ejemplo, arranca casi negra y se va llenando.

| Era | Mejora | Capa |
|---|---|---|
| Cuántica | Fluctuaciones amplificadas (`strongerFluctuations`) | La espuma del vacío más intensa y burbujeante |
| | Resonancia del vacío (`vacuumResonance`) | Los toques dejan anillos que resuenan y se cruzan |
| | Condensación de quarks (`quarkCondensation`) | Tríos de quarks de colores que flotan |
| | Ligadura de gluones (`gluonBinding`) | Hilos de luz (tubos de gluones) entre chispas cercanas |
| Nucleosíntesis | Cuello de botella del deuterio (`deuteriumBottleneck`) | Pares de partículas que orbitan entre sí |
| | Congelamiento de neutrones (`neutronFreezeOut`) | Algunas partículas se vuelven grises y lentas |
| | Desacople de fotones (`photonDecoupling`) | Rayos de luz que cruzan la escena en línea recta |
| | Enfriamiento cósmico (`cosmicCooling`) | La paleta se enfría y la niebla se aclara |
| Estelar | Inestabilidad de Jeans (`jeansInstability`) | Nubes de gas tenues sobre el negro |
| | Acreción protoestelar (`protostellarAccretion`) | Protoestrellas con un disco chico que brilla |
| | Resonancia de Hoyle (`hoyleResonance`) | Las estrellas ganan variedad de colores |
| | Combustión de helio en capa (`heliumShellBurning`) | Algunas estrellas se inflan como gigantes rojas que laten |
| | Metalicidad (`metallicity`) | Una banda de galaxias lejanas al fondo |
| Planeta | Proceso r (`rProcess`) | Polvo dorado en el disco |
| | Kilonova (`kilonova`) | Destellos lejanos de kilonovas cada tanto |

- Al comprar la mejora, su capa aparece con una animación corta que nace del punto de compra.
- Las capas se **derivan del estado** (mejoras compradas), igual que los actores: después de cargar o de un crunch la escena es la misma, sin guardar nada extra.
- La correspondencia mejora → capa es visual: va en `src/visuals/scene-layers.ts`, como un `Record` exhaustivo sobre los ids de mejoras (si se agrega una mejora sin capa, no compila).
- Cada capa tiene un tope de elementos. La medición fina es de la Fase 7.

## 6. Bonos por umbral (punto 6)

- Al llegar a **10, 25, 50 y 100** unidades de un generador, su producción se multiplica **×2** en cada umbral (×16 con 100). Los umbrales coinciden con las celebraciones y los actores especiales que ya existen.
- Datos en `engine/content`: lista de umbrales con su factor. Agregar umbrales es editar datos.
- La card del generador muestra el próximo bono ("25 → ×2") con una barra de progreso.
- **Criterio de balance:** la mejora tiene que sentirse en el acto ("¡qué bueno!") y "disolverse de a poco": los costos crecen algo más rápido para que, en las compras siguientes, el ritmo vuelva a la línea base. Los objetivos de tiempo del MVP no se acortan (sección 9).

## 7. Arquetipos de universo (punto 7)

### Reglas
- Se evalúan sobre las **constantes activas** del universo actual.
- Hay **como máximo uno activo**. Si una combinación cumple con dos, gana el de mayor prioridad (dato).
- **Solo dan bonos**: los trade-offs ya los ponen las constantes.
- En Constantes, mientras se ajustan los niveles pendientes, se ve en vivo "Esta combinación forma: …". Los no descubiertos aparecen como "???" con un contador ("3 por descubrir").
- Un arquetipo queda **descubierto** al empezar un universo con él activo. Se registra en el Diario con un dato de física (i18n).
- Datos en `engine/content/archetypes.ts`: id, condición sobre niveles, bono (reusando los tipos de efecto existentes donde se pueda) y prioridad.
- `GameState` (prestige) guarda los arquetipos descubiertos. Sobreviven al Big Crunch.

### Los 6 iniciales
Los factores son iniciales; se ajustan en el balance.

| Prioridad | Arquetipo | Condición | Bono |
|---|---|---|---|
| 1 | Universo afinado | G, α y Λ desbloqueadas y todas entre −1 y +1 | Planeta rocoso a mitad de costo |
| 2 | Universo extremo | Todas las desbloqueadas en ±3 | ×1,5 a todo |
| 3 | Gran Colapso | G ≥ +3 y Λ ≤ −2 | ×2 a la formación estelar |
| 4 | Universo de fuego | G ≥ +2 y α ≥ +2 | ×2 a supernovas y elementos pesados |
| 5 | Gran Congelamiento | Λ ≥ +2 y G ≤ −1 | +25 % de eficiencia offline, respetando el tope de la Fase 4 |
| 6 | Universo luminoso | α ≥ +2 y Λ ≥ +1 | ×3 al toque |

Las condiciones sobre una constante bloqueada no se cumplen (su nivel es 0 y no cuenta como desbloqueada).

El afinado no multiplica la era Planeta porque esa era no tiene generadores.

## 8. Calor (punto 8)

### Multiplicador de toque
- El valor del toque se multiplica según el calor del momento, de forma continua: ×1 con calor 0, y el techo actual con calor 1 (interpolación lineal).
- El **techo** sube con una nueva **mejora permanente por niveles**, comprada con Singularidades en Constantes (nombre provisorio: "Forja estelar"). Niveles iniciales: ×1 → ×2 → ×5 → ×10 → ×25 (límite). Costos y factores se ajustan en el balance.
- Hoy cada mejora permanente es de un solo nivel. Se agrega el soporte de **mejoras permanentes con niveles** al contenido y al estado (nivel por id), con su validación y migración.
- `tap(state, heat)` recibe el calor como dato y lo acota a [0, 1]. El calor sigue calculándose en el hilo de UI, como hoy.

### Ráfaga al rojo vivo
- Al llegar el calor a 1 ("¡Al rojo vivo!"), el jugador recibe de golpe **30 s de su producción actual** (todos los recursos), con una animación de explosión hacia los contadores.
- **Enfriamiento de ~60 s** de tiempo de juego antes de que pueda volver a premiar. La celebración visual puede seguir saliendo; el premio no.
- Acción pura `redHotBurst(state)`: valida el enfriamiento con `stats.playTimeSeconds` y guarda el momento de la última ráfaga en el estado.
- Es un extra: el balance no cuenta con él y nadie queda bloqueado por no poder tocar rápido.

## 9. Balance

- El simulador (`npm run balance`) incorpora: eras comprables, umbrales, arquetipos, multiplicador de calor y ráfaga (esta última fuera de la estrategia base, porque es opcional).
- **Objetivos (sin cambios respecto del MVP):** Era 2 en ~10–15 min, primer Big Crunch disponible en ~1–2 h de juego activo, planeta tras varios Big Crunches.
- **Métrica nueva de "pulso":** al cruzar un umbral, cuánto sube el ritmo de compras y en cuántas compras vuelve a la línea base.
- Se recalibran los costos de generadores (crecimiento), mejoras y eras para que nada sea demasiado fácil de comprar.
- Gráficos del reporte con la skill `dataviz`.
- Se resuelven de paso los pendientes menores de balance de la Fase 3 (`DEFAULT_DT`, `CONSTANT_LEVELS` en `targets.ts`, comentarios con "Task 11", primer crunch real en el reporte).

## 10. Intro y tutorial (punto 1)

### Logo
- **"JFG Labs"** en Jersey 10, con un efecto de encendido CRT. Es un placeholder: el logo definitivo se diseña más adelante.
- Aparece **en cada arranque en frío** (no al volver de segundo plano), después del splash nativo. Dura ~1,5 s y se saltea con un toque.
- El texto pasa por i18n, aunque sea un nombre propio.

### Tutorial
Solo en el primer universo, después del Big Bang. Termina al comprar la primera mejora.

| Paso | Texto (i18n) | Señala | Se completa cuando… |
|---|---|---|---|
| 1 | "Tocá el universo para generar energía" | El cosmos | Energía ≥ costo de la primera Fluctuación |
| 2 | "Abrí Generar" | La sección Generar (hoja baja) | La hoja llega a la altura media |
| 3 | "Comprá una Fluctuación cuántica" | El botón de compra de la card | Hay 1 fluctuación |
| 4 | "Ahora produce sola" | La tasa en el HUD | Pasan 3 s o hay un toque |
| 5 | "Juntá energía y abrí Mejoras" | La sección Mejoras (se enciende al alcanzar el costo) | Se abre Mejoras |
| 6 | "Comprá Fluctuaciones amplificadas" | La card de la mejora | Se compra; aparece "¡Listo!" y termina |

- No bloquea: burbuja de texto chica y una flecha pixel que late sobre el objetivo. El resto del juego sigue usable.
- Botón **"Saltar"** siempre visible. Con movimiento reducido, la flecha no late.
- Los pasos son datos con condiciones puras de completado, con tests en Jest. Van en `src/tutorial` (no en el engine, porque dependen también del estado de la UI).
- La flecha se ubica con el `layout-registry`.
- El progreso se guarda en los **ajustes del dispositivo**, no en `GameState`: no se repite tras un crunch y no necesita migración.
- Si al cargar hay una partida con alguna mejora comprada, o con `bigBangDone` puesto por la migración, el tutorial se marca como completado.

## 11. Guardado y migración

- Como todavía no hay jugadores reales, la fase usa **una sola versión nueva de guardado**: `CURRENT_SAVE_VERSION` pasa de 1 a 2, con **una única migración v1 → v2** que cada tarea del engine completa.
- Campos nuevos: `bigBangDone`, eras compradas (el modelo que defina `buyEra`), arquetipos descubiertos, momento de la última ráfaga, niveles de las mejoras permanentes con niveles.
- La migración: `bigBangDone = true`, conserva las eras desbloqueadas, arranca sin arquetipos descubiertos, sin ráfaga previa y con la Forja en el nivel 0.
- `deserialize` completa y filtra los campos nuevos con el mismo criterio de la Fase 4 (ids desconocidos fuera, valores faltantes con su default). Tests de round-trip y de migración desde un guardado v1 real.
- `runtimeVersion`: hoy no está configurado. Si se configura antes de publicar, tiene que reflejar la versión de guardado (pendiente de la Fase 4).

## 12. Testing

- **Engine:** TDD con Jest para `igniteBigBang`, `buyEra`, umbrales, arquetipos (condiciones, prioridad, descubrimiento), `tap` con calor, Forja por niveles y `redHotBurst` (enfriamiento). Invariantes: sin NaN, recursos ≥ 0, nada se produce antes del Big Bang.
- **Persistencia:** migración v1 → v2 y round-trip.
- **Lógica pura de UI:** alturas de la hoja y atrás, temporizador de contemplar, pasos del tutorial, capas por mejora (exhaustivas).
- **Balance:** el simulador cumple los objetivos de la sección 9.
- **Manual en Expo Go:** layout, prólogo, cada transición, capas, tutorial y bug de la tipografía. El autor prueba en su celular al cerrar cada chat.

## 13. Ejecución: 4 chats

Las sesiones de ejecución van en **Sonnet**. Los modelos de los subagentes siguen CLAUDE.md.

| Chat | Contenido | Cómo | Subagentes |
|---|---|---|---|
| **1. Cimientos** | **A — Engine:** Big Bang y eras comprables con la migración → umbrales → arquetipos → calor. **B — Layout** D + G. **C — Bug** de la tipografía | 3 frentes en paralelo (`dispatching-parallel-agents`), cada uno en su worktree; dentro de A, tareas en secuencia (comparten `state`, `actions`, `formulas` y la migración). Merge al final | A: implementación `sonnet`, cumplimiento `haiku`, calidad **`opus`** (migración y prestige). B: implementación `sonnet`, cumplimiento y calidad `sonnet`. C: **`opus`** con `systematic-debugging` |
| **2. Balance y UI de mecánicas** | **A — Balance** (sección 9). **B — UI:** card de era siguiente, progreso de umbral, arquetipos en Constantes y Diario, Forja, ráfaga | 2 frentes en paralelo: el balance solo cambia números en `engine/content`; la UI trabaja en `src/screens` y componentes | Implementación `sonnet`, revisiones `sonnet` |
| **3. Visuales del cosmos** | Prólogo y Big Bang con sonidos → transición Cuántica → Nucleosíntesis → Nucleosíntesis → Estelar → Estelar → Planeta → capas por mejora | En secuencia: todas tocan el renderer y el shader. Skill `frontend-design` | Implementación `sonnet`, revisiones `sonnet`. ⚠️ El autor prueba cada transición en Expo Go |
| **4. Intro, tutorial y cierre** | Logo → tutorial → cierre: revisión de i18n, prueba completa en Expo Go, code review de la fase, actualización de la hoja de ruta | En secuencia | Implementación `sonnet`, calidad del tutorial `sonnet`. Code review de cierre en **`opus`** (sesión en Opus) |

**Dependencias:** el chat 2 necesita el engine y el layout del 1; el 3 necesita el layout y las eras comprables; el 4 necesita todo lo anterior.
