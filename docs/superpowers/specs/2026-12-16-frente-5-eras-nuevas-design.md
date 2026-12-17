# Fase 6b · Frente 5 — Eras nuevas y más duración

Rama `fase-6b`. Contexto y principios: `2026-12-14-fase-6b-rumbo.md`. Se apoya en los frentes 1 (escalera y fenómenos) y 2 (mejoras con identidad). El autor eligió los nombres, las mejoras, las mecánicas, los controles y los visuales con maquetas, el 16/12/2026. Los números salen de un prototipo del engine medido con el simulador; su código está en `prototipos/2026-12-16-frente-5-engine.patch` (se aplica sobre `9762a39`). Es de referencia: no tiene pruebas, y el plan lo reescribe con TDD.

Lo marcado **[decisión mía]** lo decidió quien escribió el spec, sin consultarlo antes con el autor.

## Objetivo

El autor sintió que el juego tiene pocas eras, que se pasa mucho tiempo en cada una y que termina rápido. Este frente lo lleva de 4 eras y ~5 h activas a **7 eras en ~6 h activas, con algo nuevo cada pocos minutos**. Cada era nueva trae sus generadores, su fenómeno, su escena y **una mecánica propia**, para que avanzar cambie cómo se juega y no solo los números.

**Duración y ritmo.** La primera versión de este spec apuntaba a 15–20 h y medía 16. El autor pidió acortarla, después de ver que los juegos parecidos con final duran entre 4 y 18 h y que la queja más común es que el juego se frena, no que sea corto. La regla es **priorizar lo nuevo por sobre las horas**: arranque rápido, los tramos más largos cuando ya hay varias mecánicas para usar, y nunca una espera larga antes del final.

**Sería un fracaso** que las eras nuevas se sintieran como la misma era con otros nombres, que una mecánica obligara a estar pendiente del teléfono, o que las escenas nuevas bajaran la fluidez en el celular.

### No objetivos

- Diario completo (frente 4). Acá entran solo los hitos mínimos de la sección 6.
- Final animado (frente 6). Acá la primera célula termina el juego con el aviso que hoy usa el planeta.
- Mecánicas propias para Nucleosíntesis y Estelar, y el repaso gráfico de todas las eras: ver "Al cerrar el frente".
- Los pendientes de "Pulido final" del documento de prompts.
- Constantes o arquetipos nuevos.

## 1. Estructura

**Enfoques considerados para el Big Crunch:**

- A: las eras nuevas se abren solo con recursos. El Big Crunch deja de ser necesario para avanzar.
- B: una llave permanente por cada era nueva. Cuatro paredes seguidas que obligan a reiniciar.
- **C, elegido por el autor: una sola llave.** El Disco protoplanetario abre la Era solar. A la Galáctica se llega sin llave, y después los que frenan son los costos.

| #   | Id            | Nombre             | Tiempo cósmico         | Se abre con                                                 |
| --- | ------------- | ------------------ | ---------------------- | ----------------------------------------------------------- |
| 1–3 | (sin cambios) | Cuántica … Estelar | —                      | —                                                           |
| 4   | `galactic`    | Era galáctica      | 400 millones de años   | 8.000 `heavyElement`                                        |
| 5   | `solar`       | Era solar          | 9.230 millones de años | 100.000 `rareElement` **y** el Disco protoplanetario (60 ✦) |
| 6   | `planet`      | Era planetaria     | 9.260 millones de años | 250.000 `protoplanet`                                       |
| 7   | `livingEarth` | Tierra viva        | 9.400 millones de años | 500.000 `vapor`                                             |

- `planet` conserva su id y cambia de contenido y de lugar: ya no es la cuarta era.
- **Proyecto `rockyPlanet`** pasa a llamarse **"La Tierra"**: 30.000 `rock`, cierra la Era planetaria. Se desbloquea con 1 `rock`. No hace falta para abrir Tierra viva.
- **Proyecto nuevo `firstCell`, "Primera célula"**: 600.000 `protocell`, se desbloquea con 1 `protocell`. Es el final del juego; después se puede seguir jugando.
- **La era siguiente bloqueada.** Al final de la lista de la Era galáctica, sin el Disco, la fila de la Era solar muestra un candado y "Necesitás el Disco protoplanetario. Se consigue con Singularidades, en la pestaña Constantes." Reemplaza al aviso actual `rockyPlanetHint`.
- El reloj cósmico y sus rótulos usan los tiempos de la tabla.

## 2. Contenido

Cada generador gasta lo que produce el anterior, y el primero de cada era gasta el último recurso de la era anterior.

### Generadores (base · crecimiento · producción por segundo)

| Era         | Generador                                        | Gasta → produce               | Números          |
| ----------- | ------------------------------------------------ | ----------------------------- | ---------------- |
| Galáctica   | `darkHalo` Halo oscuro                           | `heavyElement` → `darkMatter` | 500 · 1,15 · 1   |
|             | `dwarfGalaxy` Galaxia enana                      | `darkMatter` → `dwarfGalaxy`  | 600 · 1,17 · 0,5 |
|             | `galaxyMerger` Fusión galáctica                  | `dwarfGalaxy` → `galaxy`      | 300 · 1,20 · 0,3 |
|             | `neutronMerger` Choque de estrellas de neutrones | `galaxy` → `rareElement`      | 150 · 1,22 · 0,1 |
| Solar       | `solarNebula` Nebulosa solar                     | `rareElement` → `dust`        | 2.000 · 1,15 · 1 |
|             | `accretion` Acreción                             | `dust` → `planetesimal`       | 600 · 1,17 · 0,5 |
|             | `iceLine` Línea de hielo                         | `planetesimal` → `ice`        | 300 · 1,20 · 0,3 |
|             | `planetEmbryo` Embrión planetario                | `ice` → `protoplanet`         | 150 · 1,22 · 0,1 |
| Planetaria  | `bombardment` Bombardeo                          | `protoplanet` → `magma`       | 3.000 · 1,15 · 1 |
|             | `ironCore` Núcleo de hierro                      | `magma` → `iron`              | 600 · 1,17 · 0,5 |
|             | `crust` Corteza                                  | `iron` → `rock`               | 300 · 1,20 · 0,3 |
|             | `volcano` Volcanes                               | `rock` → `vapor`              | 150 · 1,22 · 0,1 |
| Tierra viva | `rainfall` Lluvia                                | `vapor` → `water`             | 5.000 · 1,15 · 1 |
|             | `hydrothermalVent` Fuente hidrotermal            | `water` → `organic`           | 600 · 1,17 · 0,5 |
|             | `rnaWorld` Mundo de ARN                          | `organic` → `rna`             | 300 · 1,20 · 0,3 |
|             | `protocell` Protocélula                          | `rna` → `protocell`           | 150 · 1,22 · 0,1 |

El primero de cada era está siempre disponible; los demás se desbloquean con el 40 % de su costo base. El toque paga 4 unidades base del primer recurso en las cuatro eras (`TAP_BASE_BY_ERA`).

### Mejoras de la escalera

Los cuatro pasos del frente 1: toque ×3, tope de calor ×3, fenómenos, autocompra. Toque siempre disponible; calor pide el toque; fenómenos pide 10 del 2.º generador; autocompra pide N del 3.º. Toque y calor se pagan con el 1.er recurso de la era; fenómenos, con el 2.º; autocompra, con el 3.º.

| Era         | Toque                            | Calor                              | Fenómenos                     | Autocompra                                             |
| ----------- | -------------------------------- | ---------------------------------- | ----------------------------- | ------------------------------------------------------ |
| Galáctica   | `darkPull` Tirón oscuro 400      | `hotHalo` Halo caliente 2.000      | `quasars` Cuásares 5.000      | `cosmicWeb` Red cósmica 20.000 (20)                    |
| Solar       | `solarWind` Viento solar 400     | `solarIgnition` Encendido 4.000    | `comets` Cometas 8.000        | `orbitalOrder` Orden orbital 60.000 (20)               |
| Planetaria  | `meteorRain` Lluvia de rocas 400 | `magmaOcean` Océano de magma 4.000 | `meteorites` Meteoritos 8.000 | `livingCrust` Corteza viva 150.000 (15)                |
| Tierra viva | `firstRain` Primera lluvia 400   | `warmSeas` Mares tibios 4.000      | `storms` Tormentas 8.000      | `selfSustainingLife` Vida que se sostiene 500.000 (15) |

### Mejoras ×2 (una por generador, en el orden de los generadores)

Se pagan con lo que produce su generador y piden 5 unidades de él (8 en la Solar).

| Era         | ×2                                                                                           |
| ----------- | -------------------------------------------------------------------------------------------- |
| Galáctica   | `coldDarkMatter` 3.000 · `tidalTails` 2.000 · `starburstMergers` 1.000 · `kilonova` 100      |
| Solar       | `nebulaCollapse` 15.000 · `stickyDust` 12.000 · `frozenGrains` 8.000 · `runawayGrowth` 1.500 |
| Planetaria  | `lateAccretion` 6.000 · `ironCatastrophe` 4.000 · `graniteRoots` 3.000 · `outgassing` 1.000  |
| Tierra viva | `waterCycle` 6.000 · `mineralCatalysis` 3.000 · `ribozymes` 30.000 · `lipidMembranes` 1.000  |

`rProcess` y `kilonova` ya existen en la era `planet` y pasan a la Galáctica. `rProcess` sigue siendo ×2 a `supernova`, por 60 `heavyElement`, sin condición. `kilonova` pasa a ser el ×2 de `neutronMerger`.

### Mejoras con identidad

| Era         | Mejora                                      | Efecto                                                  | Costo                 | Desbloqueo        |
| ----------- | ------------------------------------------- | ------------------------------------------------------- | --------------------- | ----------------- |
| Galáctica   | `galacticCannibalism` Canibalismo galáctico | Mecánica **Fusionar**                                   | 8.000 `dwarfGalaxy`   | 15 `dwarfGalaxy`  |
|             | `spiralArms` Brazos espirales               | Puente: `stellarCollapse` +2 % por cada `galaxyMerger`  | 6.000 `galaxy`        | 10 `galaxyMerger` |
|             | `relativisticJet` Chorro relativista        | Cazar un cuásar da ×2 a la era 20 s                     | 15.000 `galaxy`       | `quasars`         |
| Solar       | `jupiterMigration` Migración de Júpiter     | Mecánica **Órbita**                                     | 10.000 `planetesimal` | 5 `iceLine`       |
|             | `nearbySupernova` Supernova vecina          | Puente: `solarNebula` +2 % por cada `supernova`         | 40.000 `planetesimal` | 15 `solarNebula`  |
|             | `splitComet` Cometa partido                 | Eco: cazar un cometa hace pasar otro, que paga la mitad | 30.000 `ice`          | `comets`          |
| Planetaria  | `plateTectonics` Tectónica de placas        | Mecánica **Presión**                                    | 15.000 `iron`         | 10 `ironCore`     |
|             | `theia` Theia                               | Sinergia: `ironCore` +1 % por cada `bombardment`        | 100.000 `iron`        | 15 `bombardment`  |
|             | `lateBombardment` Bombardeo tardío          | Cada meteorito cazado suma +1 % a la era, hasta +25 %   | 60.000 `rock`         | `meteorites`      |
| Tierra viva | `cometWater` Agua de cometas                | Puente: `rainfall` +2 % por cada `iceLine`              | 60.000 `water`        | 10 `rainfall`     |
|             | `selfCopy` Autocopia                        | Mecánica **Crecimiento propio**                         | 60.000 `rna`          | 5 `rnaWorld`      |
|             | `primordialSoup` Caldo primordial           | Cazar una tormenta da ×2 a la era 20 s                  | 250.000 `organic`     | `storms`          |

Orden del contenido dentro de cada era: `rProcess` (solo Galáctica), escalera, ×2, identidad. El simulador compra en ese orden.

### Prestige

- **Memoria cósmica [decisión mía].** Después de un Big Crunch, los generadores de las eras que ya superaste en un universo anterior producen **×5**. "Superada" es toda era anterior a la más lejana que abriste; la más lejana no recibe el bono. Es automática y gratis, y no cambia nada del primer universo. Sin ella, cada Big Crunch obligaba a rehacer 50–70 min de eras conocidas. El título de cada era con el bono muestra "Memoria cósmica ×5", y el aviso del primer Big Crunch la explica en una línea. El engine guarda `prestige.furthestEra` (orden de la era) al hacer el Big Crunch.
- **Singularidades:** cada era nueva abierta multiplica la ganancia del Big Crunch por 1,5 (hasta ×5,06). Es un campo del contenido (`singularityFactor`).
- **Cuatro mejoras permanentes nuevas [decisión mía]**, ×3 a la producción de su era, para que un Big Crunch tardío siempre pague algo: `darkScaffolding` Andamio oscuro (Galáctica, 110 ✦), `solarSeeds` Semillas solares (450 ✦), `planetaryMemory` Memoria planetaria (900 ✦), `sparkOfLife` Chispa de vida (1.500 ✦).
- **Forja y frecuencia de fenómenos [decisión mía]:** el último nivel de la Forja pasa de 150 a 200 ✦ y el de frecuencia, de 120 a 170 ✦. Se mantiene la regla: no se pagan antes del tercer Big Crunch.
- **Arquetipo `fineTuned` [decisión mía]:** el −50 % pasa de "La Tierra" a la Primera célula, que es el nuevo final.

## 3. Mecánicas

Una por era nueva. Las cuatro se resetean en el Big Crunch.

| Mecánica               | Regla                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fusionar**           | Sacrifica la mitad de las unidades de `dwarfGalaxy` (redondeada hacia abajo) y suma **+50 %** a la producción de la era galáctica hasta el Big Crunch. La primera pide tener 20 unidades; cada siguiente, 10 más. Los bonos se suman: 3 fusiones = ×2,5. |
| **Órbita de Júpiter**  | Adentro: `accretion` ×2 e `iceLine` ×0,75. Afuera: al revés. Empieza adentro. Después de moverla hay que esperar 60 s de juego.                                                                                                                          |
| **Presión**            | Se llena sola en 240 s. Liberarla paga `60 · p²` segundos de producción (llena 60 s, por la mitad 15 s) y la vacía. Se puede desde el 25 %.                                                                                                              |
| **Crecimiento propio** | `rnaWorld` crece de ×1 a ×3 en 600 s, en línea recta. Cada tormenta cazada adelanta 60 s. No tiene botón.                                                                                                                                                |

- La fusión mostrada en las maquetas daba +25 %. **[Decisión mía]** sube a +50 %: con +25 % casi no cambiaba el tiempo total.
- La unidad sacrificada no se devuelve, y el costo de `dwarfGalaxy` baja porque depende de la cantidad actual.
- Presión y crecimiento quedan **en pausa con el juego cerrado**: conservan su valor, y el multiplicador de la autocopia se aplica a lo producido offline. La espera de la órbita sí corre.
- La recompensa de la presión usa las tasas del momento: conviene liberarla durante un brote. Es una decisión para el jugador, no un error.

### Engine

- Tipos de efecto nuevos: `merge`, `orbit`, `pressure`, `selfCopy`, con sus números en el contenido. Efecto permanente `unlocksEra`. `EraDef.unlock` (condición) y `EraDef.singularityFactor`.
- Estado nuevo en `stats`: `merges`, `orbit` (`'inner' | 'outer'`), `orbitMovedAt` (`number | null`, tiempo de juego), `pressureSeconds`, `copySeconds`.
- Acciones puras en `mechanics.ts`: fusionar, mover la órbita, liberar la presión. Si no se puede, devuelven la misma referencia. Cada una tiene su consulta "¿se puede?" y la ganancia que daría, para la UI.
- `generatorMultiplier` incluye fusión, órbita y autocopia; las tasas que muestra la UI ya las reflejan.
- `tick` sigue siendo exacto: parte el paso donde la autocopia llega al techo y, en cada tramo, usa su valor a mitad de camino (es lineal, así que da el resultado exacto).
- `simulateOffline` congela presión y autocopia.
- La autocompra puede comprar `dwarfGalaxy` entre fusiones. Es lo buscado: reconstruye lo sacrificado.

### Controles

Maqueta: `prototipos/2026-12-16-frente-5-controles.html`. Cada mecánica es una **tarjeta turquesa arriba de los generadores**, en la pestaña Universo. Aparece al comprar su mejora y queda visible mientras la mejora esté comprada.

- Se muestran las tarjetas de todas las mecánicas compradas, con la era más nueva primero.
- Cada tarjeta dice qué pasa ahora y qué pasaría: "×2,5 a la era · Fusionar 14 galaxias", "Te faltan 6", "Adentro / Afuera · 0:42", barra de presión con "+38 s", "ARN ×1,8 · máximo en 6:10".
- **Accesibilidad:** botones de al menos 48 dp, con rol, estado y etiqueta que incluye el efecto. Los contadores no se anuncian cada segundo; sí se anuncia una vez el resultado de cada acción.
- El indicador de brote del frente 2 sirve tal cual para Galáctica y Tierra viva.

## 4. Fenómenos

Siguen las reglas del frente 1: 10 s visibles, cuatro cuadrantes, 22 s de producción.

| Era         | Fenómeno                                                              | Color   |
| ----------- | --------------------------------------------------------------------- | ------- |
| Galáctica   | Cuásar: agujero negro con disco inclinado y arco de luz               | Dorado  |
| Solar       | Cometa que cae despacio hacia el Sol, con la cola detrás              | Celeste |
| Planetaria  | Meteorito que cae hacia el planeta                                    | Verdoso |
| Tierra viva | Tormenta: nubes que se encienden por dentro, sin rayos y sin parpadeo | Violeta |

- **Lugar por era.** `phenomenonSpot` recibe la era de la escena. Galáctica y Solar usan toda la zona, pero el cometa no puede nacer sobre el Sol. En la Planetaria, los cuadrantes rodean al globo y su recorrido termina sobre él. En Tierra viva, los cuatro lugares caen sobre el planeta, nunca en el cielo.
- **Los que se mueven** (cometa y meteorito) recorren a lo sumo 90 dp centrados en su lugar. Así todo el recorrido queda dentro del radio de toque de 64 dp y ni el toque ni el botón accesible tienen que seguirlos. Con movimiento reducido quedan quietos.
- Sigue valiendo la regla de que los fenómenos de una era anterior se ven y se cazan en la escena actual, hasta comprar los de la nueva.

## 5. Visual

### Estilo: más densidad y profundidad

Decidido por el autor el 17/12/2026, con la maqueta `prototipos/2026-12-17-estilo-galactica.html` (la Galáctica en tres versiones, con botones de fusión, de entrada a la era y de tamaño de píxel, y un medidor de costo). El autor quería más definición y profundidad, como la opción C "Desde adentro" de la Solar, sin perder la estética: los mismos colores, el tramado, el píxel gordo y las escenas ya aprobadas.

**Enfoques considerados:**

- A: el estilo actual, con píxel de 4 dp y escenas planas.
- **B, elegido: el mismo encuadre de cada escena aprobada, pero con perspectiva real y píxel de 3 dp.**
- C: una cámara metida dentro de la escena, como la opción C de la Solar. Impacta más, pero su fondo cargado compite con los fenómenos y las mejoras, y cuesta más. Sus planos se usan cuando la cámara viaja.
- Píxel de 2 dp: descartado. Cuesta cuatro veces más y se pierde el píxel gordo.

**Costo medido** en la maqueta, sin contar las partículas. Es el fondo de pantalla entera, comparado con la era estelar completa de hoy, que es el límite del spec. Se midió en la GPU de una PC; en el celular la proporción puede cambiar.

|           | 4 dp | 3 dp | 2 dp |
| --------- | ---- | ---- | ---- |
| A, actual | ×1,2 | —    | —    |
| B         | ×1,3 | ×2,1 | ×4,2 |
| C         | ×1,6 | ×2,6 | ×5,4 |

La profundidad cuesta poco; lo caro es la densidad. Por eso existe el ajuste de calidad de más abajo.

#### Reglas del estilo

1. **La perspectiva es la base de las cuatro escenas, no un efecto aparte.** Cada escena tiene una cámara real (distancia, elevación, giro y foco) y está hecha de cosas con lugar en 3D: planos, capas con espesor y objetos. Los objetos se tapan entre sí (el polvo cruza delante del núcleo, la Luna pasa por delante y por detrás del planeta), cambian de tamaño con la distancia y producen paralaje. La cámara tiene un vaivén lento, de un ciclo cada 25–40 s. Con movimiento reducido queda quieta.
2. **Las mejoras, las mecánicas, los fenómenos y las transiciones también usan la cámara:** la onda de una fusión recorre el plano del disco en perspectiva, Júpiter cambia de tamaño al pasar a la órbita de afuera, y las grietas y los cráteres siguen la curva del globo. Las transiciones son viajes de cámara: alejarse, entrar o rodear. Los planos "desde adentro" de la opción C aparecen en esos viajes y en momentos fuertes, como fusionar o liberar la presión.
3. **La cámara nunca saca a un fenómeno de su lugar.** Los fenómenos siguen en coordenadas de pantalla, con su radio de toque de 64 dp, y se dibujan encima de la escena con su foso. El vaivén solo mueve el fondo.
4. **Se conserva la estética:** la misma paleta de 6 niveles por era, el tramado Bayer, el píxel cuadrado sin suavizar, los fenómenos de la sección 4 y las variantes de la tabla de Referencia. Lo que cambia es el detalle y la profundidad, no el dibujo.
5. **Las escenas se escriben en unidades del mundo, no en celdas.** El píxel solo decide con cuánto detalle se muestra la escena: una misma escena tiene que verse igual de compuesta a 4 dp o a 3 dp, como en la maqueta (`p = (cell + 0,5) · dp / 4`). Lo que depende de una sola celda (estrellas sueltas, destellos) ajusta su cantidad a la densidad, para que el cielo no se llene más con píxeles más chicos.
6. **El tamaño de píxel va por programa.** Las eras viejas siguen en 4 dp hasta el pulido final, y las cuatro nuevas usan el nivel de calidad. En una disolución entre programas, cada escena se dibuja en su propia superficie, con su tamaño de píxel, y se componen como dice "Técnica". Las partículas y los puntos usan el tamaño de píxel de la escena en la que están.

#### Ajuste de calidad gráfica

| Nivel | Píxel de las eras nuevas | Fondo  | Costo aproximado contra la estelar |
| ----- | ------------------------ | ------ | ---------------------------------- |
| Alta  | 3 dp                     | 60 fps | ×2,1                               |
| Media | 3 dp                     | 30 fps | ~×1 por segundo                    |
| Baja  | 4 dp                     | 30 fps | ~×0,65 por segundo                 |

- Partículas, toques e interfaz van siempre a 60 fps. Durante una transición el fondo se redibuja en cada cuadro, como hoy, en todos los niveles.
- **Automático por defecto.** En cada sesión, el juego mide los primeros ~10 s de escena (con el mismo criterio que el medidor de Ajustes) y, si el p95 del cuadro supera 18,2 ms, baja un nivel. Nunca sube solo durante la sesión. **[decisión mía]** Recuerda el último nivel bueno del dispositivo y arranca ahí.
- En Ajustes, "Calidad gráfica" ofrece Automática, Alta, Media y Baja, con textos en `es.json` y `en.json`. El nivel elegido se guarda con los ajustes, no con la partida.
- `PERF_BUDGET` deja de ser una constante: es el punto de partida, y el nivel de calidad elige `pixelDp` y `bgFps`.
- **El A55 decide el nivel por defecto, no si el estilo es viable.** Si ni Baja le alcanza, primero se recortan las octavas de ruido y las capas del disco, y después los segmentos de las estelas (ver "Técnica").

### Referencia

Las maquetas están en `prototipos/2026-12-16-frente-5-*.html`, con su GLSL adentro. Incluyen variantes descartadas: valen solo las de esta tabla.

| Escena      | Fondo                                                                                  | Mejoras con identidad                                                                                                                                                                        | Archivos                                                                              |
| ----------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Galáctica   | **B, La gran galaxia**: disco inclinado con franja de polvo, petróleo y dorado         | Canibalismo **A**: tres satélites con estela que sigue su recorrido real · Brazos **B**: con cunas rosas · Chorro **A**: se alarga durante el ×2                                             | `galactica-escena`, `galactica-mejoras`                                               |
| Solar       | **B, Disco de frente**: anillos de polvo que giran alrededor del Sol, marrón y dorado  | Júpiter **B**: surco con ondas; brilla más el lado potenciado · Supernova **A**: granos radiactivos violetas · Cometa partido **A**: cinturón de hielo                                       | `solar-escena`, `solar-mejoras`; el cometa válido es `sceneSo` de `planetaria-escena` |
| Planetaria  | **A, Mundo entero**: globo de lava que gira; negro, rojo y naranja                     | Tectónica **A**: grietas que brillan con la presión y estallan al liberarla · Theia **A**: la Luna pasa por delante y por detrás · Bombardeo tardío **A**: cráteres que giran con el planeta | `planetaria-escena`, `planetaria-mejoras` (ahí la tercera se llama "Vetas de metal")  |
| Tierra viva | **B, Más cerca**: horizonte curvo, mares donde había lava, continentes marrones, nubes | Agua de cometas **A**: mares más grandes · Autocopia **B**: remolinos esmeralda, más cuanto más creció · Caldo **B**: charcas tibias rosas                                                   | `tierra-viva-escena`, `tierra-viva-mejoras` (tormenta **A**)                          |

### La escena responde al juego

- **Las mecánicas se ven con sus datos reales:** Júpiter está en la órbita elegida y viaja a la otra en ~2 s; las grietas siguen la presión; los remolinos siguen la autocopia; fusionar hace caer un satélite y enciende el núcleo. Los satélites son decorativos: siempre son tres y el que cayó reaparece.
- **Generadores y ×2 [decisión mía].** En estas eras no hay actores sueltos por unidad: cada generador hace crecer un rasgo de su escena, de 0 a 100 unidades, rápido al principio (10 → 40 %, 25 → 60 %, 50 → 80 %, 100 → 100 %). Su ×2 lo refuerza de forma permanente, con un pulso de luz al comprarlo.

| Era         | 1.º                     | 2.º                                | 3.º                           | 4.º                                |
| ----------- | ----------------------- | ---------------------------------- | ----------------------------- | ---------------------------------- |
| Galáctica   | Tamaño y halo del disco | Galaxias enanas lejanas            | Brillo y tamaño del núcleo    | Destellos de kilonova              |
| Solar       | Densidad del polvo      | Grumos en los anillos              | Escarcha en la mitad exterior | Protoplanetas chicos en los surcos |
| Planetaria  | Cantidad de lava        | Resplandor del borde               | Placas de corteza oscura      | Puntos de erupción y humo          |
| Tierra viva | Cantidad de nubes       | Brillos tibios en el fondo del mar | Verde tenue en las costas     | Destellos mínimos en el agua       |

Al comprar, la partícula vuela como hoy, pero hasta un punto fijo del rasgo de ese generador, y el rasgo crece cuando llega. Los umbrales 10/25/50/100 conservan su celebración (onda, sonido y aviso), sin sumar un actor especial.

Con 0 unidades la escena ya tiene que verse completa y linda; los generadores suman. `kilonovaFlashes` y `goldDust`, las capas actuales de `kilonova` y `rProcess`, pasan a la Galáctica.

- **La lente gravitatoria** de la opción C de la Galáctica aparece ~3 s al comprar el primer `darkHalo` del universo, como efecto breve.
- **Cráteres:** se guarda solo la cantidad, como las brasas. Cada cráter tiene un lugar fijo que sale de su índice; el recién cazado nace donde cayó el meteorito y conserva ese lugar hasta cerrar el juego.
- **La Tierra** (`rockyPlanet`) deja de dibujar el planeta viejo. Al comprarlo, el globo da un pulso y asoma un borde azul fino.

### Transiciones de era

| Hacia       | Qué se ve                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Galáctica   | **[decisión mía]** La cámara se aleja: las estrellas se juntan en un punto de luz, que resulta ser el núcleo de la gran galaxia. El disco aparece girando a su alrededor. |
| Solar       | Aprobada: se entra al disco, visto desde adentro (opción C de `solar-escena`); el Sol se enciende y la cámara sube hasta verlo de frente.                                 |
| Planetaria  | La transición `disk` actual (los grumos chocan y queda una brasa) pasa a esta era: la brasa crece y es el globo de lava.                                                  |
| Tierra viva | Aprobada, en `tierra-viva-escena`: la lava se apaga, sale vapor, suben los mares y la cámara se acerca.                                                                   |

Duran lo mismo que las actuales, se pueden saltear, y con movimiento reducido son una disolución corta. Llevan título y sonido de era.

### Reglas

1. Las seis reglas visuales del frente 2 siguen vigentes. En especial: ninguna mejora se confunde con un fenómeno ni lo tiñe.
2. **El foso de los fenómenos se aplica al final**, después de toda la luz de las mejoras y las mecánicas, para que esa luz no le quite contraste. Es el problema que quedó anotado en el frente 2; acá no se repite.
3. Los brazos espirales se comparan con la nube en espiral de la era estelar, en el shader real: no pueden parecer el mismo dibujo.
4. Los destellos no parpadean: como mucho, un cambio de brillo por segundo.

### Técnica

- **Un segundo programa SkSL** para las cuatro escenas nuevas. Enfoques considerados: sumar las escenas al shader actual (lo haría el doble de largo, y lo pagarían también las eras viejas), un shader por escena (complica las disoluciones), o **dos programas, uno para las tres primeras eras y otro para las cuatro nuevas** (elegido). El shader actual pierde su escena 3 (el planeta viejo).
- Las piezas comunes (tramado, ruido, fenómenos, Big Crunch) son fragmentos de texto compartidos. Los dos programas reciben **el mismo bloque de uniformes**, más un bloque nuevo al final con los datos de las mecánicas y de los generadores, de la escena actual y de la que se va.
- **Disoluciones que cruzan programas.** Se dibuja entera la escena que se va, con su programa, y encima la que llega con el suyo, transparente en las celdas que todavía no cambiaron. Vale **en los dos sentidos**, porque hay tres casos: estelar → galáctica, saltear el Big Crunch desde una era nueva (vuelve al vacío del prólogo) y las vistas previas de Ajustes, que van a cualquier era y vuelven. Si las dos escenas son del mismo programa, todo sigue como hoy.
- El segundo programa se compila al entrar a la era estelar, al cargar una partida más avanzada o al pedir una vista previa que lo use. Nunca en el primer cuadro de una transición de era.
- Se respetan las reglas del frente 2 para SkSL y para el reloj periódico de 1.200 s. Las maquetas usan tiempo corrido: hay que convertir sus frecuencias.
- El `hash` con `sin` de las maquetas pierde precisión en GPU móviles: se usa el del shader actual.
- **Fluidez:** se mide en el Galaxy A55 con el medidor de Ajustes, con todas las mejoras compradas, en los tres niveles de calidad. En **Media**, ninguna escena nueva puede rendir peor que la era estelar completa; Alta queda para los teléfonos que la sostengan. Si no llega, se recortan primero las octavas de ruido y las capas del disco, y después los segmentos de la estela. El medidor suma un selector de nivel de calidad.

### Ajustes > Ver animaciones

Botones nuevos: 3 transiciones (la cuarta, `disk`, ya está y cambia de era), 4 fenómenos, 12 mejoras con identidad y la lente gravitatoria. No tocan la partida.

### Sonido

Cada era nueva necesita los 16 sonidos que tiene cada una hoy (toques, compra, aterrizaje, era, hito, umbrales, música), hechos con `npm run sounds`. `planet` conserva los suyos. Las acciones de las mecánicas reutilizan: fusionar y liberar la presión, el de hito; mover la órbita, el de compra.

## 6. Textos, hitos y avisos

- Todo en `es.json` y `en.json`: 4 eras, 16 recursos, 16 generadores, 43 mejoras nuevas (más `rProcess` y `kilonova`, que cambian), 4 permanentes, 2 proyectos, tarjetas, fenómenos, transiciones e hitos. Cada descripción cuenta algo real en una o dos oraciones. Los números salen del contenido, no del texto.
- **Hitos mínimos del diario:** `galaxyEra` (se abre la Galáctica), `cosmicGold` (1 `rareElement`), `solarEra` (se abre la Solar), `firstProtoplanet` (1 `protoplanet`), `moltenWorld` (se abre la Planetaria), `firstWorld` (ya existe: La Tierra), `firstOcean` (1 `water`) y `firstLife` (Primera célula).
- **Avisos:** el de fin (`mvpComplete`) pasa de `firstWorld` a `firstLife`, con texto nuevo. `firstWorld` tiene el suyo, más corto: "¡La Tierra!".

## 7. Partidas guardadas

La versión sube de 3 a **4**, con su fixture. Una partida v3 con la era `planet` abierta la tiene en el lugar de la que hoy es la Galáctica (se abría con elementos pesados).

- `planet` en las eras abiertas se reemplaza por `galactic`.
- `rockyPlanet` sale de los proyectos comprados y desbloqueados: ahora pertenece a una era todavía cerrada.
- `firstWorld` se conserva si estaba: los logros no se quitan.
- El Disco, si estaba comprado, abre la Era solar sin más. `rProcess` y `kilonova` se conservan.
- `furthestEra` es 3 (estelar) si la partida ya hizo algún Big Crunch, y 0 si no.
- Los campos nuevos toman su valor por defecto; uno inválido o fuera de rango vuelve a ese valor al cargar (`serialize.ts`), sin dañar el resto. `isStateValid` también comprueba sus rangos.
- Los fixtures v1 a v3 no se tocan, y las tres cargan en la versión 4.

## 8. Balance

Medido en el prototipo con el perfil base (caza 1 de 2 fenómenos):

|                                                  | Hoy    | Con las eras nuevas         |
| ------------------------------------------------ | ------ | --------------------------- |
| Primer Big Crunch disponible                     | 1,11 h | 1,13 h                      |
| Era galáctica / Solar / Planetaria / Tierra viva | —      | 1,7 / 3,4 / 4,1 / 5,1 h     |
| La Tierra                                        | 4,85 h | 4,6 h                       |
| **Primera célula (final)**                       | —      | **6,3 h**                   |
| Big Crunch                                       | 4      | 6                           |
| Cazando todos los fenómenos                      | 4,19 h | 5,3 h                       |
| Ídem, con la frecuencia al tope                  | 3,15 h | 4,3 h                       |
| Sesiones de 1 h + 8 h cerrado                    | —      | 5,0 h activas (45 h reales) |

- Constantes en sus extremos y arquetipos: entre ×0,83 y ×1,11 del perfil base (permitido: 0,6–1,6).
- **Novedad:** se cuenta como nuevo la primera vez de una mejora, una era o un proyecto, y cada Big Crunch. El mayor tramo sin nada nuevo es de 28 min, justo después del último Big Crunch; todos los demás duran menos de 20. Volver a comprar algo tras un Big Crunch no cuenta.
- Un jugador real es menos eficiente que el simulado: va a tardar más.
- **Regla de Big Crunch del simulador:** la del pico, y además solo si lo ganado paga una permanente nueva y la era siguiente (o el final) está a más de 45 min. Ese tiempo es lo que falta pagar dividido por la producción actual de ese recurso; una era cerrada por falta del Disco cuenta como lejana. Si lo ganado ya paga el Disco y no quedan mejoras de la Galáctica por comprar, reinicia sin esperar al pico, y el Disco es lo primero que compra. Sin esto el simulador reinicia sin ganar nada.
- El jugador simulado usa las mecánicas con una regla simple: fusiona cuando puede, pasa la órbita afuera con 25 `iceLine` y libera la presión llena.
- **Objetivos nuevos:** final 5–8 h; La Tierra 3,5–6 h; 5–8 Big Crunch; **ningún tramo de más de 30 min sin nada nuevo**, también como prueba automática. Era 2 y primer Big Crunch, sin cambios. Los perfiles se comparan por el tiempo al final, no al planeta.
- **Guardas de `balance.test.ts`:** el valor medido con el contenido final ± 20 %. Si el contenido no cae en los objetivos, se ajustan los costos de las eras nuevas, no los de las tres primeras ni las guardas.
- `npm run balance` agrega al informe la apertura de cada era y el mayor tramo sin nada nuevo.

## 9. Pruebas

- **Engine (TDD):** cada mecánica en sus bordes (19 y 20 unidades, 24,9 % y 25 %, 59 y 60 s); la autocopia da lo mismo en un paso largo que en muchos cortos, también cruzando el techo y un brote; pausa offline; reseteo en el Big Crunch; la Era solar no se abre sin el Disco, ni siquiera con recursos; ganancia de Singularidades por era; la memoria cósmica no toca el primer universo ni la era más lejana.
- **Contenido:** cada generador gasta un recurso que alguien produce; ids de capas, fenómenos, sonidos y textos completos para las 7 eras, verificados por recorrido y no con listas a mano.
- **Persistencia:** v3 con `planet` sola, con el proyecto comprado y con el Disco; ida y vuelta de los campos nuevos; valores corruptos.
- **Visual:** compilan los dos programas; cada escena nueva da la misma composición en 4 y 3 dp (unidades del mundo); el nivel automático baja con cuadros lentos y nunca sube solo; los fenómenos no se mueven con el vaivén de la cámara; el orden y la cantidad de uniformes; periodicidad del reloj; con los bloques en 0 las tres primeras escenas quedan idénticas a hoy; los lugares de los fenómenos caen donde corresponde; movimiento reducido.
- **UI:** estados de cada tarjeta, fila de la era bloqueada, etiquetas accesibles.
- **Cierre:** `npx jest --no-cache`, `npx tsc --noEmit`, `npm run balance`, revisión con `opus` y prueba en el celular.

## 10. Orden de trabajo

En dos partes, cada una jugable y con su prueba en el celular:

1. **Engine, contenido, guardado, textos, controles y balance.** Mientras tanto las cuatro eras usan la escena actual del planeta con su propia paleta, y sus fenómenos se dibujan como la nube estelar, para que se puedan ver y cazar. El autor ya puede jugar las eras y opinar sobre el ritmo.
2. **Escenas, mejoras visibles, fenómenos, transiciones y sonido**, con el estilo de la sección 5. Primero la arquitectura de dos programas, el tamaño de píxel por programa y el ajuste de calidad, con la Galáctica completa, medida en el celular en los tres niveles. Después las otras tres.

## Para el frente 6 (final)

- La cámara baja de la órbita a la superficie. Sirven la costa y el corte del océano ya diseñados en `prototipos/2026-12-16-frente-5-tierra-viva-superficie.html`.
- Idea del autor: mostrar el paso de la vida (célula, mares con vida, plantas, animales) mientras el reloj corre hasta hoy.

## Al cerrar el frente

Recordarle al autor dos cosas que pidió ver con el juego terminado:

1. Si Nucleosíntesis y Estelar suman una mecánica propia, en un frente aparte.
2. Ya decidido (17/12/2026): las tres eras viejas pasan al estilo de la sección 5 en el pulido final, con escenas en unidades del mundo, perspectiva y el ajuste de calidad. Recordarle que ese trabajo sigue pendiente.
