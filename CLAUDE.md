# Cosmogenesis

Juego móvil incremental/idle sobre construir un universo con física real. El diseño completo y aprobado está en `docs/superpowers/specs/2026-12-03-cosmogenesis-design.md`: leelo antes de trabajar. Sus decisiones (stack, alcance, monetización, plataformas, idiomas) están cerradas.

## Comunicación
- Hablá en español.
- El usuario sabe programar (front y back), pero nunca hizo apps móviles. Elegí lo técnicamente mejor y explicá lo específico de mobile/Expo cuando aparezca.
- Entorno: Windows 11 y Android para pruebas. Se publica primero en Google Play; iOS después, vía EAS.

## Reglas de arquitectura (no negociables)
- `src/engine` es TypeScript puro: no importa nada de React, Expo ni APIs nativas. Solo funciones puras.
- El contenido del juego (generadores, mejoras, eras, constantes) se define como datos en `src/engine/content`.
- Todos los números del juego son `Decimal` de break_eternity.js; se serializan como string.
- Ningún texto visible hardcodeado: todo pasa por i18n (`src/i18n/es.json`, `en.json`).

## Flujo de trabajo y skills
- **Diseño de mecánicas o features nuevas:** `superpowers:brainstorming` → `superpowers:writing-plans`.
- **Ejecución de planes:** `superpowers:subagent-driven-development` por defecto (una tarea por subagente, con revisión entre tareas).
- **Paralelismo:** `superpowers:dispatching-parallel-agents` solo para tareas que no comparten archivos (p. ej. traducciones ∥ contenido de eras, simulador de balance ∥ visuales Skia), cada agente en su propio worktree (`superpowers:using-git-worktrees`). Nunca dos agentes sobre los mismos archivos.
- **Engine:** siempre `superpowers:test-driven-development` (Jest).
- **Bugs:** `superpowers:systematic-debugging` antes de proponer fixes.
- **Antes de dar algo por terminado:** `superpowers:verification-before-completion` (tests verdes, typecheck limpio); al cerrar cada fase, `superpowers:requesting-code-review`.
- **Expo/EAS/UI nativa:** usá las skills del plugin `expo` (building-native-ui, expo-dev-client, upgrading-expo, deployment) en vez de suponer APIs de memoria.
- **Dirección visual (Fase 5):** `frontend-design:frontend-design`.
- **Gráficos del simulador de balance:** `dataviz`.

## Commits
- Un commit por tarea completada y verificada.
- Avisá al usuario cada vez que tenga que hacer algo en su celular o en una cuenta externa (Expo, Google Play).
