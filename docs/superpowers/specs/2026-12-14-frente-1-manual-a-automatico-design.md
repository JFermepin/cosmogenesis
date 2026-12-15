# Fase 6b · Frente 1 — De manual a automático

Rama `fase-6b`. Contexto, línea base e investigación: `2026-12-14-fase-6b-rumbo.md`. Las decisiones de diseño las aprobó el autor el 14/12/2026; lo marcado **[a revisar]** lo completó Claude y el autor lo revisa en este spec.

## Objetivo

Que cada era repita el arco del género: empezás tocando, comprás ayudas para el toque, después los fenómenos te liberan de machacar y al final la autocompra juega por vos. El ritmo global se mantiene parecido a la línea base (el rebalanceo completo es del frente 3); lo que cambia es la sensación: menos trabajo manual a medida que avanzás y más cosas para decidir.

Reemplaza en parte el spec `2026-12-13-toque-en-todas-las-eras-design.md`: el toque sigue pagando el recurso de toque de cada era desbloqueada, pero ya no escala con la producción.

## 1. El toque: valor fijo por era

- Cada era con generadores tiene un **toque base** en la escala de su recurso de toque (`TAP_BASE_BY_ERA`, contenido en `src/engine/content/balance.ts`). Se elimina `TAP_RATE_FRACTION`.
- Lo que paga un toque en una era: `toque base de la era × mejoras de toque de esa era × multiplicadores globales de toque (permanentes, arquetipo) × calor de esa era`.
- Un toque sigue pagando, a la vez, el recurso de toque de cada era desbloqueada (no hace falta elegir era). Como el valor es fijo, el de las eras viejas queda despreciable solo.
- Consecuencia buscada: al entrar en una era su recurso arranca en 0 y el toque es el motor; a medida que crecen los generadores, el toque pierde peso.

## 2. La escalera de cada era

Cuatro mejoras por era, en este orden de aparición. Se compran con el recurso de la era, como las demás mejoras, y se resetean en el Big Crunch. Contenido en `src/engine/content/upgrades.ts`.

| Paso          | Efecto (`UpgradeEffect`)                                                                    | Cuándo aparece                         |
| ------------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1. Toque      | `eraTapMultiplier { era, factor }`                                                          | Al entrar a la era; se paga en < 1 min |
| 2. Calor      | `eraHeatCap { era, factor }`: con el calor al máximo, el toque de la era vale hasta ×factor | Poco después del paso 1                |
| 3. Fenómenos  | `phenomena { era }`: empiezan a aparecer los fenómenos de la era                            | Cuando el toque empieza a quedar chico |
| 4. Autocompra | `autobuy { era }`: compra sola los generadores de la era                                    | Cerca del final de la era              |

- Eras con escalera en este frente: cuántica, nucleosíntesis y estelar (la era planeta no tiene generadores; las eras nuevas del frente 5 traen su escalera).
- La mejora existente `vacuumResonance` (×3 al toque, cuántica) pasa a ser el paso 1 cuántico: efecto `eraTapMultiplier`, más barata.
- **Ráfaga al rojo vivo**: deja de ser gratis. Se desbloquea con una mejora única de la era cuántica, `redHot` (efecto `redHotBurst`), que aparece poco después del paso 2 cuántico. `canRedHotBurst` exige tenerla.
- **Mejoras bloqueadas a la vista** (decidido al cierre): la pestaña Mejoras muestra desde el principio todas las no compradas de la era elegida: primero las disponibles y después las bloqueadas, cada grupo en el orden del contenido. Una bloqueada es una tarjeta atenuada pero legible, con candado, nombre, descripción y, en lugar del botón de compra, qué falta para desbloquearla con el progreso ("Llegá a 8 de Campo de quarks (5/8)", "Juntá 600 de hadrones (120/600)", "Comprá primero …"), acotado al objetivo. Manda `unlocked.upgrades`: un desbloqueo es permanente aunque después baje el saldo. Para el lector de pantalla es un solo elemento ("Bloqueada: nombre, descripción, condición"). La función pura `unlockHint` cubre todos los tipos de `Condition` con un switch exhaustivo. El mensaje "todavía no hay mejoras" se eliminó: ninguna era está vacía.
- **Las compradas se quedan** (decidido al cierre): al final de la lista, bajo el encabezado "Compradas" (solo si hay alguna; rol `header`), cada grupo en el orden del contenido. Tarjeta compacta y plana, con borde verde y tilde, nombre y la misma descripción de antes de comprar, sin botón ni costo; un solo elemento accesible ("Comprada: nombre. descripción"), texto a ≥ 4,5:1. Se listan también la autocompra y `redHot` (incluida la que regala la migración). Con todo comprado, "Ya compraste todas las mejoras de esta era." queda arriba de esa lista.
- Total: 11 mejoras nuevas de escalera + `redHot`. Nombres con tema físico (ejemplos de la cuántica: "Resonancia del vacío", "Vacío incandescente", "Espuma cuántica", "El vacío se sostiene solo", "Al rojo vivo"); los nombres definitivos y sus descripciones van en el plan, en es y en.
- **[a revisar]** Costos y condiciones de desbloqueo: se fijan en el plan con el simulador, con estos objetivos por era: paso 1 en < 60 s de entrar a la era, paso 2 a los ~2–3 min, paso 3 cuando el toque de la era aporta menos de ~15 % de su recurso de toque, paso 4 en el último tercio de la era.

## 3. Fenómenos

### Reglas (engine, puras)

- Hay fenómenos mientras esté comprada la mejora de fenómenos de alguna era desbloqueada; salen los de la **más avanzada** que la tenga comprada (la era planeta, sin los suyos, conserva los de la estelar). Al entrar a una era nueva **siguen** los de la anterior hasta comprar los de la nueva (ver más abajo): el toque sigue siendo el motor del arco, pero el jugador no se queda sin fenómenos al abrir una era.
- **Pueden coincidir varios** (hasta `PHENOMENON.maxVisible` = 3 a la vez, cada uno en uno de los `PHENOMENON_SLOTS` = 4 cuadrantes de la zona del cosmos). Cada uno aparece de forma independiente y queda visible `PHENOMENON.visibleSeconds` (10 s); si no se toca, se va. Si toca aparecer y no queda lugar (3 visibles o sin cuadrante libre), ese fenómeno se pierde, pero cuenta como visto.
- **Espera al azar, sin jitter.** Cuando aparece uno se programa el próximo: espera exponencial de media `intervalSeconds × frecuencia` (45 s base), acotada a [`minDelaySeconds` = 2 s, `maxDelayFactor` = 3 × la media]; el primero de cada universo llega a `firstDelaySeconds` = 10 s. El azar sale de un pseudoaleatorio determinista (`phenomenonRandom(crunches, seen)`; el cuadrante, de otro hash de los mismos datos): el engine sigue siendo puro y los tests son reproducibles. El intervalo es un **promedio**: la espera entre dos fenómenos varía y a veces coinciden.
- Tocarlo paga **producción adelantada**: `PHENOMENON.rewardSeconds` de la producción de todo el universo (`addProduction`), como la ráfaga.
- **Valores**: intervalo medio 45 s, visible 10 s, recompensa 22 s (la recompensa por minuto de juego se mantiene, ~50 % si se cazan todos). Con el simulador ("1 de 2"): era 2 a ~10,8 min, primer crunch disponible a ~1,19 h, planeta a ~4,93 h; cazando todos, 1,03 h y 4,19 h; con la frecuencia al máximo, 0,82 h y 3,40 h. Cada partida del simulador usa los mismos fenómenos que el juego (`CatchPolicy` decide cuáles caza; "1 de 2" caza los de `n` impar).
- **Los fenómenos de la era anterior siguen** (decidido al cierre): `phenomenaEra` devuelve la era más avanzada desbloqueada cuya mejora de fenómenos esté comprada. Al abrir una era siguen los de la anterior hasta comprar los de la nueva (los cuánticos siguen en la nucleosíntesis hasta comprar `fusionFlashes`, los de la nucleosíntesis en la estelar hasta `collapsingClouds`). Desbloquear una era no hace desaparecer los fenómenos visibles, y comprar la mejora de la era nueva tampoco los reemplaza: cada fenómeno conserva la era con la que apareció y solo los que aparezcan después son de la era nueva. El contador `phenomenaCaught` va a la era del fenómeno, no a la de frente. En la UI, un fenómeno se dibuja y se caza si su era es igual o anterior a la de la escena (una sola regla, `phenomenonOnScene`, compartida por el renderer, el toque y el botón accesible); el estallido sale con el tipo del fenómeno sobre cualquier escena.
- **Volver de un salto** (un tick mayor que `visibleSeconds`: app en segundo plano o ausencia offline): los fenómenos visibles se van y el próximo conserva la espera que le faltaba, `ahora_después + max(minDelaySeconds, próximo − ahora_antes)`; sin un próximo válido se programa de cero. El offline no crea ni gasta fenómenos (restaura los fenómenos, el contador de vistos y el próximo de antes de la ausencia).
- Se cuentan los fenómenos cazados **por era, de por vida** (sobreviven al Big Crunch). Este frente solo los registra; los usa el diario (frente 4).

### Estado nuevo

- `stats.phenomena: ActivePhenomenon[]` (`{ era, appearedAt, n, slot }`: `n` es el número de orden en el universo y `slot` el cuadrante), `stats.nextPhenomenonAt: number | null` y `stats.phenomenaSeen` (cuántos aparecieron, para el azar y los `n`; se rechaza si llega a `PHENOMENA_SEEN_LIMIT`). Todo en tiempo de juego del universo y se resetea en el Big Crunch. El guardado sigue en v3: el viejo `stats.phenomenon` carga como "ninguno" y cada elemento de la lista se valida por separado.
- `prestige.phenomenaCaught: Record<EraId, number>` (number: contador, como `crunches`).
- API: `catchPhenomenon(state, n)` (caza el fenómeno de número `n`; misma referencia si no está) y el avance del ciclo dentro de `tick` (aparecer, irse, programar el próximo; `advancePhenomena` devuelve la misma referencia si nada cambia). En el store, `catchPhenomenon(n)`.

### Frecuencia (prestige)

- Nueva mejora por niveles en Singularidades, al lado de la Forja: `TieredUpgradeDef.effect` suma `phenomenonInterval` (el valor multiplica el intervalo).
- La fila de frecuencia muestra el intervalo **medio** ("en promedio") y avisa de que pueden coincidir varios.
- **[a revisar]** Niveles: ×0,8 (15 ✦), ×0,65 (45 ✦), ×0,5 (120 ✦). Tope: el último nivel, con un fenómeno cada ~22,5 s (45 s × 0,5; la fila de frecuencia muestra el intervalo redondeado: 45, 36, 29 y 23 s). Los costos se verifican en `balance.test.ts` con el mismo criterio que la Forja: el nivel 1 se paga con las ✦ del primer crunch y el último no antes del tercero.

### Visual

- Destello fundido con el shader: una zona del fondo de la era que respira y brilla, y cuyo brillo se apaga a medida que se acerca el final de `visibleSeconds`. No es un objeto encima del fondo.
- Uno propio por era: cuántica, burbuja de espuma cuántica que estalla; nucleosíntesis, destello de fusión de deuterio; estelar, nube que colapsa.
- Al tocarlo: estalla integrado al shader, sale un "+22 s" flotante y saltan los contadores de los recursos que subieron.
- La posición la elige la UI (dato visual, no del engine), dentro de la zona del cosmos y lejos de los bordes y del HUD.
- Hasta cuatro a la vez, uno por cuadrante (2 × 2) de la zona del cosmos; el shader los dibuja a todos y cada estallido sale en el cuadrante del fenómeno cazado, aunque ya haya aparecido otro ahí.
- Toque: se caza **el más cercano** al dedo entre los que lo tienen a menos de `PHENOMENON_HIT_DP` (≥ 48 dp); decide la distancia, no el orden de los botones. Si cae afuera de todos, es un toque normal. Cazar uno no mueve ni reinicia a los demás.
- Accesibilidad: un botón accesible "Atrapar fenómeno" por cada fenómeno visible (con clave estable), que caza el suyo con `activate`; el lector avisa una vez de cada fenómeno nuevo (solo con la pantalla principal a la vista).
- Dibujo, toque y botones salen de la misma lista (`scenePhenomena`): lo que se ve es lo que se caza.
- Cada fenómeno suma su botón en Ajustes > Ver animaciones, más uno "varios a la vez" que muestra los tres tipos en cuadrantes distintos y los hace estallar escalonados; nunca tapa ni ocupa el cuadrante de uno real.

## 4. Calor y Forja

- El calor (racha visual, 0..1) multiplica el toque de cada era: `1 + calor × (techo − 1)`, con `techo = factor del paso 2 de esa era (1 si no se compró) × valor de la Forja (1 en el nivel 0)`. En el primer universo el calor empieza a importar con el paso 2; la Forja lo potencia en los universos siguientes.
- La ráfaga sigue disparándose al llegar al rojo vivo, si tenés `redHot`. **Sin `redHot` comprada** no salen título, destello, sonido ni evento visual de "¡Al rojo vivo!": queda solo el calor visual de siempre. Con la mejora, todo igual, también durante el enfriamiento.

## 5. Autocompra

- Cada era con su mejora `autobuy` comprada compra sola sus generadores: misma regla que el jugador simulado (primero los de más arriba en la cadena, todo lo que alcance).
- Se puede apagar y prender por era con un interruptor en la sección de esa era. La preferencia (`autobuyOff: EraId[]`) se guarda y sobrevive al Big Crunch.
- La aplica una función pura, `autobuyStep(state)`, que llaman el bucle de juego de la app y el simulador antes de cada tick. **[a revisar]** **No corre offline**: el offline sigue siendo un solo tick exacto. El frente 3 puede revisarlo si el offline queda corto.
- Visual: las compras automáticas no lanzan el proyectil de compra (sería ruido); los umbrales (×10, ×25…) sí se celebran.
- La autocompra no compra mejoras, eras ni proyectos: eso sigue siendo decisión del jugador.
- **Fila "Auto"** (decidido al cierre): con la autocompra de la era prendida, cada fila de generador muestra un indicador "Auto" con "Compra automática." (no "se compra sola": no concuerda con nombres como "Confinamiento") en lugar del botón de compra (mismo espacio que el botón: margen superior y 48 dp de alto, así la tarjeta no salta); al apagarla vuelve el botón. El interruptor de autocompra va antes que el selector para que no se mueva cuando este aparece o se oculta. Mientras la autocompra de la era elegida esté prendida, el selector ×1/×10/×máx se oculta porque no queda ningún botón de compra de generador a la vista.
- **Recomprar la autocompra** (decidido al cierre): como `autobuyOff` sobrevive al Big Crunch, comprar la mejora de autocompra de una era (`buyUpgrade`) saca esa era de `autobuyOff`, para que no quede apagada sin que el jugador lo sepa. Si no estaba apagada, el estado no cambia (misma referencia). Cargar una partida no lo dispara.

## 6. Compra ×1 / ×10 / ×máx

- Selector en la hoja del universo (afecta a todos los generadores) desde el principio.
- Engine: `buyGeneratorMany(state, id, count | 'max')` y `bulkCost(state, id, count)` con la suma geométrica en `Decimal`; ×10 se compra solo si alcanza para las 10. El botón muestra la cantidad y el costo total.

## 7. Guardado

- `CURRENT_SAVE_VERSION` 2 → 3, con un fixture v3 nuevo (los viejos no se tocan).
- Migración 2 → 3: si la partida ya pasó el Big Bang, se le agrega `redHot` a las mejoras, para que nadie pierda la ráfaga que ya tenía. Como esa mejora llega gratis, `shouldAutoComplete` del tutorial ignora `redHot` cuando es la única: una partida a medio tutorial lo sigue haciendo. Los demás campos nuevos los completa `decodeSave` con su default (`phenomena: []`, `nextPhenomenonAt: null`, `phenomenaSeen: 0`, `phenomenaCaught` en 0, `autobuyOff: []`, nivel 0 de la mejora de frecuencia).
- Ids de mejora desconocidos o efectos viejos: se mantiene el comportamiento actual de `decodeSave`.

## 8. Simulador de balance

- Toque: el jugador simulado toca a 5/s mientras el toque de la era actual (5 toques) valga al menos el 10 % de lo que esa era produce por segundo; si no, deja de tocar. El reporte muestra la fracción de toque por era a lo largo del tiempo: tiene que bajar dentro de cada era, no quedar fija en ~43 %.
- Fenómenos: caza uno de cada dos, deterministamente, al aparecer (no asume un jugador perfecto).
- Autocompra: la compra en cuanto puede y la deja prendida.
- El calor sigue sin modelarse, como hoy.
- Métricas nuevas del arranque: tiempo hasta cada paso de la escalera por era y compras distintas por minuto (de generador, mejora y era) en los primeros 15 min.
- **Objetivos de este frente** (las guardas de `balance.test.ts` se actualizan):
  - Primera mejora en ≤ 60 s.
  - Al menos una mejora o era nueva en cada ventana de 3 min durante los primeros 15 min.
  - El toque baja de ~43 % a menos de 15 % del recurso de toque antes de terminar cada era.
  - Era 2, primer crunch y planeta dentro de ±20 % de la línea base (10,8 min · 1,38 h · 5,83 h). El ajuste fino es del frente 3.

## 9. Interfaz y textos

- Todo texto nuevo en `es.json` y `en.json`: nombres y descripciones de las 12 mejoras, nombres de los 3 fenómenos, "+N s", el selector ×1/×10/×máx, el interruptor de autocompra, "Atrapar fenómeno", la mejora de frecuencia y los botones nuevos de Ver animaciones.
- El texto de efecto de cada mejora (`effect-text.ts`) cubre los tipos nuevos.
- Revisar el tutorial y el "+N" del toque, que hoy suponen el toque escalado con la producción.

## 10. Pruebas

- TDD en el engine: `tapGains` con valor fijo, `heatTapMultiplier` por era, los efectos nuevos, el ciclo de fenómenos (aparecen de forma independiente y hasta tres a la vez, cada uno en su cuadrante, se van, la espera al azar es determinista y no se correlaciona con el cuadrante, la recompensa, el contador, no aparece sin ninguna mejora de fenómenos, siguen los de la era anterior hasta comprar los de la nueva, el offline no crea ni gasta fenómenos y el próximo conserva la espera que faltaba), `catchPhenomenon`, `autobuyStep` (y que respeta `autobuyOff`), `buyGeneratorMany` y `bulkCost`, `redHot` como requisito de la ráfaga, la frecuencia de prestige.
- Persistencia: la migración 2 → 3 con fixtures, ida y vuelta de los campos nuevos.
- UI: el selector de compra, el interruptor de autocompra, cazar un fenómeno en la zona del cosmos y el botón accesible.
- Simulador: las guardas nuevas y `npm run balance` comparado contra la línea base.
- Antes de cerrar: `npx jest --no-cache`, `npx tsc --noEmit`, prueba en el celular (avisar al autor) y revisión de cierre con `opus`.

## Fuera de este frente

Mejoras con identidad (frente 2), eras nuevas y sus escaleras (frente 5), rebalanceo completo del juego (frente 3), entradas del diario que usan `phenomenaCaught` (frente 4).
