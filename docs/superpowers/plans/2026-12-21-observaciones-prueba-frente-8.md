# Observaciones del autor tras probar el cierre del frente 8 (21/12/2026)

Pruebas en Expo Go (modo desarrollo) con `main` en `94bc9d3`, después de fusionar `fase-6b-2` y `fase-6b-3`.

## Resumen: qué va dónde

| #   | Observación                                                                                       | Tipo        | Va en                                                                       |
| --- | ------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| 1   | Al deslizar la lista con el dedo apoyado, el panel de recursos parpadea entre el cuadro y la tira | Error de UI | Arreglado en `fase-6b-4` (`1de99f3`, `73e2f40`), a confirmar en el teléfono |
| 2   | La transición de la Estelar a la Galáctica se trabó un poco otra vez                              | Rendimiento | Solo anotado; se mide en la build propia (APK `perf`), no en Expo Go        |
| 3   | Autocompra offline de 8 h: sin diferencia visible en el tiempo de apertura                        | Medición    | Bien en Expo Go; se vuelve a medir todo cuando la app tenga su propia build |

## Detalle

### 1. Parpadeo del panel de recursos al deslizar

Causa (depuración sistemática): el plegado animaba el alto real del panel, que está en el flujo encima de la lista;
al achicarse, la lista se movía bajo el dedo quieto, y el ScrollView de Android, que mide el arrastre relativo a sí
mismo, lo leía como movimiento del dedo y desplazaba al revés, desplegando el panel otra vez (lazo que oscila). Con
un deslizado rápido no pasa porque se cruza la zona inestable en uno o dos cuadros. Arreglo: la lista no cambia de
posición en pantalla y el plegado es solo visual.

### 2. Traba en la transición a la Galáctica

Ya estaba anotada como 1c en `2026-12-19-observaciones-prueba-frente-5-parte-2.md`. El autor no da veredicto: puede
ser Expo Go (modo desarrollo) o el cambio de densidad de píxeles entre eras. Se mide en el APK `perf`.

### 3. Autocompra offline de 8 h

El autor adelantó el reloj del celular y no vio diferencia notable al abrir. Pendiente medir de nuevo, con todo lo
demás de rendimiento, en la build propia.
