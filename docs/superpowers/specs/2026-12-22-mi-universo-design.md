# "Mi universo" (Fase 6b): rediseño de la línea de tiempo

Rama `fase-6b-7`. Maqueta aprobada: [`prototipos/2026-12-22-mi-universo.html`](prototipos/2026-12-22-mi-universo.html).
Reemplaza la sección 2 ("Línea de tiempo") de `2026-12-19-frente-7-interfaz-design.md`.

## Para qué

La línea de tiempo de hoy es un velo sobre el juego: se ve apagada, el contenido queda arriba y tapa el botón de atrás.
El autor quiere un lugar propio, con vida, donde mirar lo que construyó: **datos físicos reales** de cada época y
**el historial** de sus partidas y universos.

**Objetivos**

1. Una pantalla aparte con fondo propio de estrellas, y la escena de cada era grande y centrada a lo ancho.
2. Ocho escenas animadas (Big Bang y siete eras) con la calidad de la maqueta y el mismo deslizado.
3. Por era: cómo era el cosmos real y lo que hizo el jugador, separados por un interruptor.
4. Un historial de universos que se guarda en cada Big Crunch.

**No entra:** sonido (frente de sonidos), cambios de balance, una página "Hoy", redibujar las escenas del juego,
reescribir el Diario.

**Sería un fracaso si:** se pierde o se rechaza una partida guardada; se adelanta algo de una era no descubierta, salvo su
fecha; el selector vuelve a parecer una tarjeta; el juego se traba al volver.

## Restricciones

Las de `CLAUDE.md`: `src/engine` puro y con TDD, números `Decimal` guardados como texto, todo texto por i18n (es y en).
Accesibilidad como hoy: etiquetas, áreas táctiles de 48 dp y movimiento reducido.

## Enfoques

- **A · Escenas propias (elegido por el autor).** Shaders nuevos, solo para esta pantalla, sacados de la maqueta. Se ve lo
  aprobado y no se toca el dibujo del juego. Costo: ocho escenas más para mantener y medir.
- **B · Reusar las escenas del juego.** Sin dibujos duplicados, pero llenan la pantalla en vez de verse centradas, no hay
  Big Bang en ese formato, las tres eras viejas siguen con el estilo anterior y hay que tocar `renderer.ts`.
- **C · Animaciones grabadas.** Lo más liviano, pero se repite, pesa más y pierde la profundidad al deslizar.

El frente 7 había descartado una ruta aparte porque pausaba el cosmos de atrás. Con fondo propio, eso pasa a ser una
ventaja: se dibuja una sola escena a la vez.

## Diseño

### 1. Pantalla

- Es una ruta de expo-router, hermana de Ajustes, sin cabecera nativa. Se abre tocando el título de la era. Se cierra con
  "◂ Atrás" o con el atrás de Android, y vuelve al juego tal como estaba.
- La partida sigue corriendo y la música de la era sigue sonando. El canvas principal se pausa solo (`pathname !== '/'`).
- Los avisos (sin conexión, diario) esperan a que se cierre, como en Ajustes (`notice-host.tsx`); también
  con la lista completa abierta.
- De arriba hacia abajo: "◂ Atrás" y el título "Mi universo"; la escena; la fecha y el nombre de la era; el interruptor;
  las tarjetas; los ocho puntitos.
- Una página por punto: Big Bang y las siete eras. Abre en la era actual.
- Se borran `timeline-overlay.tsx`, `timelineOpen` y todo lo que dependía de él en `main/index.tsx`, `ui-store.ts` y `era-title.tsx`.
  Las reglas de `timeline-model.ts` (descubierta, pasada, actual, futura, próxima meta) se conservan.

### 2. Viaje entre eras

- Se desliza horizontalmente con el dedo o se toca un puntito. La escena acompaña al dedo.
- Las estrellas están en tres profundidades y se corren distinto. La escena que sale se funde y la que llega aparece: a mitad
  de camino se cambia una por otra, así que se dibuja **una sola por cuadro**.
- El fondo del canvas es continuo entre eras: nunca se ve un corte ni un recuadro alrededor de la escena.
- Con movimiento reducido: sin animación de viaje, escena quieta e interruptor sin deslizamiento.

### 3. Escenas

- Salen del shader de la maqueta: Big Bang (punto de luz con ondas), Cuántica (burbujas y pares), Nucleosíntesis (núcleos
  en plasma), Estelar (estrella con protuberancias), Galáctica (espiral con satélites), Solar (disco con planetas),
  Planetaria (mundo de lava, escombros y meteorito), Tierra viva (océanos, nubes y Luna).
- Están **siempre completas** en las eras descubiertas; no dependen de lo comprado.
- **Era no descubierta:** una niebla redonda con un "?" y "? ? ?" como nombre. Muestra su fecha y "Todavía no llegaste
  acá.", sin interruptor ni tarjetas.
- Usan las paletas de `palettes.ts`. El Big Bang y la niebla tienen la suya (en la maqueta).
- Respetan la Calidad gráfica (`deepPixelDp` y `bgFps`). No participan de la medición automática.
- Se prepara cada escena cuando hace falta, no todas al abrir.
- El ruido de la maqueta usa `sin()`, que falla en algunas GPU móviles: usar el de `finale-shader.ts`. El reloj no puede
  perder precisión ni saltar tras muchos minutos abierta.
- Si una escena no se puede dibujar, queda el fondo liso con todo el contenido, y se reporta una vez.
- El dibujo se detiene con la app en segundo plano y se libera al cerrar la pantalla.

### 4. Interruptor

- Variante A de la maqueta: una cápsula oscura con dos posiciones, **"Cómo era"** (planeta) y **"Tu historia"** (reloj de
  arena). Una pieza rosa se desliza hasta la elegida (unos 220 ms) y el contenido entra desde ese lado.
- Abre en "Cómo era". La elección se mantiene al cambiar de era y se olvida al cerrar la pantalla.
- Para lectores de pantalla son dos pestañas con su estado.
- Color: los datos reales van en amarillo (`number`) y los del jugador en turquesa (`amount`).

### 5. "Cómo era"

Dos datos en tarjetas, un tercero en un renglón y "¿Sabías que…?". El Big Bang tiene solo dos datos.

| Página         | Datos (valor · explicación)                                                                                            | ¿Sabías que…?                                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Big Bang       | 13.800 millones · de años atrás<br>Sin centro · Pasó en todas partes                                                   | No fue una explosión en un lugar: el espacio mismo empezó a estirarse, en todas partes a la vez.               |
| Cuántica       | Billones de °C · Temperatura<br>Opaco · La luz no podía viajar libre<br>Quarks y gluones · Lo que había                | Chocar núcleos pesados en un acelerador permite recrear, por un instante, una sopa parecida a esta.            |
| Nucleosíntesis | 1.000 millones de °C · Temperatura<br>75 % hidrógeno · En masa<br>25 % helio · Casi todo el resto                      | La luz rebotaba sin parar entre las partículas. Tardó unos 380.000 años en poder viajar libre.                 |
| Estelar        | Cerca de −190 °C · El espacio vacío<br>Oscuridad · Antes de las estrellas<br>Sin planetas rocosos · Faltaban elementos | Las primeras estrellas eran casi solo hidrógeno y helio. El carbono y el oxígeno se hicieron adentro de ellas. |
| Galáctica      | Cerca de −240 °C · El espacio vacío<br>Chicas · Las primeras galaxias<br>13.400 millones · Años que viajó su luz       | La Vía Láctea también creció tragándose galaxias más chicas, y todavía lo sigue haciendo.                      |
| Solar          | 99,8 % en el Sol · La masa del sistema<br>4.570 millones · de años atrás<br>Granos de polvo · Así empezó un planeta    | Todos los planetas dan vueltas al Sol para el mismo lado porque salieron del mismo disco.                      |
| Planetaria     | Más de 1.000 °C · La superficie<br>Impactos · Uno formó la Luna<br>Roca fundida · En vez de suelo                      | El hierro se hundió hasta el centro. Ahí sigue, y genera el campo magnético que nos protege.                   |
| Tierra viva    | Días más cortos · Giraba más rápido<br>La Luna, más cerca · Mareas más fuertes<br>Casi sin oxígeno · El aire           | El oxígeno del aire lo fabricaron microbios, muchísimo tiempo después.                                         |

De dónde salen: la temperatura del espacio es 2,725 K × (1 + z), con z ≈ 30 a los 100 millones de años y z ≈ 11 a los 400
millones. Las fuentes no coinciden en la temperatura a la millonésima de segundo (2 a 10 billones de grados), por eso no se
da un número. La luz que viajó 13.400 millones de años es 13.800 − 400. El oxígeno subió hace unos 2.400 millones de años. El 99,8 % de la masa en el Sol
sale de [NASA, Sun: Facts](https://science.nasa.gov/sun/facts/), y los 4.570 millones de años (4.567), de
[NASA Astrobiology](https://astrobiology.nasa.gov/news/using-isotopes-to-probe-the-earliest-history-of-the-solar-nebula/).

### 6. "Tu historia"

**En cada era:**

- **En este universo:** generadores de esa era (la suma de unidades), mejoras de esa era compradas sobre el total, y en la
  era actual lo que falta para la próxima, con las reglas de hoy (`nextEraGoal`): costo con barra, permanente que falta o
  mejoras obligatorias que faltan. En la última era, la meta es la Primera célula (`FINAL_PROJECT`), con su barra; comprada,
  no se muestra. Si en este universo todavía no se abrió la era: "Todavía no llegaste."
- **En todos tus universos:** fenómenos atrapados de esa era, con su nombre (burbujas, destellos, nubes, cuásares, cometas,
  meteoritos, tormentas), y entradas del diario de esa era conseguidas sobre el total.

**En el Big Bang: "Tus universos".** Los tres últimos cerrados, del más nuevo al más viejo: número, arquetipo (o "Sin
arquetipo") y duración arriba; "Llegó a: …" y Singularidades abajo. Con al menos uno cerrado, "Ver todos ▸" abre la lista
completa. En el primer universo
(`crunches` en 0): "Este es tu primer universo." Si hubo crunches pero ninguno quedó registrado (una partida anterior a esta
versión): "De los primeros {{n}} no quedó registro." y "Ver todos ▸".

**Lista completa.** Otra pantalla, encima de esta, con su botón de atrás. Arriba, el universo en curso ("En curso", con su
arquetipo, la era a la que llegó y su duración hasta ahora, sin Singularidades); después, los cerrados. Si faltan
universos (`crunches` menos los registrados), cierra con "De los primeros {{n}} no quedó registro."

### 7. Guardado del historial

- `prestige` suma una lista de universos cerrados. Cada uno guarda:
  - **número:** 1 para el primero (`crunches + 1` antes de cerrar);
  - **arquetipo:** el que estaba activo en ese universo, no el del siguiente;
  - **era:** la más lejana abierta **en ese universo** (`prestige.furthestEra` no sirve: acumula los anteriores);
  - **duración:** `stats.playTimeSeconds`, que incluye el progreso sin conexión acreditado;
  - **Singularidades:** lo ganado en ese crunch.
- `bigCrunch` lo agrega en la misma transición que reinicia el universo. No cambia nada más del crunch ni del balance.
- Se conservan los últimos 200.
- El formato sube de la versión 4 a la 5. Una partida vieja empieza con la lista vacía y no pierde nada.
- **Un historial dañado nunca invalida la partida:** al cargar se descartan solo las entradas que no se entienden. El
  estado en memoria sí cumple las invariantes de `validate.ts`.

### 8. Herramienta de desarrollo

En Ajustes > Herramientas, solo en desarrollo, un botón abre "Mi universo" con una partida de muestra avanzada, sin tocar
la real: todas las eras descubiertas y ocho universos en el historial. Permite probar las escenas en el celular sin jugar
horas.

### 9. Pantallas chicas y letra grande

La escena puede achicarse, y las tarjetas se desplazan verticalmente si no entran. El título, el interruptor y los puntitos
quedan siempre a la vista. Nada se corta ni se superpone en 360 × 640 dp.

## Cómo se da por bueno

- **Engine:** cada campo del historial tras uno y varios crunches, con y sin arquetipo; tope de 200; un crunch que no se
  puede hacer no agrega nada; el simulador da lo mismo que antes.
- **Guardado:** las partidas de las versiones 1 a 4 cargan completas; ida y vuelta con historial; entradas dañadas.
- **Escenas:** las ocho y la niebla compilan y dibujan algo distinto del fondo en CanvasKit, como `finale-shader.test.ts`.
- **Pantalla:** eras descubiertas y sin descubrir, recién después de un crunch, primer universo, crunches
  sin historial, última era con y sin la
  Primera célula, atrás.
- **En el celular (autor):** las ocho escenas se ven como la maqueta, el viaje es fluido, y al volver el juego sigue normal.
  El rendimiento se mide en el APK `perf`, no en Expo Go.

## Lo que decide quien lo construya

Nombres de rutas, archivos y componentes; si hay un programa por escena o uno compartido; los tamaños exactos dentro de la
maqueta; la técnica del gesto; los textos en inglés; cuándo se prepara la escena vecina.
