# Fase 6b, frente 8 — Ingredientes de la vida y reafinado

Aprobado por el autor el 20/12/2026. Rama `fase-6b-3` (sale de `fase-6b-2`: el frente 3 está hecho pero sin fusionar
a `main`; no hay push ni merge sin el OK del autor). Referencias: rumbo (`2026-12-14-fase-6b-rumbo.md`), spec del
frente 3 (`2026-12-19-frente-3-ritmo-design.md`), spec del frente 5 (`2026-12-16-frente-5-eras-nuevas-design.md`).
Maquetas: `prototipos/2026-12-20-frente-8-mejoras.html` (filas 2 y 3) y
`prototipos/2026-12-20-frente-8-zona-habitable-y-acercamiento.html` (fila 1 y la transición).

**Este frente es el cierre del frente 3 (ritmo y rebalanceo), no un frente aparte** (pedido del autor, 20/12/2026). El
contenido nuevo existe para que el rebalanceo pueda cumplir todos sus objetivos; el frente termina recién cuando el
rebalanceo del frente 3, retomado con todo el contenido junto, cumple todas sus guardas (sección 6). Esa última parte
puede ejecutarse en otro chat, pero sigue este mismo spec y plan.

## Por qué

El frente 3 dejó todo el balance en objetivo salvo el mayor tramo sin novedad: 36 min contra un máximo de 30. El autor
decidió no relajar el 30 y sumar contenido. Mirando todos los huecos del reporte (perfil base, `docs/balance/report.json`)
hay **dos** de 36,4 min, no uno (la guarda informa solo el primero):

| Hueco    | Desde → hasta   | Qué pasa                                                                                                                                                                                                 |
| -------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 36,4 min | 4,32 h → 4,92 h | El universo 8 llega a la Tierra viva (4,17 h), compra _Primera lluvia_ y hace crunch (4,32 h). El universo 9 repite Cuántica → Planetaria (35 min) sin nada nuevo y entra a la Tierra viva a las 4,90 h. |
| 36,4 min | 5,58 h → 6,19 h | Final de la Tierra viva: de _Caldo primordial_ a la _Primera célula_ no aparece nada.                                                                                                                    |

Contenido en la Tierra viva no ayuda al primero: el jugador no está ahí en ese tramo. En la repetición, entre las 4,42 y
las 4,82 h, está en la Solar (~12 min) y la Planetaria (~19 min). Una era nueva tampoco: intercalada, es nueva una sola
vez (universo 8) y en el 9 se repite igual; después de la Tierra viva, corre el final animado del frente 6. Las
mecánicas de Nucleosíntesis y Estelar no lo cierran (en la repetición esas eras duran 25 s y 60 s).

Además el autor quiere que **todas las mejoras con efecto visual se vean**: hoy un jugador puede pasar de era sin
comprarlas. Pasan a ser obligatorias para abrir la era siguiente (medido: el jugador simulado ya compra casi todas antes
de pasar; en 36 aperturas de era le faltó una en 10, siempre _Brote estelar_ o _Materialización_).

La idea de fondo: el último universo deja de ser una repetición y pasa a ser **preparar el planeta para la vida**.

## Objetivos

- Mayor tramo sin novedad ≤ 30 min en el perfil base (los dos huecos); la guarda `noveltyGapMinutes` de
  `src/engine/sim/balance.test.ts` pasa de `it.failing` a `it`.
- Todos los demás objetivos y guardas del frente 3 siguen cumpliéndose tras el reafinado (eras ±15 %, final 5–8 h,
  Tierra 3,5–6 h, primer crunch real 1,0–1,5 h, 5–8 crunches, jugador atento ≥ 0,75, autocompra < 70 % de la era,
  peso del toque, pulsos, perfiles).
- Cada mejora con efecto visual de una era se compra antes de abrir la siguiente, en todos los universos.

## No objetivos

- No se agregan eras ni generadores. No hay mecánicas nuevas en Nucleosíntesis ni Estelar (decisión aparte, sigue
  pendiente).
- No se tocan el diario, el final animado, la eficiencia ni el tope offline, ni las curvas de costo de los generadores.

## Anti-objetivos

- Que el arranque o el primer universo se sientan más lentos de lo que exige la regla nueva.
- Que una mejora obligatoria trabe el avance (una condición imposible, o una que dependa de una era posterior).
- Que la novedad caiga en el universo equivocado (por ejemplo, que la Zona habitable aparezca en el universo 8, cuando el
  jugador ya pasó la Solar).

## Enfoques considerados

1. **Mejoras comunes con una llave nueva "ya llegaste a esta era en un universo anterior"** (elegido). Lee
   `prestige.furthestEra`, que el engine solo actualiza en el Big Crunch: la mejora aparece justo en el universo
   siguiente al que llegó a la Tierra viva. Una condición chica en el engine; el resto es contenido.
2. **Llave por el hito _Primer océano_** (sobrevive al crunch): se cumple en el universo 8, todavía se puede volver a la
   Solar y el simulador las compraría enseguida; la novedad caería en el universo equivocado.
3. **Abrirlas con una permanente en ✦**: suma una pieza que balancear y el simulador compra las permanentes de la más
   barata a la más cara, así que habría que forzar el orden.

## Diseño

### 1. Llave nueva: `furthestEraAtLeast`

`Condition` suma `{ type: 'furthestEraAtLeast'; era: EraId }`: se cumple si `state.prestige.furthestEra >=
ERAS[era].order`. Como `furthestEra` solo cambia en el Big Crunch, "llegaste en un universo anterior". El nuevo
universo la evalúa en el `updateProgress` de `igniteBigBang` tras el crunch; un test del engine fija que la mejora no se
desbloquea en el universo que llegó a la Tierra viva y sí en el siguiente. La memoria cósmica (`formulas.ts`, también
sobre `furthestEra`) no cambia. La pista del
candado (`src/screens/upgrades/unlock-hint.ts` y su texto) dice "Se abre después de llegar a la Tierra viva" / "Unlocks
after reaching the Living Earth" (con el nombre de la era por i18n). Las mejoras con esta llave se ven bloqueadas en los
universos anteriores con esa pista: el jugador sabe que hay algo más adelante.

### 2. Tres mejoras nuevas

Costos y magnitudes iniciales orientativos; los fija el reafinado (sección 5). Las tres van en la sección de identidad
de su era, después de las existentes (el simulador compra en el orden del contenido).

| Era         | Mejora                          | Qué cuenta                                                                               | Efecto inicial                                                       | Paga con       | Desbloqueo                         |
| ----------- | ------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------- | ---------------------------------- |
| Solar       | `habitableZone` Zona habitable  | La franja de órbitas donde el agua puede quedar líquida; ahí se forma la Tierra          | Puente: `rainfall` +2 % por cada `planetEmbryo` (`generatorSynergy`) | `planetesimal` | `furthestEraAtLeast livingEarth`   |
| Planetaria  | `magneticField` Campo magnético | El núcleo de hierro hace de dínamo y protege la atmósfera del viento solar               | Puente: `rnaWorld` +2 % por cada `ironCore` (`generatorSynergy`)     | `iron`         | `furthestEraAtLeast livingEarth`   |
| Tierra viva | `tides` Mareas                  | La Luna de Theia mueve las mareas; las charcas que se mojan y se secan concentran el ARN | `protocell` ×2 (`generatorMultiplier`)                               | `rna`          | N `protocell` (lo fija el afinado) |

Textos (nombre y descripción, es/en) por i18n, con el tono de las mejoras del frente 5. En inglés: _Habitable Zone_,
_Magnetic Field_, _Tides_.

### 3. Regla: las mejoras con efecto visual son obligatorias para pasar de era

- **Cuáles:** una lista explícita en el contenido (`src/engine/content`, por ejemplo `ERA_GATE_UPGRADES` o un campo de
  `UpgradeDef`), igual a las mejoras que tienen capa en `SCENE_LAYERS` (`src/visuals/scene-layers.ts`): identidad, ×2 y
  la de toque de la Cuántica (_Resonancia del vacío_), más las tres nuevas. Quedan afuera los pasos de la escalera sin
  capa (toque de las demás eras, calor, fenómenos, autocompra, _Al rojo vivo_). El engine no importa `visuals`: un test
  en `src/visuals` verifica que la lista del engine y `LAYERED_UPGRADE_IDS` coinciden.
- **Las que tienen llave cuentan solo si su llave se cumple.** Una mejora con `furthestEraAtLeast` no cumplida no se
  exige (si no, nunca se llegaría a la Tierra viva). Las demás se exigen aunque todavía no estén desbloqueadas por su
  condición común (por ejemplo "10 de tal generador"): el jugador tiene que llegar.
- **Dónde se aplica:** `canBuyEra(state, era)` exige las de la era anterior: las solares (_Zona habitable_ incluida)
  traban `buyEra('planet')`, las planetarias (_Campo magnético_ incluido) traban `buyEra('livingEarth')`.
  `canBuyProject(state, 'firstCell')` exige las de la Tierra viva (_Mareas_ incluida). `rockyPlanet` no exige nada nuevo.
  La regla no relaja el `unlock` de ninguna mejora (`canBuyUpgrade` sigue pidiendo que esté desbloqueada): se apoya en
  que todo desbloqueo de la lista es alcanzable dentro de su era o antes (ver la garantía de abajo). Una función pura del engine, por ejemplo `missingGateUpgrades(state, era)`,
  devuelve las que faltan; la usan las acciones, la UI y el simulador. `rockyPlanet` (_La Tierra_) no cambia.
- **Garantía verificada en el diseño:** ninguna mejora de la lista se desbloquea ni se paga con algo de una era
  posterior (se revisó con el contenido actual; un test del engine lo deja fijo, también para las nuevas).
- **UI:** la fila de la era siguiente (`src/screens/universe/next-era-row.tsx`) y la de la _Primera célula_ muestran el
  candado y "Te faltan: _Brote estelar_, _Materialización_" / "Still missing: …" con los nombres por i18n. Al comprar
  la última, la fila pasa a comprable como hoy.
- Vale en todos los universos. No cambia el estado guardado (no hace falta migración: `furthestEra` ya existe).

### 4. Cómo se ven (estilo B del frente 5: perspectiva real y píxel de 3 dp de cada escena)

Cada mejora deja un cambio permanente en la escena con una transición breve al comprarla, fundido con el shader (regla
de siempre: nada suelto encima), como las del frente 5 (`SCENE_LAYERS`, capas de identidad).

- **Zona habitable (elegida: tres embriones, versión 2b de la maqueta).** Tres embriones planetarios giran alrededor del
  Sol **por dentro de la órbita interior de Júpiter**, para que la mecánica Órbita nunca los cruce (como en el "Grand
  Tack": Júpiter bajó hasta ~1,5 UA sin llegar a la Tierra). Los dos de los costados son rocosos y oscuros; el del
  medio, la futura Tierra, es un poco más grande y tiene un **resplandor tibio de lava** (el calor de la acreción).
  **Sin agua ni halo azul**: el mar queda para la Tierra viva. _Decisión del controlador:_ con la mejora comprada, estos
  tres **reemplazan** a los puntitos de embrión que hoy dibuja el rasgo del generador `planetEmbryo` en
  `deep-shader.ts` (radios 17, 29 y 42, en los surcos), para no tener seis embriones; sin la mejora, todo sigue igual.
  En el juego Júpiter va de `rj = 21` (adentro) a 38 y limpia ~6 celdas a cada lado, así que los embriones caben en
  r ≈ 10–14, por fuera del brillo del Sol; si no se distinguen, se atenúa un poco el halo del Sol en ese anillo (en la
  maqueta el brillo los tapaba hasta que se achicó). Los radios exactos los fija el builder con esa restricción.
- **Campo magnético (elegida: A, Auroras).** Óvalos de auroras verdes y violetas en los dos polos del globo de lava, con
  cortinas que ondulan y asoman por el borde.
- **Mareas (elegida: A, La Luna y la marea).** La Luna sale sobre el horizonte de la escena "más cerca" de la Tierra
  viva y el mar respira: sube y baja sobre las costas, con un borde húmedo que brilla. Es la misma Luna de Theia: su
  aspecto sigue al de la capa `moon` de la Planetaria.

### 5. Transición nueva a la Planetaria: el acercamiento

Si la Zona habitable está comprada al abrir la Planetaria, la transición es **el acercamiento**; si no, sigue siendo
`disk` ("el disco", sin cambios). Con la regla de la sección 3 esto es determinista: antes de haber llegado a la Tierra
viva, siempre el disco; después, siempre el acercamiento.

El acercamiento (maqueta, columna derecha): la escena solar con los tres embriones; la cámara sigue a la futura Tierra
mientras gira alrededor del Sol y se acerca (zoom exponencial, ~4 s) hasta que el embrión llena la pantalla; un destello
fundido con el fondo cambia la paleta y el embrión es el globo de lava de la era planetaria. Dura lo mismo que las
transiciones actuales, se puede saltear, con movimiento reducido es una disolución corta, y lleva título y sonido de era.
`eraTransition` pasa a decidir con el estado (hoy recibe solo la era): en `live-effects.ts` se llama con el estado
`next`, que ya está a mano. Solo corre con el evento de apertura de era (como hoy), nunca al cargar una partida. Es un
`SequenceKind` nuevo, que reusa el título y el sonido de la era planetaria. Suma su botón en Ajustes > Ver animaciones
(`DEV_PREVIEWS`, solo `__DEV__`).

### 6. Cierre del rebalanceo del frente 3 (últimas tareas del plan)

No es un retoque local: se retoma el rebalanceo del frente 3 donde quedó (spec del frente 3, secciones 5 y 7 y su
adenda) y se lo corre **con todo el contenido junto** (las mejoras nuevas, la regla de obligatorias y la transición ya
implementadas). Primero una medición completa (`npm run balance`, ~6 min, en segundo plano) contra **todos** los
objetivos y guardas del frente 3, no solo la novedad; después, el afinador era por era (`npm run balance:tune`, 20–60
min, en segundo plano) y los arreglos a mano que el frente 3 permite, hasta que todo cumpla. Puede ir en un chat de
ejecución aparte, con este mismo plan. Palancas permitidas, solo datos:

- Costo y desbloqueo de las tres mejoras nuevas, para ubicarlas en su tramo: la Zona habitable y el Campo magnético
  espacian la repetición (huecos esperados ~16 y ~15 min); las Mareas parten el final en dos tramos de ~18 min.
- Costo de `firstCell`, para que la Tierra viva siga en ~120 min con los dos puentes y las Mareas.
- Las palancas del frente 3 (`scripts/tune-knobs.ts`, `scripts/balance-tune.ts`) para cualquier era que la regla saque
  de ±15 % (lo esperable: la galáctica del primer universo, que hoy abre sin _Brote estelar_).

Cuidados: el primer crunch real tiene margen fino (1,02 h contra 1,0; costos estelares ×2,75 sin redondear,
comentario en `upgrades.ts`); la regla lo corre un poco más tarde, a favor del margen. Vigilar que los cambios no rompan
la autocompra < 70 %, los pulsos y "cada universo más rápido que el anterior".

Guardas (`src/engine/sim/balance.test.ts`, `targets.ts`): `noveltyGapMinutes` pasa a `it`. El reporte (consola y HTML)
lista los **tres mayores huecos**, no solo el primero, para que un hueco empatado no quede escondido. Si con las palancas
permitidas no se llega, se para y se le informa al autor con la medición; no se relaja ningún objetivo por cuenta propia.
_Decisión del controlador:_ como mucho dos corridas completas de `balance:tune` más ajustes a mano; si después de eso
algo sigue fuera, se para y se informa.

Al cerrar: el documento de rumbo (línea de los frentes 3 y 8) y el spec del frente 3 registran los valores medidos
finales y que el frente 3 queda cerrado; y se le recuerda al autor la decisión pendiente sobre mecánicas para
Nucleosíntesis y Estelar.

## Lo que queda al builder

Nombres internos (lista de obligatorias, función de faltantes, `SequenceKind` del acercamiento), la estructura de los
tests, los radios y tiempos exactos de las capas y la transición dentro del estilo B, los textos finales es/en y los
números que fije el reafinado.

## Decisiones (autor y controlador)

- **Autor:** contenido A, "Ingredientes de la vida", y no una era nueva; Zona habitable con tres embriones sin agua;
  Auroras; La Luna y la marea; transición de acercamiento a la futura Tierra; las mejoras con efecto visual son
  obligatorias para pasar de era.
- **Controlador:** la llave por `furthestEraAtLeast` y no por hito ni permanente; los efectos de puente "hacia
  adelante" (se compran en eras viejas y potencian la Tierra viva); Mareas en la Tierra viva y no un proyecto; las
  mejoras con llave no cumplida no se exigen; la _Primera célula_ también exige las de la Tierra viva; la lista de
  obligatorias es dato explícito porque _Resonancia del vacío_ (toque de la Cuántica) tiene capa y las demás de toque no;
  el disco queda para antes de la Tierra viva y el acercamiento para después.

## Desvíos (21/12/2026)

- La lista de mejoras obligatorias tiene 51 ids (el "49" del plan era un error): coincide con `SCENE_LAYERS`, como pide el spec.
- La fila de la era siguiente en la línea de tiempo y la fila de la _Primera célula_ muestran el candado y la lista de
  faltantes (nunca un botón que no hace nada).
- Además de las mejoras nuevas, se reajustó la cadena estelar (`collapsingClouds`, `starburst`, umbral de la autocompra,
  `stellarCollapse`) y `dwarfGalaxy`; los costos finales y los valores medidos están en la adenda de cierre del spec del
  frente 3. El afinador no se usó: 0 de 2 corridas completas.
