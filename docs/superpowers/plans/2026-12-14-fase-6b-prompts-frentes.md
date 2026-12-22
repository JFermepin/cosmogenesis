# Fase 6b — Prompts de arranque por frente

Los frentes 1, 2, 5 y 7 ya están en `main` (el autor pidió fusionar `fase-6b` el 19/12/2026, tras probar el frente 7; sin push). Los frentes que quedan (3, 4, 6, sonidos, "Mi universo", pulido final) se trabajan en una rama nueva desde `main`, p. ej. `fase-6b-2`. Donde más abajo dice `fase-6b`, leer esa rama.

Orden (actualizado el 2026-12-22 por pedido del autor: los sonidos van al final porque se adaptan al diseño terminado): **1 → 2 → 5 → 7 → 3 → 8 (todos hechos y en `main`) → (4 ∥ 6) → "Mi universo" (rediseño de la línea de tiempo, con maquetas) → pulido final (incluye las mecánicas con más presencia) → sonidos → cierre de la fase**. El diseño de un frente puede adelantarse mientras se ejecuta el anterior (solo escribe docs); el plan necesita el código del frente anterior ya integrado en `main`.

Cada chat de diseño (Opus) termina con el spec y el plan aprobados, más el prompt del chat de ejecución (Sonnet). Cada chat de ejecución termina con el prompt del chat siguiente.

---

## Chat 1 — Frente 1: plan (Opus)

```
Cosmogenesis, Fase 6b, frente 1 (de manual a automático). Trabajamos en la rama `fase-6b` (no tocar `main`).
Leé `CLAUDE.md`, `docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md` y el spec aprobado
`docs/superpowers/specs/2026-12-14-frente-1-manual-a-automatico-design.md`.

Tarea: `superpowers:writing-plans` para ese spec. Antes de fijar números, resolvé con el simulador
(`npm run balance`, `src/engine/sim`) los puntos marcados [a revisar]: costos y desbloqueos de la escalera
de cada era, valores de los fenómenos y niveles de la mejora de frecuencia, contra los objetivos de la
sección 8 del spec y la línea base del documento de rumbo. Mostrame los números antes de cerrar el plan.

El plan agrupa tareas por frentes paralelizables (engine ∥ visuales del shader ∥ i18n), con código completo
para que las implemente `sonnet`. Si una tarea es larga, ampliala en un archivo aparte
(`...-frente-1-expandido.md`) y commitealo en `fase-6b` antes de crear worktrees.
Al terminar, dame el prompt del chat de ejecución (Sonnet), con las lecciones de subagentes de la memoria.
Hablame en español.
```

## Chat 2 — Frente 1: ejecución (Sonnet)

Lo escribe el chat 1 al cerrar el plan.

---

## Chat 3 — Frente 2: mejoras con identidad (Opus)

```
Cosmogenesis, Fase 6b, frente 2 (mejoras con identidad por era). Rama `fase-6b`.
Leé `CLAUDE.md`, `docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md` (sección "Frente 2" y principios
del género) y el spec del frente 1 (`2026-12-14-frente-1-manual-a-automatico-design.md`), que ya define la
escalera de 4 pasos de cada era. El frente 1 está cerrado y probado en el celular.

Cómo quedó el frente 1 (no cambiar sus números sin mi OK):
- Fenómenos al azar (`src/engine/phenomena.ts`): hasta 3 a la vez, uno por cuadrante, espera media 45 s,
  recompensa de 22 s de producción. Siguen los de la era anterior hasta comprar los de la nueva. El shader
  ya dibuja varios a la vez: el "fenómeno mejorado" tiene que convivir con eso.
- Pestaña Mejoras: se ven todas las de la era desde el principio, en orden fijo (el del contenido);
  bloqueadas con candado y qué falta, compradas en verde con "Ya adquirida". Las nuevas entran en esa lista:
  elegí bien su posición en el contenido. Una condición de desbloqueo nueva necesita su texto en `unlock-hint.ts`.
- Los fenómenos tienen que contrastar con el fondo sin parecerse entre sí, y todo cambio visual va fundido
  con el shader y con su botón en Ajustes > Ver animaciones.
- Balance actual ("caza 1 de 2"): era 2 a 10,8 min, primer crunch 1,19 h, planeta 4,93 h. La guarda del planeta
  es de 4,66 h como mínimo: queda poco margen, y cada mejora que acelere lo consume. La duración final la
  fijan los frentes 5 y 3; si hace falta mover la guarda, mostrame los números antes.

Decidido: 2–3 mejoras extra por era, de cuatro tipos (sinergia, puente entre eras, abaratar, fenómeno
mejorado). Cada mejora deja un cambio permanente y visible en el universo, con una transición breve al
comprarla, fundida con el shader. Los ×2 de generador actuales se quedan.

Tarea: `superpowers:brainstorming` para elegir las mejoras concretas de cuántica, nucleosíntesis y estelar
(las de las eras nuevas se definen en el frente 5 con este mismo molde) y su efecto visual, con maquetas en
el compañero visual (el autor aprueba con maquetas). Después spec y `superpowers:writing-plans`; verificá
el ritmo con el simulador. Al terminar, dame el prompt del chat de ejecución (Sonnet). Hablame en español.
```

## Chat 3b — Frente 2: ejecución (Sonnet)

```
Cosmogenesis, Fase 6b, frente 2 (mejoras con identidad por era): ejecución. Sesión en Sonnet (`/model sonnet`).
Rama `fase-6b`; no tocar `main`. Leé `CLAUDE.md` y el plan
`docs/superpowers/plans/2026-12-15-frente-2-mejoras-con-identidad.md`. Está aprobado: ejecutalo con
`superpowers:subagent-driven-development`, sin rediseñar ni cambiar números.

Lo particular de este plan: el código ya está escrito y probado, en 20 parches de git (dos por tarea) en
`docs/superpowers/plans/2026-12-15-frente-2-parches/`. Se aplican con `git apply --index`, en orden, sin editarlos.
No los leas enteros en la sesión principal: pasales las rutas a los subagentes. Todo va en secuencia en
`fase-6b`, sin worktrees.

- Implementador: un solo `sonnet` para las tareas 1–10, reanudado con SendMessage. Un commit por tarea.
- Cumplimiento: lo comprobás vos con `git apply --check -R` (el comando está en el plan), sin agente.
- Calidad: R1 y R3 con `opus`, R2 y R4 con `sonnet`, de solo lectura. Pedirles errores del plan y opinión de
  diseño, no solo desvíos. Los arreglos van después de la tarea 10, salvo un error que invalide lo que sigue.
- Si un parche no aplica o un resultado no coincide con el esperado: parar y avisarme. Para bugs,
  `superpowers:systematic-debugging` con `opus`.

Lecciones de subagentes para sus prompts:
- `git apply --index` ya deja listo lo que va en el commit. En los arreglos, `git add` con rutas explícitas,
  nunca `-A` ni `.`.
- No correr prettier sobre los parches. En los arreglos, solo sobre los archivos tocados; si cambia otros por
  fines de línea (CRLF), restaurarlos con `git checkout -- <archivo>`. Nunca editar JSON con `sed`.
- Los tests toman los números de `@/engine`. RNTL es asíncrono (`await render(...)`). No hay ESLint.
- La suite completa tarda unos 3 minutos: `timeout` de 600000 ms.
- Reportes cortos, sin diffs. Verificá siempre con `git status`, `git log` y `git show --stat`: más de una vez
  un reporte no coincidió con el repo.
- Si se corta por límite de uso, reanudá al mismo agente con SendMessage.

No cambies los números del frente 1 ni las guardas de balance sin mi OK. Avisame cuando tenga que probar en el
celular, con la lista de la tarea 11 ("si el cosmos queda en blanco, decime"). Al cerrar, dame el prompt del
chat 4 (frente 5). Hablame en español.
```

---

## Chat 4 — Frente 5: eras nuevas (Opus)

```
Cosmogenesis, Fase 6b, frente 5 (eras nuevas y más duración). Rama `fase-6b`, con los frentes 1 y 2 ya
integrados. Leé `CLAUDE.md`, el documento de rumbo (`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`)
y los specs de los frentes 1 y 2.

Decidido: 7 eras: Cuántica → Nucleosíntesis → Estelar → Galáctica (nueva) → Sistema solar (nuevo) →
Planeta (pasa a tener generadores) → Tierra viva (nueva: océanos, química prebiótica, primera célula).
Objetivo de duración: ~15–20 h activas. Cada era nueva trae su escalera de 4 pasos, su fenómeno y sus
mejoras con identidad. Hay que actualizar el reloj cósmico y la cronología.

Cómo quedó el frente 2 (spec `2026-12-15-frente-2-mejoras-con-identidad-design.md`):
- Los tipos de efecto se reutilizan como datos: `generatorSynergy` (sinergias y puentes entre eras),
  `generatorCostGrowth`, `phenomenonEcho`, `phenomenonTrace` y `phenomenonSurge`. Las tres mejoras con identidad
  van al final de las de su era.
- Cada una tiene su capa en `SCENE_LAYERS` y su botón en Ajustes > Ver animaciones. El bloque de uniformes de
  identidad del shader se comparte entre eras: revisar si alcanza para las nuevas.
- Reglas visuales: ninguna se confunde con un fenómeno ni lo tiñe, y no se repiten dibujos de otras escenas.
- Conviene entregar el plan como parches de git verificados tarea por tarea, igual que en el frente 2.

Tarea: `superpowers:brainstorming` (generadores, recursos, fenómeno y visual de cada era nueva, con
maquetas), después spec y `superpowers:writing-plans`. Al terminar, dame el prompt del chat de ejecución
(Sonnet). Hablame en español.
```

---

## Chat 4b — Frente 5, parte 1: ejecución (Sonnet)

```
Cosmogenesis, Fase 6b, frente 5 (eras nuevas), parte 1: ejecución. Sesión en Sonnet (`/model sonnet`).
Rama `fase-6b`; no tocar `main`. Leé `CLAUDE.md` y el plan
`docs/superpowers/plans/2026-12-17-frente-5-parte-1-eras-jugables.md`. Está aprobado: ejecutalo con
`superpowers:subagent-driven-development`, sin rediseñar ni cambiar números.

Lo particular de este plan: el código ya está escrito y probado, en 13 parches de git en
`docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches/`. Se aplican con `git apply --index`, en orden,
sin editarlos. No los leas enteros en la sesión principal: pasales las rutas a los subagentes. Todo va en
secuencia en `fase-6b`, sin worktrees.

- Implementador: un solo `sonnet` para las tareas 1–7, reanudado con SendMessage. Un commit por tarea.
- Cumplimiento: lo comprobás vos con `git apply --check -R` (el comando está en el plan), sin agente.
- Calidad: R2 y R4 con `opus`; R1, R3 y R5 con `sonnet`, de solo lectura. Pedirles errores del plan, no solo
  desvíos. Los arreglos van después de la tarea 7, salvo un error que invalide lo que sigue.
- Si un parche no aplica o un resultado no coincide con el esperado: parar y avisarme. Para bugs,
  `superpowers:systematic-debugging` con `opus`.

Lecciones de subagentes para sus prompts:
- `git apply --index` ya deja listo lo que va en el commit. En los arreglos, `git add` con rutas explícitas,
  nunca `-A` ni `.`. `.claude/settings.json` tiene un cambio mío: no commitearlo.
- No correr prettier sobre los parches. En los arreglos, solo sobre los archivos tocados; si cambia otros por
  fines de línea (CRLF), restaurarlos con `git checkout -- <archivo>`. Nunca editar JSON con `sed`.
- Los tests toman los números de `@/engine`. RNTL es asíncrono (`await render(...)`). No hay ESLint.
- La suite completa tarda unos 3 minutos: `timeout` de 600000 ms.
- Reportes cortos, sin diffs. Verificá siempre con `git status`, `git log` y `git show --stat`: más de una vez
  un reporte no coincidió con el repo.
- Si se corta por límite de uso, reanudá al mismo agente con SendMessage.

Avisame cuando tenga que probar en el celular, con la lista de la tarea 8: los gráficos de las eras nuevas son
provisorios, lo que me importa ahí es el ritmo. Después de mi prueba, dame el prompt del chat 4c (parte 2) con
los ajustes que te haya pedido. El frente 5 se cierra recién con la parte 2: ahí acordate de recordarme las dos
cosas anotadas en "Pulido final" (mecánicas propias para Nucleosíntesis y Estelar, y el repaso gráfico más denso
y más 3D). Hablame en español.
```

## Chat 4c-0 — Estilo visual (Opus)

```
Cosmogenesis, Fase 6b: decisión de estilo visual, antes de la parte 2 del frente 5. Rama `fase-6b`; no tocar
`main`. Leé `CLAUDE.md`, el spec `docs/superpowers/specs/2026-12-16-frente-5-eras-nuevas-design.md`
(secciones 4 y 5) y sus maquetas en `docs/superpowers/specs/prototipos/`.

Quiero ver si se puede mantener la misma estética, escenas y animaciones, pero con un poco más de densidad de
píxeles y usando perspectiva para dar profundidad, como la opción C "Desde adentro" del fondo de la Era solar
(`2026-12-16-frente-5-solar-escena.html`). No es pasar todo a 3D: es tener ese recurso para detalles que hoy
no existen, también en animaciones y transiciones.

Tarea: `superpowers:brainstorming` corto, con maquetas de una era (actual contra una o dos propuestas más
densas y con profundidad) en el compañero visual, y el costo de fluidez en el celular de cada una. Dejá la
decisión como un apartado de estilo en el spec del frente 5. Lo que se elija lo usan las cuatro eras nuevas
desde la parte 2; las tres eras viejas se actualizan en el pulido final. Al terminar, dame el prompt del chat
4c (plan de la parte 2). Hablame en español.
```

---

## Chat 4c — Frente 5, parte 2: plan de los gráficos (Opus)

```
Cosmogenesis, Fase 6b, frente 5 (eras nuevas), parte 2: plan. Rama `fase-6b`, con la parte 1 ya integrada y
probada en el celular. Leé `CLAUDE.md` y el spec aprobado
`docs/superpowers/specs/2026-12-16-frente-5-eras-nuevas-design.md` (secciones 4, 5, 9 y 10, y el apartado de
estilo que dejó el chat 4c-0: perspectiva real en todo, píxel de 3 dp por programa y ajuste de calidad automático). No hace falta rediseñar: las maquetas elegidas están en
`docs/superpowers/specs/prototipos/2026-12-16-frente-5-*.html`.

Tarea: `superpowers:writing-plans` para las escenas, las mejoras visibles, los fenómenos, las transiciones y las
vistas previas de Ajustes de las cuatro eras nuevas. Los sonidos quedan fuera: tienen su propia etapa. Primero la arquitectura de dos programas SkSL,
el píxel por programa y el ajuste de calidad, con la Galáctica completa, con una parada para que yo mida la fluidez en el celular; después las otras tres.
Entregá el plan como parches de git verificados tarea por tarea, igual que en la parte 1.

Provisorio que dejó la parte 1 y hay que reemplazar: `SCENE_IDS` (las cuatro eras usan la escena 3), las paletas
de las eras nuevas, los fenómenos nuevos dibujados como nube y las
transiciones a Galáctica, Solar y Tierra viva, que hoy son una disolución.

Ajustes tras probar la parte 1: ninguno ahora; va por buen camino. Mis retoques quedan para más adelante.

Al terminar, dame el prompt del chat de ejecución (Sonnet). Ese chat, al cerrar el frente, me tiene que recordar
las dos cosas anotadas en "Pulido final". Hablame en español.
```

---

## Chat 4d — Frente 7: interfaz y línea de tiempo (Opus)

```
Cosmogenesis, Fase 6b, frente 7 (interfaz). Rama `fase-6b`, con el frente 5 completo. Leé `CLAUDE.md`, el
documento de rumbo y `docs/superpowers/plans/2026-12-14-fase-6b-prompts-frentes.md` ("Pulido final").

Quiero:
- Que al tocar el nombre de la era se abra una línea de tiempo desde el Big Bang: las eras pasadas, la actual
  y las que faltan, para saber qué viene.
- Rediseñar las tarjetas de mejora, que no me gustan como están.
- Que el texto de la era se note más.
- Reubicar los recursos: donde están hoy me resulta incómodo.
- Que Singularidades aparezca bloqueado desde el inicio, con un mensaje del tipo "llegá hasta la era X para
  verlo".
- Revisar las observaciones de interfaz de la parte 1 del frente 5 anotadas en "Pulido final" (las tarjetas de
  mecánicas tapan los generadores, entre otras).
- Las observaciones de interfaz del autor en `docs/superpowers/plans/2026-12-19-observaciones-prueba-frente-5-parte-2.md`:
  ordenar el menú de Ajustes, mostrar solo la card de mecánica de la era actual, el progreso sin conexión solo con
  los recursos de la era actual y rehacer el "ya adquirida" de las cards (quizá solo la card en verde).

Tarea: `superpowers:brainstorming` con maquetas en el compañero visual, spec y `superpowers:writing-plans`.
Los textos nuevos, claros; el reajuste general de textos viene al final. Al terminar, dame el prompt del chat
de ejecución (Sonnet). Hablame en español.
```

---

## Chat 5 — Frente 3: rebalanceo (Opus)

```
Cosmogenesis, Fase 6b, frente 3 (ritmo y rebalanceo del juego completo). Rama `fase-6b-2` (ya creada desde `main`, que
tiene los frentes 1, 2, 5 y 7; no hagas push). Leé `CLAUDE.md` y el documento de rumbo (`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`).

Objetivos decididos en el frente 5 (reemplazan a las 15–20 h del rumbo): final a 5–8 h activas, La Tierra a
3,5–6 h, 5–8 Big Crunch y nunca más de 30 min sin algo nuevo;
primera era en ~4–5 min y cada era siguiente ~1,5–2× más larga; primera mejora en < 1 min; el toque pierde
peso dentro de cada era; prestige que acelera cada universo. Revisar también si la autocompra debe correr
offline y si el offline queda corto.

Pendientes que dejó el frente 1 (medidos antes de los frentes 2 y 5; volver a medir):
- Con el frente 2: planeta a 4,85 h, cazando 1 de 2 fenómenos. Cazando todos 4,19 h, y con la frecuencia al
  máximo 3,15 h: el juego muy atento acelera mucho.
- El primer crunch disponible quedó a 1,11 h, con solo 0,01 h de margen sobre la guarda (1,1 h).
- Con el frente 2, recuperar el ritmo pide 9 compras tras confinement ×10 y 11 tras heliumSynthesis ×10 (máximo 5).
- Los universos siguientes duraban 34–39 min contra ~206 del primero.
- Los fenómenos estelares tardan 33,5 min desde que se abre la era.
- "Pulse": recuperar el ritmo tras fluctuation ×50 pide 6 compras (máximo 5).

- Con el frente 5, parte 1: final a 6,12 h, 7 crunches, mayor tramo sin novedad 26 min. Pulso nuevo:
  dwarfGalaxy ×25 pide 14 compras.

Tarea: correr `npm run balance` y comparar contra la línea base del rumbo; `superpowers:brainstorming`
sobre qué ajustar (usar la skill `dataviz` para los gráficos del reporte), spec y `superpowers:writing-plans`.
Las guardas de `src/engine/sim/balance.test.ts` se actualizan. Hablame en español.
```

---

## Chat 5b — Frente 8: contenido de la Tierra viva y reafinado del ritmo (Opus)

El frente 3 quedó cerrado el 20/12/2026 con todos los objetivos cumplidos salvo uno: el mayor hueco sin novedad mide 36 min (desde las 4,32 h) y el objetivo es ≤ 30. Está en el último universo, que rejuega ~36 min hasta llegar a la Tierra viva con todos los permanentes ya comprados. El autor decidió no relajar el 30 ni sumar el contenido dentro del frente 3: va en este frente y después se vuelve a afinar.

```
Cosmogenesis, Fase 6b, frente 8 (contenido nuevo para cerrar el hueco sin novedad y reafinar el ritmo). Rama nueva
desde `fase-6b-2` (frente 3 hecho pero sin fusionar a `main`; no hagas push ni merge sin pedirme OK). Leé `CLAUDE.md`,
el rumbo (`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`, línea del frente 3), el spec del frente 3
(`docs/superpowers/specs/2026-12-19-frente-3-ritmo-design.md`) y `docs/balance/report.json` / `npm run balance`.

Problema: el mayor hueco sin novedad es de 36 min desde las 4,32 h (objetivo ≤ 30). Pasa en el último universo antes de
la Tierra viva: ya compraste todos los permanentes (4114 ✦ ganadas contra 3260 ✦ de precio total) y nada nuevo puede
ocurrir hasta llegar a la Tierra viva. La guarda `noveltyGapMinutes` de `src/engine/sim/balance.test.ts` es
`it.failing`: al bajar de 30 se pone roja y hay que pasarla a `it` normal.

Decidido por el autor: no relajar el 30; sumar contenido nuevo (mecánica, hito o desbloqueo) que dé novedad en ese
tramo, y después volver a afinar el ritmo. Pregunta abierta para el brainstorming: qué contenido (el frente 5 pide
preguntar si Nucleosíntesis y Estelar suman una mecánica; puede aprovecharse) y dónde ponerlo (Tierra viva ~4,3–4,9 h
o antes), con su cambio visible en el universo.

Medición base del frente 3 (jugador base): eras 4,6 · 8,1 · 16,8 · 65,5 · 54,8 · 100,7 · 121,1 min (objetivos 4,5 · 8 ·
15 · 62 · 55 · 100 · 120); final 6,19 h; Tierra 3,95 h; primer crunch real 1,02 h (disponible a 0,58 h; rango 1,0–1,5);
8 crunches; atento 0,767 (mínimo 0,75); compra automática por era 0,42–0,69 (< 0,70).

Cuidado: el primer crunch real tiene margen fino (1,02 contra 1,0) por los costos estelares ×2,75 sin redondear
(comentario en `upgrades.ts`); el contenido nuevo puede moverlo. `npm run balance` tarda ~6 min y `npm run balance:tune`
20–60 min: corrélos en segundo plano. Palancas de afinado: `scripts/tune-knobs.ts` y `scripts/balance-tune.ts`.
Pendiente de medir en el celular: autocompra offline de 8 h (Hermes, estimado 0,5–3 s).

Tarea: `superpowers:brainstorming` (con maquetas si hay algo visual), spec, `superpowers:writing-plans`; el plan debe
incluir una tarea final de reafinado con las guardas de `balance.test.ts` (pasar el hueco a `it`). Reglas de
arquitectura de CLAUDE.md (engine puro, Decimal, i18n es/en). Al terminar, dame el prompt del chat de ejecución
(Sonnet). Hablame en español.
```

---

## Chat 6 — Frentes 4 y 6: diario y final (Opus)

```
Cosmogenesis, Fase 6b, frentes 4 (diario progresivo) y 6 (final animado). Creá la rama `fase-6b-6` desde `main`
(tiene los frentes 1, 2, 3, 5, 7 y 8; no hagas push ni merge sin mi OK). Leé `CLAUDE.md` y el documento de rumbo
(`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`). Los valores vigentes del balance están en la última adenda
de `docs/superpowers/specs/2026-12-19-frente-3-ritmo-design.md`.

Tené en cuenta: desde el 22/12 cada era empieza sin fenómenos, y aparecen al comprar la mejora de esa era.

Decidido:
- Diario: ~3–4 entradas por era (~25) más arquetipos; 2–3 rápidas y después espaciadas, ligadas a hitos
  profundos (100 de un generador, la autocompra de la era, cazar 10 fenómenos de la era con
  `prestige.phenomenaCaught`, primer crunch, un arquetipo). Las bloqueadas se ven con pista y barra de
  progreso.
- Final: el planeta se enfría, aparecen los océanos (Tierra azul), acercamiento a la primera célula y el
  reloj cósmico corre hasta hoy. Fundido con el shader; el juego sigue después; se puede volver a ver en
  Ajustes > Ver animaciones.

Tarea: `superpowers:brainstorming` de los dos frentes (el final con maquetas A/B/C en el compañero
visual), un spec por frente y `superpowers:writing-plans`. No comparten archivos: la ejecución puede ir en
paralelo, cada uno en su worktree. Al terminar, dame el prompt del chat de ejecución (Sonnet). Hablame en español.
```

---

## Chat 6b — Frentes 4 y 6: ejecución (Sonnet)

```
Cosmogenesis, Fase 6b, frentes 4 (diario progresivo) y 6 (final animado): ejecución. Sesión en Sonnet
(`/model sonnet`). Rama `fase-6b-6`, ya creada desde `main`. No hagas push ni merge a `main` sin mi OK.
Leé `CLAUDE.md` y los tres planes, que están aprobados; no rediseñes ni cambies números:
1. `docs/superpowers/plans/2026-12-22-frentes-4-y-6-textos-comunes.md` (primero, en `fase-6b-6`)
2. `docs/superpowers/plans/2026-12-22-frente-4-diario.md`
3. `docs/superpowers/plans/2026-12-22-frente-6-final.md`

Ejecutalos con `superpowers:subagent-driven-development`:
- Los textos comunes van solos y commiteados antes que nada: las claves i18n son tipadas y los dos frentes las usan.
- Después, un worktree por frente desde `fase-6b-6` (ramas `fase-6b-6-diario` y `fase-6b-6-final`), con
  `node_modules` enlazado por junction. Los dos frentes en paralelo; dentro de cada uno, las tareas en orden.
- Un implementador `sonnet` por frente, reanudado con SendMessage para las tareas siguientes y los arreglos.
- Los modelos de revisión están en el título de cada tarea. En las de calidad pediles que busquen errores del plan
  y no solo desvíos.
- El shader del final ya está portado y probado en CanvasKit: se copia, no se reescribe (Task 4 del frente 6).
- Al cerrar cada frente, juntalo en `fase-6b-6`. Con los dos adentro: `npx jest --no-cache`, `npx tsc --noEmit`,
  `npm run balance` (tiene que dar lo mismo que antes) y `superpowers:requesting-code-review` con `opus`.
- Si algo no coincide con lo que espera el plan, pará y avisame. Bugs: `superpowers:systematic-debugging` con `opus`.

Para los prompts de los subagentes:
- Pasales el plan por ruta y rango de líneas, no pegado. Reporte corto: qué hicieron, tests, typecheck, hash, dudas.
- `git add` con rutas explícitas, nunca `-A` ni `.`. `.claude/settings.json` está modificado de antes: no lo commitees.
- `npx jest` completo antes de cada commit. Prettier solo sobre los archivos tocados, nunca sobre los JSON de i18n.
- Hay archivos con CRLF: editar con Edit, no con reemplazos que busquen `\n`.
- RNTL es asíncrono en este repo (`await render(...)`). Los módulos puros no importan de archivos que traen Skia.
- Verificá lo que reportan con `git status` y `git log`.
- Al limpiar un worktree: `cmd //c rmdir <wt>\node_modules` ANTES de `git worktree remove --force`. Nunca `rm -rf`
  sobre el junction.

⚠️ Avisame cuando tenga que probar en el celular: cada plan termina con su lista. Para ver el final sin llegar hasta él,
Ajustes > Ver animaciones > "El final" (en Expo Go). Al terminar, dame el prompt del chat de diseño de "Mi universo"
(Opus). Hablame en español.
```

---

## Chat 7b — "Mi universo": ejecución (Sonnet)

```
Cosmogenesis, Fase 6b, "Mi universo" (rediseño de la línea de tiempo): ejecución. Sesión en Sonnet
(`/model sonnet`). Rama `fase-6b-7`, ya creada desde `main`. No hagas push ni merge a `main` sin mi OK.
Leé `CLAUDE.md`, el plan `docs/superpowers/plans/2026-12-22-mi-universo.md` y su spec
`docs/superpowers/specs/2026-12-22-mi-universo-design.md`. Están aprobados: no rediseñes ni cambies textos.
La maqueta aprobada es `docs/superpowers/specs/prototipos/2026-12-22-mi-universo.html`.

Ejecutalo con `superpowers:subagent-driven-development`:
- Dos grupos en paralelo, cada uno en su worktree desde `fase-6b-7` (`node_modules` enlazado por junction):
  Tasks 3 → 4 (gráficos) y Tasks 1 → 2 → 5 (historial, textos y modelo). Al terminar los dos, juntalos en `fase-6b-7`
  y seguí ahí con las Tasks 6 a 9, en orden.
- Un implementador `sonnet` por grupo, reanudado con SendMessage para las tareas siguientes y los arreglos.
- Los modelos de revisión están en el título de cada tarea. En las de calidad pediles que busquen errores del plan
  y no solo desvíos.
- Las escenas ya están portadas y probadas en CanvasKit: se copian, no se reescriben (Task 3).
- Al final: `npx jest --no-cache`, `npx tsc --noEmit`, `npm run balance` (tiene que dar lo mismo que antes) y
  `superpowers:requesting-code-review` con `opus`.
- Si algo no coincide con lo que espera el plan, pará y avisame. Bugs: `superpowers:systematic-debugging` con `opus`.

Para los prompts de los subagentes:
- Pasales el plan por ruta y rango de líneas, no pegado. Reporte corto: qué hicieron, tests, typecheck, hash, dudas.
- `git add` con rutas explícitas, nunca `-A` ni `.`. `.claude/settings.json` está modificado de antes: no lo commitees.
- `npx jest` completo antes de cada commit. Prettier solo sobre los archivos tocados, nunca sobre los JSON de i18n.
- Hay archivos con CRLF: editar con Edit, no con reemplazos que busquen `\n`.
- RNTL es asíncrono en este repo (`await render(...)`). Los módulos puros no importan de archivos que traen Skia.
- Verificá lo que reportan con `git status` y `git log`.
- Al limpiar un worktree: `cmd //c rmdir <wt>\node_modules` ANTES de `git worktree remove --force`. Nunca `rm -rf`
  sobre el junction.

⚠️ Avisame cuando tenga que probar en el celular: el plan termina con la lista. Al terminar, dame el prompt del
chat del pulido final (Opus). Hablame en español.
```

---

## Sonidos (último frente, después del pulido final)

Frente propio. Incluye la banda sonora de "Mi universo" y la parte sonora de las mecánicas con más presencia: esos
frentes dejan solo lo visual. El autor quiere evaluar una herramienta hecha para sonidos (Epidemic Sound, Suno u otra, por MCP).
Antes de usar cualquiera, confirmar que su licencia permita incluir los audios dentro de una app publicada.
Hasta entonces las eras nuevas usan sonidos prestados (`SOUND_ERA` en `src/audio/sound-policy.ts`).

---

## Cierre de la Fase 6b

Después del último chat de ejecución: `superpowers:verification-before-completion` (`npx jest --no-cache`, `npx tsc --noEmit`), `npm run balance` comparado contra la línea base, prueba completa en el celular, revisión de cierre de fase con `opus` y, si al autor le cierra, merge de `fase-6b` a `main`. Después vienen los 8 paquetes con parche de SDK (`npx expo install --check`) y la Fase 7.

## Pulido final (pendientes que dejan los frentes)

Se atienden al final de la fase, todos juntos, con el OK del autor:

- **Reajuste general de textos (pedido del autor):** hay cosas que no se entienden o quedan ambiguas. Se hace con el juego y el progreso completos.
- **Gráficos de las tres eras viejas:** llevarlas al estilo decidido en el chat 4c-0 (spec del frente 5, sección 5, "Estilo"): escenas en unidades del mundo, perspectiva real con cámara, píxel según el nivel de calidad. Hasta entonces quedan en 4 dp.
- **Frente 5, parte 1, textos:** "galaxias enanas" es el nombre del recurso y del generador, y la tarjeta Fusionar cuenta generadores; "Fusión galáctica" (generador) se parece a "Fusionar" (acción); "Memoria planetaria" (permanente) se parece a "Memoria cósmica"; las permanentes nuevas nombran eras que no se vieron.
- **Hecho en el frente 7** (Tasks 7 y 8 del plan; `7a52b60`, `44e2f39`, `fc48203`): mecánicas solo en su era, aviso al tocar la órbita, bloqueo del doble toque en Fusionar, costo de la próxima era bloqueada, nota de presión llena y entrada en cascada continua. **Frente 5, parte 1, interfaz (ver en el frente 7):** las tarjetas de mecánicas se ven en todas las eras y tapan los generadores; la órbita en espera solo suena al tocar el otro lado; un doble toque en Fusionar puede fusionar dos veces; la fila de la Era solar cerrada no muestra el costo; la presión llena no da señal ni avisa que se pausa con el juego cerrado; la entrada en cascada se repite entre tarjetas y generadores.
- **Frente 5, parte 1, balance (ver en el frente 3):** `LADDER_ERAS` (`src/engine/sim/arc.ts`) solo vigila las tres primeras eras.

- **Frente 2, visual (R3/cierre):** la luz de las mejoras (`identityLight`) le resta contraste al foso oscuro de los fenómenos; atenuarla con `clearOfPhenomena` (o aplicarla después del foso) y mover los cúmulos (0,78; 0,3) y (0,72; 0,68), que caen en las zonas donde nacen las nubes. Cambia un visual aprobado: no hacerlo sin OK.
- **Frente 2, visual menor:** las cáscaras de supernova se leen como anillo cuando el fondo se satura (bajar su pico); las cáscaras aparecen sin rampa de entrada; una segunda oleada de poros corta la anterior; los estallidos de fenómenos se tiñen (`clearOfPhenomena` ignora los carriles `a.z = 0`); `zoneAt` asume que la zona ocupa todo el ancho (`idB.w` está libre para `zw`); `writeHalos` aloca un arreglo por cuadro.
- **Frente 2, textos:** "Atrapar una nube…" del brote estelar se confunde con el generador "Nube de gas" (proponer "una nube que colapsa"); la descripción de Reionización se contradice con la recombinación; la tarjeta de Inflación cósmica comprada podría mostrar el crecimiento actual.
- **Frente 2, menores:** el anuncio del brote suena tarde si empieza fuera de la pantalla principal; constantes duplicadas entre el shader y TS (1,05, 2,6, centros de cúmulos); `validate.ts` no acota las trazas a `maxCatches`.
- **Dependencias:** `npx expo-doctor` marca 8 paquetes con versión de parche desactualizada (`npx expo install --check`).
- **Recordárselo al autor al cerrar el frente 5:** Nucleosíntesis y Estelar no tienen mecánica propia (las cuatro eras nuevas sí: fusionar, órbita, presión, crecimiento propio; la cuántica tiene "Al rojo vivo"). Quiere ver cómo queda el juego y decidir si les suma una en un frente aparte.
- **Recordárselo al autor al cerrar el frente 5:** el repaso gráfico de las tres eras viejas ya está decidido (estilo B a 3 dp, con perspectiva; maqueta `2026-12-17-estilo-galactica.html`) y queda para esta etapa.
- **Ajustes del autor** tras sus pruebas en el celular: están en `docs/superpowers/plans/2026-12-19-observaciones-prueba-frente-5-parte-2.md` (siete observaciones, cada una con su destino: interfaz, gráficos de eras viejas y transiciones, fenómenos por era y un error visual del planeta). Se suman las que lleguen.

### Pendientes que deja el frente 7

- El hallazgo de la Task 9 (tira corrida) se confirma en el celular antes/después (pasos 1-2 del plan).
- Fuentes: los glifos ▸ ▾ ✦ en Jersey 10 podrían caer a la fuente del sistema.
- Contraste de la pestaña Constantes bloqueada (`tabInactive`).
- El gradiente `experimental_backgroundImage` del velo y el contorno del título de la era, sin verificar en dispositivo.
- `EraDots` no es `React.memo` (el comentario exagera); la clave del memo de páginas depende de lo que lee `timelinePages`.
- `DASH_COUNT = 30` genera 60 Views por página de la línea de tiempo.
- `scrollTo` animado en Constantes con movimiento reducido.
- `anyUpgradeAffordable` corre `canBuyUpgrade` para todas las mejoras en cada tick del store: medir en un Android lento.

### Observaciones del autor tras probar el frente 7 (19/12/2026)

- **Hecho:** Constantes y Diario abren a media altura (como Generar y Mejoras), no a la alta. `SECTION_MIN_HEIGHT` era una decisión de la Fase 6 sin motivo registrado.
- **Hecho:** el renglón de Singularidades aparece cuando la tarjeta del Big Crunch salió entera de la vista (se mide con `onLayout`), no al empezar a desplazar.
- **Hecho:** al cambiar de sección o de era con el recuadro plegado, la cabecera se despliega animada (220 ms) en vez de saltar.
- **Pendiente, rediseño de la línea de tiempo → "Mi universo" (con maquetas antes de implementar):** sección aparte, no un velo sobre el juego (hoy tapa el botón de atrás y se ve apagada). Centrada, no arriba. Fondo propio de espacio con estrellas, más vida, más detalle y más cosas de cada era. Idea del autor: banda sonora propia. Pasos: brainstorming con maquetas HTML (estilo de `2026-12-17-estilo-galactica.html`) → spec → plan. Afecta `timeline-overlay.tsx`, la ruta/capa en `main/index.tsx` y `ui-store.timelineOpen`; el audio va después, en el frente de sonidos.
- **Pendiente, mecánicas con más presencia (Pulido final / balance de mecánicas):** la ráfaga de producción no indica cada cuánto está disponible el impulso; el ×2 de la era estelar tras tocar un fenómeno es solo un cartelito. Pedido: más ímpetu y vida (indicador de disponibilidad/recarga, feedback visual y sonoro). Extender a las demás mejoras y mecánicas. Las ideas de diseño están bien; es de presentación.

**Lo que dejó "Mi universo" (22/12/2026):**

- **Textos a decidir:** `hud.eraA11y` todavía dice "Abrir la línea de tiempo" (propuesta: "Abrir Mi universo" / "Open My universe"); `myUniverse.unrecorded` con un solo universo dice "De los primeros 1 no quedó registro."; "Chicas" (dato de la Galáctica) puede leerse raro.
- **Confirmar en el celular:** las estrellas saltan al tocar un puntito lejano; posible destello del texto anterior al cambiar de era; una escena que falla en la GPU queda en fondo liso sin reporte.
- **Menores de código:** `unit` usa `deepPixelDp` y no la celda redondeada; el mensaje de error del shader se descarta; `crunches` ≥ 2^53 repetiría número en el historial; las reglas de `historyValid` y `decodeHistory` están duplicadas; renombrar ids de eras o arquetipos obliga a migrar `history`; el costo de validar 200 entradas por tick no está medido; faltan tests de la velocidad del gesto y del segundo arrastre a mitad de viaje; los puntitos miden 42 × 48 dp en 360 (ya pasaba).
- **Spec:** la sección 8 dice que la partida de muestra es "solo en desarrollo"; también sale en el APK `perf`.
- **`docs/balance/report.*` estaba viejo antes de esta rama:** `npm run balance` lo modifica aunque el balance no cambie.
