# Textos comunes de los frentes 4 y 6: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar a `es.json` y `en.json` todos los textos de los dos frentes, para que después corran en paralelo sin compartir archivos.

**Architecture:** Una sola tarea, en `fase-6b-6`, antes de crear los worktrees. Las claves i18n son tipadas: sin esto los frentes no compilan.

**Tech Stack:** i18next, Jest.

**Spec:** `docs/superpowers/specs/2026-12-22-frente-4-diario-design.md` y `docs/superpowers/specs/2026-12-22-frente-6-final-design.md`

## Global Constraints

- Mismas claves en los dos idiomas; ninguna usa `{{count}}` (reservada por i18next).
- Los textos existentes que no figuran acá no se tocan.
- No correr prettier sobre los JSON: insertar respetando la indentación.

---

### Task 1: Textos (implementador `sonnet`, revisión `haiku`)

**Files:** Modify: `src/i18n/es.json`, `src/i18n/en.json`. Test: `src/i18n/i18n.test.ts` (sin cambios).

**Produces:** las claves de abajo, con estos nombres exactos.

- [ ] **Step 1: Entradas nuevas del diario.** Agregar a `journal` (el orden dentro del JSON no importa):

| Clave | es `title` | es `body` | en `title` | en `body` |
| --- | --- | --- | --- | --- |
| `vacuumEnergy` | La energía del vacío | Si se acercan muchísimo dos placas metálicas sin carga en el vacío, aparece una fuerza que las junta. Hendrik Casimir la predijo en 1948 y en 1997 se midió con precisión: es una de las huellas de las fluctuaciones del vacío. | The energy of the vacuum | Bring two uncharged metal plates extremely close together in a vacuum and a force pulls them toward each other. Hendrik Casimir predicted it in 1948 and it was measured precisely in 1997: it is one of the fingerprints of vacuum fluctuations. |
| `mostlyHydrogen` | Casi todo es hidrógeno | Cerca de tres cuartas partes de la masa de la materia común sigue siendo hidrógeno. Casi todos esos protones se formaron en el primer segundo: los núcleos de hidrógeno del agua que tomás tienen casi la edad del universo. | Almost everything is hydrogen | About three quarters of the mass of ordinary matter is still hydrogen. Almost all of those protons formed in the first second: the hydrogen nuclei in the water you drink are nearly as old as the universe. |
| `cyclicUniverse` | Universos cíclicos | En 1922 Alexander Friedmann encontró, en las ecuaciones de Einstein, universos que se expanden y vuelven a colapsar. Es una idea que se sigue estudiando, sin pruebas a favor: lo que observamos hoy es una expansión que se acelera. | Cyclic universes | In 1922 Alexander Friedmann found universes in Einstein's equations that expand and then collapse again. The idea is still being studied, with no evidence for it: what we observe today is an expansion that is speeding up. |
| `quasarLight` | Cuásares | En 1963 Maarten Schmidt descubrió que 3C 273, que parecía una estrella, estaba a más de dos mil millones de años luz. Un cuásar es la materia que cae hacia un agujero negro supermasivo, y puede brillar más que toda su galaxia. | Quasars | In 1963 Maarten Schmidt found that 3C 273, which looked like a star, was more than two billion light-years away. A quasar is matter falling toward a supermassive black hole, and it can outshine its entire galaxy. |
| `tailoredUniverse` | Un universo a medida | Con algunas constantes de la física apenas distintas, quizás no habría estrellas duraderas ni una química como la nuestra. Por qué valen lo que valen es una pregunta abierta: puede ser azar, necesidad o que haya muchos universos. | A tailored universe | If some constants of physics were slightly different, there might be no long-lived stars and no chemistry like ours. Why they have the values they do is an open question: it could be chance, necessity, or one universe among many. |
| `cometMessengers` | Cometas, los mensajeros | Los cometas guardan hielo y polvo casi intactos desde que nació el sistema solar. La sonda Rosetta acompañó al cometa 67P durante dos años y encontró glicina, un aminoácido que forma parte de las proteínas. | Comets, the messengers | Comets keep ice and dust almost untouched since the solar system was born. The Rosetta probe followed comet 67P for two years and found glycine, an amino acid that is part of proteins. |
| `movingPlates` | Placas en movimiento | La corteza de la Tierra está partida en placas que se mueven unos centímetros por año, más o menos lo que crecen las uñas. Alfred Wegener propuso en 1912 que los continentes se desplazan; la idea se aceptó recién en los años sesenta. | Moving plates | Earth's crust is broken into plates that move a few centimeters a year, about as fast as fingernails grow. Alfred Wegener proposed in 1912 that continents drift; the idea was only accepted in the 1960s. |
| `deepOasis` | Oasis en el fondo del mar | En 1977 el submarino Alvin encontró cerca de las Galápagos fuentes de agua caliente a unos 2.500 metros de profundidad, rodeadas de vida que no depende de la luz del Sol. Algunos científicos creen que la vida pudo empezar en lugares así. | Oases on the sea floor | In 1977 the submersible Alvin found hot springs near the Galápagos, about 2,500 meters deep, surrounded by life that does not depend on sunlight. Some scientists think life may have begun in places like these. |

- [ ] **Step 2: Pistas.** Agregar `hint` a estas 21 entradas de `journal` (las 5 que se consiguen al abrir una era no llevan: `firstThreeMinutes`, `darkAges`, `galaxyEra`, `solarEra`, `moltenWorld`):

| Clave | es | en |
| --- | --- | --- |
| `quantumVacuum` | Comprá tu primera Fluctuación cuántica. | Buy your first Quantum fluctuation. |
| `firstQuark` | Producí tu primer quark. | Produce your first quark. |
| `firstHadron` | Reuní {{target}} de Confinamiento. | Own {{target}} of Confinement. |
| `vacuumEnergy` | Reuní {{target}} de Fluctuación cuántica. | Own {{target}} of Quantum fluctuation. |
| `firstHelium` | Reuní {{target}} de Síntesis de helio. | Own {{target}} of Helium synthesis. |
| `lastScattering` | Formá tu primer átomo. | Form your first atom. |
| `mostlyHydrogen` | Reuní {{target}} de Captura de protones. | Own {{target}} of Proton capture. |
| `firstLight` | Encendé tu primera estrella. | Light your first star. |
| `hoyleState` | Reuní {{target}} de Proceso triple alfa. | Own {{target}} of Triple-alpha process. |
| `stardust` | Producí tu primer elemento pesado. | Produce your first heavy element. |
| `cosmicGold` | Producí tu primer elemento raro. | Produce your first rare element. |
| `cyclicUniverse` | Colapsá el universo por primera vez. | Collapse the universe for the first time. |
| `quasarLight` | Atrapá {{target}} cuásares. | Catch {{target}} quasars. |
| `tailoredUniverse` | Empezá un universo con constantes que formen un arquetipo. | Start a universe whose constants form an archetype. |
| `firstProtoplanet` | Formá tu primer protoplaneta. | Form your first protoplanet. |
| `cometMessengers` | Atrapá {{target}} cometas. | Catch {{target}} comets. |
| `movingPlates` | Comprá la mejora Corteza viva. | Buy the Living crust upgrade. |
| `firstWorld` | Completá la Tierra. | Complete the Earth. |
| `firstOcean` | Juntá la primera agua. | Gather the first water. |
| `deepOasis` | Reuní {{target}} de Fuente hidrotermal. | Own {{target}} of Hydrothermal vent. |
| `firstLife` | Completá la Primera célula. | Complete the First cell. |

- [ ] **Step 3: Pantalla del diario**, en `journalScreen`: `farHint` "Llegá a una era más lejana." / "Reach a later era."; `progressCount` "{{value}}/{{total}}" en los dos; `progressA11y` "{{value}} de {{total}}" / "{{value}} of {{total}}".

- [ ] **Step 4: Final.**
  - `notices.gameComplete`: `title` "Gracias por jugar" / "Thanks for playing"; `body` "Llevaste el universo desde el vacío cuántico hasta alguien que lo mira." / "You took the universe from the quantum vacuum to someone looking at it."; `action` "Quedarme en este universo" / "Stay in this universe"; nuevas `newUniverse` "Empezar un universo nuevo" / "Start a new universe", `oneUniverse` "1 universo" / "1 universe", `universes` "{{value}} universos" / "{{value}} universes".
  - `fx`: `today` "Hoy" / "Today"; `youAreHere` "Estás acá" / "You are here".
  - `settings`: `story` "Tu historia" / "Your story"; `watchFinale` "Ver el final" / "Watch the ending".
  - `settings.devPreview.finale`: "El final" / "The ending".

- [ ] **Step 5: Verificar.** `npx jest src/i18n` en verde y `npx tsc --noEmit` limpio. Después `npx jest` completo.

- [ ] **Step 6: Commit.** `git add src/i18n/es.json src/i18n/en.json` y `git commit -m "feat(i18n): texts for the progressive journal and the ending"`.
