# Frente 4 (Fase 6b): diario progresivo

Diseño aprobado por el autor el 22/12/2026. Rama `fase-6b-6`.

## Para qué

El diario se agotaba enseguida: 14 de las 18 entradas salen en los primeros 46 minutos simulados. Tiene que dar algo
por descubrir hasta el final, y mostrar cuánto falta.

**Objetivos:** 26 entradas más los arquetipos; 2–3 rápidas al empezar y después espaciadas; las bloqueadas muestran una
pista y su avance.

**No entra:** bonos por entradas (no toca el balance), un rediseño de la pantalla, reescribir las entradas que no
cambian, sonidos nuevos.

**Sería un fracaso si:** una meta no se puede alcanzar antes del final con juego normal, o una pista cuenta algo de una
era que el jugador todavía no vio.

## Enfoques

1. **Más hitos del mismo tipo (elegido).** Las entradas siguen siendo `MILESTONES`; se suman tres tipos de condición y
   una función pura de avance. Reutiliza guardado, avisos, títulos y simulador.
2. Un sistema de logros aparte: duplica guardado y avisos para mostrar la misma lista.
3. Solo atrasar las 18 actuales: no alcanza para cubrir ~6 h.

## Metas medidas

Con el perfil base del simulador (final a 6,44 h, 8 crunches; caza 1 de cada 2 fenómenos):

- **100 de un generador** solo ocurre en dos: `fluctuation` (2,40 h) y `protonCapture` (3,70 h).
- **Cazar 10** no ocurre en la cuántica (menos de 5) ni en la estelar (menos de 10). Por eso cada era tiene su meta.

## Entradas

El orden es el de la pantalla y el de `MILESTONE_IDS`. "Sin cambios" conserva condición, evento y texto.

| Era             | Id                         | Título                             | Condición                | Cuándo              |
| --------------- | -------------------------- | ---------------------------------- | ------------------------ | ------------------- |
| quantum         | `quantumVacuum`            | El vacío cuántico                  | sin cambios              | 0,01 h              |
| quantum         | `firstQuark`               | Sopa de quarks                     | sin cambios              | 0,03 h              |
| quantum         | `firstHadron`              | Confinamiento                      | **25 `confinement`**     | 0,22 h              |
| quantum         | `vacuumEnergy` (nueva)     | La energía del vacío               | 100 `fluctuation`        | 2,40 h              |
| nucleosynthesis | `firstThreeMinutes`        | Los primeros tres minutos          | sin cambios              | 0,08 h              |
| nucleosynthesis | `firstHelium`              | Helio primordial                   | **50 `heliumSynthesis`** | 0,45 h              |
| nucleosynthesis | `lastScattering`           | El universo se vuelve transparente | sin cambios              | 0,09 h              |
| nucleosynthesis | `mostlyHydrogen` (nueva)   | Casi todo es hidrógeno             | 100 `protonCapture`      | 3,70 h              |
| stellar         | `darkAges`                 | La edad oscura                     | sin cambios              | 0,21 h              |
| stellar         | `firstLight`               | Primera luz                        | sin cambios              | 0,26 h              |
| stellar         | `hoyleState`               | La resonancia de Hoyle             | **25 `tripleAlpha`**     | 0,60 h              |
| stellar         | `stardust`                 | Polvo de estrellas                 | sin cambios              | 0,40 h              |
| galactic        | `galaxyEra`                | Las primeras galaxias              | sin cambios              | 0,48 h              |
| galactic        | `cosmicGold`               | El origen del oro                  | sin cambios              | 0,76 h              |
| galactic        | `cyclicUniverse` (nueva)   | Universos cíclicos                 | primer Big Crunch        | 1,11 h              |
| galactic        | `quasarLight` (nueva)      | Cuásares                           | cazar 5 de `galactic`    | 1,47 h              |
| galactic        | `tailoredUniverse` (nueva) | Un universo a medida               | descubrir 1 arquetipo    | depende del jugador |
| solar           | `solarEra`                 | Nace el Sol                        | sin cambios              | 1,63 h              |
| solar           | `firstProtoplanet`         | Planetas en construcción           | sin cambios              | 1,73 h              |
| solar           | `cometMessengers` (nueva)  | Cometas, los mensajeros            | cazar 10 de `solar`      | 2,26 h              |
| planet          | `moltenWorld`              | Un mundo de lava                   | sin cambios              | 2,65 h              |
| planet          | `movingPlates` (nueva)     | Placas en movimiento               | mejora `livingCrust`     | 3,38 h              |
| planet          | `firstWorld`               | Un mundo rocoso                    | sin cambios              | 4,17 h              |
| livingEarth     | `firstOcean`               | Los primeros océanos               | sin cambios              | 4,38 h              |
| livingEarth     | `deepOasis` (nueva)        | Oasis en el fondo del mar          | 50 `hydrothermalVent`    | 5,54 h              |
| livingEarth     | `firstLife`                | La primera vida                    | sin cambios              | 6,44 h              |

Quedan 5 cuánticas o nucleares en el primer cuarto de hora: son eras de 5 y 8 minutos, y la mayoría está atada a abrir
la era o a la recombinación, que tiene su propia animación.

## Reglas

- **Condiciones nuevas** en `MilestoneCondition` (no en `Condition`, para que no se usen como desbloqueo):
  `phenomenaCaught { era, count }` lee `prestige.phenomenaCaught`; `crunches { count }` lee `prestige.crunches`;
  `archetypes { count }` lee `prestige.discoveredArchetypes`.
- **Orden de evaluación:** `updateProgress` registra los arquetipos antes que los hitos, así el hito sale en el mismo paso.
- **Avance:** `milestoneProgress(state, id)` devuelve `{ current, target }` en `Decimal`, con `current` acotado a
  `target`, o `null` si la condición es de sí o no. Hay barra cuando la meta es mayor que 1.
- **Después de un Big Crunch:** el avance de generadores vuelve a empezar, porque lee los de este universo. El de
  fenómenos es de por vida. Las entradas conseguidas nunca se pierden.
- **Guardado:** no cambia de versión. Quien ya tenía `firstHadron`, `firstHelium` u `hoyleState` los conserva.

## Pantalla

```
┌────────────────────────────────┐
│ Era solar                      │
│ ???                            │
│ Cazá 10 cometas.               │
│ ▓▓▓▓▓▓▓▓▓░░░░░░  6/10          │
└────────────────────────────────┘
┌────────────────────────────────┐
│ ???                            │
│ Llegá a una era más lejana.    │
└────────────────────────────────┘
```

- **Era conocida:** abierta en este universo o alcanzada en otro (`prestige.furthestEra`). Muestra era, "???", pista y,
  si corresponde, barra con `actual/meta`.
- **Era no vista:** "???" y el texto genérico, sin nombre de era. Ese es también el texto de los hitos que se consiguen
  al abrir una era: antes de abrirla nunca se los ve de otra forma.
- **Lector de pantalla:** un solo nodo por entrada bloqueada, con la pista y "6 de 10".
- Los arquetipos descubiertos siguen abajo, como hoy.
- Cada tarjeta se suscribe solo a su avance ya convertido a texto y fracción: el diario no se vuelve a dibujar en cada tick.

## Textos

Todo en `es.json` y `en.json`: `journal.<id>.hint` para cada hito que no sea de abrir una era, título y cuerpo de las
ocho nuevas, y `journalScreen.farHint`, `journalScreen.progressCount` y `journalScreen.progressA11y`. Los cuerpos son
hechos de física o historia real, del mismo largo que los actuales.

## Cómo se comprueba

- Engine con TDD: cada condición nueva, avance acotado, arquetipo e hito en el mismo paso, y 26 ids sin repetir.
- `simulate` alcanza antes del final todas las entradas menos la del arquetipo.
- `npm run balance` da los mismos números que la adenda del 22/12: el diario no los mueve.
- i18n: todo hito que no sea de abrir una era tiene pista en los dos idiomas.
- En el celular: pista y barra en una era abierta, texto genérico en una no vista.

## Decisiones tomadas al escribir (a revisar)

- `tailoredUniverse` va en la Era galáctica porque ahí se abre el Big Crunch, y con él las constantes.
- Los nombres de los ids nuevos.
