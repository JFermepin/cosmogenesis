# Intro con revelado (Fase 6, chat 4) — plan

**Meta:** que el logo de JFG Labs se continúe, sin cortes, con el juego. Diseño aprobado por el usuario (sin título del juego, sin nombre de era).

- **Perfil `prologue`** (partida nueva o tras un Big Crunch, `!bigBangDone`): el logo termina sobre negro y el vacío reaparece
  en ~5 s con la misma "reaparición" del Big Crunch (`rebirth`: fondo, estrellas una por una, punto de luz que nace de una celda),
  alargada. Recién al final aparece el "Tocá". Un toque antes de eso saltea el revelado (acelera ×4 y muestra el "Tocá"), no cuenta.
- **Perfil `resume`** (partida en curso): el logo tiene de fondo el tono de la era (`PALETTES[era][1]`) y se funde 1,2 s sobre el
  juego ya vivo. Sin renderer: es el mismo overlay con un fundido más largo y teñido.
- Logo: 2,2 s (antes 1,5). Movimiento reducido: texto fijo, fundidos cortos.
- Se ve una vez por arranque en frío. Dev: Ajustes > Ver animaciones, "Intro: prólogo" / "Intro: partida".

## Tareas
1. **Modelo puro** (`src/screens/logo/intro-model.ts` + `logo-model.ts`, con tests): perfil según `bigBangDone`, duraciones,
   `logoTint(era)`, demora del "Tocá", `logoLook(u, outAt)`.
2. **Renderer** (`visual-bus.introGate`, `renderCosmos`, `crunch.ts`): `rebirthProgress` con duración, anclaje al ver un `id` nuevo
   del gate (con espera `holdMs`), punto que nace de una celda, evento `introSkip`.
3. **Logo + layout + ui-store**: `StudioLogo` con perfil y tinte, `_layout` arranca la intro, saltear el logo reinicia la espera.
4. **PrologueScreen**: "Tocá" con demora, primer toque durante el revelado = saltear.
5. **Dev**: botones en Ajustes, i18n es/en, vista previa en la pantalla principal, docs.

Verificación: `npm test`, `npm run typecheck`; el usuario prueba en el celular (el renderer no tiene tests).
