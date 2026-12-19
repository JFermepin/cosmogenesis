/**
 * Desplazamiento horizontal que puede conservar la tira de recursos. El `ScrollView` horizontal de
 * Android no recorta su `scrollX` cuando el contenido se achica (el vertical sí): hay que hacerlo a mano.
 * Devuelve 0 si el contenido entra, el máximo si el desplazamiento quedó más allá del final y el mismo
 * valor si está dentro del rango.
 */
export function clampStripOffset(
  scrollX: number,
  contentWidth: number,
  viewportWidth: number,
): number {
  const max = Math.max(0, contentWidth - viewportWidth);
  return Math.min(Math.max(0, scrollX), max);
}
