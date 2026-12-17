# Fase 6b — Prompts de arranque por frente

Todo se trabaja en la rama **`fase-6b`**: `main` queda con el MVP y no se toca. Se fusiona a `main` recién al final de la fase, después de probar todo en el celular y de la revisión de cierre.

Orden: **1 → 2 → 5 → 3 → (4 ∥ 6)**. El diseño de un frente puede adelantarse mientras se ejecuta el anterior (solo escribe docs); el plan necesita el código del frente anterior ya integrado en `fase-6b`.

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

## Chat 5 — Frente 3: rebalanceo (Opus)

```
Cosmogenesis, Fase 6b, frente 3 (ritmo y rebalanceo del juego completo). Rama `fase-6b`, con los frentes
1, 2 y 5 integrados. Leé `CLAUDE.md` y el documento de rumbo (`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`).

Objetivos decididos: ~15–20 h activas al final (la primera vida), ~4–7 días reales con 1 h por día;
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

Tarea: correr `npm run balance` y comparar contra la línea base del rumbo; `superpowers:brainstorming`
sobre qué ajustar (usar la skill `dataviz` para los gráficos del reporte), spec y `superpowers:writing-plans`.
Las guardas de `src/engine/sim/balance.test.ts` se actualizan. Hablame en español.
```

---

## Chat 6 — Frentes 4 y 6: diario y final (Opus)

```
Cosmogenesis, Fase 6b, frentes 4 (diario progresivo) y 6 (final animado). Rama `fase-6b`, con los frentes
1, 2, 5 y 3 integrados. Leé `CLAUDE.md` y el documento de rumbo (`docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`).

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

## Cierre de la Fase 6b

Después del último chat de ejecución: `superpowers:verification-before-completion` (`npx jest --no-cache`, `npx tsc --noEmit`), `npm run balance` comparado contra la línea base, prueba completa en el celular, revisión de cierre de fase con `opus` y, si al autor le cierra, merge de `fase-6b` a `main`. Después vienen los 8 paquetes con parche de SDK (`npx expo install --check`) y la Fase 7.

## Pulido final (pendientes que dejan los frentes)

Se atienden al final de la fase, todos juntos, con el OK del autor:

- **Frente 2, visual (R3/cierre):** la luz de las mejoras (`identityLight`) le resta contraste al foso oscuro de los fenómenos; atenuarla con `clearOfPhenomena` (o aplicarla después del foso) y mover los cúmulos (0,78; 0,3) y (0,72; 0,68), que caen en las zonas donde nacen las nubes. Cambia un visual aprobado: no hacerlo sin OK.
- **Frente 2, visual menor:** las cáscaras de supernova se leen como anillo cuando el fondo se satura (bajar su pico); las cáscaras aparecen sin rampa de entrada; una segunda oleada de poros corta la anterior; los estallidos de fenómenos se tiñen (`clearOfPhenomena` ignora los carriles `a.z = 0`); `zoneAt` asume que la zona ocupa todo el ancho (`idB.w` está libre para `zw`); `writeHalos` aloca un arreglo por cuadro.
- **Frente 2, textos:** "Atrapar una nube…" del brote estelar se confunde con el generador "Nube de gas" (proponer "una nube que colapsa"); la descripción de Reionización se contradice con la recombinación; la tarjeta de Inflación cósmica comprada podría mostrar el crecimiento actual.
- **Frente 2, menores:** el anuncio del brote suena tarde si empieza fuera de la pantalla principal; constantes duplicadas entre el shader y TS (1,05, 2,6, centros de cúmulos); `validate.ts` no acota las trazas a `maxCatches`.
- **Dependencias:** `npx expo-doctor` marca 8 paquetes con versión de parche desactualizada (`npx expo install --check`).
- **Recordárselo al autor al cerrar el frente 5:** Nucleosíntesis y Estelar no tienen mecánica propia (las cuatro eras nuevas sí: fusionar, órbita, presión, crecimiento propio; la cuántica tiene "Al rojo vivo"). Quiere ver cómo queda el juego y decidir si les suma una en un frente aparte.
- **Recordárselo al autor al cerrar el frente 5:** evaluar (quizás en un frente aparte) un repaso gráfico de todas las eras: un poco más de densidad de píxeles, sin perder la identidad, y un estilo más 3D como la opción C "Desde adentro" del fondo de la Era solar, que le gustó mucho (maqueta `2026-12-16-frente-5-solar-escena.html` en `specs/prototipos/`).
- **Ajustes del autor** tras sus pruebas en el celular: se listan al llegar a esta etapa.
