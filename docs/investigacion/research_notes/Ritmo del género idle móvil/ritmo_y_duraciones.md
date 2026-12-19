# Ritmo y duraciones en idles móviles/incrementales

Nota general: investigación limitada (~15 llamadas). Muchas cifras de duración son anécdotas de foros o agregadores fan; se marcan como tal. No se encontró data dura de "tiempo hasta primera compra/automatización" en los juegos grandes (Cookie Clicker, AdCap, Egg Inc, NGU, Melvor, Idle Miner, Trimps, Magic Research, Realm Grinder): ver Gaps.

## 1. Tiempos hasta primera compra, mejora, automatización, primera capa/era

### Takeaway
La única guía numérica explícita hallada es una regla de pulgar de un dev indie (primera compra <60 s, primera automatización <3 min, primer prestigio 10-15 min), opinión no validada. Datos de tiempo de los juegos grandes no aparecen en fuentes primarias.

### Cited Findings
- Regla de pulgar (OPINIÓN de un dev, no benchmark): primera mejora comprable en 60 s; primera automatización en 3 min; primer prestigio disponible en 10-15 min; cada transición de fase 3-5 min de juego activo; "5-minute test": decisión significativa en 5 min; el jugador decide en ~30 s si el juego le interesa; tras un reset la siguiente corrida debe sentirse visiblemente más rápida en los primeros 30 s; mostrar las próximas 2-3 mejoras, no las 20 — [dev.to "I built 7 idle games in 30 days"](https://dev.to/aguier/i-built-7-idle-games-in-30-days-what-i-learned-about-incremental-design-5d3f)
- Otro autor: el primer unlock debe llegar en minutos y cambiar visiblemente cómo se juega; un +stat chico o cosmético no cuenta (opinión) — [abratabia](https://abratabia.com/game-economy/player-progression.php)
- Un diseñador de AdVenture Capitalist advierte que nada ahuyenta más que sentirse "terminado" tras pocos minutos; recomienda sistemas separados con unlocks por nivel (opinión de diseñador) — [Global Games Forum](https://www.globalgamesforum.com/ctv/idle-game-design-lessons-from-developing-adventure-capitalist)
- Los jugadores abandonan más en los primeros minutos que en cualquier otro punto (opinión) — [bugnet.io](https://bugnet.io/blog/how-to-design-an-idle-or-incremental-game)
- Matemática AdCap (dato): costo siguiente generador crece 1.07^n; multiplicadores x2 a 25 y 50 poseídos; "al inicio ganás más que el costo de un generador nuevo cada segundo" — [Pecorella Parte I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)
- Eric Guan: costo de mejora x1.15 por nivel, producción x1.1 por nivel (ejemplo ilustrativo) — [Idle Game Design Principles](https://ericguan.substack.com/p/idle-game-design-principles)

### Inferences
- Para Cosmogenesis: 60 s / 3 min / 10-15 min es un buen objetivo para primera compra / primera automatización / primer "crunch" o primera galaxia, pero es regla de un indie; validar con el simulador de balance.
- Costos 1.07-1.15 por unidad son el rango estándar de costo exponencial.

### Gaps
- Sin datos medidos de tiempo a primera compra/automatización/capa en Cookie Clicker, AdCap, Egg Inc, NGU, Melvor, Idle Miner, Trimps, Magic Research.
- Sin cifra de compras por minuto temprano vs tardío (el artículo de dev.to y Pecorella no la dan).

## 2. Duración relativa de capas/eras y curvas de ritmo

### Takeaway
Los diseñadores hablan de ratios de ganancia entre corridas (4x, 8x, 3-4x), no de ratios de duración; el principio de ritmo es "compromiso decreciente": los relojes de espera crecen exponencialmente.

### Cited Findings
- Para duplicar moneda de prestigio hace falta ganar: Realm Grinder 4x lo de la corrida anterior; AdVenture Capitalist ~3-4x; Cookie Clicker ~8x; Egg Inc (modelo viejo, corridas independientes) 2^7 = 128x — [Pecorella Parte III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Egg Inc limita offline a 2 horas; su sub-bucle de prestigio multiplica ~5x por tier; Clicker Heroes no tiene tope offline — [Pecorella Parte III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Ejemplo de planilla de Pecorella: primera corrida de prestigio ~120 min con multiplicadores en 300/400/500 generadores (x16 al llegar a 500); aclara que es modelo aproximado — [Pecorella Parte III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Recomienda variar las corridas de prestigio (tramos lentos y rápidos), parámetros "dentro de rangos razonables" — misma fuente.
- Guan: los jugadores pasan de "15 a 60 minutos" activos en la primera sesión, a una vez por hora, luego un par por día, luego una vez por semana; el ritmo ideal sigue esa curva decreciente. Relojes de ejemplo: leche 20 min, queso 30 min (stash 10, se llena a 5 h), motores 2 días; "relojes con tiempos óptimos de espera exponencialmente mayores" — [Eric Guan](https://ericguan.substack.com/p/idle-game-design-principles)
- Opinión opuesta: el prestigio es una muleta para mal ritmo y debería ser post-game ([Subpixel Patreon](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914)); otra: si el reset es obligatorio, mejor hacerlo por el jugador ([Funovus](https://funovus.com/blogs/Gold-and-Goblins)). Ambas opinión.

### Inferences
- Una regla utilizable: cada era/capa dura ~1.5-2x la anterior en tiempo activo mientras la ganancia necesaria para duplicar prestigio ronda 3-8x. No hay fuente que fije el ratio de duración; es inferencia.
- Con objetivo de 5-8 h activas y 7 eras: ejemplo geométrico con razón 1.5 da primera era ~25 min y última ~4.5 h... esto no es realista; mejor razón ~1.25-1.4 (primera ~35-45 min, última ~1.5 h). Inferencia, validar.

### Gaps
- Sin ratios de duración entre capas medidos en ningún juego concreto.

## 3. Máximo tiempo sin novedad; compras por minuto

### Takeaway
No hay fuente numérica fiable sobre "máximo tiempo sin novedad". Solo reglas indirectas.

### Cited Findings
- Transiciones de fase cada 3-5 min de juego activo; ver sección 1 — [dev.to](https://dev.to/aguier/i-built-7-idle-games-in-30-days-what-i-learned-about-incremental-design-5d3f) (opinión)
- Los mecanismos temporizados aumentan retención porque el jugador vuelve por moneda/mejoras/objetivos nuevos — [GameAnalytics](https://www.gameanalytics.com/blog/how-to-keep-players-engaged-and-coming-back-to-your-idle-game)
- Compras en bloque (x10/x100) y simplificación de decisiones son comportamiento esperado — [Pecorella Parte I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)

### Inferences
- Tomar 3-5 min como techo de "sin nada nuevo" en tramo temprano, y subirlo gradualmente (10-20 min en eras tardías) siguiendo la curva decreciente de Guan. Inferencia.

### Gaps
- Compras por minuto temprano/tardío: no encontrado.

## 4. Tiempos totales de finalización

### Takeaway
Rangos comunitarios: Universal Paperclips ~6-10 h; Cell to Singularity ~18 h historia (agregador fan); Kittens Game días a semanas. Cookie Clicker primera ascensión: días a semanas. Son anécdotas.

### Cited Findings
- Universal Paperclips: ~6 h 15 min historia, ~9 h 12 min con extras (agregador ruso, user-submitted); otra reseña 3-8 h; RAWG 6-10 h; speedrun any% ~2 h 23 min (según el mismo agregador) — [cubiq.ru](https://cubiq.ru/gametime/universal-paperclips/), [RAWG](https://rawg.io/games/universal-paperclips)
- Kittens Game: Game Brain ~20 h "para terminar" (base no verificada); un usuario tardó casi 2 semanas en su primera corrida antes de resetear; PlayTracker: playtime medio 139.3 h, mediana 10 h — [Game Brain](https://gamebrain.co/game/kittens-game), [PlayTracker](https://playtracker.net/insight/game/144596)
- Cookie Clicker: primera ascensión reportada en 3 días, 3-4 semanas y 81 h por distintos jugadores; consenso de veteranos: ascender con ~200 billones de cookies — [Steam thread / guía](https://steamcommunity.com/app/1454400/discussions/0/5077247524964965378), [pocketgamer](https://www.pocketgamer.com/cookie-clicker/ascension-guide) (anécdotas)
- Antimatter Dimensions: un jugador dijo que llegar al softcap de su primera Reality le llevó ~6 meses; tramo Dilated Time/Tachyon descrito como el más aburrido; EP/min "abismalmente bajo" incluso con todos los hitos de Eternity — [Steam](https://steamcommunity.com/app/1399720/discussions/0/3770109979122515568) (anécdota)
- Doc de prueba: juego indie ejemplo "5 min para entender, 30 min para completar" (juego mini) — [dev.to](https://dev.to/aguier/i-built-7-idle-games-in-30-days-what-i-learned-about-incremental-design-5d3f)

### Inferences
- Universal Paperclips (≈6-10 h con final claro) es el comparable más cercano a "5-8 h activas hasta el final"; cae justo en el objetivo de Cosmogenesis.
- Los idles de prestigio de largo aliento (CC, AD, Kittens) miden en semanas/meses, en otra categoría.

### Gaps
- Sin horas por juego para Egg Inc, AdCap, NGU, Melvor, Idle Miner, Trimps, Magic Research, Realm Grinder.
- HowLongToBeat no se consultó (sin fetch directo).

## 5. Sesiones móviles y retención

### Takeaway
Idle: sesiones de ~6-8 min, ~5-6 sesiones/día, D1 top 10% ~45%. Datos idle-específicos son de 2020; los benchmarks 2025-26 son cross-género.

### Cited Findings
- Idle (GameAnalytics 2020): stickiness 18% vs 10.5% hypercasual; 5.3 sesiones/día (vs 4.6); sesión media ~8 min; ARPDAU 9x hypercasual; D1 top 25% 39.40% / top 10% 45.55%; sesiones/día 5.03 / 5.82; duración de sesión 6 / 7 min; playtime diario 21.0 / 34.92 min — [GameAnalytics](https://www.gameanalytics.com/blog/how-to-keep-players-engaged-and-coming-back-to-your-idle-game), [Game World Observer](https://gameworldobserver.com/2020/12/22/gameanalytics-names-benchmark-engagement-metrics-idle-games)
- Cross-género 2025-26: D1 mediana ~22%, P90 ~40%; D7 mediana <4%, P90 ~11-12%; D30 top 10% ~2.5%, top 25% 1.6-1.8%; top 25% ~5.2 min/sesión y 5.3-5.7 sesiones/día; top 10% ~9.6 sesiones/día — [GameDev Reports (GameAnalytics 2026)](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game)
- East Side Games (editor de idles) apunta a D1 ~40% y D7 ~20% (objetivos internos, no percentiles del mercado) — mismo resultado de búsqueda, vía [GameAnalytics/GameDev Reports](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)

### Inferences
- Con 5-8 min/sesión y ~5 sesiones/día (~25-35 min/día), 5-8 h activas = ~10-16 días de juego a ese ritmo; si el objetivo es terminar en ~1 semana, hay que apuntar a sesiones más largas o a offline que aporte.
- Un D1 >40% y D7 ~15-20% serían metas de primer nivel para idle.

### Gaps
- Cifras idle de D7/D30 actuales: no halladas (requiere GameAnalytics Game Intel, de pago). Sensor Tower, Liftoff y Deconstructor of Fun no se hallaron.

## 6. Cell to Singularity

### Takeaway
Sin datos oficiales de duración por era. El agregador fan da ~18 h historia / 24 h con extras / 58 h completista; el estudio dijo que un jugador nuevo llega a Singularity en ~2 semanas.

### Cited Findings
- 18 h historia, 24 h con tareas extra, 58 h 13 min perfeccionista (~30 h rápido a ~89 h tranquilo); sin cantidad de envíos mostrada — [cubiq.ru](https://cubiq.ru/gametime/cell-to-singularity-evolution-never-ends/)
- Nota de parche de los devs: un jugador nuevo puede llegar a Singularity en ~2 semanas y los veteranos terminan contenido nuevo en pocos días (hallado vía resumen de búsqueda; no se abrió el parche) — [SteamDB patchnotes](https://steamdb.info/patchnotes/17682861)
- Una reseña menciona ralentizaciones artificiales en etapas tardías — resultado de búsqueda, sin URL específica verificada.

### Inferences
- C2S se sostiene sobre ciclos largos y contenido live-service; no es modelo directo de un juego de 5-8 h.

### Gaps
- Duración por era/árbol evolutivo, y ritmo interno de C2S: no encontrado.

## 7. Monetización/anuncios

Fuera del alcance de este mandato; solo dato: ARPDAU idle es ~9x hypercasual ([GameAnalytics](https://www.gameanalytics.com/blog/how-to-keep-players-engaged-and-coming-back-to-your-idle-game)).
