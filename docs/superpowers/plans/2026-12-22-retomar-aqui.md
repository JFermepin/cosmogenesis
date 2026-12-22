# Dónde retomar (22/12/2026)

Rama de trabajo: **`fase-6b-7`**. Tiene todo `main` más "Mi universo". No está fusionada en `main`.

## Estado

**"Mi universo": implementado y revisado** (Tasks 1 a 9 de `2026-12-22-mi-universo.md`). El autor lo probó en el
teléfono: todo bien, salvo bordes rectos en las llamaradas de la Estelar y en la Nucleosíntesis.

**Cortes rectos: a medio arreglar.** La causa está confirmada en "Mi universo": un hash sensible al redondeo daba,
en la GPU, otro valor para el mismo vértice de la red visto desde la celda vecina. En CanvasKit no se reproduce.
Al cambiar el hash por uno de cuentas enteras, el autor dejó de ver el corte.

| Qué                                                                                   | Estado                       |
| ------------------------------------------------------------------------------------- | ---------------------------- |
| `src/visuals/cosmos/hash-sksl.ts`: hash y ruidos 2D y 3D con cuentas enteras, y test | Hecho                        |
| "Mi universo" usa ese módulo                                                          | Hecho (`90a0377`)            |
| Ruido 3D de verdad en las esferas de "Mi universo" (antes, suma de tres ruidos 2D)    | Hecho                        |
| Shaders del juego                                                                     | **Pendiente**, sin tocar     |
| Corte del fondo en la era galáctica                                                   | **Pendiente**, sin investigar |

Ojo: el hash que probó el autor **no** es el definitivo (se reemplazó por el de `hash-sksl.ts`), y ese módulo lo
escribió un agente que se detuvo a mitad. Pasó la suite, pero no tuvo revisión. Hay que volver a mirar
"Mi universo" en el teléfono y revisar el módulo.

### Qué falta de los cortes

1. **Corte de la galáctica:** el autor ve a veces, en el fondo, un límite entre píxeles "prendidos" y "apagados".
   No sabe si es nuevo ni si pasa en otras eras. La hipótesis es el hash, pero no está demostrada: mirar también
   rejillas de estrellas que corten un halo en el borde de la celda, ramas por zona y saltos de `atan`.
2. **Hash del juego:** `hash21` en `src/visuals/cosmos/scene-common.ts` es `fract(sin(dot(..))*43758.)`, el más
   sensible de todos. `finale-shader.ts` usa el `h` viejo de "Mi universo". Revisar `deep-shader`, `scene-shader`,
   capas, secuencias y `plasma-shader`.
3. **Entradas no enteras:** `hash-sksl` exige enteros. Revisar cada llamada antes de reemplazar.
4. **Espejos en TypeScript** de los hashes (p. ej. `sequences/cooling.ts`): tienen que seguir coincidiendo con la GPU.
5. Al cambiar el hash se mueven estrellas y manchas. Es aceptable; densidades y contrastes tienen que quedar parecidos.

## Preparar la otra PC

1. `git clone https://github.com/JFermepin/cosmogenesis.git`, `git switch fase-6b-7`, `npm install`.
2. Copiar **`.env.local`** a mano: no está en git (tiene las claves de Sentry).
3. En Claude Code: los plugins `expo` (ya habilitado en `.claude/settings.json`) y `superpowers`.
4. Probar: `npm run go` y abrir con Expo Go. La partida del teléfono ya está en la versión 5: el código de `main`
   todavía no la lee.
5. Si `tsc` falla solo por `/my-universe` con el servidor abierto: `npx expo customize tsconfig.json`.

## Prompt para retomar

```
Cosmogenesis, Fase 6b: terminar de arreglar los cortes rectos en los shaders. Rama `fase-6b-7`; no hagas merge a
`main` ni push sin mi OK. Leé `CLAUDE.md` y `docs/superpowers/plans/2026-12-22-retomar-aqui.md`.

Usá `superpowers:systematic-debugging` con `opus`. Primero revisá `src/visuals/cosmos/hash-sksl.ts`, que quedó sin
revisión, y pedime que confirme "Mi universo" en el teléfono. Después investigá el corte del fondo en la era
galáctica y revisá todos los ruidos del juego. Arreglá solo lo que tenga causa demostrable, con test y un commit
por área, así se puede revertir uno solo. Decime qué mirar en el teléfono. Hablame en español.
```

## Después

1. Decidir dos textos: `hud.eraA11y` todavía dice "Abrir la línea de tiempo" (propuesta: "Abrir Mi universo" /
   "Open My universe"), y `myUniverse.unrecorded` con uno solo dice "De los primeros 1 no quedó registro."
2. Terminar la prueba en el celular de "Mi universo" (lista al final de `2026-12-22-mi-universo.md`); no consta
   que se hayan probado el Big Crunch con la lista, la letra grande ni la fluidez en el APK `perf`.
3. Con el OK del autor, fusionar `fase-6b-7` en `main`.
4. Pulido final (chat de Opus): la sección "Pulido final" de `2026-12-14-fase-6b-prompts-frentes.md`. Después,
   sonidos y cierre de la fase.

## Lo que conviene saber del autor y del trabajo

- Un chat por fase: diseño en Opus, ejecución en Sonnet. Cada chat termina con el prompt del siguiente.
- Las animaciones se funden con el fondo: el shader participa, nada suelto encima. Ninguna transición hace
  desaparecer algo de golpe. Cada animación nueva suma su botón en Ajustes > Ver animaciones.
- Antes de un trabajo visual grande, propuestas A/B/C con maquetas. Los selectores no tienen que parecer tarjetas.
- Estilo decidido: perspectiva real en todo, píxel de 3 dp y ajuste "Calidad gráfica". Las tres eras viejas lo
  adoptan en el pulido final.
- En el pulido final, preguntarle si Nucleosíntesis y Estelar suman una mecánica propia.
- La app no está publicada: la única partida es la del autor y puede reiniciarla.
- Con subagentes: `git add` con rutas explícitas, verificar lo que informan con `git log`, `npx jest` completo antes
  de cada commit. Con worktrees y `node_modules` por junction: `cmd //c rmdir <wt>\node_modules` antes de
  `git worktree remove --force`.
