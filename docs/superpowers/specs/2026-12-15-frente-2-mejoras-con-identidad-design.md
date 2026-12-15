# Fase 6b · Frente 2 — Mejoras con identidad por era

Rama `fase-6b`. Contexto y principios: `2026-12-14-fase-6b-rumbo.md`. Escalera y fenómenos: `2026-12-14-frente-1-manual-a-automatico-design.md`. Las mejoras, sus visuales y sus números los aprobó el autor el 15/12/2026, con maquetas hechas sobre el shader real y números medidos en un prototipo con el simulador.

## Objetivo

Que cada era tenga mejoras que cambien cómo se juega y dejen una marca visible en el universo, en lugar de otro ×2. Son 9: tres por era en cuántica, nucleosíntesis y estelar. Las eras nuevas del frente 5 reutilizan estos mismos tipos de efecto.

Los ×2 actuales se quedan. No cambian los números del frente 1 ni las guardas de balance.

## 1. Las mejoras

Se compran una vez por universo, con recursos de la era, y se pierden en el Big Crunch, como las demás.

| Id                  | Nombre              | Tipo     | Efecto                                                                           | Costo             | Desbloqueo                |
| ------------------- | ------------------- | -------- | -------------------------------------------------------------------------------- | ----------------- | ------------------------- |
| `cosmicInflation`   | Inflación cósmica   | Abaratar | El costo de `fluctuation` crece ×1,13 por unidad en vez de ×1,15                 | 2.500 `energy`    | 15 `fluctuation`          |
| `foamCascade`       | Espuma en cascada   | Fenómeno | Cazar una burbuja hace brotar otra, que paga 11 s y no encadena                  | 600 `hadron`      | tener `quantumFoamBursts` |
| `materialization`   | Materialización     | Sinergia | `quarkField` +1 % por cada `fluctuation`                                         | 1.200 `quark`     | 25 `fluctuation`          |
| `baryonAsymmetry`   | Asimetría bariónica | Puente   | `confinement` +2 % por cada `heliumSynthesis`                                    | 1.500 `atom`      | 15 `heliumSynthesis`      |
| `reactionNetwork`   | Red de reacciones   | Sinergia | `heliumSynthesis` +1 % por cada `protonCapture`                                  | 12.000 `helium`   | 25 `protonCapture`        |
| `primordialLithium` | Litio primordial    | Fenómeno | Cada destello cazado suma +1 % a la nucleosíntesis en este universo, hasta +25 % | 60.000 `helium`   | tener `fusionFlashes`     |
| `shockWaves`        | Ondas de choque     | Sinergia | `gasCloud` +3 % por cada `supernova`                                             | 80 `heavyElement` | 5 `supernova`             |
| `reionization`      | Reionización        | Puente   | `recombination` +2 % por cada `stellarCollapse`                                  | 2.000 `star`      | 15 `stellarCollapse`      |
| `starburst`         | Brote estelar       | Fenómeno | Cazar una nube da además ×2 a la era estelar durante 20 s                        | 20.000 `star`     | tener `collapsingClouds`  |

**Orden en el contenido.** Las tres de cada era van juntas al final de las de esa era, en el orden de la tabla (el de compra medido). La lista de la pestaña Mejoras sigue ese orden.

Las condiciones de desbloqueo son de tipos que ya existen (`generatorAtLeast`, `upgradeOwned`): `unlock-hint.ts` no cambia.

## 2. Engine

### Efectos nuevos (`UpgradeEffect`)

| Efecto                                          | Regla                                                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `generatorSynergy { source, target, perUnit }`  | Multiplica la producción de `target` por `1 + perUnit × cantidad de source`. Cubre sinergias y puentes. |
| `generatorCostGrowth { generator, growth }`     | Reemplaza el crecimiento del costo de ese generador.                                                    |
| `phenomenonEcho { era }`                        | Cazar un fenómeno de la era programa un eco (ver abajo).                                                |
| `phenomenonTrace { era, perCatch, maxCatches }` | Multiplica la producción de la era por `1 + perCatch × min(trazas, maxCatches)`.                        |
| `phenomenonSurge { era, factor, seconds }`      | Cazar un fenómeno de la era multiplica su producción por `factor` durante `seconds`.                    |

- `generatorMultiplier` aplica sinergia, trazas y brote. Así las tasas que muestra la UI ya los incluyen.
- `generatorGrowth(state, id)` es la única fuente del crecimiento del costo. La usan `generatorCost`, `bulkCost` y `maxAffordable`, que hoy leen el contenido directamente. Al comprar Inflación el costo actual **baja**, porque se recalcula con la cantidad que ya tenés; es el efecto buscado.
- Una función pura expone el multiplicador actual de una sinergia, para mostrarlo en la tarjeta.
- El efecto se decide por la era **del fenómeno**, no por la de frente: una burbuja cuántica cazada en la nucleosíntesis también encadena, y una nube cazada en la era planeta también da el brote.

### Eco (Espuma en cascada)

- Al cazar una burbuja que no es eco, con la mejora comprada, se programa otra `PHENOMENON_ECHO.delaySeconds` (1,1 s) después, en un cuadrante libre distinto del cazado, elegido con el pseudoaleatorio determinista. Si no hay otro libre, sale en el mismo.
- El eco es **seguro**, no al azar, y no altera cuándo llega el próximo fenómeno normal.
- El lugar queda reservado: cuenta para `maxVisible` y ningún otro fenómeno puede ocupar ese cuadrante mientras tanto. Al cazar se libera un lugar, así que siempre hay sitio.
- Dura lo mismo que los demás (10 s), paga `PHENOMENON_ECHO.rewardSeconds` (11 s), suma a `prestige.phenomenaCaught` y **no** genera otro eco.
- Al aparecer toma el siguiente número de orden (`phenomenaSeen + 1`), como cualquiera.
- En un salto de tiempo (un tick mayor que `visibleSeconds` o el offline), los ecos programados se descartan, igual que los fenómenos visibles.

### Trazas (Litio primordial)

Cuentan los destellos cazados **desde que se compra la mejora**, en este universo. El contador se detiene en `maxCatches`.

### Brote (Brote estelar)

- Cazar otra nube durante un brote **reinicia** los 20 s; no se acumula ni en factor ni en tiempo.
- La recompensa de la nube que lo inicia se paga a la tasa de antes del brote. La de una cazada durante un brote ya incluye el ×2, igual que la ráfaga al rojo vivo.
- `tick` es exacto: si el brote termina dentro del paso, la producción se calcula en dos tramos. El resultado no depende del tamaño del paso.
- No corre offline: `simulateOffline` termina el brote antes de acreditar la ausencia.

### Estado nuevo (`stats`, se resetea en el Big Crunch)

- `echoes: { era, at, slot }[]`: ecos programados.
- `ActivePhenomenon.echo: boolean`.
- `phenomenonTraces: Record<EraId, number>`: contador entero, de 0 a `maxCatches`.
- `surgeEndsAt: Record<EraId, number>`: tiempo de juego en que termina el brote de cada era; 0 si no hubo.

`isStateValid` valida los cuatro. Todas las funciones devuelven la misma referencia si nada cambia.

### Guardado

La versión sigue en **3**: son campos nuevos con valor por defecto (`[]`, `false`, ceros), que `decodeSave` completa en las partidas viejas. Un valor inválido vuelve a su valor por defecto sin dañar el resto de la partida. No se tocan los fixtures existentes.

## 3. Balance

Medido en el prototipo, política "caza 1 de 2":

|                                             | Antes    | Con las 9 | Guarda (no cambia) |
| ------------------------------------------- | -------- | --------- | ------------------ |
| Era 2                                       | 10,8 min | 11,3 min  | 8,64–12,96         |
| Primer crunch disponible                    | 1,19 h   | 1,11 h    | 1,1–1,66           |
| Planeta                                     | 4,93 h   | 4,85 h    | 4,66–7             |
| Planeta, cazando todos                      | 4,19 h   | 4,19 h    | informativo        |
| Planeta, cazando todos y frecuencia al tope | 3,40 h   | 3,15 h    | informativo        |

Multiplicadores a las 3 h de juego: Materialización ×1,84 · Red de reacciones ×1,57 · Asimetría ×2,06 · Reionización ×1,94 · Ondas de choque ×2,08.

- El prototipo tenía las 9 mejoras juntas después de las estelares y hacía aparecer el eco sin demora. El simulador compra en el orden del contenido, así que el plan vuelve a medir con el orden final. **El primer crunch tiene solo 0,01 h de margen**: si se sale de la guarda se ajustan los costos de estas 9, no la guarda ni los números del frente 1.
- El jugador simulado caza la mitad de los ecos, con una regla propia y determinista: un eco nace de un fenómeno de número impar, así que la regla de "impares" podría no cazar nunca ninguno.
- **Pendientes para el frente 3:** el margen del primer crunch, y el pulso de `confinement` ×10 (9 compras) y `heliumSynthesis` ×10 (11 compras) contra un objetivo de 5.

## 4. Visual

### Referencia

Las maquetas aprobadas están en `prototipos/2026-12-15-frente-2-{cuantica,nucleosintesis,estelar}.html` (se abren en el navegador) y su GLSL, en los `.glsl` del mismo nombre. Incluyen variantes descartadas; valen solo las de esta tabla:

| Mejora              | Visual permanente                                                                      | En el `.glsl`                                         |
| ------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `cosmicInflation`   | **Plasma estirado**: las formas del plasma quedan el doble de grandes y más calmas     | `stretchK` en `quantumField` (factor de `q`: 1 → 0,5) |
| `materialization`   | **El plasma cuaja**: las crestas brillantes se vuelven rosas, por zonas que derivan    | `upTint`, `up[3]`                                     |
| `foamCascade`       | **Poros en el vacío**: huecos oscuros sin borde, en grupos, que laten despacio         | `bigPores`, `aimedWave`, `nest`, `up[4]`              |
| `reactionNetwork`   | **Corrientes del horno**: columnas de calor que suben y serpentean                     | `current`, `up[1]`                                    |
| `baryonAsymmetry`   | **Islas de antimateria**: manchas turquesas que arden en el borde, encogen y se apagan | `island`, `up[3]`                                     |
| `primordialLithium` | **Brasas que se juntan**: brasas carmín reunidas en 5 grupos                           | `ember`, `up[4]`; posiciones en `emb` del `.html`     |
| `reionization`      | **Gas iluminado**: las estrellas más brillantes encienden de turquesa el gas cercano   | `halo`, `up[1]`                                       |
| `shockWaves`        | **Remanentes**: cáscaras irregulares de supernova que crecen y se apagan               | `remnants`, `up[2]`                                   |
| `starburst`         | **Cúmulos**: grupos de estrellas jóvenes                                               | `cradle`, `up[4]`; puntos en `drawActors` del `.html` |

`stretchK` no está en el `.glsl`: lo inyectaba la maqueta en el shader real (`d * 0.17 * stretchK()`).

### Reacciones a los fenómenos

- **Poros:** al cazar, huecos más grandes se abren en oleada desde la burbuja cazada hacia el cuadrante del eco. Ahí se abre uno grande justo antes de que nazca el anillo. La oleada dura lo mismo que la demora del eco, y usa las posiciones reales.
- **Brasas:** la brasa nace donde se cazó el destello y viaja a su grupo (~1,8 s). Al cargar una partida, todas están ya en sus grupos: solo se guarda la cantidad.
- **Cúmulos:** durante el brote se encienden y nacen más estrellas, la nebulosa brilla un poco más, y el brillo baja a medida que se agotan los 20 s.

### Reglas

1. **Ninguna mejora se confunde con un fenómeno.** El anillo brillante es solo de la burbuja; la estrella de cuatro puntas, del destello; la espiral, de la nube.
2. **Ninguna mejora tiñe a un fenómeno.** Los tintes se apagan dentro de su foso (`clearOf` en las maquetas). Vale para las tres eras; la maqueta cuántica todavía no lo hace.
3. No repetir dibujos de otras escenas: la red de Voronoi es del prólogo, y los filamentos, de `darkAges`.
4. Todo va tramado con la matriz Bayer, sin mezclas suaves de color.
5. Se ve en la escena de su era. Cazar un fenómeno de una era anterior paga igual, pero sin la reacción del fondo.
6. La nucleosíntesis tiene que verse bien con niebla (horno) y sin ella (después de la recombinación).

### Integración

- Nueve capas nuevas en `SCENE_LAYERS`, con los mecanismos que ya existen: aparecen en `LAYER_FADE_SECONDS` al nacer la capa (`layerBorn`) y se apagan con `keep` en las transiciones. La compra suma un pulso de luz corto del propio fondo.
- Los datos viajan en un bloque nuevo de uniformes: intensidad y edad de cada capa, oleada del eco (origen, destino, avance), lista de puntos de luz (brasas o estrellas) y fuerza del brote. `UNIFORM_ORDER` y `UNIFORM_COUNT` se actualizan, y en 0 la escena queda idéntica a la actual.
- **Reloj:** las maquetas usan un tiempo corrido, pero en el juego las capas usan `layerB.y`, que da la vuelta cada `LAYER_TIME_PERIOD` (1.200 s). Todas las frecuencias se convierten con `cycles(m)` y los ciclos de `fract`/`floor` tienen que dividir al período, para que la vuelta no se note.
- Cúmulos: 25 estrellas en reposo y hasta 50 durante el brote.
- SkSL: bucles de cota constante, sin mezclar enteros y flotantes, y sin indexar arreglos con valores calculados. Las funciones de una capa no se evalúan si su intensidad es 0.
- **Movimiento reducido:** las capas aparecen completas y sin pulso, sin oleada ni viaje de brasas; el brote se muestra como brillo fijo.
- Las mejoras de la escalera (calor, fenómenos, autocompra) **no** suman capa propia: ya se ven por lo que hacen. Se actualiza el comentario de `scene-layers.ts` que lo dejaba para este frente.

### Ajustes > Ver animaciones

Un botón por mejora (9). Muestra la escena de su era con la capa naciendo y vuelve a la escena real, sin tocar la partida. Los de fenómeno simulan además una caza, con su reacción.

## 5. Interfaz y textos

- Nombre y descripción de las 9 en `es.json` y `en.json`. Los valores salen del contenido (`effect-text.ts`), no del texto.
- La tarjeta comprada muestra lo que la mejora da ahora:
  - sinergias y puentes: "ahora ×1,54";
  - litio: "12/25 · +12 %";
  - brote: "×2 · 14 s" mientras está activo.
- **Brote activo:** un indicador discreto en la zona del cosmos con el tiempo que queda, para verlo sin abrir Mejoras.
- El texto flotante al cazar usa lo que pagó ese fenómeno: "+22 s" o "+11 s" el eco.
- Accesibilidad: el eco tiene su botón "Atrapar fenómeno" y su aviso, como los demás. El brote se anuncia una vez al empezar, no cada segundo. Los valores de la tarjeta forman parte de su etiqueta.

## 6. Pruebas

- **Engine (TDD):**
  - Sinergia con 0 y con muchas unidades; puente entre eras; crecimiento reducido en costo unitario, ×10 y ×máx.
  - Eco: se programa, reserva su cuadrante, no encadena, paga 11 s, no altera el próximo fenómeno normal, se descarta en un salto.
  - Trazas: cuentan desde la compra, tope, reset en el Big Crunch.
  - Brote: reinicia sin acumular, un tick partido da lo mismo que dos, no corre offline.
- **Persistencia:** ida y vuelta de los campos nuevos, una partida v3 sin ellos y valores corruptos.
- **Visual:** bloque de uniformes en 0 sin las mejoras, orden y cantidad de uniformes, periodicidad del reloj, compilación del shader y movimiento reducido.
- **UI:** valor actual en las tarjetas, indicador del brote, texto "+11 s" y botón accesible del eco.
- **Balance:** las guardas sin cambios y `npm run balance` contra la tabla de la sección 3.
- **Cierre:** `npx jest --no-cache`, `npx tsc --noEmit`, revisión con `opus` y prueba en el celular. Ahí se mira también que la fluidez no baje con todas las capas de cada era compradas.

## Fuera de este frente

Mejoras de las eras nuevas (frente 5), rebalanceo y duración (frente 3), entradas del diario ligadas a estas mejoras (frente 4).
