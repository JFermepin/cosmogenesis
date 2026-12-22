# Fase 6b, frente 3 — Ritmo y rebalanceo del juego completo

Aprobado por el autor el 19/12/2026. Rama `fase-6b-2`. Referencias: rumbo (`2026-12-14-fase-6b-rumbo.md`),
spec del frente 5 (`2026-12-16-frente-5-eras-nuevas-design.md`) e investigación del género
(`docs/investigacion/reports/Ritmo del género idle móvil.md`).

## Por qué

El juego ya cumple la duración total (final a 6,12 h), pero el tiempo está mal repartido: la primera era
dura 11 min, la nucleosíntesis 55 min, la galáctica 98 y las últimas proporcionalmente poco. El toque,
tocando de verdad (con calor), sigue dando 20–55 % del recurso al final de varias eras: el autor lo
siente "muy necesario" aunque el simulador dijera 0 % (el jugador simulado toca sin calor y la métrica
solo cubría tres eras). Los fenómenos son frecuentes y chicos, y un jugador muy atento termina en 3,97 h.
La autocompra no trabaja offline.

La investigación (informe citado) confirma que las cifras del género son reglas de pulgar, no datos
duros: los objetivos del autor son la hipótesis y el simulador es el árbitro.

## Medición de partida (19/12/2026, `npm run balance`, igual al cierre del frente 5 parte 1)

- Primera mejora 56 s · Era 2 a 11,3 min · primer crunch disponible 1,11 h (real 2,57 h) · 7 crunches ·
  Tierra 4,41 h · final 6,12 h · mayor tramo sin novedad 26 min.
- Duración de cada era (de su primera apertura a la primera apertura de la siguiente): 11 · 55 · 37 ·
  98 · 37 · 59 · 71 min.
- Universos: 154 · 18 · 9 · 8 · 18 · 38 · 58 · 69 min.
- Pulsos fallidos: confinement ×10 (9 compras), heliumSynthesis ×10 (11), dwarfGalaxy ×25 (14).
- Caza: 1 de 2 → 6,12 h; todos → 5,21 h; todos + frecuencia máxima → 3,97 h.
- Sesiones 1 h activa + 8 h offline: final con 5,0 h activas, 45 h reales.
- Peso del toque con calor al máximo (5 toques/s), primera visita, al salir de la era: 11 · 18 · 18 ·
  56 · 17 · 28 · 10 %.

## Objetivos

| Métrica (perfil base, caza 1 de 2)                    | Objetivo                                                                                                       |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Primera mejora                                        | < 60 s                                                                                                         |
| Duración de cada era (min), ±15 %                     | Cuántica 4,5 · Nucleosíntesis 8 · Estelar 15 · Galáctica 40 · Sistema solar 55 · Planeta 100 · Tierra viva 120 |
| Final                                                 | 5–8 h (esperado ~5,7 h)                                                                                        |
| La Tierra (`rockyPlanet`)                             | 3,5–6 h (esperado ~3,5 h: cierra la era Planeta)                                                               |
| Primer crunch disponible                              | con la primera galaxia (~0,5 h; informativo)                                                                   |
| Primer crunch real                                    | 0,75–1,25 h (reemplaza el "1–2 h disponible" de la fase 3)                                                     |
| Crunches                                              | 5–8                                                                                                            |
| Mayor tramo sin novedad                               | ≤ 30 min                                                                                                       |
| Peso del toque (con calor, primera visita a cada era) | ≤ 25 % a la mitad de la era, ≤ 10 % al salir                                                                   |
| Autocompra de cada era (paso 4 de la escalera)        | antes del 70 % de la primera visita a la era                                                                   |
| Prestige acelera                                      | cada universo llega a la frontera del anterior más rápido que el anterior                                      |
| Pulsos                                                | ≤ 5 compras para recuperar el ritmo                                                                            |
| Jugador muy atento (caza todo + frecuencia al máximo) | final ≥ 75 % del base (≤ ~33 % más rápido)                                                                     |
| Perfiles de constantes y arquetipos                   | final en 0,6–1,6× el base (sin cambios)                                                                        |
| Días reales (1 h activa + 8 h offline)                | informativo; se espera ~3–5 días                                                                               |

La galáctica es más larga que la razón (~1,8–1,9×) porque contiene el primer crunch y los universos cortos
para pagar la llave del sistema solar. La última era es 1,2× la anterior para que la Tierra no caiga
antes de las 3,5 h.

**Duración de una era** = tiempo activo entre la primera vez que se abre esa era (en cualquier universo)
y la primera vez que se abre la siguiente; para Tierra viva, hasta el final.

## Cambios de juego

### 1. El crunch se habilita con la primera galaxia

`canBigCrunch` pasa a exigir además `generatorAtLeast dwarfGalaxy 1` en el universo actual (la primera
galaxia enana; _decisión del controlador_: es un generador, no hace falta estado nuevo ni migración). La
ganancia sigue saliendo de las estrellas. Texto bloqueado (`es.json`/`en.json`): "Necesitás tu primera
galaxia para colapsar el universo." / "You need your first galaxy to collapse the universe." Revisar
otros textos o pistas que mencionen "primera estrella" para el crunch, el diario y los tests de prestige.

### 2. Fenómenos: menos y más grandes

`PHENOMENON.intervalSeconds` 45 → **120**, `rewardSeconds` 22 → **60**. El eco (`PHENOMENON_ECHO`) se
escala igual: `rewardSeconds` 11 → **30**. `firstDelaySeconds`, `visibleSeconds`, `maxVisible`,
`maxDelayFactor` no cambian salvo que el afinado lo pida. Los valores de `phenomenonFrequency` (0,8 ·
0,65 · 0,5) se ajustan para cumplir "jugador muy atento ≥ 75 % del base". Los textos de mejoras que citan
segundos de premio, si los hay, se actualizan.

### 3. Autocompra offline

`simulateOffline` pasa de un tick a **tramos de 60 s reales** (el último, el resto), como mucho 480 con
el tope de 8 h. Cada tramo: `tick` con `eficiencia × segundos del tramo` y después `autobuyStep`
(respeta si la autocompra de cada era está comprada y prendida). Offline no se compran mejoras, eras ni
proyectos, no hay fenómenos y no se toca. Tope (8 h) y eficiencia (0,5, Λ) no cambian. Se mantiene todo
lo demás de hoy (fenómenos restaurados, brote que termina, presión y autocopia en pausa, descarte si
algún número es inválido, `playTimeSeconds` avanza los segundos reales acreditados).

El resumen offline suma `generatorsBought` (unidades por generador compradas por la autocompra) y la
pantalla de regreso muestra una línea "La autocompra sumó N generadores" (i18n). Los `gains` siguen
siendo la diferencia positiva de recursos.

Performance: 480 tramos tienen que resolverse en el celular sin trabarse; un test del engine acota el
tiempo de `simulateOffline(8 h)` con un estado de juego avanzado (el umbral lo fija el plan midiendo).

### 4. Toque y calor en el simulador

El jugador simulado toca con calor al máximo (`tap(s, 1)`) cuando toca, como una persona que toca
seguido; `tapIsWorthIt` usa el mismo valor. La métrica de peso del toque cubre las siete eras, en la
primera visita a cada una, con calor 1 y 5 toques/s: toque / (toque + producción) del recurso de toque
de la era de frente, a la mitad y al salir.

### 5. Afinador automático (`npm run balance:tune`)

Script en `scripts/` (usa el engine, no lo importa el juego). Trabaja sobre el contenido **en memoria**
(los objetos de contenido no están congelados) y al final imprime una tabla con los valores nuevos,
redondeados a 2 cifras significativas, para pasarlos a mano a `src/engine/content`. No escribe archivos
de contenido.

Recorre las eras en orden. Para cada era N:

1. **Toque**: bisección sobre `TAP_BASE_BY_ERA[N]` para el mayor valor que cumple el peso del toque
   (≤ 25 % a la mitad, ≤ 10 % al salir). En la cuántica, además, la primera mejora tiene que seguir
   antes de 60 s.
2. **Duración**: bisección sobre un factor de escala que multiplica el costo de **todas las mejoras de
   la era N** y el **costo de la era N+1**, hasta que la duración de la era N quede en su objetivo ±5 %.
   Casos especiales:
   - Galáctica → Sistema solar: la palanca es el **precio en ✦ de `protoplanetaryDisk`** (entero),
     además del factor de las mejoras galácticas; el afinador busca primero el precio y, si no alcanza
     la tolerancia, ajusta el factor.
   - Planeta: además, el costo de `rockyPlanet` se busca para que la Tierra caiga al 85–95 % de la era.
   - Tierra viva: la palanca es el costo de `firstCell` (y el factor de sus mejoras).
3. Como el toque y la duración se influyen, se repiten los pasos 1–2 de la era hasta que los dos cumplen
   (máximo 3 vueltas) antes de pasar a la siguiente.

Afinar la era N no cambia las anteriores, porque se juegan antes. Corre solo el perfil base con caza 1
de 2 (~25 s por corrida completa; se puede cortar la simulación al abrir la era N+1). Si una búsqueda no
converge, lo informa y sigue.

Con los números aplicados se corre `npm run balance` y se revisan los chequeos que el afinador no
persigue: pulsos (se arreglan a mano: costo del generador siguiente o del umbral), crunches, novedad,
escalera, prestige que acelera, jugador atento, perfiles.

### 6. Reporte y gráficos

`npm run balance` suma al reporte HTML (`scripts/balance-report.ts`, gráficos con la skill `dataviz`):

- Duración de cada era contra su objetivo (barras con la banda de ±15 %).
- Peso del toque dentro de cada era (líneas, una por era, eje x = fracción de la era).
- Duración de cada universo y en qué era terminó.
- Línea de tiempo de novedades con el mayor hueco marcado.
- Comparación de caza (1 de 2, todo, todo + frecuencia máxima) y días reales con sesiones.

Y a la tabla de consola: duración por era, peso del toque por era, primer crunch real, días reales.

### 7. Guardas (`src/engine/sim/balance.test.ts`, `targets.ts`)

`BALANCE_TARGETS` pasa a los objetivos de arriba. Las guardas de CI se recalibran sobre la línea base
nueva: cada era ±20 %, primer crunch real, Tierra, final, crunches 5–8, novedad ≤ 30, último universo
(+20 %), jugador muy atento ≥ 0,75 del base, peso del toque. Las guardas de costos de la Forja y de la
frecuencia de fenómenos (comprable con el primer crunch, el último nivel recién al tercero) se mantienen
y se ajustan los costos si dejan de cumplirse. `era2Minutes` y `firstCrunchHours` (disponible) pasan a
informativos o se reemplazan por la duración de la cuántica y el primer crunch real.

## Anuncios (v1.1, nada de código ahora)

La monetización aprobada (gratis, anuncios con recompensa opcionales y pack de apoyo) llega en la v1.1.
Este frente balancea el juego **sin anuncios**. Para cuando se sumen, lo que dice la investigación
(inferencias, a validar con el simulador):

- Boost como multiplicador temporal de producción, con vencimiento por marca de tiempo, que también se
  aplique al offline (la autocompra offline por tramos ya lo permite); tipos de boost como datos en
  `src/engine/content`.
- Referencia: ×2 por 1–2 h, 4–5 por día, acumulable hasta 4–6 h; efecto acotado a 10–30 % más rápido
  para un jugador de pocas sesiones. Opcional "×2 lo ganado offline" al volver (solo producción).
- Pagar solo al completar el anuncio; la UI tolera "sin anuncio", consentimiento pendiente y sin
  conexión. `react-native-google-mobile-ads` necesita dev build y consentimiento UMP; audiencia 13+.
- El pack de apoyo puede dar el boost de forma permanente o ampliar el tope offline.

## No objetivos

- No se cambia la forma de las curvas de costo de los generadores (crecimiento, bases), salvo arreglos
  puntuales de pulsos.
- No se agregan eras, generadores ni mejoras nuevas, ni se toca el diario (frente 4) ni el final
  (frente 6).
- No se toca la eficiencia ni el tope offline.
- No hay código de anuncios.

## Anti-objetivos

- Que el arranque se sienta más tedioso (primera mejora > 60 s, huecos largos al principio).
- Que el toque deje de importar al entrar a una era.
- Que cazar fenómenos sea obligatorio o que el jugador atento rompa el piso.
- Universos repetidos largos y sin nada nuevo.

## Decisiones del controlador (tras la revisión del builder)

- **Orden.** Primero los cambios de juego (crunch, fenómenos, autocompra offline, toque con calor) y las
  métricas; después el afinador. Los niveles de `phenomenonFrequency` no afectan al perfil base (el
  simulador no los compra: arranca en 0), así que se ajustan al final sin mover las duraciones.
- **Política de crunch del simulador**: no cambia (regla del pico, `paysEraKey`, `NEAR_GOAL_SECONDS`).
  Los costos de la Forja tampoco los toca el afinador.
- **Tierra viva** se mide hasta el final; su corrida no se corta antes. Las eras anteriores se pueden
  cortar al abrir la siguiente.
- **La Tierra**: manda el piso de 3,5 h. El afinador ubica `rockyPlanet` al 85–95 % de la era Planeta;
  si así quedara antes de las 3,5 h, la corre hasta el 100 % de la era.
- **Primera mejora**: el factor de escala de la cuántica no se aplica a la mejora del paso 1 de la
  escalera (`vacuumResonance`); su costo queda fijo salvo que haga falta bajarlo para seguir < 60 s.
- **Si un chequeo que el afinador no persigue falla** (novedad ≤ 30 min, autocompra < 70 %, prestige que
  acelera, pulsos): se arregla a mano solo con costos de contenido que ya existe (repartir los costos de
  las mejoras de la era para espaciar novedades, precio de la autocompra, costo de un generador o de un
  umbral). Sin contenido nuevo y sin tocar las curvas. Si con eso no alcanza, se para y se le informa al
  autor con la medición; no se relaja un objetivo por cuenta propia.

## Lo que queda al builder

Estructura interna del afinador y de las métricas nuevas, redondeos, cómo se cortan las corridas, el
umbral del test de performance offline, el arreglo puntual de cada pulso y la forma exacta de los
gráficos (dentro de la skill `dataviz`).

## Enfoques considerados

- **A. Ajuste a mano con el simulador**: sin código nuevo, pero decenas de corridas de 5,5 min con
  criterio abierto e irrepetible si cambia el contenido.
- **B. Afinador automático (elegido)**: era por era con bisección; reproducible, ejecutable por Sonnet
  con el código en el plan, y queda como herramienta.
- **C. Cambiar la forma de la curva** (fórmula de costos por era): rompe lo calibrado en los frentes 2
  y 5 y obliga a revalidar todo.

## Adenda (20/12/2026): Tarea 8 bloqueada y cómo se destraba

**Qué pasó.** El afinador completo (661 s, 255 corridas) no alcanzó dos eras con las palancas permitidas:
nucleosíntesis (objetivo 8 min; piso medido 11,8 min con costos de mejoras y de la era estelar ×0,0104) y
galáctica (objetivo 40 min; medido 49–84 min con disco 1–1000 ✦ y escala 0,01–100). Se paró y se avisó.

**Diagnóstico de partida.** (1) Nucleosíntesis: con costos ~100× menores el tiempo ya no depende de ellos, y el
objetivo de peso del toque (≤25 % / ≤10 %) obliga a bajar el toque (4 → 0,37), lo que la alarga; con toque 1,75
llegó a 9,9 min pero rompe el objetivo del toque. (2) Galáctica: su ventana va de la primera apertura a la
primera del sistema solar, y exige un crunch, pagar el disco con ✦ y reascender en un universo nuevo; con el
disco a 1 ✦ sigue en 49 min.

**Decisión del autor (aprobada).** Opción A, sin relajar ningún objetivo y sin contenido nuevo:

1. Diagnóstico con el simulador: duración de cada universo dentro de la ventana galáctica, momento del primer
   crunch, y qué generador limita la nucleosíntesis.
2. Dos palancas nuevas, solo como datos: el **costo inicial (escala, no crecimiento ni bases) de los tres
   generadores de nucleosíntesis** y **`COSMIC_MEMORY_FACTOR`** (hoy 5). Se suman como perillas del afinador y se
   reafina todo en orden (la constante mueve las eras siguientes). Vigilar universos demasiado cortos y > 8 crunches.
3. Si la galáctica sigue por encima de 46 min, se propone al autor mover solo ese objetivo (~48–50 min), con la
   medición a la vista. No se decide solo.

**Anti-objetivo.** No cambiar el crecimiento ni la forma de las curvas de costo de los generadores.

**Decisión final del autor (20/12/2026): se mueven los objetivos** (opción 1). Según el diagnóstico, el primer
crunch cae a 1,35 h porque el jugador simulado cruncha en el pico de la ganancia, y la galáctica no baja de ~65 min
con costos ni con `COSMIC_MEMORY_FACTOR`. Cambios de objetivo:

- Duración galáctica: **62 min** (±15 %: 52,7–71,3); antes 40.
- Primer crunch real: **1,0–1,5 h**; antes 0,75–1,25.
- Suma de eras: 4,5 + 8 + 15 + 62 + 55 + 100 + 120 = 364,5 min (~6,1 h de final, dentro de 5–8 h); la Tierra
  queda ~4,0 h (dentro de 3,5–6 h).
- Nucleosíntesis sigue en 8 min con una palanca nueva: la **escala del costo inicial** (`cost.base`) de sus tres
  generadores (rango 0,1–1; el diagnóstico estimaba ~0,55–0,65, pero el afinador aplicó 0,12). `COSMIC_MEMORY_FACTOR` no se toca (no ayuda al
  primer crunch y satura sobre 12); queda como palanca de reserva.

**Desvíos aceptados en la Tarea 8 (controlador, 20/12/2026).** (1) Costos de las mejoras estelares ×2,75 (valores exactos) para llevar el primer crunch real de 0,96 a 1,02 h; el margen contra 1,0 h es fino. (2) Umbrales de desbloqueo de las autocompras bajados (cuántica: hadrones ≥3; nucleosíntesis: heliumSynthesis ≥12; estelar: oxygenFusion ≥5; galáctica: galaxyMerger ≥5), porque el umbral, no el costo, impedía comprarlas antes del 70 % de la era. (3) `primordialEchoes` a 20 ✦ (antes 29) para que cada universo corto llegue a la galáctica antes que el anterior. Además `phenomenonFrequency` queda en 0,9 · 0,82 · 0,74 y el último nivel de la Forja en 175 ✦.

## Adenda de cierre (21/12/2026): el frente 8 cierra el frente 3

El frente 3 queda **cerrado por el frente 8** (Tarea 8): con el contenido nuevo y las palancas permitidas se cumplen
todos los objetivos, sin relajar ninguno. `npm run balance` termina con "All balance targets met".

**Valores medidos finales (perfil base).**

- Eras: 4,6 · 8,1 · 16,8 · 67,9 · 55,9 · 100,7 · 123,2 min. Final 6,28 h; Tierra 4,01 h.
- Primer crunch real 1,05 h (disponible a 0,58 h); 8 crunches.
- Tres mayores huecos sin novedad: 24 min (a las 3,27 h) · 21 (3,66 h) · 20 (2,23 h); antes el mayor era de 36 min.
- Jugador atento: 4,79 / 6,28 = 0,76 del base. Autocompra: máximo 0,67 de la era. Pulsos: máximo 4 compras.
  Perfiles de constantes (1 h + 8 h offline): 0,80–1,01 del base.

**Palancas usadas** (solo datos de contenido; el afinador `balance:tune` no se corrió: 0 de 2 corridas completas).

- Cadena estelar obligatoria: `collapsingClouds` desbloquea con `stellarCollapse ≥ 12` (antes 28) y cuesta 900 ✦ (antes
  2200); `starburst` 300 ✦ (antes 5500); el resto de las mejoras estelares ×0,8.
- Autocompra estelar: desbloqueo con `oxygenFusion ≥ 4` (antes 5), de 0,73 a 0,67 de la era.
- `stellarCollapse` `cost.base` 600 → 850: sostiene el primer crunch real como un escalón (750 → 0,97 h; 800 → 1,02 h;
  850 → 1,05 h). Reemplaza a las mejoras ×2,75 como sostén.
- `dwarfGalaxy` `cost.base` 600 → 550, por el pulso de `dwarfGalaxy ×10` (9 compras para recuperar el ritmo; ahora 2).
- Tierra viva: `firstCell` 1,2 M → 2,6 M; el resto de las mejoras de la era ×1,6.
- Mejoras nuevas (ubicación de los huecos): Zona habitable 400 k, Campo magnético 1,1 M, Mareas 2,2 M.

**Guardas.** `noveltyGapMinutes` pasa de `it.failing` a `it`. Líneas base recalibradas a ±20 % (fecha 21/12/2026), con una
excepción: el piso del primer crunch real es **1,0 h** (el objetivo), no base × 0,8. Es más estricto, no relaja nada.

**Márgenes finos a vigilar.** El primer crunch real (0,05 h contra 1,0 h) es un escalón de ~2,5 min por cada 50 en
`stellarCollapse.cost.base`; el jugador atento (0,76 contra 0,75) varía ±0,01 con cambios menores; la galáctica
(67,9 min) está a 3,4 min del tope. Todo retoque estelar o de costos hay que volver a medirlo.

**Detalles conocidos del simulador** (medidos, no distorsionan ningún objetivo; no se tocó su código).
`secondsToGoal` devuelve `Infinity` mientras una mejora obligatoria está bloqueada, y usa el máximo (no la suma)
cuando la era y la mejora se pagan con el mismo recurso (diferencia < 3 %, p. ej. 800 contra 822 de elemento pesado).

## Adenda (22/12/2026): cada era empieza sin fenómenos

Pedido del autor (observación 3 del 19/12): los fenómenos de una era ya no siguen en la siguiente; aparecen recién al
comprar la mejora de la era nueva, y el primero llega a los 10 s. La regla está en el spec del frente 1, sección 3.

**Efecto sin retocar costos:** estelar 21,4 min, galáctica 78,8 y solar 65,7, las tres fuera de ±15 %, y un tramo de
3 minutos sin compras antes de la estelar.

**Palancas usadas** (solo costos y umbrales; ningún objetivo cambió).

| Dato                                      | Antes                       | Ahora                      |
| ----------------------------------------- | --------------------------- | -------------------------- |
| `fusionFlashes` (fenómenos)               | 620, `heliumSynthesis` ≥ 10 | 300, `heliumSynthesis` ≥ 5 |
| `collapsingClouds` (fenómenos)            | 900, `stellarCollapse` ≥ 12 | 30, `stellarCollapse` ≥ 3  |
| `quasars` (fenómenos)                     | 5000, `dwarfGalaxy` ≥ 10    | 600, `dwarfGalaxy` ≥ 3     |
| `comets` (fenómenos)                      | 18000, `accretion` ≥ 10     | 6000, `accretion` ≥ 5      |
| `stellarGenerations` (autocompra estelar) | 242, `oxygenFusion` ≥ 4     | 120, `oxygenFusion` ≥ 3    |
| `protoplanetaryDisk` (Singularidades)     | 180                         | 140                        |

**Valores medidos (perfil base; reemplazan a los de la adenda anterior).** Eras 4,6 · 8,3 · 15,8 · 69,3 · 60,9 · 103,7 ·
124,3 min; final 6,44 h; Tierra 4,17 h; primer crunch real 1,10 h (disponible a 0,58 h); 8 crunches; mayores huecos
24 · 24 · 21 min; jugador atento 0,77 del base; autocompra, máximo 0,67 de la era.

**Márgenes finos a vigilar:** galáctica (69,3 contra 71,3 min), solar (60,9 contra 63,3) y jugador atento (0,77 contra
0,75).
