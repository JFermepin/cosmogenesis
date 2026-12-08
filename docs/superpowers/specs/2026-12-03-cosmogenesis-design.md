# Cosmogenesis — Documento de diseño (MVP)

- **Fecha:** 2026-12-03
- **Estado:** Aprobado en brainstorming, pendiente de revisión del spec
- **Nombre:** "Cosmogenesis" es provisorio; el nombre final se define antes de publicar.

## 1. Visión

Juego incremental/idle para móvil en el que el jugador construye un universo desde el Big Bang. La progresión sigue la cosmología real (quarks → hadrones → núcleos → átomos → estrellas → elementos pesados → planetas). El diferencial es el prestige: al colapsar el universo (Big Crunch), el jugador **reajusta constantes fundamentales con trade-offs**, haciendo que cada partida se juegue distinto.

**Objetivos del proyecto**
- Publicar un MVP pulido en Google Play en pocas semanas (para uso propio, familia y público).
- Dejar la puerta abierta a revenue (v1.1) y a crecer el juego si funciona.
- Engine reutilizable para futuros juegos (p. ej. "Micelio").

**Contexto de mercado.** El nicho tycoon está saturado. La oportunidad indie es: temática original, bucle sólido, monetización honesta (referente: *Magic Research*, marketing vía r/incremental_games). Competidor temático más cercano: *Cell to Singularity*; nos diferenciamos con física real como mecánica y constantes ajustables.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Ambición | Intermedio: MVP chico y publicable, crecer si funciona |
| Temática | "Big Bang al revés", física real (1) + constantes ajustables en prestige (2) |
| Monetización | Free + rewarded ads opcionales + supporter pack único. **MVP sin monetización**; llega en v1.1 |
| Plataformas | Código para ambas; **publicar Android primero**, iOS después |
| Idiomas | Español e inglés desde el día 1 |
| Stack | React Native + Expo + TypeScript + react-native-skia |

## 3. Diseño del juego (MVP)

### 3.1 Bucle principal
Cadena de generadores donde cada tier alimenta al siguiente:

- **Fluctuaciones cuánticas** → generan **Energía** (recurso base). Al inicio se generan con tap; luego se automatizan.
- **Quarks** (cuestan Energía) → forman **Hadrones** (protones/neutrones).
- **Hadrones** → nucleosíntesis → **Hidrógeno** y **Helio**.
- **Nubes de gas** (de H/He) → colapsan en **Estrellas**.
- **Estrellas** → fusión → **Carbono, Oxígeno** → **Supernovas** → **elementos pesados**.

Cada generador tiene costo creciente (exponencial) y mejoras multiplicadoras. Los valores concretos viven en `engine/content` y se ajustan con el simulador de balance.

### 3.2 Eras del MVP
1. **Era Cuántica:** energía, quarks, hadrones.
2. **Nucleosíntesis y Recombinación:** núcleos de H/He; formación de átomos y momento visual "el universo se vuelve transparente".
3. **Era Estelar:** nubes de gas, estrellas, fusión, supernovas.
4. **Primer planeta rocoso:** hito final del MVP (requiere elementos pesados).

Cada era se desbloquea al alcanzar un hito de la anterior.

### 3.3 Prestige: Big Crunch
- Disponible a partir de la formación de la primera estrella (Era Estelar). Resetea el universo y otorga **Singularidades** según el progreso alcanzado.
- Las Singularidades se gastan en:
  - **Constantes fundamentales** (3 en MVP, desbloqueo progresivo), cada una ajustable con **trade-offs**, no buffs puros:
    - **Gravedad (G):** ↑ formación estelar más rápida, pero estrellas viven menos (más supernovas, menos fusión estable).
    - **Estructura fina (α):** ↑ eficiencia de fusión, pero menor estabilidad atómica (recombinación más costosa).
    - **Energía oscura (Λ):** ↑ expansión → mejor progreso offline, pero estructuras se forman más lento.
  - **Mejoras permanentes** (multiplicadores que sobreviven al Big Crunch).
- Los valores de las constantes se eligen entre Big Crunches y aplican a todo el universo siguiente.

### 3.4 Extras del MVP
- **Progreso offline**, con tope de 8 h.
- **Diario cósmico:** un dato real de física desbloqueado por hito, en ES/EN.
- **Visualización:** fondo animado con Skia que evoluciona con el progreso (partículas → nebulosas → estrellas).

### 3.5 Fuera del MVP (YAGNI)
Logros, desafíos, más constantes, eras de vida/galaxias/civilización, eventos, monetización (v1.1), guardado en la nube, iOS en tienda.

## 4. Arquitectura

### 4.1 Stack
- **Expo** (SDK actual) + **TypeScript** + **expo-router** (navegación por tabs).
- **Zustand** (estado), **react-native-mmkv** (persistencia).
- **break_eternity.js** (números gigantes).
- **@shopify/react-native-skia** + **react-native-reanimated** (visuales).
- **i18next** + **expo-localization** (i18n).
- **Jest** (tests), **Sentry** (crashes).
- **EAS Build** (builds en la nube, incluye iOS sin Mac) y **EAS Update** (ajustes de balance OTA).

### 4.2 Estructura

```
src/
├── engine/          ← TypeScript puro, sin React ni APIs nativas
│   ├── content/     ← DATOS: generadores, mejoras, eras, constantes, hitos
│   ├── state.ts     ← tipo GameState (serializable)
│   ├── tick.ts      ← tick(state, dt) → state
│   ├── actions.ts   ← tap, comprar, bigCrunch, ajustarConstante
│   ├── formulas.ts  ← costos, multiplicadores, efectos de constantes
│   └── offline.ts   ← simulateOffline(state, seconds) → { state, resumen }
├── store/           ← Zustand: envuelve engine y corre el game loop
├── persistence/     ← guardado MMKV, versionado + migraciones
├── ui/              ← pantallas y componentes
├── visuals/         ← cosmos animado (Skia)
└── i18n/            ← es.json / en.json
```

### 4.3 Reglas de diseño
- **El engine no importa nada de React/Expo.** Todas sus funciones son puras: reciben estado, devuelven estado.
- **Contenido data-driven:** agregar un generador, mejora o era = editar `engine/content`, no la lógica.
- **Todos los valores numéricos del juego** son `Decimal` (break_eternity); se serializan como string.
- **Game loop:** ~10 ticks/s en el store. La UI usa selectores finos de Zustand para minimizar re-renders.
- **Navegación:** tabs Universo, Mejoras, Constantes, Diario.
- **i18n:** ningún texto visible hardcodeado; idioma por defecto según el dispositivo, cambiable en ajustes.

## 5. Flujo de datos

**En juego:** game loop → `tick(state, dt)` → store → UI (selectores). Acciones del jugador → `actions.ts` valida (costo, desbloqueo) y devuelve el nuevo estado o el mismo si es inválida.

**Al abrir la app:** cargar guardado → aplicar migraciones → calcular tiempo ausente → `simulateOffline` (pasos grandes, tope 8 h) → modal "Mientras no estabas…".

**Guardado:** automático cada 15 s y al pasar la app a background.

## 6. Manejo de errores y casos borde
- **Guardado corrupto:** dos slots rotativos (`save_a`/`save_b`); si uno no parsea o no valida, se usa el otro; si fallan ambos, partida nueva + aviso al jugador. Nunca crashear.
- **Migraciones:** cada guardado tiene `saveVersion`; migraciones secuenciales vN → vN+1.
- **Reloj manipulado:** tiempo offline negativo se ignora; tope de 8 h. Sin anti-cheat adicional (single-player).
- **Números inválidos:** si un tick produce NaN/Infinity, se descarta ese tick y se reporta a Sentry.
- **Crashes:** Sentry con el plan gratuito.

## 7. Testing
- **Engine (prioridad):** tests unitarios con Jest y alta cobertura: fórmulas, costos, desbloqueos, Big Crunch, efectos de constantes, offline e invariantes (recursos ≥ 0, sin NaN).
- **Simulador de balance:** script que juega solo con una estrategia simple y reporta tiempo hasta cada era y hasta el primer Big Crunch.
- **Persistencia:** round-trip (guardar → cargar = mismo estado) y migraciones.
- **UI:** pocos tests automáticos; validación manual en dispositivo (Expo Go / development build).

**Objetivos de balance iniciales** (a validar con el simulador): Era 2 en ~10–15 min, primer Big Crunch disponible en ~1–2 h de juego activo, planeta rocoso alcanzable tras varios Big Crunches.

## 8. Hoja de ruta
1. **Fundaciones:** proyecto Expo, engine con Era Cuántica, UI mínima, jugable en el celular.
2. **Contenido:** 4 eras, Diario cósmico, i18n ES/EN.
3. **Prestige:** Big Crunch, constantes con trade-offs, simulador de balance.
4. **Persistencia y offline.**
5. **Pulido visual:** cosmos con Skia, ícono, splash, sonido mínimo. Con su cierre queda terminado el MVP.
6. **Ajustes y mecánicas** (agregada el 2026-12-08): mejoras y cambios del autor sobre el juego ya construido, diseñados en un chat aparte (brainstorming → plan). Va antes de publicar para no migrar partidas de jugadores reales. En paralelo, el autor adelanta los trámites de la publicación que no dependen del código (cuenta de Google Play, 12 testers, nombre final; ver el [checklist](../plans/2026-12-03-fase-6-publicacion-checklist.md)).
7. **Rendimiento** (agregada el 2026-12-08): se prueba en el celular con el juego completo y con APK de medición (perfil `perf`), no con Expo Go. Incluye la medición del Galaxy A55 pendiente de la Fase 5. Objetivo: todo fluido y sin tirones en gama media. Solo se ajusta lo que se mide.
8. **Publicación Android:** cuenta Google Play (USD 25), test cerrado (12 testers × 14 días), lanzamiento. El checklist conserva su nombre de archivo original ("fase-6").
9. **Post-MVP:** v1.1 con monetización, iOS (USD 99/año), post en r/incremental_games.
