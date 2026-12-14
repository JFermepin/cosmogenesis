# HUD de recursos: héroe arriba, resto en la hoja (Fase 6, chat 5)

Elegida por el autor el 2026-12-14 (opción B de las maquetas, con la advertencia de que puede iterarse). Antes: una fila de tarjetas de recurso arriba, apretada por el engranaje y casi ilegible en la Era estelar (5 recursos).

## Qué se ve

- **Arriba a la izquierda:** nombre de la **era actual** (la más avanzada desbloqueada; no cambia al mirar otra era en la hoja), el tiempo del universo ("3 h 12 min desde el Big Bang", `stats.playTimeSeconds`, se reinicia con cada Big Crunch) y el **recurso héroe** en grande, con su tasa.
- **Héroe:** el recurso de toque de la era actual (energía, hidrógeno, gas: `TAP_RESOURCE_BY_ERA`) apenas es visible; hasta entonces sigue el de la era anterior, y cuando aparece el nuevo el viejo pasa a la tira de la hoja. Sin recursos visibles, no hay héroe.
- **Resto de los recursos:** los de la era que se mira en la hoja (chips de era), menos el héroe, con su tasa por segundo, en una tira horizontal compacta dentro de la hoja, bajo la barra de secciones y sobre los chips de era, solo en Generar y Mejoras. Se desvanece con el arrastre igual que los chips y las cards: con la hoja baja solo se ven el asa y los íconos.
- **Engranaje:** arriba a la derecha, sin tarjetas que le quiten ancho.
- La zona de texto no captura toques: pasan al cosmos.

## Anclas y efectos

- El héroe registra siempre `resource:<id>` (estelas de compra, "-costo", salto del contador) y, con energía, el ancla `hud:rate` del tutorial.
- Los recursos de la tira registran su ancla solo con la hoja a la vista (no baja) y se vuelven a medir cuando la hoja se asienta. Con la hoja baja no hay ancla y el contador solo salta (ya soportado por `launchTrail`).

## Fuera de alcance

Tamaños y tipografías finos: se itera después de probar en el celular.
